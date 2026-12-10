import { neon } from "@neondatabase/serverless";
import { hasMatchPage } from "@/lib/game-records";

type ScoreMatch = {
  id: number;
  home_team: string;
  away_team: string;
  home_score: number | null;
  away_score: number | null;
  date: string | null;
  championship: string | null;
};
type EditableMatch = ScoreMatch & { revision: string; championship_id: number | null };
type ScoreChange = {
  id: number;
  previous_home_score: number | null;
  previous_away_score: number | null;
  home_score: number;
  away_score: number;
  changed_by: string;
  reason: string;
  changed_at: string;
};

export function matchIdInput(value: unknown) {
  if (typeof value !== "string") return null;
  const path = value.trim().replace(/^https:\/\/(?:www\.)?flrugby\.com(?=\/matches\/)/i, "");
  const id = /^(?:\/matches\/)?([1-9]\d{0,9})\/?$/.exec(path)?.[1];
  if (!id || Number(id) > 2147483647) return null;
  return Number(id);
}

export async function findPlayedMatches(term: string) {
  const sql = neon(process.env.DATABASE_URL!);
  const rows = await sql`
    SELECT g.id, g.home_team, g.away_team, g.home_score, g.away_score, g.date::text, c.title AS championship
    FROM public.games g JOIN public.championships c USING (championship_id)
    WHERE g.played IS TRUE AND (
      ${term} = '' OR strpos(lower(g.home_team), lower(${term})) > 0
      OR strpos(lower(g.away_team), lower(${term})) > 0
    )
    ORDER BY g.date DESC NULLS LAST, g.id DESC LIMIT 30
  ` as ScoreMatch[];
  return rows.filter(hasMatchPage);
}

export async function readEditableScoreMatch(id: number) {
  const sql = neon(process.env.DATABASE_URL!);
  const [match] = await sql`
    SELECT g.id, g.championship_id, g.home_team, g.away_team, g.home_score, g.away_score, g.date::text,
      c.title AS championship, g.xmin::text AS revision
    FROM public.games g JOIN public.championships c USING (championship_id)
    WHERE g.id = ${id} AND g.played IS TRUE
  ` as EditableMatch[];
  return match && hasMatchPage(match) ? match : null;
}

export async function scoreCorrectionsAvailable() {
  const sql = neon(process.env.DATABASE_URL!);
  const [result] = await sql`SELECT to_regclass('public.match_score_changes') IS NOT NULL AS ready`;
  return result.ready === true;
}

export async function listScoreChanges(id: number) {
  const sql = neon(process.env.DATABASE_URL!);
  const changes = await sql`
    SELECT id, previous_home_score, previous_away_score, home_score, away_score, changed_by, reason,
      to_jsonb(changed_at) AS changed_at
    FROM public.match_score_changes WHERE game_id = ${id}
    ORDER BY id DESC LIMIT 20
  `;
  return changes as ScoreChange[];
}

export async function saveScoreCorrection({ id, revision, scores, account, reason }: {
  id: number; revision: string; scores: [number, number]; account: string; reason: string;
}) {
  const sql = neon(process.env.DATABASE_URL!);
  const [home, away] = scores;
  const [result] = await sql`
    WITH before AS MATERIALIZED (
      SELECT id, home_score, away_score FROM public.games
      WHERE id = ${id} AND played IS TRUE AND xmin::text = ${revision}
      FOR UPDATE
    ), changed AS (
      UPDATE public.games AS game
      SET home_score = ${home}, away_score = ${away}
      FROM before WHERE game.id = before.id AND
        (before.home_score IS DISTINCT FROM ${home}::integer OR before.away_score IS DISTINCT FROM ${away}::integer)
      RETURNING game.id, game.home_score, game.away_score
    ), logged AS (
      INSERT INTO public.match_score_changes
        (game_id, previous_home_score, previous_away_score, home_score, away_score, changed_by, reason)
      SELECT changed.id, before.home_score, before.away_score, changed.home_score, changed.away_score, ${account}, ${reason}
      FROM changed JOIN before USING (id)
      RETURNING id
    )
    SELECT CASE WHEN EXISTS (SELECT 1 FROM logged) THEN 'saved'
      WHEN EXISTS (SELECT 1 FROM before) THEN 'unchanged'
      ELSE 'conflict' END AS status
  `;
  return result.status as "saved" | "unchanged" | "conflict";
}
