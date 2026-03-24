import { NextRequest, NextResponse } from "next/server";
import pool from "@/lib/db";

export async function GET(req: NextRequest) {
  const { searchParams } = new URL(req.url);

  const championship = searchParams.get("championship");
  const team        = searchParams.get("team")?.trim();
  const played      = searchParams.get("played");   // "true" | "false" | ""
  const dateFrom    = searchParams.get("dateFrom");
  const dateTo      = searchParams.get("dateTo");
  const page        = Math.max(1, parseInt(searchParams.get("page") ?? "1"));
  const limit       = 50;
  const offset      = (page - 1) * limit;

  // Build filter fragments manually (neon tagged template doesn't support
  // dynamic where clauses via interpolation, so we use parameterised raw query)
  const conditions: string[] = [];
  const params: unknown[]    = [];
  let p = 1;

  if (championship) {
    conditions.push(`g.championship_id = $${p++}`);
    params.push(parseInt(championship));
  }
  if (team) {
    conditions.push(`(g.home_team ILIKE $${p} OR g.away_team ILIKE $${p})`);
    params.push(`%${team}%`);
    p++;
  }
  if (played === "true")  { conditions.push(`g.played = true`);  }
  if (played === "false") { conditions.push(`g.played = false`); }
  if (dateFrom) { conditions.push(`g.date >= $${p++}`); params.push(dateFrom); }
  if (dateTo)   { conditions.push(`g.date <= $${p++}`); params.push(dateTo);   }

  const where = conditions.length ? `WHERE ${conditions.join(" AND ")}` : "";

  const { rows } = await pool.query(
    `SELECT
       g.id,
       g.championship_id,
       c.title AS championship,
       g.date,
       g.played,
       g.note,
       g.home_team,
       g.home_score,
       g.away_team,
       g.away_score,
       g.home_tries,
       g.home_competition_pts,
       g.home_bonus_pts,
       g.home_total_pts,
       g.away_tries,
       g.away_competition_pts,
       g.away_bonus_pts,
       g.away_total_pts
     FROM games g
     JOIN championships c USING (championship_id)
     ${where}
     ORDER BY g.date DESC NULLS LAST, g.id DESC
     LIMIT ${limit} OFFSET ${offset}`,
    params
  );

  const { rows: countRows } = await pool.query(
    `SELECT COUNT(*) AS count FROM games g ${where}`,
    params
  );
  const count = countRows[0].count;

  return NextResponse.json({ rows, total: parseInt(count as string), page, limit });
}
