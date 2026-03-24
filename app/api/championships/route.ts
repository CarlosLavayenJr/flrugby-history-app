import { NextResponse } from "next/server";
import pool from "@/lib/db";

export async function GET() {
  const { rows } = await pool.query(
    "SELECT championship_id, title FROM championships ORDER BY championship_id ASC"
  );
  return NextResponse.json(rows);
}
