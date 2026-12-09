import type { GameRecord } from "@/lib/game-records";
import { competitionPools } from "@/lib/competition-pools";
import type { SeasonRosterTeam } from "@/lib/season-snapshot";
import { archivedTeamName, isTeamName, teamIdentityByKey, teamSlug } from "@/lib/team-directory";

type Standing = {
  slug: string;
  name: string;
  pool: string | null;
  rank: number | null;
  hasMatch: boolean;
  played: number;
  wins: number;
  losses: number;
  draws: number;
  for: number;
  against: number;
  bonus: number;
  points: number;
};

const knockoutNote = /\b(?:(?:semi|quarter)[\s-]*finals?|play[\s-]*offs?|grand final|championship final|third[\s-]+place)\b|^\s*final(?: match)?\s*[.!]?\s*$/i;
const noPointsNote = /\bno (?:league |competition |table )?points (?:accrued|awarded|counted)\b/i;

export function competitionStandings(competitionId: number, games: GameRecord[], roster: SeasonRosterTeam[] = []) {
  const entries = new Map<string, { row: Standing; labels: Set<string> }>();
  const pools = new Map(
    Object.entries(competitionPools[competitionId] ?? {}).flatMap(([pool, names]) =>
      names.map((name) => [teamSlug(name), pool] as const),
    ),
  );
  for (const { name, pool } of roster) {
    if (pool) pools.set(teamSlug(name), pool);
  }
  const showsPools = pools.size > 0;
  let counted = 0;

  function register(name: string, hasMatch: boolean) {
    if (!name || !isTeamName(name)) return;
    const slug = teamSlug(name);
    const existing = entries.get(slug);
    if (existing) {
      existing.labels.add(name);
      if (hasMatch) existing.row.hasMatch = true;
      return existing.row;
    }
    const row: Standing = {
      slug, name, pool: pools.get(slug) ?? null, rank: null, hasMatch,
      played: 0, wins: 0, losses: 0, draws: 0, for: 0, against: 0, bonus: 0, points: 0,
    };
    entries.set(slug, { row, labels: new Set([name]) });
    return row;
  }

  function apply(row: Standing, scored: number, conceded: number, bonus: number, points: number) {
    row.played++;
    row.wins += Number(scored > conceded);
    row.losses += Number(scored < conceded);
    row.draws += Number(scored === conceded);
    row.for += scored;
    row.against += conceded;
    row.bonus += bonus;
    row.points += points;
  }

  for (const team of roster) register(team.name, false);

  for (const game of games) {
    const home = register(game.home_team, true);
    const away = register(game.away_team, true);
    const note = game.note ?? "";
    if (!home || !away || home === away || !game.played ||
        game.home_score === null || game.away_score === null ||
        game.home_total_pts === null || game.away_total_pts === null ||
        (game.home_total_pts === 0 && game.away_total_pts === 0) ||
        knockoutNote.test(note) || noPointsNote.test(note)) continue;
    apply(home, game.home_score, game.away_score, game.home_bonus_pts ?? 0, game.home_total_pts);
    apply(away, game.away_score, game.home_score, game.away_bonus_pts ?? 0, game.away_total_pts);
    counted++;
  }

  const rows = Array.from(entries.values(), ({ row, labels }) => ({
    ...row,
    name: teamIdentityByKey.get(row.slug)?.name ?? archivedTeamName([...labels]),
  }));
  const difference = (row: Standing) => row.for - row.against;
  rows.sort((a, b) =>
    (a.pool ?? "\uffff").localeCompare(b.pool ?? "\uffff", "en-US") ||
    Number(b.played > 0) - Number(a.played > 0) ||
    b.points - a.points || difference(b) - difference(a) || a.name.localeCompare(b.name, "en-US"),
  );

  let pool: string | null | undefined;
  let position = 0;
  let previous: Standing | undefined;
  for (const row of rows) {
    if (row.pool !== pool) {
      pool = row.pool;
      position = 0;
      previous = undefined;
    }
    if (!row.played || (showsPools && !row.pool)) continue;
    position++;
    row.rank = previous && previous.points === row.points && difference(previous) === difference(row)
      ? previous.rank
      : position;
    previous = row;
  }

  return { rows, counted, showsPools };
}
