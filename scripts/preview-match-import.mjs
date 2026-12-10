import { neon } from "@neondatabase/serverless";
import { archiveLookupSql, buildImportPreview, competitionLookupSql, importCompetitionIds } from "../lib/match-import-archive.mjs";
import { isImportSource, parseMatchImport } from "../lib/match-import.mjs";
import { readImportFile } from "./read-match-import-file.mjs";

async function readArchive(ids) {
  if (!process.env.DATABASE_URL) throw new Error("Set DATABASE_URL to the Neon archive connection.");
  try {
    const sql = neon(process.env.DATABASE_URL);
    return await sql.transaction([
      sql.query(competitionLookupSql, [ids]),
      sql.query(archiveLookupSql, [ids]),
    ], { readOnly: true });
  } catch {
    throw new Error("Could not read the Neon archive. Check DATABASE_URL and database access.");
  }
}

async function main() {
  const [source, path] = process.argv.slice(2);
  if (process.argv.length !== 4 || !isImportSource(source) || !path) {
    throw new Error("Usage: npm run import:preview -- SOURCE RESULTS.csv");
  }
  const contents = await readImportFile(path, 2 * 1024 * 1024);
  const rows = parseMatchImport(contents);
  const ids = importCompetitionIds(rows);
  const [competitions, stored] = ids.length ? await readArchive(ids) : [[], []];
  const { report } = buildImportPreview(source, contents, rows, competitions, stored);
  console.log(JSON.stringify(report, null, 2));
  if (report.counts.review || report.counts.invalid) process.exitCode = 2;
}

main().catch((error) => {
  console.error(error.message);
  process.exitCode = 1;
});
