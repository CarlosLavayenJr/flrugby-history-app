import { cache } from "react";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound, permanentRedirect } from "next/navigation";
import { ExternalLink } from "@/app/components/external-link";
import { TeamLabel } from "@/app/components/team-logo";
import { competitionHref } from "@/lib/competition-catalog";
import { finalScore, gameDateLabel, matchHref, matchTitle } from "@/lib/game-records";
import { getMatch } from "@/lib/matches";
import { siteUrl } from "@/lib/site-url";
import { teamHref } from "@/lib/team-directory";

const loadMatch = cache((id: string) => /^-?[1-9]\d{0,9}$/.test(id) && Math.abs(Number(id)) <= 2147483647
  ? getMatch(Number(id))
  : null);
const kickoffFormat = new Intl.DateTimeFormat("en-US", {
  timeZone: "America/New_York", hour: "numeric", minute: "2-digit", timeZoneName: "short",
});
const fixtureStatuses = {
  scheduled: "Scheduled", postponed: "Postponed", cancelled: "Cancelled", rescheduled: "Rescheduled",
};

export async function generateMetadata({ params }: PageProps<"/matches/[id]">): Promise<Metadata> {
  const game = await loadMatch((await params).id);
  if (!game) return { title: "Match not found | Florida Rugby History" };

  const title = `${matchTitle(game)}${game.date ? ` · ${gameDateLabel(game.date)}` : ""} | Florida Rugby History`;
  const score = finalScore(game);
  const description = `${matchTitle(game)} in ${game.championship}${game.date ? ` on ${gameDateLabel(game.date)}` : ""}. ${score
    ? `Final score ${score.join("–")}.`
    : "View the match information."}`;
  const url = siteUrl(matchHref(game.id));
  return { title, description, alternates: { canonical: url }, openGraph: { title, description, url, type: "website" } };
}

