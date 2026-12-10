import { cache } from "react";
import type { Metadata } from "next";
import Link from "next/link";
import { TeamLogo, teamProfileLogoSlug } from "@/app/components/team-logo";
import { notFound, redirect } from "next/navigation";
import { MatchList } from "@/app/components/match-list";
import { isReviewableTeamKey, readClubTeamAliases } from "@/lib/club-team-aliases";
import { floridaClubInfo } from "@/lib/florida-clubs";
import { teamProgramLabels } from "@/lib/team-clubs";
import { clubProgramByKey, clubsBySlug, teamIdentityByKey, teamProfileHref } from "@/lib/team-directory";
import { clubPaletteStyle } from "@/lib/team-palette";
import { getTeamProfile, TEAM_PAGE_SIZE } from "@/lib/teams";

const loadTeamProfile = cache(getTeamProfile);

function requestedPage(page: string | string[] | undefined) {
  return typeof page === "string" && /^\d{1,6}$/.test(page) ? Math.max(1, Number(page)) : 1;
}

export async function generateMetadata({ params, searchParams }: PageProps<"/teams/[slug]">): Promise<Metadata> {
  const [{ slug }, filters] = await Promise.all([params, searchParams]);
  if (!validSlug(slug)) return {};
  const team = await resolveTeam(slug, filters.program);
  const profile = await loadTeamProfile(team.slug, requestedPage(filters.page), team.program);
  if (!profile) return {};
  const label = team.program ? ` ${teamProgramLabels[team.program]}` : "";
  return { title: `${profile.name}${label} | Florida Rugby History` };
}

function validSlug(slug: string) {
  return /^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(slug) && slug !== "bye";
}

async function resolveTeam(slug: string, input: string | string[] | undefined) {
  if (isReviewableTeamKey(slug)) {
    const assigned = (await readClubTeamAliases())?.find(({ team_key }) => team_key === slug);
    if (assigned) return { slug: assigned.club_slug, program: assigned.program, programs: [] };
  }
  const membership = clubProgramByKey.get(slug);
  const club = clubsBySlug.get(slug) ?? (membership && clubsBySlug.get(membership.slug));
  if (!club) return { slug: teamIdentityByKey.get(slug)?.slug ?? slug, programs: [] };

  const programs = [...club.programs.keys()];
  const requested = programs.find((program) => program === input);
  const program = requested ?? (slug !== club.slug ? membership?.program : undefined) ?? programs[0];
  return { slug: club.slug, program, programs };
}

export default async function TeamPage({ params, searchParams }: PageProps<"/teams/[slug]">) {
  const [{ slug }, filters] = await Promise.all([params, searchParams]);
  if (!validSlug(slug)) notFound();

  const page = requestedPage(filters.page);
  const { slug: canonicalSlug, program, programs } = await resolveTeam(slug, filters.program);
  if (canonicalSlug !== slug || (filters.program && filters.program !== program)) {
    redirect(teamProfileHref(canonicalSlug, program, page));
  }

  const profile = await loadTeamProfile(canonicalSlug, page, program);
  if (!profile) notFound();

  const lastPage = Math.max(1, Math.ceil(profile.total / TEAM_PAGE_SIZE));
  if (page > lastPage) redirect(teamProfileHref(canonicalSlug, program, lastPage));

  const aliases = profile.aliases.filter((alias) => alias !== profile.name);
  const clubInfo = floridaClubInfo(canonicalSlug, profile.aliases, program);
  const crest = teamProfileLogoSlug(canonicalSlug, program);
  const matchHistoryHref = (nextPage: number) => `${teamProfileHref(canonicalSlug, program, nextPage)}#team-matches`;
  const stats = [
    { title: "Matches", value: profile.total },
    { title: "Wins", value: profile.wins },
    { title: "Losses", value: profile.losses },
    { title: "Draws", value: profile.draws },
  ];

  return (
    <main className="wrap team-page club-profile" style={clubPaletteStyle(canonicalSlug, program)}>
      <Link className="back-link" href="/teams"><span aria-hidden="true">←</span> Florida teams</Link>
      <header className="club-hero">
        <div className="club-hero-main">
          <div className="club-hero-copy">
            <h1>{profile.name}</h1>
            {clubInfo && (
              <div className="club-info">
                <p>{clubInfo.city}, FL <span aria-hidden="true">·</span> {clubInfo.county} County{clubInfo.founded && <> <span aria-hidden="true">·</span> Founded {clubInfo.founded}</>}</p>
                {clubInfo.website && <a href={clubInfo.website}>Club website <span aria-hidden="true">↗</span></a>}
              </div>
            )}
          </div>
          <div className="club-hero-crest" aria-hidden="true">
            <TeamLogo name={profile.name} slug={crest} size={180} />
          </div>
        </div>
        {(program || aliases.length > 0) && (
          <div className="club-hero-actions">
            {programs.length > 1 ? (
              <nav className="club-program-nav" aria-label="Club programs">
                {programs.map((entry) => (
                  <Link key={entry} href={teamProfileHref(canonicalSlug, entry)} aria-current={entry === program ? "page" : undefined} prefetch={false}>
                    {teamProgramLabels[entry]}
                  </Link>
                ))}
              </nav>
            ) : program && <p className="team-program-label">{teamProgramLabels[program]}</p>}
            {aliases.length > 0 && (
              <details className="team-aliases">
                <summary>Names in the archive</summary>
                <ul>{aliases.map((alias) => <li key={alias}>{alias}</li>)}</ul>
              </details>
            )}
          </div>
        )}
      </header>

      <section className="team-record" aria-label="Archive record">
        <dl>
          {stats.map(({ title, value }) => (
            <div key={title}>
              <dt>{title}</dt>
              <dd>{value.toLocaleString("en-US")}</dd>
            </div>
          ))}
        </dl>
        <p>Wins, losses and draws are based on recorded final scores.</p>
      </section>

      <section id="team-matches" aria-labelledby="team-matches-title">
        <h2 id="team-matches-title">Match history</h2>
        {profile.total > 0
          ? <MatchList rows={profile.matches} />
          : <p className="message">No played matches recorded yet.</p>}
        {lastPage > 1 && (
          <nav className="pagination" aria-label="Match history pages">
            {page > 1 ? (
              <Link href={matchHistoryHref(page - 1)} prefetch={false}>← Previous</Link>
            ) : <span aria-hidden="true" />}
            <span>Page {page} of {lastPage}</span>
            {page < lastPage ? (
              <Link href={matchHistoryHref(page + 1)} prefetch={false}>Next →</Link>
            ) : <span aria-hidden="true" />}
          </nav>
        )}
      </section>
    </main>
  );
}
