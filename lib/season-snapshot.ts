import data from "./seasons/2026-2027.json";

export type SeasonRosterTeam = { name: string; pool?: string };

const competitions = new Map(data.competitions.map((competition) => [competition.id, competition]));
const snapshotGames = new Map(data.games.map((game) => [-game.id, game]));

export function publishedCompetition(id: number) {
  return competitions.get(id);
}

export function publishedMatch(id: number) {
  return snapshotGames.get(id);
}

export const seasonSnapshot = JSON.stringify({
  competitions: data.competitions.map(({ id, title }) => ({ championship_id: id, title })),
  games: data.games.map((game) => ({ ...game, id: -game.id })),
});

export const seasonSnapshotDate = data.checkedOn;
