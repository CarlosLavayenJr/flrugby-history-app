import type { MetadataRoute } from "next";
import { competitionHref } from "@/lib/competition-catalog";
import { listCompetitions } from "@/lib/competitions";
import { matchHref } from "@/lib/game-records";
import { listMatchPageIds } from "@/lib/matches";
import { siteUrl } from "@/lib/site-url";
import { teamProfileHref } from "@/lib/team-directory";
import { listFloridaTeams } from "@/lib/teams";

export const dynamic = "force-dynamic";

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const [teams, competitions, matchIds] = await Promise.all([
    listFloridaTeams(),
    listCompetitions(),
    listMatchPageIds(),
  ]);
  const paths = [
    "/", "/teams", "/competitions", "/matches",
    ...teams.map(({ slug }) => teamProfileHref(slug)),
    ...competitions.filter(({ matches }) => matches > 0).map(({ id }) => competitionHref(id)),
    ...matchIds.map(matchHref),
  ];
  return paths.map((path) => ({ url: siteUrl(path) }));
}
