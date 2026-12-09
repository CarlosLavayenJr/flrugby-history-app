import { queryArchive } from "@/lib/db";
import { competitionTags, type Competition } from "@/lib/competition-catalog";
import { gameColumns, type GameRecord } from "@/lib/game-records";
import { publishedCompetition } from "@/lib/season-snapshot";

export async function listCompetitions(): Promise<Competition[]> {
  const rows = await queryArchive(`
    SELECT c.championship_id, c.title, COUNT(g.id) AS matches,
      COUNT(g.id) FILTER (WHERE g.played) AS played,
      COALESCE(BOOL_OR(g.played AND (g.home_total_pts <> 0 OR g.away_total_pts <> 0)), FALSE) AS has_table_points
    FROM championships c
    LEFT JOIN games g USING (championship_id)
    GROUP BY c.championship_id, c.title
    ORDER BY c.championship_id DESC
  `);
  return rows
    .map(({ championship_id, title, matches, played, has_table_points }) => ({
      id: championship_id,
      name: title,
      ...competitionTags(championship_id),
      matches: Number(matches),
      played: Number(played),
      hasTablePoints: has_table_points,
      draft: publishedCompetition(championship_id)?.draft ?? false,
    }))
    .sort((a, b) => (b.season ?? 0) - (a.season ?? 0) || a.name.localeCompare(b.name, "en-US"));
}

export async function getCompetitions(ids: number[]) {
  const rows = await queryArchive(
    `SELECT c.championship_id, c.title,
       COALESCE((SELECT json_agg(games ORDER BY games.date DESC NULLS LAST, games.id DESC) FROM (
         SELECT ${gameColumns} FROM games g
         WHERE g.championship_id = c.championship_id
       ) games), '[]'::json) AS games
     FROM championships c
     WHERE c.championship_id = ANY($1::integer[])`,
    [ids],
  );
  return rows.map(({ championship_id, title, games }) => ({
    id: championship_id as number,
    name: title as string,
    ...competitionTags(championship_id),
    games: games as GameRecord[],
    published: publishedCompetition(championship_id),
  }));
}

export async function getCompetition(id: number) {
  const [competition] = await getCompetitions([id]);
  return competition ?? null;
}

export async function resultHighlights(view: "results" | "fixtures"): Promise<GameRecord[]> {
  const fixtures = view === "fixtures";
  const order = fixtures ? "ASC" : "DESC";
  const limit = fixtures ? 3 : 6;
  const filter = fixtures
    ? "NOT g.played AND g.date >= (CURRENT_TIMESTAMP AT TIME ZONE 'America/New_York')::date"
    : "g.played AND g.date IS NOT NULL AND g.home_score IS NOT NULL AND g.away_score IS NOT NULL";
  const [result] = await queryArchive(
    `SELECT COALESCE(json_agg(recent ORDER BY recent.date ${order}, recent.id ${order}), '[]'::json) AS games
     FROM (
       SELECT ${gameColumns} FROM games g
       JOIN championships c USING (championship_id)
       WHERE ${filter}
       ORDER BY g.date ${order}, g.id ${order} LIMIT ${limit}
     ) recent`,
  );
  return result.games;
}
