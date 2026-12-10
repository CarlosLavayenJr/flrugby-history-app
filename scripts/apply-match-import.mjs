import { Pool } from "@neondatabase/serverless";
import { applyReviewedMatchImport, ImportApprovalError } from "../lib/apply-match-import.mjs";
import { isImportSource } from "../lib/match-import.mjs";
import { readImportFile } from "./read-match-import-file.mjs";

async function main() {
  const [source, path, previewPath] = process.argv.slice(2);
  if (process.argv.length !== 5 || !isImportSource(source) || !path || !previewPath) {
    throw new ImportApprovalError("Usage: npm run import:apply -- SOURCE RESULTS.csv REVIEWED-PREVIEW.json");
  }
  if (!process.env.DATABASE_URL) throw new ImportApprovalError("Set DATABASE_URL to the target Neon database.");
  const [contents, preview] = await Promise.all([readImportFile(path, 2 * 1024 * 1024), readImportFile(previewPath, 24 * 1024 * 1024)]);
  let approval;
  try {
    approval = JSON.parse(preview);
  } catch {
    throw new ImportApprovalError("Provide a JSON report created by import:preview.");
  }

  const pool = new Pool({ connectionString: process.env.DATABASE_URL, connectionTimeoutMillis: 8000 });
  try {
    const client = await pool.connect();
    try {
      console.log(JSON.stringify(await applyReviewedMatchImport(client, source, contents, approval), null, 2));
    } finally {
      client.release();
    }
  } catch (error) {
    if (error instanceof ImportApprovalError) throw error;
    if (error.code === "42P01") throw new ImportApprovalError("Apply the match import ledger migration before saving a preview.");
    if (error.code === "55P03" || error.code === "57014") throw new ImportApprovalError("The archive was busy. Retry with the same file and preview.");
    throw new ImportApprovalError("The database could not confirm the import. Retry with the same file and preview to retrieve the receipt or apply it once.");
  } finally {
    await pool.end();
  }
}

main().catch((error) => {
  console.error(error.message);
  process.exitCode = 1;
});
