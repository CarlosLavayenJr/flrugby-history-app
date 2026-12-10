import { isDeepStrictEqual } from "node:util";
import { archiveLookupSql, buildImportPreview, competitionLookupSql, importCompetitionIds, importHash, snapshotCompetitions } from "./match-import-archive.mjs";
import { fixtureKey, parseMatchImport } from "./match-import.mjs";

export class ImportApprovalError extends Error {}

const insertGamesSql = `
  WITH records AS MATERIALIZED (
    SELECT input.*, nextval(pg_get_serial_sequence('public.games', 'id')::regclass)::integer AS id
    FROM jsonb_to_recordset($1::jsonb) AS input(
      source_match_id text, championship_id integer, date date, played boolean,
      home_team text, away_team text, home_score integer, away_score integer, note text,
      home_tries integer, home_competition_pts integer, home_bonus_pts integer, home_total_pts integer,
      away_tries integer, away_competition_pts integer, away_bonus_pts integer, away_total_pts integer)
  ), written AS (
    INSERT INTO public.games (id, championship_id, date, played, home_team, away_team, home_score, away_score, note,
      home_tries, home_competition_pts, home_bonus_pts, home_total_pts, away_tries, away_competition_pts, away_bonus_pts, away_total_pts)
    SELECT id, championship_id, date, played, home_team, away_team, home_score, away_score, note,
      home_tries, home_competition_pts, home_bonus_pts, home_total_pts, away_tries, away_competition_pts, away_bonus_pts, away_total_pts
    FROM records
    RETURNING id
  )
  SELECT records.source_match_id, written.id FROM records JOIN written USING (id)
`;

const completeGamesSql = `
  UPDATE public.games AS game
  SET played = TRUE, home_score = input.home_score, away_score = input.away_score
  FROM jsonb_to_recordset($1::jsonb) AS input(id integer, home_score integer, away_score integer)
  WHERE game.id = input.id AND game.played IS FALSE
  RETURNING game.id
`;

