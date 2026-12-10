import type { Metadata } from "next";
import { CompetitionDirectory } from "@/app/components/competition-directory";
import { listCompetitions } from "@/lib/competitions";
import { siteUrl } from "@/lib/site-url";

export async function generateMetadata(): Promise<Metadata> {
  return {
    title: "Competitions",
    description: "Explore Florida rugby competitions by season, with division standings, match results, and schedules.",
    alternates: { canonical: siteUrl("/competitions") },
  };
}

export default async function CompetitionsPage({ searchParams }: PageProps<"/competitions">) {
  const [{ season }, competitions] = await Promise.all([searchParams, listCompetitions()]);
  const selected = season === "all" ? "" : competitions.some((competition) => String(competition.season) === season)
    ? String(season)
    : String(competitions[0]?.season ?? "");

  return (
    <main className="wrap hub-page">
      <header className="page-heading">
        <h1>Competitions</h1>
        <p>Explore standings, results and fixtures by season.</p>
      </header>
      <CompetitionDirectory key={selected} competitions={competitions} initialSeason={selected} />
    </main>
  );
}
