import type { Metadata } from "next";
import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { adminAuthConfigured, getAdminAccount } from "@/lib/admin-auth";
import { importDraftsAvailable, isMatchImportDraftId, listRecentImportDrafts, readImportDraft } from "@/lib/admin-match-imports";
import { matchHref } from "@/lib/game-records";
import { applyMatchImport, removeMatchImport, uploadMatchImport } from "./actions";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "Match imports", robots: { index: false, follow: false } };

const labels: Record<string, string> = {
  new: "New match", complete_fixture: "Complete fixture", unchanged: "Unchanged",
  review: "Needs review", invalid: "Invalid",
};
const statuses: Record<string, string> = {
  file: "Enter a source and choose a UTF-8 CSV up to 750 KiB.",
  format: "Check that the CSV has the listed columns, consistent row lengths, and at least one row.",
  review: "The preview is outdated or a conflict needs attention. Review the archive and create a fresh preview.",
  busy: "The archive is busy. Try applying this preview again.",
  setup: "Apply the match import database migrations before uploading a file.",
};
const pageSize = 40;

export default async function AdminImportsPage({ searchParams }: PageProps<"/admin/imports">) {
  if (!adminAuthConfigured()) notFound();
  const account = await getAdminAccount();
  if (!account) redirect("/admin");
  const params = await searchParams;
  if (params.draft && !isMatchImportDraftId(params.draft)) notFound();
  const draft = params.draft ? await readImportDraft(params.draft, account) : null;
  const ready = !params.draft && await importDraftsAvailable();
  const recent = ready ? await listRecentImportDrafts(account) : [];
  const status = typeof params.status === "string" && Object.hasOwn(statuses, params.status) ? statuses[params.status] : null;
  const count = draft?.report.rows.length ?? 0;
  const savedMatches = new Map(draft?.receipt?.rows.map(({ source_match_id, archive_match_id }) => [source_match_id, archive_match_id]));
  const pages = Math.max(1, Math.ceil(count / pageSize));
  const page = typeof params.page === "string" && /^\d+$/.test(params.page)
    ? Math.max(1, Math.min(Number(params.page), pages)) : 1;

  return (
    <main className="wrap team-page">
      <Link className="back-link" href="/admin">← Club admin</Link>
      <h1>Match imports</h1>
      {status && <p className="message" role="status">{status}</p>}
      {!params.draft && (ready ? (
        <>
          <p>Use the same source name for each export from a feed. Include a source match ID and the competition ID for each row.</p>
          <p><code>source_match_id, championship_id, date, home_team, away_team, status, home_score, away_score</code></p>
          <form className="filters" action={uploadMatchImport}>
            <label>Source <input name="source" pattern="[a-z0-9](?:[a-z0-9.]|-){0,63}" placeholder="league-export" maxLength={64} required /></label>
            <label>Results CSV <input type="file" name="csv" accept=".csv,text/csv" required /></label>
            <button className="primary" type="submit">Preview CSV</button>
          </form>
        </>
      ) : !status && <p className="message">{statuses.setup}</p>)}
      {recent.length > 0 && (
        <section aria-labelledby="recent-imports">
          <h2 id="recent-imports">Recent imports</h2>
          <ul>
            {recent.map(({ id, source, saved }) => (
              <li key={id}><Link href={`/admin/imports?draft=${id}`}>{source}</Link> · {saved ? "Saved" : "Preview"}</li>
            ))}
          </ul>
        </section>
      )}
      {params.draft && !draft && <p className="message">This preview is unavailable. <Link href="/admin/imports">Upload a CSV</Link></p>}
      {draft && (
        <section aria-labelledby="import-preview">
          <Link className="back-link" href="/admin/imports">← All imports</Link>
          <h2 id="import-preview">{draft.source}</h2>
          {draft.receipt
            ? <p role="status">{draft.receipt.already_applied ? "This file was already saved." : "Import saved."}</p>
            : <p>{count} rows in this preview. It expires 24 hours after upload.</p>}
          <ul>
            {Object.entries(draft.report.counts).map(([action, total]) => <li key={action}>{labels[action]} · {total}</li>)}
          </ul>
          {!draft.receipt && (
            <div className="hub-actions">
              {params.status === "review" ? <Link href="/admin/imports">Create a fresh preview</Link> :
                draft.report.counts.review === 0 && draft.report.counts.invalid === 0 ? (
                <form action={applyMatchImport}>
                  <input type="hidden" name="draft" value={draft.id} />
                  <button className="primary" type="submit">Approve and save</button>
                </form>
              ) : <p>Resolve the rows marked for review or invalid, then upload a corrected CSV.</p>}
              <form action={removeMatchImport}>
                <input type="hidden" name="draft" value={draft.id} />
                <button className="secondary" type="submit">Discard preview</button>
              </form>
            </div>
          )}
          <h3>CSV rows</h3>
          <ol>
            {draft.report.rows.slice((page - 1) * pageSize, page * pageSize).map((row) => {
              const saved = savedMatches.get(row.source_match_id);
              const ids = saved === undefined ? row.archive_match_ids : [saved];
              return (
                <li key={row.line}>
                  <strong>Line {row.line} · {labels[row.action]}</strong>{" "}
                  {row.home_team} vs {row.away_team} · {row.date} · {row.competition ?? row.championship_id}
                  {row.status === "final" && <> · {row.home_score ?? "—"}–{row.away_score ?? "—"}</>}
                  {row.reasons.length > 0 && <> · {row.reasons.map((reason) => reason.replaceAll("_", " ")).join(", ")}</>}
                  {ids.map((id) => (
                    <span key={id}> · <Link href={matchHref(id)} prefetch={false}>Archive match {id}</Link>
                      {id > 0 && row.reasons.includes("archive_result_differs") && <> · <Link href={`/admin/scores?match=${id}`} prefetch={false}>Review recorded score</Link></>}
                    </span>
                  ))}
                </li>
              );
            })}
          </ol>
          {pages > 1 && (
            <nav className="pagination" aria-label="Import preview pages">
              {page > 1 && <Link href={`/admin/imports?draft=${draft.id}&page=${page - 1}`}>Previous</Link>}
              <span>Page {page} of {pages}</span>
              {page < pages && <Link href={`/admin/imports?draft=${draft.id}&page=${page + 1}`}>Next</Link>}
            </nav>
          )}
        </section>
      )}
    </main>
  );
}
