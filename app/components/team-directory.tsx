"use client";

import Link from "next/link";
import { TeamLogo, teamProfileLogoSlug } from "./team-logo";
import { SiteSelect } from "./site-select";
import { mapCounties, TeamMap, type MapArea } from "./team-map";
import { useMemo, useState } from "react";
import { teamProgramLabels, teamPrograms, type TeamProgram } from "@/lib/team-clubs";
import { filterTeams, matchCountLabel, teamProfileHref, teamSearchHref, teamSearchProgram, type Team } from "@/lib/team-directory";
import { clubPaletteStyle } from "@/lib/team-palette";

const PAGE_SIZE = 30;

function areaKey(area: MapArea | null) {
  return area ? `${area.kind}:${area.name}` : "";
}

export function TeamDirectory({ teams, initialQuery, reviewingCrests }: { teams: Team[]; initialQuery: string; reviewingCrests: boolean }) {
  const [query, setQuery] = useState(initialQuery);
  const [limit, setLimit] = useState(PAGE_SIZE);
  const [program, setProgram] = useState<TeamProgram>();
  const [location, setLocation] = useState<MapArea | null>(null);
  const [sort, setSort] = useState("games");
  const [hovered, setHovered] = useState<MapArea | null>(null);
  const cityNames = useMemo(() => [...new Set(teams.flatMap(({ city }) => city ? [city] : []))].sort(), [teams]);
  const matches = useMemo(() => filterTeams(teams, query, program).sort((a, b) =>
    (sort === "games" ? b.matches - a.matches : 0) || a.name.localeCompare(b.name, "en-US")),
    [teams, query, program, sort],
  );
  const teamsByArea = useMemo(() => {
    const groups = new Map<string, Team[]>();
    for (const team of matches) {
      for (const kind of ["city", "county"] as const) {
        const name = team[kind];
        if (!name) continue;
        const key = areaKey({ kind, name });
        const group = groups.get(key) ?? [];
        group.push(team);
        groups.set(key, group);
      }
    }
    return groups;
  }, [matches]);
  const [mapCities, countyLocations] = useMemo(() => [
    cityNames.map((name) => ({ name, count: teamsByArea.get(areaKey({ kind: "city", name }))?.length ?? 0 })),
    mapCounties.map((name) => ({ name, count: teamsByArea.get(areaKey({ kind: "county", name }))?.length ?? 0 })),
  ], [cityNames, teamsByArea]);
  const found = location ? teamsByArea.get(areaKey(location)) ?? [] : matches;
  const preview = hovered ?? location;
  const previewTeams = teamsByArea.get(areaKey(preview)) ?? [];
  const previewTitle = preview?.kind === "county" ? `${preview.name} County` : preview?.name;

  function selectLocation(next: MapArea | null) {
    setLocation(next);
    setHovered(null);
    setLimit(PAGE_SIZE);
  }

  function selectMapArea(area: MapArea) {
    selectLocation(areaKey(area) === areaKey(location) ? null : area);
  }

  return (
    <>
      <section className="team-directory-hero" aria-labelledby="team-directory-title">
        <div className="team-directory-intro">
          <h1 id="team-directory-title">{reviewingCrests ? "Teams needing crests" : "Florida teams"}</h1>
          <p>{reviewingCrests ? "Florida clubs awaiting a verified crest." : "Explore club profiles and match histories across the state."}</p>
          <label className="team-search directory-search">
            <span className="sr-only">Search teams</span>
            <span className="search-icon" aria-hidden="true" />
            <input
              type="search"
              placeholder="Team, city, or county"
              value={query}
              onChange={(event) => {
                setQuery(event.target.value);
                setHovered(null);
                setLimit(PAGE_SIZE);
              }}
            />
          </label>
        </div>
        <TeamMap cities={mapCities} counties={countyLocations} selected={location} preview={hovered} onPreview={setHovered} onSelect={selectMapArea} />
        <section id="team-location-preview" className="team-location-preview" aria-label="Teams by location">
          {preview ? (
            <div key={areaKey(preview)}>
              <button className="team-location-name" type="button" onClick={() => selectMapArea(preview)} aria-pressed={areaKey(location) === areaKey(preview)}>
                {previewTitle} <span aria-hidden="true">→</span>
              </button>
              {previewTeams.length ? (
                <ul className="team-location-clubs">
                  {previewTeams.map((team) => (
                    <li key={team.slug}>
                      <Link href={teamSearchHref(team.slug, query, program)} prefetch={false}>
                        <TeamLogo name={team.name} slug={team.slug} size={26} />
                        {team.name}
                      </Link>
                    </li>
                  ))}
                </ul>
              ) : <p>No matching teams in this area.</p>}
            </div>
          ) : <p><span className="team-map-hover-hint">Hover to preview. </span>Select a city or county to filter teams.</p>}
        </section>
      </section>
      <div className="team-directory-toolbar">
        <div className="standings-group-switch team-programs" role="group" aria-label="Filter by program">
          {[undefined, ...teamPrograms].map((entry) => (
            <button key={entry ?? "all"} type="button" aria-pressed={program === entry} onClick={() => {
              setProgram(entry);
              setHovered(null);
              setLimit(PAGE_SIZE);
            }}>
              {entry ? teamProgramLabels[entry] : "All"}
            </button>
          ))}
        </div>
        <SiteSelect
          className="directory-sort"
          label="Sort by"
          value={sort}
          options={[{ value: "games", label: "Most games" }, { value: "name", label: "Name A–Z" }]}
          onChange={(value) => {
            setSort(value);
            setLimit(PAGE_SIZE);
          }}
        />
      </div>
      <p className="result-count" role="status">
        {found.length === 1 ? "1 team" : `${found.length.toLocaleString("en-US")} teams`}
      </p>
      {found.length > 0 ? (
        <ul className="team-grid" aria-label="Teams">
          {found.slice(0, limit).map((team) => {
            const activeProgram = teamSearchProgram(team.slug, query, program);
            return (
              <li key={team.slug}>
                <Link className="team-card" style={clubPaletteStyle(team.slug, activeProgram)} href={teamProfileHref(team.slug, activeProgram)} prefetch={false}>
                  <span className="team-directory-entry">
                    <TeamLogo name={team.name} slug={teamProfileLogoSlug(team.slug, activeProgram)} size={56} />
                    <span>
                      <strong>{team.name}</strong>
                      <small>{[team.city, ...team.programs.map((entry) => teamProgramLabels[entry])].filter(Boolean).join(" · ")}</small>
                      <span className="team-directory-record">{matchCountLabel(team.matches, team.programs.length > 1 ? "club" : undefined)}</span>
                    </span>
                  </span>
                  <span className="team-link-arrow" aria-hidden="true">→</span>
                </Link>
              </li>
            );
          })}
        </ul>
      ) : <p className="message">No teams found for that search.</p>}
      {found.length > limit && (
        <button className="secondary show-teams" type="button" onClick={() => setLimit(limit + PAGE_SIZE)}>
          Show {Math.min(found.length - limit, PAGE_SIZE)} more teams
        </button>
      )}
    </>
  );
}
