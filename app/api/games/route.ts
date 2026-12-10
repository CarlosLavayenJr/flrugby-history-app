import { NextRequest, NextResponse } from "next/server";
import { queryArchive } from "@/lib/db";
import { gameColumns } from "@/lib/game-records";
import { clubsBySlug, normalizedTeamKey, teamIdentityByKey } from "@/lib/team-directory";
import { teamKeySql } from "@/lib/teams";

const LIMIT = 50;

function validDate(value: string) {
  const timestamp = Date.parse(value);
  return /^\d{4}-\d{2}-\d{2}$/.test(value) &&
    value.slice(0, 4) !== "0000" &&
    Number.isFinite(timestamp) &&
    new Date(timestamp).toISOString().slice(0, 10) === value;
}

function validInteger(value: string) {
  return /^\d+$/.test(value) && Number(value) > 0 && Number(value) <= 2147483647;
}

export async function GET(request: NextRequest) {
  const filters = request.nextUrl.searchParams;
  const championship = filters.get("championship");
  const team = filters.get("team")?.trim();
  const played = filters.get("played");
  const dateFrom = filters.get("dateFrom");
  const dateTo = filters.get("dateTo");
  const pageInput = filters.get("page") ?? "1";
  const order = filters.get("order") === "asc" ? "ASC" : "DESC";

  if (
    !validInteger(pageInput) ||
    (championship && !validInteger(championship)) ||
    (played && played !== "true" && played !== "false") ||
    (dateFrom && !validDate(dateFrom)) ||
    (dateTo && !validDate(dateTo)) ||
    (dateFrom && dateTo && dateFrom > dateTo)
  ) {
    return NextResponse.json({ error: "Invalid match filters or page number." }, { status: 400 });
  }

  const page = Number(pageInput);
  const conditions: string[] = [];
  const parameters: unknown[] = [];

  function bind(value: unknown) {
    parameters.push(value);
    return `$${parameters.length}`;
  }

  if (championship) conditions.push(`g.championship_id = ${bind(Number(championship))}`);
  if (team) {
    const pattern = bind(`%${team}%`);
    const names = [`g.home_team ILIKE ${pattern}`, `g.away_team ILIKE ${pattern}`];
    const key = normalizedTeamKey(team);
    if (key) {
      const club = clubsBySlug.get(key) ?? [...clubsBySlug.values()].find(({ name }) => normalizedTeamKey(name) === key);
      const keys = bind(club ? [...club.programs.values()].flat() : teamIdentityByKey.get(key)?.keys ?? [key]);
      names.push(`${teamKeySql("g.home_team")} = ANY(${keys}::text[])`, `${teamKeySql("g.away_team")} = ANY(${keys}::text[])`);
    }
    conditions.push(`(${names.join(" OR ")})`);
  }
  if (played) conditions.push(`g.played = ${bind(played === "true")}`);
  if (dateFrom) conditions.push(`g.date >= ${bind(dateFrom)}::date`);
  if (dateTo) conditions.push(`g.date < ${bind(dateTo)}::date + 1`);

  const where = conditions.length ? `WHERE ${conditions.join(" AND ")}` : "";
  const from = `FROM games g JOIN championships c USING (championship_id) ${where}`;
  const offset = bind((page - 1) * LIMIT);
  // Team filters do text matching and normalize both team names. Reuse the
  // filtered rows for the count and page when that work is needed.
  const filtered = team ? `WITH filtered_games AS MATERIALIZED (SELECT ${gameColumns} ${from})` : "";
  const countFrom = team ? "FROM filtered_games" : from;
  const pageFrom = team ? "SELECT g.* FROM filtered_games g" : `SELECT ${gameColumns} ${from}`;
  const [result] = await queryArchive(
    `${filtered}
     SELECT
       (SELECT COUNT(*) ${countFrom}) AS total,
       COALESCE(json_agg(matches ORDER BY matches.date ${order} NULLS LAST, matches.id ${order}), '[]') AS rows
     FROM (
       ${pageFrom}
       ORDER BY g.date ${order} NULLS LAST, g.id ${order}
       LIMIT ${LIMIT} OFFSET ${offset}
     ) matches`,
    parameters,
  );

  return NextResponse.json({ rows: result.rows, total: Number(result.total), page, limit: LIMIT });
}
