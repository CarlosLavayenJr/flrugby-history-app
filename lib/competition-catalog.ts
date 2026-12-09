import { competitionMetadata } from "@/lib/competition-metadata";

export type Competition = {
  id: number;
  name: string;
  season: number | null;
  category: string;
  matches: number;
  played: number;
  hasTablePoints: boolean;
  draft: boolean;
};

export function competitionTags(id: number) {
  const [season, category] = competitionMetadata[id] ?? [null, "Uncategorized"];
  return { season, category };
}

export function seasonLabel(startYear: number | null) {
  return startYear ? `${startYear}–${startYear + 1}` : "Season unlisted";
}

export function competitionHref(id: number) {
  return `/competitions/${id}`;
}
