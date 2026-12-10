import type { Metadata } from "next";
import Link from "next/link";
import { TeamDirectory } from "@/app/components/team-directory";
import { teamLogoAsset } from "@/app/components/team-logo";
import { listFloridaTeams } from "@/lib/teams";
import { siteUrl } from "@/lib/site-url";

export async function generateMetadata(): Promise<Metadata> {
  return {
    title: "Teams",
    description: "Find Florida rugby clubs by team name, city, or county, and explore their programs and match histories.",
    alternates: { canonical: siteUrl("/teams") },
  };
}

export default async function TeamsPage({ searchParams }: PageProps<"/teams">) {
  const [params, teams] = await Promise.all([searchParams, listFloridaTeams()]);
  const query = typeof params.q === "string" ? params.q : "";
  const reviewingCrests = params.crests === "missing";
  const displayedTeams = reviewingCrests
    ? teams.filter(({ slug }) => !teamLogoAsset(slug)).sort((a, b) => b.matches - a.matches)
    : teams;

  return (
    <main className="wrap team-page">
      {reviewingCrests && <Link className="back-link" href="/teams"><span aria-hidden="true">←</span> All teams</Link>}
      <TeamDirectory key={`${reviewingCrests}:${query}`} teams={displayedTeams} initialQuery={query} reviewingCrests={reviewingCrests} />
    </main>
  );
}
