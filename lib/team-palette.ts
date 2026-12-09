import type { CSSProperties } from "react";
import type { TeamProgram } from "@/lib/team-clubs";
import { clubProgramByKey, normalizedTeamKey, teamSlug } from "@/lib/team-directory";
import teamColors from "@/lib/team-colors.json";

type Colors = { main: string; secondary: string };
type ClubColors = Colors & { aliases?: string[]; programs?: Partial<Record<TeamProgram, Colors>> };

const neutral: Colors = { main: "#334155", secondary: "#CBD5E1" };
const palettes = new Map<string, ClubColors>();
for (const [slug, colors] of Object.entries<ClubColors>(teamColors.teams)) {
  palettes.set(slug, colors);
  for (const alias of colors.aliases ?? []) palettes.set(alias, colors);
}

export function clubPaletteStyle(slug: string, program?: TeamProgram): CSSProperties & {
  "--club-primary": string;
  "--club-secondary": string;
} {
  const club = palettes.get(slug);
  const colors = (program && club?.programs?.[program]) || club || neutral;
  return { "--club-primary": colors.main, "--club-secondary": colors.secondary };
}

export function teamPaletteStyle(name: string) {
  const membership = clubProgramByKey.get(normalizedTeamKey(name));
  return clubPaletteStyle(membership?.slug ?? teamSlug(name), membership?.program);
}
