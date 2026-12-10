import { cache } from "react";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { MatchList } from "@/app/components/match-list";
import { StandingsTable } from "@/app/components/standings-table";
import { competitionHref, seasonLabel } from "@/lib/competition-catalog";
import { getCompetition } from "@/lib/competitions";
import { competitionStandings } from "@/lib/standings";
import { seasonSnapshotDate } from "@/lib/season-snapshot";
import { gameDateLabel } from "@/lib/game-records";
import { siteUrl } from "@/lib/site-url";

const loadCompetition = cache((id: string) => /^\d{1,9}$/.test(id) ? getCompetition(Number(id)) : null);

export async function generateMetadata({ params }: PageProps<"/competitions/[id]">): Promise<Metadata> {
  const competition = await loadCompetition((await params).id);
  if (!competition) return {};
  const season = competition.season ? ` for the ${seasonLabel(competition.season)} season` : "";
  const title = competition.season ? `${competition.name} · ${seasonLabel(competition.season)}` : competition.name;
  const description = `Browse standings, recorded results, and fixtures for ${competition.name}${season} on FLRugby.`;
  const url = siteUrl(competitionHref(competition.id));
  return { title, description, alternates: { canonical: url }, openGraph: { title, description, url, siteName: "FLRugby" } };
}

export default async function CompetitionPage({ params, searchParams }: PageProps<"/competitions/[id]">) {
  const [{ id }, filters] = await Promise.all([params, searchParams]);
  const competition = await loadCompetition(id);
  if (!competition) notFound();

  const { games } = competition;
  const results = games.filter((game) => game.played);
  const fixtures = games.filter((game) => !game.played).sort((a, b) =>
    (a.date ?? "9999").localeCompare(b.date ?? "9999") || a.id - b.id,
  );
  const showFixtures = filters.view === "fixtures" || (filters.view !== "results" && !results.length);
  const visibleGames = showFixtures ? fixtures : results;
  const standings = competitionStandings(competition.id, games, competition.published?.roster);
  const href = competitionHref(competition.id);

  return (
    <main className="wrap hub-page">
      <Link className="back-link" href={`/competitions?season=${competition.season ?? "all"}`}><span aria-hidden="true">←</span> Competitions</Link>
      <header className="page-heading competition-heading">
        <p className="competition-kicker">{seasonLabel(competition.season)} <span aria-hidden="true">·</span> {competition.category}
          {competition.published?.draft && <> <span aria-hidden="true">·</span> Draft</>}
        </p>
        <h1>{competition.name}</h1>
        <a className="hub-link mobile-schedule-link" href="#competition-matches">Jump to results &amp; fixtures <span aria-hidden="true">↓</span></a>
      </header>

      <div className="competition-layout">
        <section className="competition-primary" aria-labelledby="standings-title">
          <h2 id="standings-title">Standings</h2>
          <StandingsTable table={standings} fixtures={fixtures.length} />
          {competition.published && <p className="standings-note">Standings as of {gameDateLabel(seasonSnapshotDate)}.</p>}
        </section>

        <section className="competition-schedule" id="competition-matches" aria-labelledby="fixtures-title">
          <h2 id="fixtures-title">Results &amp; fixtures</h2>
          <nav className="schedule-tabs" aria-label="Competition match view">
            <Link href={`${href}?view=results#competition-matches`} aria-current={!showFixtures ? "page" : undefined} scroll={false}>Results <span>{results.length}</span></Link>
            <Link href={`${href}?view=fixtures#competition-matches`} aria-current={showFixtures ? "page" : undefined} scroll={false}>Fixtures <span>{fixtures.length}</span></Link>
          </nav>
          {visibleGames.length > 0
            ? <MatchList rows={visibleGames.slice(0, 5)} currentCompetitionId={competition.id} />
            : <p className="message">{showFixtures ? "No unplayed fixtures are recorded." : "No results are recorded yet."}</p>}
          {visibleGames.length > 0 && (
            <Link className="hub-link schedule-all" href={`/matches?championship=${id}${showFixtures ? "&view=fixtures" : ""}`}>
              See all {showFixtures ? "fixtures" : "results"} <span aria-hidden="true">→</span>
            </Link>
          )}
        </section>
      </div>
    </main>
  );
}