/** @param {{ afterApply?: (receipt: object) => Promise<void>, approvedBy?: string | null }} [options] */
export async function applyReviewedMatchImport(client, source, contents, approval, options = {}) {
  const { afterApply, approvedBy = null } = options;
  const inputHash = importHash(contents);
  if (approval?.source !== source || approval.input_sha256 !== inputHash) {
    throw new ImportApprovalError("The preview is for a different source or CSV. Generate a new preview.");
  }
  const rows = parseMatchImport(contents);
  const ids = importCompetitionIds(rows);

  await client.query("BEGIN");
  try {
    await client.query("SET LOCAL lock_timeout = '5s'");
    await client.query("SET LOCAL statement_timeout = '30s'");
    // Keep the archive stable from the fresh comparison through the last write.
    await client.query("LOCK TABLE public.championships, public.games IN SHARE ROW EXCLUSIVE MODE");
    const { rows: [previous] } = await client.query(
      "SELECT approved_report, receipt FROM public.match_import_batches WHERE source = $1 AND input_sha256 = $2",
      [source, inputHash],
    );
    if (previous) {
      if (!isDeepStrictEqual(previous.approved_report, approval)) {
        throw new ImportApprovalError("This file was already applied with a different preview. Use the original preview to retrieve its receipt.");
      }
      const receipt = { ...previous.receipt, already_applied: true };
      await afterApply?.(receipt);
      await client.query("COMMIT");
      return receipt;
    }

    const { rows: competitions } = await client.query(competitionLookupSql, [ids]);
    const { rows: stored } = await client.query(archiveLookupSql, [ids]);
    const { report, archive } = buildImportPreview(source, contents, rows, competitions, stored);
    if (!isDeepStrictEqual(report, approval)) {
      throw new ImportApprovalError("The archive or the preview has changed. Generate and review a fresh preview.");
    }
    if (report.counts.review || report.counts.invalid) {
      throw new ImportApprovalError("Resolve the review and invalid rows before applying this file.");
    }

    const { rows: known } = await client.query(`
      SELECT source_match_id, archive_match_id, fixture_key FROM public.match_import_sources
      WHERE source = $1 AND source_match_id = ANY($2::text[])
    `, [source, rows.map(({ source_match_id }) => source_match_id)]);
    const knownById = new Map(known.map((entry) => [entry.source_match_id, entry]));
    const archiveById = new Map(archive.map((entry) => [entry.id, entry]));
    const inserts = [];
    const completions = [];
    const outputRows = [];
    for (const row of report.rows) {
      const key = fixtureKey(row);
      const oldId = row.archive_match_ids[0];
      const existing = knownById.get(row.source_match_id);
      if (existing && (existing.fixture_key !== key || !oldId ||
          (existing.archive_match_id !== oldId && !(existing.archive_match_id < 0 && oldId > 0)))) {
        throw new ImportApprovalError(`CSV line ${row.line} reuses a source match ID for a different archive record.`);
      }
      outputRows.push({ source_match_id: row.source_match_id, archive_match_id: oldId ?? null, fixture_key: key, action: row.action });

      if (row.action === "complete_fixture" && oldId > 0) {
        completions.push({ id: oldId, home_score: row.home_score, away_score: row.away_score });
      } else if (row.action === "new" || row.action === "complete_fixture") {
        const fixture = archiveById.get(oldId);
        inserts.push({
          ...fixture, ...row, played: row.status === "final",
          home_team: fixture?.home_team ?? row.home_team, away_team: fixture?.away_team ?? row.away_team,
        });
      }
    }

    if (inserts.length) {
      const registered = new Set(competitions.map(({ championship_id }) => championship_id));
      const missing = [...new Set(inserts.map(({ championship_id }) => championship_id))].filter((id) => !registered.has(id));
      if (missing.length) {
        const snapshot = missing.map((id) => ({ championship_id: id, title: snapshotCompetitions.get(id) }));
        await client.query(`
          INSERT INTO public.championships (championship_id, title)
          SELECT championship_id, title FROM jsonb_to_recordset($1::jsonb) AS input(championship_id integer, title text)
        `, [JSON.stringify(snapshot)]);
      }
      const { rows: inserted } = await client.query(insertGamesSql, [JSON.stringify(inserts)]);
      const insertedIds = new Map(inserted.map(({ source_match_id, id }) => [source_match_id, id]));
      if (insertedIds.size !== inserts.length) throw new ImportApprovalError("A game could not be inserted. The import was rolled back.");
      for (const row of outputRows) {
        row.archive_match_id = insertedIds.get(row.source_match_id) ?? row.archive_match_id;
      }
    }
    if (completions.length) {
      const { rows: completed } = await client.query(completeGamesSql, [JSON.stringify(completions)]);
      if (completed.length !== completions.length) throw new ImportApprovalError("A fixture changed during import. The import was rolled back.");
    }

    const receipt = {
      source,
      input_sha256: inputHash,
      approved_by: approvedBy,
      counts: report.counts,
      rows: outputRows.map(({ source_match_id, archive_match_id, action }) => ({ source_match_id, archive_match_id, action })),
    };
    await client.query(
      "INSERT INTO public.match_import_batches (source, input_sha256, approved_report, receipt) VALUES ($1, $2, $3::jsonb, $4::jsonb)",
      [source, inputHash, JSON.stringify(approval), JSON.stringify(receipt)],
    );
    await client.query(`
      INSERT INTO public.match_import_sources (source, source_match_id, archive_match_id, fixture_key, input_sha256)
      SELECT $1, source_match_id, archive_match_id, fixture_key, $2
      FROM jsonb_to_recordset($3::jsonb) AS input(source_match_id text, archive_match_id integer, fixture_key text)
      ON CONFLICT (source, source_match_id) DO UPDATE SET archive_match_id = EXCLUDED.archive_match_id,
        input_sha256 = EXCLUDED.input_sha256
    `, [source, inputHash, JSON.stringify(outputRows)]);
    const result = { ...receipt, already_applied: false };
    await afterApply?.(result);
    await client.query("COMMIT");
    return result;
  } catch (error) {
    await client.query("ROLLBACK").catch(() => undefined);
    throw error;
  }
}
