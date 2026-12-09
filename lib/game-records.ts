import { isTeamName } from "@/lib/team-directory";

const dateFormat = new Intl.DateTimeFormat("en-US", { dateStyle: "medium", timeZone: "UTC" });

export function gameDateLabel(date: string) {
  return dateFormat.format(new Date(date));
}

export function matchHref(id: number) {
  return `/matches/${id}`;
}

export function matchTitle(game: Pick<GameRecord, "home_team" | "away_team">) {
  return `${game.home_team} vs ${game.away_team}`;
}

export function hasMatchPage(game: Pick<GameRecord, "home_team" | "away_team">) {
  return isTeamName(game.home_team ?? "") && isTeamName(game.away_team ?? "");
}

export function finalScore(game: GameRecord): [number, number] | null {
  return game.played && game.home_score != null && game.away_score != null
    ? [game.home_score, game.away_score]
    : null;
}

export type GameRecord = {
  id: number;
  championship: string;
  championship_id: number;
  date: string | null;
  played: boolean;
  note: string | null;
  home_team: string;
  home_score: number | null;
  away_team: string;
  away_score: number | null;
  home_tries: number | null;
  home_competition_pts: number | null;
  home_bonus_pts: number | null;
  home_total_pts: number | null;
  away_tries: number | null;
  away_competition_pts: number | null;
  away_bonus_pts: number | null;
  away_total_pts: number | null;
};

export const gameColumns = `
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
`;
