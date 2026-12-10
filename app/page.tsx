import { Suspense } from "react";
import type { Metadata } from "next";
import Link from "next/link";
import { TeamLabel } from "@/app/components/team-logo";
import { HomeStandings } from "@/app/components/home-standings";
import { MatchScoreLink } from "@/app/components/match-score-link";
import { resultHighlights } from "@/lib/competitions";
import { gameDateLabel } from "@/lib/game-records";
import { siteUrl } from "@/lib/site-url";

export const dynamic = "force-dynamic";

export async function generateMetadata(): Promise<Metadata> {
  return { alternates: { canonical: siteUrl("/") } };
}

async function MatchHighlights({ view }: { view: "results" | "fixtures" }) {
  const rows = await resultHighlights(view).catch(() => null);
  if (!rows) return <p className="message">Match records are temporarily unavailable.</p>;
  if (!rows.length) return <p className="message">No {view === "fixtures" ? "upcoming fixtures" : "results"} are recorded.</p>;

  return (
    <ul className="hub-results-list">
      {rows.map((match) => (
        <li key={match.id} className="match-card">
          <span className="hub-result-meta">
            <span>{match.championship}</span>
            {match.date && <time dateTime={match.date.slice(0, 10)}>{gameDateLabel(match.date)}</time>}
          </span>
          <span className="hub-result-scoreline">
            <TeamLabel linked accented name={match.home_team} size={56} />
            <MatchScoreLink game={match} fallback="vs" />
            <TeamLabel linked accented name={match.away_team} size={56} />
          </span>
        </li>
      ))}
    </ul>
  );
}

export default async function Home({ searchParams }: PageProps<"/">) {
  const { season } = await searchParams;
  const requestedSeason = typeof season === "string" && /^20\d{2}$/.test(season) ? Number(season) : undefined;

  return (
    <main className="wrap hub-page">
      <section className="hub-intro" aria-labelledby="home-title">
        <div className="hub-intro-copy">
          <h1 id="home-title">FLRugby</h1>
          <p>Your home for Florida rugby results, upcoming fixtures, and standings from past and current seasons.</p>
          <div className="hub-actions">
            <Link className="primary" href="/competitions">Explore competitions <span aria-hidden="true">→</span></Link>
            <Link className="secondary" href="/teams">Find a team</Link>
          </div>
        </div>
        <section className="hub-intro-fixtures" id="fixtures" aria-labelledby="upcoming-title">
          <div className="hub-section-heading">
            <h2 id="upcoming-title">Upcoming fixtures</h2>
            <Link className="hub-link" href="/matches?view=fixtures&upcoming=true">Full schedule <span aria-hidden="true">→</span></Link>
          </div>
          <Suspense fallback={<p className="message" role="status">Loading fixtures…</p>}><MatchHighlights view="fixtures" /></Suspense>
        </section>
      </section>

      <section className="hub-standings" id="championships" aria-labelledby="home-standings-title">
        <div className="hub-section-heading">
          <h2 id="home-standings-title">Division standings</h2>
          <Link className="hub-link" href="/competitions">All competitions <span aria-hidden="true">→</span></Link>
        </div>
        <Suspense fallback={<p className="message" role="status">Loading standings…</p>}><HomeStandings requestedSeason={requestedSeason} /></Suspense>
      </section>

      <section className="hub-results" id="archive" aria-labelledby="latest-title">
        <div className="hub-section-heading">
          <h2 id="latest-title">Latest results</h2>
          <Link className="hub-link" href="/matches">Match archive <span aria-hidden="true">→</span></Link>
        </div>
        <Suspense fallback={<p className="message" role="status">Loading results…</p>}><MatchHighlights view="results" /></Suspense>
      </section>
    </main>
  );
}
