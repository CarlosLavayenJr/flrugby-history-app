import { teamAliases } from "@/lib/team-aliases";
import { teamClubs, teamProgramLabels, teamPrograms, type TeamProgram } from "@/lib/team-clubs";

export type Team = { slug: string; name: string; matches: number; aliases: string[]; programs: TeamProgram[]; city?: string; county?: string; assignedPrograms?: Partial<Record<string, TeamProgram>> };

export function normalizedTeamKey(name: string) {
  return name.replace(/[^A-Za-z0-9]+/g, "-").replace(/^-|-$/g, "").toLowerCase();
}

const identities = teamAliases.flatMap(({ name, aliases }) => {
  const slug = normalizedTeamKey(name);
  const keys = [...new Set([name, ...aliases].map(normalizedTeamKey))];
  return keys.map((key) => ({ key, slug, name, keys }));
});

export const teamIdentityByKey = new Map(identities.map((identity) => [identity.key, identity]));

export const clubsBySlug = new Map(teamClubs.map(({ slug, name, programs, defaultProgram }) => {
  const order = defaultProgram ? [defaultProgram, ...teamPrograms.filter((program) => program !== defaultProgram)] : teamPrograms;
  const programKeys = order.flatMap((program) => {
    const names = programs[program];
    if (!names) return [];

    const keys = names.flatMap((label) => {
      const key = normalizedTeamKey(label);
      return teamIdentityByKey.get(key)?.keys ?? [key];
    });
    return [[program, [...new Set(keys)]] as const];
  });
  return [slug, { slug, name, programs: new Map(programKeys) }];
}));

export const clubProgramByKey = new Map<string, { slug: string; name: string; program: TeamProgram }>();
for (const { slug, name, programs } of clubsBySlug.values()) {
  for (const [program, keys] of programs) {
    for (const key of keys) {
      if (clubProgramByKey.has(key)) throw new Error(`Team name ${key} belongs to multiple club programs`);
      clubProgramByKey.set(key, { slug, name, program });
    }
  }
}

export function archivedTeamName(names: string[]) {
  return [...names].sort((a, b) => a.length - b.length || a.localeCompare(b, "en-US"))[0];
}

export function isTeamName(name: string) {
  const key = normalizedTeamKey(name);
  return key !== "" && key !== "bye";
}

export function teamSlug(name: string) {
  const key = normalizedTeamKey(name);
  return teamIdentityByKey.get(key)?.slug ?? key;
}

export function teamHref(name: string) {
  const club = clubProgramByKey.get(normalizedTeamKey(name));
  return club ? teamProfileHref(club.slug, club.program) : teamProfileHref(teamSlug(name));
}

export function teamProfileHref(slug: string, program?: TeamProgram, page = 1) {
  const params = new URLSearchParams();
  const club = clubsBySlug.get(slug);
  if (program && club?.programs.has(program)) {
    const defaultProgram = club.programs.keys().next().value;
    if (program !== defaultProgram) params.set("program", program);
  }
  if (page > 1) params.set("page", String(page));
  const query = params.toString();
  return `/teams/${slug}${query ? `?${query}` : ""}`;
}

export function teamSearchProgram({ slug, assignedPrograms }: Team, query: string, program?: TeamProgram) {
  if (program) return program;
  const key = normalizedTeamKey(query);
  const assigned = assignedPrograms && Object.hasOwn(assignedPrograms, key) ? assignedPrograms[key] : undefined;
  if (assigned) return assigned;
  const membership = clubProgramByKey.get(key);
  return membership?.slug === slug ? membership.program : clubsBySlug.get(slug)?.programs.keys().next().value;
}

export function teamSearchHref(team: Team, query: string, program?: TeamProgram) {
  return teamProfileHref(team.slug, teamSearchProgram(team, query, program));
}

function searchText(value: string) {
  return normalizedTeamKey(value.normalize("NFD").replace(/\p{Diacritic}/gu, "")).replaceAll("-", " ");
}

export function filterTeams(teams: Team[], query: string, program?: TeamProgram) {
  const words = searchText(query).split(" ").filter(Boolean);

  return teams.filter(({ slug, name, aliases, programs, city, county }) => {
    if (program && !programs.includes(program)) return false;
    if (!words.length) return true;
    const countyLabel = county ? `${county} County` : undefined;
    const knownPrograms = clubsBySlug.get(slug)?.programs;
    const knownNames = knownPrograms ? [...knownPrograms.values()].flat() : [];
    const text = searchText([name, city, countyLabel, ...aliases, ...knownNames, ...programs.map((entry) => teamProgramLabels[entry])].join(" "));
    return words.every((word) => text.includes(word));
  });
}

export function matchCountLabel(count: number, scope?: "club") {
  return `${count.toLocaleString("en-US")} ${scope ? `${scope} ` : ""}${count === 1 ? "match" : "matches"}`;
}