export default async function MatchPage({ params }: PageProps<"/matches/[id]">) {
  const { id } = await params;
  const game = await loadMatch(id);
  if (!game) notFound();
  if (String(game.id) !== id) permanentRedirect(matchHref(game.id));

  const { details } = game;
  const venue = details.venue?.name ? details.venue : undefined;
  const kickoff = typeof details.kickoff === "string" && Number.isFinite(Date.parse(details.kickoff)) ? details.kickoff : undefined;
  const assistantReferees = details.assistantReferees?.join(", ");
  const videoUrl = /^https?:\/\//i.test(details.videoUrl ?? "") ? details.videoUrl : undefined;
  const score = finalScore(game);
  const status = game.played
    ? (score ? "Final" : "Score not recorded")
    : (details.status && fixtureStatuses[details.status]) || "Fixture";
  const competition = competitionHref(game.championship_id);
  const stats = ([
    ["Tries", game.home_tries, game.away_tries],
    ["Conversions", details.home?.conversions, details.away?.conversions],
    ["Penalty goals", details.home?.penaltyGoals, details.away?.penaltyGoals],
    ["Drop goals", details.home?.dropGoals, details.away?.dropGoals],
    ["Competition points", game.home_competition_pts, game.away_competition_pts],
    ["Bonus points", game.home_bonus_pts, game.away_bonus_pts],
    ["Table points", game.home_total_pts, game.away_total_pts],
    ["Yellow cards", details.home?.yellowCards, details.away?.yellowCards],
    ["Red cards", details.home?.redCards, details.away?.redCards],
  ] as const).filter(([, home, away]) => home != null || away != null);
  const cityAndRegion = venue && [venue.addressLocality, venue.addressRegion].filter(Boolean).join(", ");
  const location = venue && [cityAndRegion, venue.postalCode].filter(Boolean).join(" ");
  const startDate = kickoff ?? game.date;
  const eventStatus = {
    scheduled: "EventScheduled", cancelled: "EventCancelled",
    postponed: "EventPostponed", rescheduled: "EventRescheduled",
  }[details.status ?? "scheduled"];
  const event = startDate && venue?.streetAddress && venue.addressLocality ? {
    "@context": "https://schema.org",
    "@type": "SportsEvent",
    name: matchTitle(game),
    url: siteUrl(matchHref(game.id)),
    sport: "Rugby union",
    startDate,
    ...(details.status && !game.played && { eventStatus: `https://schema.org/${eventStatus}` }),
    homeTeam: { "@type": "SportsTeam", name: game.home_team, url: siteUrl(teamHref(game.home_team)) },
    awayTeam: { "@type": "SportsTeam", name: game.away_team, url: siteUrl(teamHref(game.away_team)) },
    location: {
      "@type": "Place",
      name: venue.name,
      address: {
        "@type": "PostalAddress",
        streetAddress: venue.streetAddress,
        addressLocality: venue.addressLocality,
        addressRegion: venue.addressRegion,
        postalCode: venue.postalCode,
        addressCountry: venue.addressCountry,
      },
    },
    ...(details.referee && { referee: { "@type": "Person", name: details.referee } }),
  } : null;

  return (
    <main className="wrap hub-page match-page">
      {event && <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(event).replace(/</g, "\\u003c") }} />}
      <Link className="back-link" href={game.played ? "/matches" : "/matches?view=fixtures"}><span aria-hidden="true">←</span> {game.played ? "Match archive" : "Fixtures"}</Link>
      <header className="match-page-hero page-heading">
        <div className="match-page-meta">
          <span className="match-page-state">{status}</span>
          {game.date && <time dateTime={game.date}>{gameDateLabel(game.date)}</time>}
          <Link href={competition} prefetch={false}>{game.championship}</Link>
        </div>
        <h1>{matchTitle(game)}</h1>
        <div className="match-page-scoreline">
          <TeamLabel linked accented name={game.home_team} size={76} />
          <strong className="score">{score?.join(" – ") ?? "vs"}</strong>
          <TeamLabel linked accented name={game.away_team} size={76} />
        </div>
      </header>
      <div className="match-page-content">
        {(kickoff || venue || details.referee || assistantReferees || videoUrl || game.note) && (
          <section className="match-page-panel" aria-labelledby="match-info">
            <h2 id="match-info">Match information</h2>
            <dl className="match-page-facts">
              {kickoff && <div><dt>Kickoff</dt><dd><time dateTime={kickoff}>{kickoffFormat.format(new Date(kickoff))}</time></dd></div>}
              {venue && <div><dt>Field</dt><dd>{venue.name}{venue.streetAddress && <span>{venue.streetAddress}</span>}{location && <span>{location}</span>}</dd></div>}
              {details.referee && <div><dt>Referee</dt><dd>{details.referee}</dd></div>}
              {assistantReferees && <div><dt>Assistant referees</dt><dd>{assistantReferees}</dd></div>}
              {videoUrl && <div><dt>Video</dt><dd><ExternalLink className="text-button" href={videoUrl}>Watch match <span aria-hidden="true">↗</span></ExternalLink></dd></div>}
              {game.note && <div><dt>Match note</dt><dd>{game.note}</dd></div>}
            </dl>
          </section>
        )}
        {game.played && stats.length > 0 && (
          <section className="match-page-panel" aria-labelledby="match-stats">
            <h2 id="match-stats">Match statistics</h2>
            <table className="match-page-table" aria-labelledby="match-stats">
              <thead><tr><th scope="col">Statistic</th><th scope="col">{game.home_team}</th><th scope="col">{game.away_team}</th></tr></thead>
              <tbody>{stats.map(([label, home, away]) => (
                <tr key={label}><th scope="row">{label}</th><td>{home ?? "—"}</td><td>{away ?? "—"}</td></tr>
              ))}</tbody>
            </table>
          </section>
        )}
      </div>
    </main>
  );
}
