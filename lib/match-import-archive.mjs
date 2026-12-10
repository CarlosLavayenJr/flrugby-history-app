import { createHash } from "node:crypto";
import season from "./seasons/2026-2027.json" with { type: "json" };
import { mergeImportArchive, previewMatchImport } from "./match-import.mjs";

export const competitionLookupSql = `
  SELECT championship_id, title FROM public.championships WHERE championship_id = ANY($1::integer[])
`;

export const archiveLookupSql = `
  SELECT g.id, g.championship_id, g.date::text, g.played, g.home_team, g.away_team, g.home_score, g.away_score
  FROM public.games g JOIN public.championships c USING (championship_id)
  WHERE g.championship_id = ANY($1::integer[])
  ORDER BY g.id
`;

export const snapshotCompetitions = new Map(season.competitions.map(({ id, title }) => [id, title]));

export function importCompetitionIds(rows) {
  return [...new Set(rows.filter(({ issues }) => !issues.length).map(({ championship_id }) => championship_id))];
}

export function importHash(contents) {
  return createHash("sha256").update(contents).digest("hex");
}

export function buildImportPreview(source, contents, rows, knownCompetitions, stored) {
  const competitions = new Map(snapshotCompetitions);
  for (const { championship_id, title } of knownCompetitions) competitions.set(championship_id, title);
  const requested = new Set(importCompetitionIds(rows));
  const snapshots = season.games.filter(({ championship_id }) => requested.has(championship_id))
    .map((game) => ({ ...game, id: -game.id }));
  const archive = mergeImportArchive(stored, snapshots);
  const report = previewMatchImport(rows, competitions, archive);
  const counts = { new: 0, complete_fixture: 0, unchanged: 0, review: 0, invalid: 0 };
  for (const { action } of report) counts[action]++;
  return { report: { source, input_sha256: importHash(contents), counts, rows: report }, archive };
}
