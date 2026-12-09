import Link from "next/link";
import { competitionHref, seasonLabel } from "@/lib/competition-catalog";
import { getCompetitions, listCompetitions } from "@/lib/competitions";
import { competitionStandings } from "@/lib/standings";
import { teamSlug } from "@/lib/team-directory";
import { StandingsGroups } from "./standings-groups";
import { StandingsTable } from "./standings-table";

const groups = [
  { label: "Club", category: /^(Men(?: U23)?|Women)$/ },
  { label: "College", category: /^College / },
  { label: "Youth", category: /^(Youth$|HS |U\d+ )/ },
];

function previewTable(table: ReturnType<typeof competitionStandings>) {
  if (!table.counted) return { ...table, rows: table.rows.slice(0, 4) };

  const shown = new Map<string, number>();
  const rows = table.rows.filter((row) => {
    if (row.rank === null) return false;
    const pool = row.pool ?? "";
    const count = shown.get(pool) ?? 0;
    if (count >= (table.showsPools ? 2 : 4)) return false;
    shown.set(pool, count + 1);
    return true;
  });
  return { ...table, rows };
}

async function seasonStandings(requestedSeason?: number) {
  const competitions = await listCompetitions();
  const candidates = competitions.filter(({ category, name }) =>
    groups.some((group) => group.category.test(category)) &&
    !/\b(friendl(?:y|ies)|pre[ -]?season|crossovers?|testing)\b/i.test(name),
  );
  const seasons = [...new Set(candidates.map((competition) => competition.season))].filter((year) => year !== null);
  const season = requestedSeason && seasons.includes(requestedSeason) ? requestedSeason : seasons[0];
  if (!season) return null;

  const seasonCompetitions = await getCompetitions(candidates.filter((item) => item.season === season).map((item) => item.id));
  const divisions = seasonCompetitions.flatMap(({ games, published, ...competition }) => {
    const table = competitionStandings(competition.id, games, published?.roster);
    if (!table.counted && !published) return [];
    if (!table.rows.length) return [];

    const draft = published?.draft ?? false;
    if (competition.id === 202 && !table.counted && published) {
      return ["D2", "D3"].flatMap((division) => {
        const members = new Set(published.roster
          .filter(({ name }) => name.endsWith(`(${division})`))
          .map(({ name }) => teamSlug(name)));
        const rows = table.rows.filter((row) => members.has(row.slug));
        if (!rows.length) return [];
        return [{
          ...competition,
          name: `Men Division ${division.slice(1)}`,
          draft,
          table: previewTable({ ...table, rows }),
        }];
      });
    }
    return [{ ...competition, draft, table: previewTable(table) }];
  }).sort((a, b) => a.name.localeCompare(b.name, "en-US", { numeric: true }));

  return { season, seasons, divisions };
}

export async function HomeStandings({ requestedSeason }: { requestedSeason?: number }) {
  const standings = await seasonStandings(requestedSeason).catch(() => undefined);
  if (standings === undefined) return <p className="message">Division standings are temporarily unavailable.</p>;
  if (!standings) return <p className="message">No division standings are recorded yet.</p>;

  const sections = groups.flatMap((group) => {
    const divisions = standings.divisions.filter(({ category }) => group.category.test(category));
    if (!divisions.length) return [];

    return [{
      label: group.label,
      cards: divisions.map((division) => {
        const key = `${division.id}-${division.name.toLowerCase().replace(/[^a-z0-9]+/g, "-")}`;
        const label = division.table.counted > 0 ? "Full standings" : "Teams & fixtures";
        return (
          <article className="division-table-card" key={key} aria-labelledby={`division-heading-${key}`}>
            <header>
              <h3 id={`division-heading-${key}`}>
                <Link href={competitionHref(division.id)} prefetch={false}>{division.name}</Link>
              </h3>
              <div className="division-status">
                {division.draft && <span className="draft-label">Draft</span>}
                {!division.table.counted && <span>No table points recorded</span>}
              </div>
            </header>
            <StandingsTable table={division.table} preview />
            <Link
              className="hub-link division-full-link"
              href={competitionHref(division.id)}
              prefetch={false}
              aria-label={`${label} for ${division.name}`}
            >
              {label} <span aria-hidden="true">→</span>
            </Link>
          </article>
        );
      }),
    }];
  });

  return (
    <>
      <p className="home-standings-season">{seasonLabel(standings.season)}</p>
      <StandingsGroups key={standings.season} groups={sections} season={standings.season} seasons={standings.seasons} />
    </>
  );
}
