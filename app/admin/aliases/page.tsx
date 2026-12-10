import type { Metadata } from "next";
import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { adminAuthConfigured, getAdminAccount } from "@/lib/admin-auth";
import { readTeamAliasDecisions } from "@/lib/club-team-aliases";
import { teamProgramLabels } from "@/lib/team-clubs";
import { clubsBySlug, matchCountLabel, teamProfileHref } from "@/lib/team-directory";
import { listFloridaTeams, listReviewableTeamLabels } from "@/lib/teams";
import { saveTeamAlias, undoTeamAlias } from "../actions";
import { AliasTarget } from "./alias-target";

export const metadata: Metadata = { title: "Review archive team names", robots: { index: false, follow: false } };
export const dynamic = "force-dynamic";

const statusMessages: Record<string, string> = {
  saved: "Team label assigned.",
  separate: "Team label kept as a separate profile.",
  restored: "Team label returned to review.",
  conflict: "This label has already changed. Review the latest assignment.",
  invalid: "Select a Florida club program.",
  unavailable: "Apply the team alias migration to save assignments.",
};

export default async function AliasReviewPage({ searchParams }: PageProps<"/admin/aliases">) {
  if (!adminAuthConfigured()) notFound();
  if (!(await getAdminAccount())) redirect("/admin");

  const [params, labels, assignments, teams] = await Promise.all([
    searchParams, listReviewableTeamLabels(), readTeamAliasDecisions(), listFloridaTeams(),
  ]);
  const names = new Map(teams.map(({ slug, name }) => [slug, name]));
  const options = [...clubsBySlug.values()].flatMap(({ slug, name, programs }) =>
    [...programs.keys()].map((program) => ({
      value: `${slug}:${program}`, label: `${names.get(slug) ?? name} · ${teamProgramLabels[program]}`,
    })),
  ).sort((a, b) => a.label.localeCompare(b.label, "en-US"));
  const assigned = new Map(assignments?.map((entry) => [entry.team_key, entry]));
  const pending = labels.filter(({ key }) => !assigned.has(key));
  const selected = pending.find(({ key }) => key === params.label);
  const status = typeof params.status === "string" && Object.hasOwn(statusMessages, params.status) ? statusMessages[params.status] : undefined;

  return (
    <main className="wrap team-page">
      <Link className="back-link" href="/admin">← Club admin</Link>
      <h1>Review archive team names</h1>
      <p>Assign an archived Florida team label to a club program after checking its match history.</p>
      {status && <p className="message" role="status">{status}</p>}
      {!assignments && <p className="message">{statusMessages.unavailable}</p>}
      {selected && (
        <section aria-labelledby="review-label">
          <h2 id="review-label">{selected.labels.join(" / ")}</h2>
          <p>{matchCountLabel(selected.played)} played</p>
          <p>{selected.competitions.join(" · ")}</p>
          <Link href={teamProfileHref(selected.key)}>View archive profile</Link>
          {assignments && (
            <>
              <form className="filters" action={saveTeamAlias}>
                <input type="hidden" name="key" value={selected.key} />
                <AliasTarget key={selected.key} options={options} />
                <button className="primary" type="submit">Assign label</button>
              </form>
              <form action={saveTeamAlias}>
                <input type="hidden" name="key" value={selected.key} />
                <button className="secondary" type="submit">Keep separate</button>
                <input type="hidden" name="target" value="separate" />
              </form>
            </>
          )}
        </section>
      )}
      <h2>Labels to review</h2>
      {pending.length ? (
        <ul className="team-grid">
          {pending.map(({ key, labels, played }) => (
            <li key={key}>
              <Link className="team-card" href={`/admin/aliases?label=${key}`} prefetch={false}>
                <span className="team-directory-entry"><strong>{labels[0]}</strong><small>{matchCountLabel(played)} played</small></span>
              </Link>
            </li>
          ))}
        </ul>
      ) : <p className="message">No labels are waiting for review.</p>}
      {assigned.size > 0 && (
        <section aria-labelledby="alias-assignments">
          <h2 id="alias-assignments">Reviewed labels</h2>
          <ul>
            {labels.flatMap(({ key, labels }) => {
              const entry = assigned.get(key);
              if (!entry) return [];
              return [(
                <li key={key}>
                  <form action={undoTeamAlias}>
                    <input type="hidden" name="key" value={key} />
                    <input type="hidden" name="assignment" value={entry.id} />
                    {labels[0]} · {entry.club_slug === null
                      ? "Kept separate"
                      : `${names.get(entry.club_slug)} · ${teamProgramLabels[entry.program]}`}{" "}
                    <button className="secondary" type="submit">Undo decision</button>
                  </form>
                </li>
              )];
            })}
          </ul>
        </section>
      )}
    </main>
  );
}
