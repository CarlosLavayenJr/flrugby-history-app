import { neon } from "@neondatabase/serverless";
import { seasonSnapshot } from "@/lib/season-snapshot";

const gameFields = {
  id: "integer",
  championship_id: "integer",
  date: "date",
  played: "boolean",
  note: "text",
  home_team: "text",
  home_score: "integer",
  home_tries: "integer",
  home_competition_pts: "integer",
  home_bonus_pts: "integer",
  home_total_pts: "integer",
  away_team: "text",
  away_score: "integer",
  away_tries: "integer",
  away_competition_pts: "integer",
  away_bonus_pts: "integer",
  away_total_pts: "integer",
};
const gameColumns = Object.keys(gameFields).join(", ");
const snapshotColumns = Object.entries(gameFields).map(([name, type]) => `${name} ${type}`).join(", ");

export function sameArchiveGameSql(snapshot: "incoming" | "snapshot") {
  return `g.championship_id = ${snapshot}.championship_id
    AND g.date IS NOT DISTINCT FROM ${snapshot}.date
    AND LOWER(BTRIM(g.home_team)) = LOWER(BTRIM(${snapshot}.home_team))
    AND LOWER(BTRIM(g.away_team)) = LOWER(BTRIM(${snapshot}.away_team))`;
}

export function queryArchive(query: string, parameters: unknown[] = []) {
  const sql = neon(process.env.DATABASE_URL!);
  const snapshot = `$${parameters.length + 1}::jsonb`;
  const statement = query.trimStart().replace(/^WITH\s+/i, ", ");
  return sql.query(
    `WITH championships AS (
       SELECT championship_id, title FROM public.championships
       UNION ALL
       SELECT incoming.championship_id, incoming.title
       FROM jsonb_to_recordset(${snapshot}->'competitions') AS incoming(championship_id integer, title text)
       WHERE NOT EXISTS (
         SELECT 1 FROM public.championships c WHERE c.championship_id = incoming.championship_id
       )
     ), games AS (
       SELECT ${gameColumns} FROM public.games
       UNION ALL
       SELECT ${gameColumns}
       FROM jsonb_to_recordset(${snapshot}->'games') AS incoming(${snapshotColumns})
       WHERE NOT EXISTS (
         SELECT 1 FROM public.games g
         WHERE ${sameArchiveGameSql("incoming")}
       )
     )
     ${statement}`,
    [...parameters, seasonSnapshot],
  );
}
