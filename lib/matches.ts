import { queryArchive, sameArchiveGameSql } from "@/lib/db";
import { gameColumns, hasMatchPage, type GameRecord } from "@/lib/game-records";
import { publishedMatch } from "@/lib/season-snapshot";
import snapshotDetails from "@/lib/seasons/2026-2027-match-details.json";

type MatchVenue = {
  name: string;
  streetAddress?: string;
  addressLocality?: string;
  addressRegion?: string;
  postalCode?: string;
  addressCountry?: string;
};

type RugbyStats = {
  conversions?: number;
  penaltyGoals?: number;
  dropGoals?: number;
  yellowCards?: number;
  redCards?: number;
};

export type MatchDetails = {
  kickoff?: string;
  venue?: MatchVenue;
  referee?: string;
  assistantReferees?: string[];
  videoUrl?: string;
  status?: "scheduled" | "postponed" | "cancelled" | "rescheduled";
  home?: RugbyStats;
  away?: RugbyStats;
};

const publishedDetails = Object.entries<MatchDetails>(snapshotDetails).map(([id, details]) => ({
  id: -Number(id),
  details,
  fixture: publishedMatch(-Number(id)),
}));

type MatchPageRecord = GameRecord & { details: MatchDetails };

export async function getMatch(id: number): Promise<MatchPageRecord | null> {
  const snapshot = id < 0 ? publishedMatch(id) : undefined;
  if (id < 0 && !snapshot) return null;

  const replacementFilter = snapshot ? `OR (g.id > 0 AND EXISTS (
    SELECT 1
    FROM jsonb_to_record($2::jsonb) AS snapshot(championship_id integer, date date, home_team text, away_team text)
    WHERE ${sameArchiveGameSql("snapshot")}
  ))` : "";
  const [result] = await queryArchive(
    `SELECT to_jsonb(match) AS record
     FROM (
       SELECT ${gameColumns}, to_jsonb(stored)->'match_details' AS details
       FROM games g
       JOIN championships c USING (championship_id)
       LEFT JOIN public.games stored ON stored.id = g.id
       WHERE g.id = $1 ${replacementFilter}
       ORDER BY (g.id = $1) DESC, g.played DESC NULLS LAST, g.id
       LIMIT 1
     ) match`,
    snapshot ? [id, JSON.stringify(snapshot)] : [id],
  ) as { record: GameRecord & { details: MatchDetails | null } }[];
  const game = result?.record;
  if (!game || !hasMatchPage(game)) return null;

  const seeded = publishedDetails.find(({ id, fixture }) => game.id === id || (
    game.id > 0 && fixture?.championship_id === game.championship_id
    && fixture.date === game.date
    && fixture.home_team.trim().toLowerCase() === game.home_team.trim().toLowerCase()
    && fixture.away_team.trim().toLowerCase() === game.away_team.trim().toLowerCase()
  ));
  return { ...game, details: { ...seeded?.details, ...game.details } };
}

export async function listMatchPageIds() {
  const games = await queryArchive(`
    SELECT g.id, g.home_team, g.away_team
    FROM games g
    JOIN championships c USING (championship_id)
    ORDER BY g.id
  `) as Pick<GameRecord, "id" | "home_team" | "away_team">[];
  return games.filter(hasMatchPage).map(({ id }) => id);
}
