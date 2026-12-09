import type { MetadataRoute } from "next";
import { matchHref } from "@/lib/game-records";
import { listMatchPageIds } from "@/lib/matches";
import { siteUrl } from "@/lib/site-url";

export const dynamic = "force-dynamic";

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const ids = await listMatchPageIds();
  const paths = ["/", "/teams", "/competitions", "/matches", ...ids.map(matchHref)];
  return paths.map((path) => ({ url: siteUrl(path) }));
}
