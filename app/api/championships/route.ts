import { NextResponse } from "next/server";
import { competitionTags } from "@/lib/competition-catalog";
import { queryArchive } from "@/lib/db";

export async function GET() {
  const rows = await queryArchive(`
    SELECT championship_id, title
    FROM championships
    ORDER BY championship_id ASC
  `);
  return NextResponse.json(rows.map((row) => ({ ...row, ...competitionTags(row.championship_id) })));
}
