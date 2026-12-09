import snapshot from "@/lib/florida-club-directory.json";
import type { TeamProgram } from "@/lib/team-clubs";
import { clubProgramByKey, clubsBySlug, normalizedTeamKey, teamSlug } from "@/lib/team-directory";

type FloridaClub = {
  id: number;
  name: string;
  city: string;
  county: string;
  founded?: number;
  website?: string;
  source: string;
  archiveKeys: string[];
};

const clubsById = new Map<number, FloridaClub>(snapshot.clubs.map((club) => [club.id, club]));
const sourceClubIdsByKey = new Map<string, Set<number>>();
for (const club of clubsById.values()) {
  for (const key of [normalizedTeamKey(club.name), ...club.archiveKeys]) {
    const candidates = sourceClubIdsByKey.get(key) ?? new Set<number>();
    candidates.add(club.id);
    sourceClubIdsByKey.set(key, candidates);
  }
}

// Manually checked labels that lack a link to a club in their competition pages.
const reviewedClubIds: Partial<Record<string, number>> = {
  "central-florida-claymores": 117,
};

// Florida teams with a separate source for their location or statewide affiliation.
const reviewedFloridaTeams = [
  "florida-youth-hpp-u16-boys", "florida-youth-hpp-u16b", "florida-youth-hpp-u19-boys",
  "florida-youth-hpp-u19-girls", "florida-youth-hpp-u19b", // FYRU High Performance Program.
  "florida-select-side", "north-florida-select-side-hs", "north-florida-select-side-u16s",
  "south-florida-select-side-hs", "south-florida-select-side-u16s", // 2012–13 Florida select sides.
  "jacksonville-axemen", // USA Rugby League club directory.
  "southtech-u19-girls", // RugbyFL 2023–24 Florida teams listing.
  "uwf", // University of West Florida sport clubs.
];

function directorySlug(key: string) {
  return clubProgramByKey.get(key)?.slug ?? teamSlug(key);
}

export const floridaDirectorySlugs = [...new Set([
  ...clubsBySlug.keys(),
  ...Array.from(sourceClubIdsByKey.keys(), directorySlug),
  ...Object.keys(reviewedClubIds),
  ...reviewedFloridaTeams,
])];

export function floridaClubInfo(slug: string, aliases: string[], program?: TeamProgram) {
  const reviewedId = reviewedClubIds[slug];
  if (reviewedId) return clubsById.get(reviewedId);

  const programs = clubsBySlug.get(slug)?.programs;
  const selectedProgram = program ?? programs?.keys().next().value;
  const programKeys = selectedProgram ? programs?.get(selectedProgram) : undefined;
  const keys = programKeys ?? [slug, ...aliases.map(normalizedTeamKey)];
  const candidates = new Set(keys.flatMap((key) => [...(sourceClubIdsByKey.get(key) ?? [])]));
  if (candidates.size !== 1) return undefined;
  const [clubId] = candidates;
  return clubsById.get(clubId);
}
