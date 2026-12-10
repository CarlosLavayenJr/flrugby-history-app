import { open } from "node:fs/promises";
import { neon } from "@neondatabase/serverless";
import season from "../lib/seasons/2026-2027.json" with { type: "json" };
import { mergeImportArchive, parseMatchImport, previewMatchImport } from "../lib/match-import.mjs";

const maxFileBytes = 2 * 1024 * 1024;

async function readArchive(ids) {
  if (!process.env.DATABASE_URL) throw new Error("Set DATABASE_URL to the Neon archive connection.");
  try {
    const sql = neon(process.env.DATABASE_URL);
    return await sql.transaction([
      sql`SELECT championship_id, title FROM public.championships WHERE championship_id = ANY(${ids}::integer[])`,
      sql`
        SELECT g.id, g.championship_id, g.date::text, g.played, g.home_team, g.away_team, g.home_score, g.away_score
        FROM public.games g JOIN public.championships c USING (championship_id)
        WHERE g.championship_id = ANY(${ids}::integer[])
        ORDER BY g.id
      `,
    ], { readOnly: true });
  } catch {
    throw new Error("Could not read the Neon archive. Check DATABASE_URL and database access.");
  }
}

async function readResultsFile(path) {
  const file = await open(path, "r");
  try {
    const stats = await file.stat();
    if (!stats.isFile() || stats.size > maxFileBytes) throw new Error("Provide a regular CSV file up to 2 MiB.");
    const buffer = Buffer.alloc(maxFileBytes + 1);
    let bytes = 0;
    while (bytes < buffer.length) {
      const { bytesRead } = await file.read(buffer, bytes, buffer.length - bytes, null);
      if (!bytesRead) break;
      bytes += bytesRead;
    }
    if (bytes > maxFileBytes) throw new Error("The CSV exceeds 2 MiB.");
    return new TextDecoder("utf-8", { fatal: true }).decode(buffer.subarray(0, bytes));
  } finally {
    await file.close();
  }
}

async function main() {
  const [source, path] = process.argv.slice(2);
  if (process.argv.length !== 4 || !/^[a-z0-9][a-z0-9.-]{0,63}$/.test(source ?? "") || !path) {
    throw new Error("Usage: npm run import:preview -- SOURCE RESULTS.csv");
  }
  const rows = parseMatchImport(await readResultsFile(path));
  const ids = [...new Set(rows.filter(({ issues }) => !issues.length).map(({ championship_id }) => championship_id))];
  const competitions = new Map(season.competitions.map(({ id, title }) => [id, title]));
  let stored = [];
  if (ids.length) {
    const [knownCompetitions, matches] = await readArchive(ids);
    for (const { championship_id, title } of knownCompetitions) competitions.set(championship_id, title);
    stored = matches;
  }
  const requested = new Set(ids);
  const snapshot = season.games.filter(({ championship_id }) => requested.has(championship_id))
    .map((game) => ({ ...game, id: -game.id }));
  const report = previewMatchImport(rows, competitions, mergeImportArchive(stored, snapshot));
  const counts = { new: 0, complete_fixture: 0, unchanged: 0, review: 0, invalid: 0 };
  for (const { action } of report) counts[action]++;
  console.log(JSON.stringify({ source, counts, rows: report }, null, 2));
  if (counts.review || counts.invalid) process.exitCode = 2;
}

main().catch((error) => {
  console.error(error.message);
  process.exitCode = 1;
});
