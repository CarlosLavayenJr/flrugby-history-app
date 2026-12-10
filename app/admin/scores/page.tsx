import type { Metadata } from "next";
import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { adminAuthConfigured, getAdminAccount } from "@/lib/admin-auth";
import { findPlayedMatches, listScoreChanges, matchIdInput, readEditableScoreMatch, scoreCorrectionsAvailable } from "@/lib/admin-match-scores";
import { gameDateLabel, matchHref, matchTitle } from "@/lib/game-records";
import { correctMatchScore } from "./actions";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "Score corrections", robots: { index: false, follow: false } };

const statuses: Record<string, string> = {
  saved: "Score correction saved.",
  unchanged: "The submitted scores already match the archive.",
  conflict: "This match changed while you were editing. Check the current record and try again.",
  invalid: "Enter two whole-number scores and a reason up to 400 characters.",
  setup: "Apply the score corrections database migration before saving an edit.",
};
const auditTime = new Intl.DateTimeFormat("en-US", { dateStyle: "medium", timeStyle: "short", timeZone: "America/New_York" });

function scoreLabel(home: number | null, away: number | null) {
  return `${home ?? "—"}–${away ?? "—"}`;
}

export default async function AdminScoresPage({ searchParams }: PageProps<"/admin/scores">) {
  if (!adminAuthConfigured()) notFound();
  if (!(await getAdminAccount())) redirect("/admin");
  const params = await searchParams;
  const id = matchIdInput(params.match);
  const term = typeof params.q === "string" ? params.q.trim().slice(0, 100) : "";
  const [game, recent, ready] = await Promise.all([
    id === null ? null : readEditableScoreMatch(id),
    params.match === undefined ? findPlayedMatches(term) : [],
    scoreCorrectionsAvailable(),
  ]);
  const changes = game && ready ? await listScoreChanges(game.id) : [];
  const status = typeof params.status === "string" && Object.hasOwn(statuses, params.status) ? statuses[params.status] : null;

  return (
    <main className="wrap team-page">
      <Link className="back-link" href="/admin">← Club admin</Link>
      <h1>Score corrections</h1>
      {status && <p className="message" role="status">{status}</p>}
      {!ready && params.status !== "setup" && <p className="message">{statuses.setup}</p>}
      {game ? (
        <section aria-labelledby="score-match">
          <Link className="back-link" href="/admin/scores">← Find another result</Link>
          <h2 id="score-match">{matchTitle(game)}</h2>
          <p>{[game.championship, game.date && gameDateLabel(game.date)].filter(Boolean).join(" · ")}</p>
          <Link href={matchHref(game.id)}>View public match</Link>
          {ready && (
            <>
              <p>League points and tries are recorded separately.</p>
              <form className="filters" action={correctMatchScore}>
                <input type="hidden" name="match" value={game.id} />
                <input type="hidden" name="revision" value={game.revision} />
                <label>{game.home_team} score <input name="homeScore" type="number" min="0" max="2147483647" step="1" defaultValue={game.home_score ?? ""} required /></label>
                <label>{game.away_team} score <input name="awayScore" type="number" min="0" max="2147483647" step="1" defaultValue={game.away_score ?? ""} required /></label>
                <label>Reason for correction <input name="reason" maxLength={400} required /></label>
                <button className="primary" type="submit">Save correction</button>
              </form>
            </>
          )}
          {changes.length > 0 && (
            <section aria-labelledby="score-history">
              <h3 id="score-history">Correction history</h3>
              <ul>
                {changes.map((change) => (
                  <li key={change.id}>
                    {scoreLabel(change.previous_home_score, change.previous_away_score)} → {scoreLabel(change.home_score, change.away_score)}
                    {" · "}{change.reason}{" · "}
                    <time dateTime={change.changed_at}>{auditTime.format(new Date(change.changed_at))}</time>
                    {" · "}GitHub account {change.changed_by}
                  </li>
                ))}
              </ul>
            </section>
          )}
        </section>
      ) : (
        <>
          {params.match !== undefined && <p className="message">No played archive match found. Use a match ID or FLRugby match URL.</p>}
          <form className="filters" action="/admin/scores">
            <label>Match ID or URL <input name="match" maxLength={120} required /></label>
            <button className="primary" type="submit">Find match</button>
          </form>
          <form className="filters" action="/admin/scores">
            <label>Team name <input name="q" type="search" defaultValue={term} maxLength={100} /></label>
            <button className="secondary" type="submit">Search results</button>
          </form>
          {params.match === undefined && (
            <section aria-labelledby="recent-scores">
              <h2 id="recent-scores">{term ? "Matching results" : "Recent results"}</h2>
              {recent.length ? (
                <ul>
                  {recent.map((entry) => (
                    <li key={entry.id}>
                      <Link href={`/admin/scores?match=${entry.id}`} prefetch={false}>{matchTitle(entry)}</Link>
                      {" · "}{scoreLabel(entry.home_score, entry.away_score)}
                      {entry.date && <> · {gameDateLabel(entry.date)}</>}
                    </li>
                  ))}
                </ul>
              ) : <p className="message">No results match that team name.</p>}
            </section>
          )}
        </>
      )}
    </main>
  );
}
