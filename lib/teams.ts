import { queryArchive } from "@/lib/db";
import { readClubDisplayNames } from "@/lib/club-display-names";
import { competitionMetadata } from "@/lib/competition-metadata";
import { floridaClubInfo, floridaDirectorySlugs } from "@/lib/florida-clubs";
import { gameColumns, type GameRecord } from "@/lib/game-records";
import { teamPrograms, type TeamProgram } from "@/lib/team-clubs";
import { archivedTeamName, clubProgramByKey, clubsBySlug, teamIdentityByKey, type Team } from "@/lib/team-directory";

export const TEAM_PAGE_SIZE = 25;

// Match the TypeScript normalizedTeamKey so raw match links and SQL use the same identity.
export function teamKeySql(column: "g.home_team" | "g.away_team" | "side.name") {
  return `LOWER(BTRIM(REGEXP_REPLACE(${column}, '[^A-Za-z0-9]+', '-', 'g'), '-'))`;
}

const aliasesForQuery = JSON.stringify(
  [...teamIdentityByKey.values()].filter(({ key }) => !clubProgramByKey.has(key)).map(({ key, slug, name }) => ({ key, slug, name }))
    .concat(Array.from(clubProgramByKey, ([key, membership]) => ({ key, ...membership }))),
);

const competitionProgramsForQuery = JSON.stringify(Object.entries(competitionMetadata).flatMap(([id, entry]) => {
  const category = entry?.[1] ?? "";
  if (/\b(youth|hs|u\d+ boys|u\d+ girls)\b/i.test(category)) return [{ id: Number(id), program: "youth" }];
  if (/\bmen\b/i.test(category) || category === "Major League Rugby") return [{ id: Number(id), program: "men" }];
  if (/\bwomen\b/i.test(category)) return [{ id: Number(id), program: "women" }];
  return [];
}));

export async function listFloridaTeams(): Promise<Team[]> {
  const archiveTeams = queryArchive(
    `WITH archive_sides AS (
       SELECT g.id, g.championship_id, g.played, side.name, ${teamKeySql("side.name")} AS key
       FROM games g
       JOIN championships USING (championship_id)
       CROSS JOIN LATERAL (VALUES (g.home_team), (g.away_team)) AS side(name)
     )
     SELECT
       COALESCE(alias.slug, side.key) AS slug,
       MAX(alias.name) AS canonical_name,
       COUNT(DISTINCT side.id) FILTER (WHERE side.played) AS matches,
       ARRAY_AGG(DISTINCT side.name ORDER BY side.name) AS aliases,
       ARRAY_AGG(DISTINCT COALESCE(alias.program, competition.program)) AS programs
     FROM archive_sides side
     LEFT JOIN jsonb_to_recordset($1::jsonb) AS alias(key text, slug text, name text, program text) USING (key)
     LEFT JOIN jsonb_to_recordset($2::jsonb) AS competition(id integer, program text) ON competition.id = side.championship_id
     WHERE COALESCE(alias.slug, side.key) = ANY($3::text[])
     GROUP BY COALESCE(alias.slug, side.key)`,
    [aliasesForQuery, competitionProgramsForQuery, floridaDirectorySlugs],
  );
  const [rows, displayNames] = await Promise.all([archiveTeams, readClubDisplayNames()]);
  const teams: Team[] = rows.map(({ slug, canonical_name, matches, aliases, programs }) => {
    const info = floridaClubInfo(slug, aliases);
    const recordedPrograms = teamPrograms.filter((program) => clubsBySlug.get(slug)?.programs.has(program) || programs.includes(program));
    return {
      slug,
      name: displayNames?.get(slug)?.display_name ?? canonical_name ?? archivedTeamName(aliases),
      matches: Number(matches),
      aliases,
      programs: recordedPrograms.length ? recordedPrograms : ["youth" as const],
      city: info?.city,
      county: info?.county,
    };
  });

  const recordedSlugs = new Set(teams.map(({ slug }) => slug));
  for (const { slug, name, programs } of clubsBySlug.values()) {
    if (recordedSlugs.has(slug)) continue;
    const info = floridaClubInfo(slug, []);
    teams.push({ slug, name: displayNames?.get(slug)?.display_name ?? name, programs: [...programs.keys()], aliases: [], matches: 0, city: info?.city, county: info?.county });
  }

  return teams.sort((a, b) => a.name.localeCompare(b.name, "en-US"));
}

type TeamProfile = {
  name: string;
  aliases: string[];
  matches: GameRecord[];
  total: number;
  wins: number;
  losses: number;
  draws: number;
};

export async function getTeamProfile(slug: string, page: number, program?: TeamProgram): Promise<TeamProfile | null> {
  const club = clubsBySlug.get(slug);
  const identity = teamIdentityByKey.get(slug);
  const clubKeys = program ? club?.programs.get(program) : club?.programs.values().next().value;
  const keys = clubKeys ?? identity?.keys ?? [slug];
  const archiveProfile = queryArchive(
    `WITH team_games AS (
       SELECT ${gameColumns}, team.home, team.away
       FROM games g
       JOIN championships c USING (championship_id)
       CROSS JOIN LATERAL (
         SELECT ${teamKeySql("g.home_team")} = ANY($1::text[]) AS home,
                ${teamKeySql("g.away_team")} = ANY($1::text[]) AS away
       ) AS team
       WHERE team.home OR team.away
     ), played_games AS (
       SELECT * FROM team_games WHERE played
     ), scored AS (
       SELECT
         CASE WHEN home THEN home_score ELSE away_score END AS points_for,
         CASE WHEN home THEN away_score ELSE home_score END AS points_against
       FROM played_games
       WHERE NOT (home IS TRUE AND away IS TRUE) AND home_score IS NOT NULL AND away_score IS NOT NULL
     ), names AS (
       SELECT DISTINCT side.name
       FROM team_games
       CROSS JOIN LATERAL (VALUES (home_team, home), (away_team, away)) AS side(name, matches_team)
       WHERE side.matches_team
     ), recent AS (
       SELECT *
       FROM played_games
       ORDER BY date DESC NULLS LAST, id DESC
       LIMIT $2 OFFSET $3
     )
     SELECT
       (SELECT COUNT(*) FROM played_games) AS total,
       (SELECT ARRAY_AGG(name ORDER BY name) FROM names) AS aliases,
       COUNT(*) FILTER (WHERE points_for > points_against) AS wins,
       COUNT(*) FILTER (WHERE points_for < points_against) AS losses,
       COUNT(*) FILTER (WHERE points_for = points_against) AS draws,
       (SELECT COALESCE(json_agg(recent ORDER BY date DESC NULLS LAST, id DESC), '[]') FROM recent) AS matches
     FROM scored`,
    [keys, TEAM_PAGE_SIZE, (page - 1) * TEAM_PAGE_SIZE],
  );
  const [[profile], displayNames] = await Promise.all([archiveProfile, readClubDisplayNames(slug)]);

  const total = Number(profile.total);
  if (!profile.aliases?.length && !club) return null;

  return {
    name: displayNames?.get(slug)?.display_name ?? club?.name ?? identity?.name ?? archivedTeamName(profile.aliases),
    aliases: profile.aliases ?? [],
    matches: profile.matches,
    total,
    wins: Number(profile.wins),
    losses: Number(profile.losses),
    draws: Number(profile.draws),
  };
}
