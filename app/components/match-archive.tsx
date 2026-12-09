"use client";

import { useEffect, useMemo, useState, type FormEvent } from "react";

import { MatchList } from "@/app/components/match-list";
import { SiteSelect } from "@/app/components/site-select";
import { seasonLabel } from "@/lib/competition-catalog";
import type { GameRecord } from "@/lib/game-records";

type Championship = { championship_id: number; title: string; season: number | null };
type Results = { rows: GameRecord[]; total: number; page: number; limit: number };

async function read<T>(url: string, signal: AbortSignal): Promise<T> {
  const response = await fetch(url, { signal });
  if (!response.ok) throw new Error("Archive request failed");
  return response.json();
}

export function MatchArchive({ initialChampionship, initialDateFrom, view }: {
  initialChampionship: string;
  initialDateFrom: string;
  view: "results" | "fixtures";
}) {
  const fixtures = view === "fixtures";
  const feedParams = fixtures ? "played=false&order=asc" : "played=true";
  const [championships, setChampionships] = useState<Championship[]>([]);
  const [directoryError, setDirectoryError] = useState(false);
  const [directoryAttempt, setDirectoryAttempt] = useState(0);
  const [championship, setChampionship] = useState(initialChampionship);
  const [query, setQuery] = useState(() => {
    const params = new URLSearchParams(feedParams);
    if (initialChampionship) params.set("championship", initialChampionship);
    if (initialDateFrom) params.set("dateFrom", initialDateFrom);
    return params.toString();
  });
  const [result, setResult] = useState<{ query: string; data: Results | null }>();
  const [attempt, setAttempt] = useState(0);
  const [filterError, setFilterError] = useState("");

  useEffect(() => {
    const controller = new AbortController();
    read<Championship[]>("/api/championships", controller.signal)
      .then((data) => {
        setChampionships(data);
        setDirectoryError(false);
      })
      .catch(() => {
        if (!controller.signal.aborted) setDirectoryError(true);
      });
    return () => controller.abort();
  }, [directoryAttempt]);

  useEffect(() => {
    const controller = new AbortController();
    read<Results>(`/api/games?${query}`, controller.signal)
      .then((data) => setResult({ query, data }))
      .catch(() => {
        if (!controller.signal.aborted) setResult({ query, data: null });
      });
    return () => controller.abort();
  }, [query, attempt]);

  function search(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const params = new URLSearchParams(feedParams);
    for (const [key, value] of new FormData(event.currentTarget)) {
      if (typeof value === "string" && value.trim()) params.set(key, value.trim());
    }
    const from = params.get("dateFrom");
    const through = params.get("dateTo");
    if (from && through && from > through) {
      setFilterError("The end date must be on or after the start date.");
      return;
    }
    setFilterError("");
    setQuery(params.toString());
  }

  function page(number: number) {
    const params = new URLSearchParams(query);
    if (number === 1) params.delete("page");
    else params.set("page", String(number));
    setQuery(params.toString());
    document.getElementById("results")?.scrollIntoView();
  }

  const current = result?.query === query ? result : undefined;
  const data = current?.data;
  const competitionOptions = useMemo(() => [
    { value: "", label: "All competitions" },
    ...[...championships].sort((a, b) => (b.season ?? 0) - (a.season ?? 0) || a.title.localeCompare(b.title)).map((item) => ({
      value: String(item.championship_id),
      label: item.title,
      description: item.season ? seasonLabel(item.season) : undefined,
    })),
  ], [championships]);

  return (
    <main className="wrap hub-page">
      <header className="page-heading">
        <h1>{fixtures ? "Fixtures" : "Match archive"}</h1>
        <p>{fixtures ? "Find scheduled matches across Florida rugby." : "Search past results across Florida rugby."}</p>
      </header>
      <section id="archive" aria-label={fixtures ? "Fixture search" : "Match search"}>
        <form className="filters" onSubmit={search}>
          <label>Team<input name="team" type="search" placeholder="Search home or away" /></label>
          <SiteSelect className="archive-competition" label="Competition" name="championship" searchLabel="Find a competition or season" value={championship} options={competitionOptions} onChange={setChampionship} />
          <label>From<input name="dateFrom" type="date" defaultValue={initialDateFrom} /></label>
          <label>Through<input name="dateTo" type="date" /></label>
          <button className="primary" type="submit">Search</button>
        </form>
        {filterError && <p className="filter-error" role="alert">{filterError}</p>}
        {directoryError && <p className="filter-error" role="status">Competition filters are temporarily unavailable.{" "}
          <button type="button" className="text-button" onClick={() => setDirectoryAttempt(directoryAttempt + 1)}>Try again</button>
        </p>}

        <div id="results" aria-busy={!current}>
          {data && <p className="result-count" role="status">{data.total.toLocaleString("en-US")} match records</p>}
          {!current && <p className="message" role="status">Loading match records…</p>}
          {current && !data && (
            <div className="message" role="status">Match records are temporarily unavailable.{" "}
              <button className="text-button" onClick={() => { setResult(undefined); setAttempt(attempt + 1); }}>Try again</button>
            </div>
          )}
          {data?.rows.length === 0 && <p className="message" role="status">No matches found for these filters.</p>}
          {data && data.rows.length > 0 && <MatchList rows={data.rows} />}
          {data && data.total > data.limit && (
            <div className="pagination">
              <button disabled={data.page === 1} onClick={() => page(data.page - 1)}>← Previous</button>
              <span>Page {data.page} of {Math.ceil(data.total / data.limit)}</span>
              <button disabled={data.page >= Math.ceil(data.total / data.limit)} onClick={() => page(data.page + 1)}>Next →</button>
            </div>
          )}
        </div>
      </section>
    </main>
  );
}
