"use client";

import { useState } from "react";
import { seasonLabel, type Competition } from "@/lib/competition-catalog";
import { CompetitionCard } from "./competition-card";
import { SiteSelect } from "./site-select";

export function CompetitionDirectory({ competitions, initialSeason }: { competitions: Competition[]; initialSeason: string }) {
  const [season, setSeason] = useState(initialSeason);
  const [query, setQuery] = useState("");
  const [category, setCategory] = useState("");
  const seasons = [...new Set(competitions.map((competition) => competition.season))].filter((year) => year !== null);
  const categories = [...new Set(competitions.map((competition) => competition.category))].sort();
  const matches = competitions.filter((competition) =>
    (!season || String(competition.season) === season) &&
    (!category || competition.category === category) &&
    [competition.name, competition.category, seasonLabel(competition.season)].some((value) =>
      value.toLowerCase().includes(query.trim().toLowerCase()),
    ),
  );
  const foundSeasons = [...new Set(matches.map((competition) => competition.season))];

  return (
    <>
      <div className="filters competition-filters">
        <label>Search competitions
          <input type="search" placeholder="Name or division" value={query} onChange={(event) => setQuery(event.target.value)} />
        </label>
        <SiteSelect label="Season" value={season} onChange={setSeason} options={[
          { value: "", label: "All seasons" },
          ...seasons.map((year) => ({ value: String(year), label: seasonLabel(year) })),
        ]} />
        <SiteSelect label="Category" value={category} onChange={setCategory} options={[
          { value: "", label: "All categories" },
          ...categories.map((item) => ({ value: item, label: item })),
        ]} />
      </div>
      <p className="directory-count result-count" role="status">
        {matches.length} {matches.length === 1 ? "competition" : "competitions"}
      </p>
      {matches.length === 0 && <p className="message">No competitions match those filters.</p>}
      {foundSeasons.map((year) => (
        <section key={year ?? "other"} className="competition-season" aria-label={seasonLabel(year)}>
          <h2>{seasonLabel(year)}</h2>
          <div className="competition-grid">
            {matches.filter((competition) => competition.season === year).map((competition) =>
              <CompetitionCard key={competition.id} competition={competition} />,
            )}
          </div>
        </section>
      ))}
    </>
  );
}
