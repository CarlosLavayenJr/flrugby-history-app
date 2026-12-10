import { randomUUID } from "node:crypto";
import { neon, NeonDbError, Pool, type PoolClient } from "@neondatabase/serverless";
import { applyReviewedMatchImport, ImportApprovalError } from "@/lib/apply-match-import.mjs";
import { archiveLookupSql, buildImportPreview, competitionLookupSql, importCompetitionIds } from "@/lib/match-import-archive.mjs";
import { parseMatchImport } from "@/lib/match-import.mjs";

type ImportReport = {
  counts: { new: number; complete_fixture: number; unchanged: number; review: number; invalid: number };
  rows: {
    line: number;
    source_match_id: string;
    championship_id: number;
    competition: string | null;
    date: string;
    home_team: string;
    away_team: string;
    status: string;
    home_score: number | null;
    away_score: number | null;
    action: string;
    reasons: string[];
    archive_match_ids: number[];
  }[];
};
type Draft = {
  id: string;
  source: string;
  contents: string | null;
  report: ImportReport;
  receipt: { already_applied: boolean; rows: { source_match_id: string; archive_match_id: number }[] } | null;
};

export function isMatchImportDraftId(id: unknown): id is string {
  return typeof id === "string" && /^[a-f0-9]{8}-[a-f0-9]{4}-4[a-f0-9]{3}-[89ab][a-f0-9]{3}-[a-f0-9]{12}$/i.test(id);
}

export async function importDraftsAvailable() {
  const sql = neon(process.env.DATABASE_URL!);
  const [result] = await sql`
    SELECT to_regclass('public.match_import_drafts') IS NOT NULL
      AND to_regclass('public.match_import_batches') IS NOT NULL AS ready
  `;
  return result.ready === true;
}

export async function createImportDraft(account: string, source: string, contents: string) {
  let rows;
  try {
    rows = parseMatchImport(contents);
  } catch (error) {
    throw new ImportApprovalError(error instanceof Error ? error.message : "The CSV could not be read.");
  }
  const sql = neon(process.env.DATABASE_URL!);
  const ids = importCompetitionIds(rows);
  const [competitions, games] = ids.length ? await sql.transaction([
    sql.query(competitionLookupSql, [ids]), sql.query(archiveLookupSql, [ids]),
  ], { readOnly: true }) : [[], []];
  const { report } = buildImportPreview(source, contents, rows, competitions, games);
  const id = randomUUID();
  await sql.transaction([
    sql`DELETE FROM public.match_import_drafts WHERE account_id = ${account} AND expires_at <= now()`,
    sql`INSERT INTO public.match_import_drafts (id, account_id, source, contents, report)
        VALUES (${id}, ${account}, ${source}, ${contents}, ${JSON.stringify(report)}::jsonb)`,
  ]);
  return id;
}

export async function readImportDraft(id: string, account: string, includeContents = false) {
  const sql = neon(process.env.DATABASE_URL!);
  try {
    const [draft] = await sql`
      SELECT id, source, CASE WHEN ${includeContents}::boolean THEN contents END AS contents, report, receipt
      FROM public.match_import_drafts
      WHERE id = ${id} AND account_id = ${account} AND expires_at > now()
    ` as Draft[];
    return draft;
  } catch (error) {
    if (error instanceof NeonDbError && error.code === "42P01") return undefined;
    throw error;
  }
}

export async function listRecentImportDrafts(account: string) {
  const sql = neon(process.env.DATABASE_URL!);
  return await sql`
    SELECT id, source, receipt IS NOT NULL AS saved FROM public.match_import_drafts
    WHERE account_id = ${account} AND expires_at > now()
    ORDER BY expires_at DESC, id
    LIMIT 10
  ` as { id: string; source: string; saved: boolean }[];
}

export async function discardImportDraft(id: string, account: string) {
  const sql = neon(process.env.DATABASE_URL!);
  await sql`
    DELETE FROM public.match_import_drafts WHERE id = ${id} AND account_id = ${account} AND receipt IS NULL
  `;
}

export async function approveImportDraft(id: string, account: string) {
  const draft = await readImportDraft(id, account, true);
  if (!draft) throw new ImportApprovalError("This preview expired or was discarded.");
  if (draft.receipt) return;
  if (draft.contents === null) throw new ImportApprovalError("The CSV is unavailable. Create a new preview.");

  const pool = new Pool({ connectionString: process.env.DATABASE_URL, connectionTimeoutMillis: 8000 });
  try {
    const client = await pool.connect();
    try {
      await applyReviewedMatchImport(client, draft.source, draft.contents, draft.report, {
        approvedBy: account,
        afterApply: (receipt: object) => recordDraftApproval(client, id, account, receipt),
      });
    } finally {
      client.release();
    }
  } finally {
    await pool.end();
  }
}

async function recordDraftApproval(client: PoolClient, id: string, account: string, receipt: object) {
  const result = await client.query(`
    UPDATE public.match_import_drafts
    SET contents = NULL, receipt = COALESCE(receipt, $3::jsonb)
    WHERE id = $1 AND account_id = $2 AND expires_at > now()
    RETURNING id
  `, [id, account, JSON.stringify(receipt)]);
  if (!result.rows.length) throw new ImportApprovalError("This preview expired or was discarded. No changes were saved.");
}
