"use client";

import { useEffect, useState, useCallback } from "react";

type Championship = { championship_id: number; title: string };
type Game = {
  id: number;
  championship: string;
  date: string | null;
  played: boolean;
  note: string | null;
  home_team: string;
  home_score: number | null;
  away_team: string;
  away_score: number | null;
  home_total_pts: number | null;
  away_total_pts: number | null;
};

const PLAYED_OPTIONS = [
  { label: "All",      value: "" },
  { label: "Played",   value: "true" },
  { label: "Unplayed", value: "false" },
];

function fmt(d: string | null) {
  if (!d) return "—";
  return new Date(d).toLocaleDateString("en-US", {
    month: "short", day: "numeric", year: "numeric",
  });
}

function useTheme() {
  const [dark, setDark]   = useState(false);
  const [ready, setReady] = useState(false);
  useEffect(() => {
    const sys   = window.matchMedia("(prefers-color-scheme: dark)").matches;
    const saved = localStorage.getItem("theme");
    setDark(saved ? saved === "dark" : sys);
    setReady(true);
  }, []);
  const toggle = () =>
    setDark((prev) => {
      localStorage.setItem("theme", prev ? "light" : "dark");
      return !prev;
    });
  return { dark, ready, toggle };
}

// ── Color palette ────────────────────────────────────────────────────────────
// Dark  → Apple HIG dark: #1c1c1e page, #2c2c2e surface, #3a3a3c elevated
// Light → warm cream: #f7f4ef page, #fffdf8 surface, stone text hierarchy
// globals.css transitions all color properties at 150ms so the toggle
// feels smooth even though React is swapping class strings.
// ─────────────────────────────────────────────────────────────────────────────
function tokens(dark: boolean) {
  return {
    page:    dark ? "bg-[#1c1c1e] text-[#f5f5f7]"  : "bg-[#f7f4ef] text-[#1c1917]",
    header:  dark ? "border-[#38383a]"              : "border-[#e5ddd0]",

    sub:     dark ? "text-[#636366]"  : "text-[#a8947e]",

    iconBtn: dark
      ? "text-[#98989d] hover:text-[#f5f5f7] hover:bg-[#38383a]"
      : "text-[#b5a090] hover:text-[#1c1917] hover:bg-[#ede8df]",

    field:   dark
      ? "bg-[#2c2c2e] border-[#38383a] text-[#f5f5f7] placeholder-[#48484a] focus:border-[#636366]"
      : "bg-[#fffdf8] border-[#ddd5c8] text-[#1c1917] placeholder-[#c4b8a8] focus:border-[#b5a090]",

    segWrap: dark ? "border-[#38383a]"                             : "border-[#ddd5c8]",
    segOn:   dark ? "bg-[#f5f5f7] text-[#1c1c1e]"                 : "bg-[#1c1917] text-[#fffdf8]",
    segOff:  dark ? "bg-[#2c2c2e] text-[#636366] hover:text-[#f5f5f7]"
                  : "bg-[#fffdf8] text-[#a8947e] hover:text-[#1c1917]",

    btn:     dark ? "bg-[#f5f5f7] text-[#1c1c1e] hover:bg-white"
                  : "bg-[#1c1917] text-[#fffdf8] hover:bg-[#3a2e28]",

    tblWrap: dark ? "border-[#38383a] bg-[#2c2c2e]" : "border-[#e5ddd0] bg-[#fffdf8]",
    thead:   dark ? "bg-[#3a3a3c] text-[#636366] border-[#38383a]"
                  : "bg-[#f2ede5] text-[#a8947e] border-[#e5ddd0]",
    rowDiv:  dark ? "border-[#38383a]" : "border-[#ede8df]",
    rowHov:  dark ? "hover:bg-[#3a3a3c]" : "hover:bg-[#f5f0e8]",

    date:    dark ? "text-[#636366]"  : "text-[#a8947e]",
    champ:   dark ? "text-[#636366]"  : "text-[#a8947e]",
    team:    dark ? "text-[#f5f5f7]"  : "text-[#1c1917]",
    pts:     dark ? "text-[#48484a]"  : "text-[#c4b8a8]",
    note:    dark ? "text-[#48484a]"  : "text-[#b5a090]",

    score:   dark ? "text-[#f5f5f7]"  : "text-[#1c1917]",
    dash:    dark ? "text-[#48484a]"  : "text-[#ddd5c8]",
    tbd:     dark ? "text-[#48484a]"  : "text-[#c4b8a8]",

    pageTxt: dark ? "text-[#636366]"  : "text-[#a8947e]",
    pageBtn: dark
      ? "border-[#38383a] hover:border-[#636366] hover:text-[#f5f5f7]"
      : "border-[#ddd5c8] hover:border-[#b5a090] hover:text-[#1c1917]",

    empty:   dark ? "text-[#48484a]"  : "text-[#c4b8a8]",
    arrow:   dark ? "text-[#48484a]"  : "text-[#ddd5c8]",
  };
}

export default function Home() {
  const { dark, ready, toggle } = useTheme();
  const c = tokens(dark);

  const [championships, setChampionships] = useState<Championship[]>([]);
  const [games, setGames]     = useState<Game[]>([]);
  const [total, setTotal]     = useState(0);
  const [page, setPage]       = useState(1);
  const [loading, setLoading] = useState(false);

  const [championship, setChampionship] = useState("");
  const [team, setTeam]                 = useState("");
  const [played, setPlayed]             = useState("");
  const [dateFrom, setDateFrom]         = useState("");
  const [dateTo, setDateTo]             = useState("");

  useEffect(() => {
    fetch("/api/championships").then((r) => r.json()).then(setChampionships);
  }, []);

  const fetchGames = useCallback(async (p = 1) => {
    setLoading(true);
    const params = new URLSearchParams();
    if (championship) params.set("championship", championship);
    if (team)         params.set("team", team);
    if (played)       params.set("played", played);
    if (dateFrom)     params.set("dateFrom", dateFrom);
    if (dateTo)       params.set("dateTo", dateTo);
    params.set("page", String(p));
    const data = await fetch(`/api/games?${params}`).then((r) => r.json());
    setGames(data.rows);
    setTotal(data.total);
    setPage(p);
    setLoading(false);
  }, [championship, team, played, dateFrom, dateTo]);

  useEffect(() => { fetchGames(1); }, [fetchGames]);

  if (!ready) return null;

  const totalPages = Math.ceil(total / 50);

  // Shared field style — rounded-md everywhere
  const field = `border rounded-md px-3 py-[7px] text-sm focus:outline-none transition-colors ${c.field}`;

  return (
    <div className={`min-h-screen transition-colors duration-150 ${c.page}`}>

      {/* ── Header ── */}
      <header className={`border-b ${c.header}`}>
        <div className="max-w-7xl mx-auto px-6 h-14 flex items-center justify-between">
          <div className="flex items-baseline gap-2.5">
            <span className="text-sm font-semibold tracking-tight">FL Rugby History</span>
            <span className={`text-xs ${c.sub}`}>{total.toLocaleString()} games</span>
          </div>
          <button onClick={toggle} aria-label="Toggle theme"
            className={`w-8 h-8 rounded-md flex items-center justify-center transition-colors ${c.iconBtn}`}>
            {dark ? (
              <svg width="15" height="15" viewBox="0 0 16 16" fill="none">
                <circle cx="8" cy="8" r="3" stroke="currentColor" strokeWidth="1.5"/>
                {[0,45,90,135].flatMap((a) => {
                  const r = a * Math.PI / 180;
                  const [cos, sin] = [Math.cos(r), Math.sin(r)];
                  return [
                    <line key={a}    x1={8+cos*4.5} y1={8+sin*4.5} x2={8+cos*6} y2={8+sin*6} stroke="currentColor" strokeWidth="1.5" strokeLinecap="round"/>,
                    <line key={a+180} x1={8-cos*4.5} y1={8-sin*4.5} x2={8-cos*6} y2={8-sin*6} stroke="currentColor" strokeWidth="1.5" strokeLinecap="round"/>,
                  ];
                })}
              </svg>
            ) : (
              <svg width="15" height="15" viewBox="0 0 16 16" fill="none">
                <path d="M13.5 9.5A6 6 0 016.5 2.5a6 6 0 100 11 6 6 0 007-4z" stroke="currentColor" strokeWidth="1.5" strokeLinejoin="round"/>
              </svg>
            )}
          </button>
        </div>
      </header>

      {/* ── Filters ── */}
      <div className="max-w-7xl mx-auto px-6 py-5">
        <div className="flex flex-wrap items-center gap-2">

          <select value={championship} onChange={(e) => setChampionship(e.target.value)}
            className={`${field} min-w-[200px] cursor-pointer`}>
            <option value="">All championships</option>
            {championships.map((ch) => (
              <option key={ch.championship_id} value={ch.championship_id}>{ch.title}</option>
            ))}
          </select>

          <input type="text" placeholder="Team name…" value={team}
            onChange={(e) => setTeam(e.target.value)}
            onKeyDown={(e) => e.key === "Enter" && fetchGames(1)}
            className={`${field} w-36`}
          />

          {/* segment control — same height/radius as inputs */}
          <div className={`flex border rounded-md overflow-hidden text-sm ${c.segWrap}`}>
            {PLAYED_OPTIONS.map((o) => (
              <button key={o.value} onClick={() => setPlayed(o.value)}
                className={`px-3 py-[7px] transition-colors ${played === o.value ? c.segOn : c.segOff}`}>
                {o.label}
              </button>
            ))}
          </div>

          <input type="date" value={dateFrom} onChange={(e) => setDateFrom(e.target.value)} className={field}/>
          <span className={`text-xs select-none ${c.arrow}`}>→</span>
          <input type="date" value={dateTo}   onChange={(e) => setDateTo(e.target.value)}   className={field}/>

          <button onClick={() => fetchGames(1)}
            className={`ml-auto text-sm font-medium px-4 py-[7px] rounded-md transition-colors ${c.btn}`}>
            Search
          </button>
        </div>

        {/* ── Table ── */}
        <div className={`mt-5 border rounded-md overflow-x-auto ${c.tblWrap}`}>
          <table className="w-full text-sm border-collapse">
            <thead>
              <tr className={`text-xs uppercase tracking-wider border-b ${c.thead}`}>
                <th className="text-left px-5 py-3 font-medium whitespace-nowrap">Date</th>
                <th className="text-left px-5 py-3 font-medium">Championship</th>
                <th className="text-right px-5 py-3 font-medium">Home</th>
                <th className="text-center px-5 py-3 font-medium w-24">Score</th>
                <th className="text-left px-5 py-3 font-medium">Away</th>
                <th className="text-center px-5 py-3 font-medium whitespace-nowrap">Pts</th>
                <th className="text-left px-5 py-3 font-medium">Note</th>
              </tr>
            </thead>
            <tbody>
              {loading ? (
                <tr><td colSpan={7} className={`text-center py-20 text-sm ${c.empty}`}>Loading…</td></tr>
              ) : games.length === 0 ? (
                <tr><td colSpan={7} className={`text-center py-20 text-sm ${c.empty}`}>No results</td></tr>
              ) : games.map((g) => (
                <tr key={g.id}
                  className={`border-t transition-colors ${c.rowDiv} ${c.rowHov} ${!g.played ? "opacity-40" : ""}`}>

                  <td className={`px-5 py-3 whitespace-nowrap text-xs ${c.date}`}>{fmt(g.date)}</td>

                  <td className={`px-5 py-3 max-w-[160px] truncate text-xs ${c.champ}`}>{g.championship}</td>

                  <td className={`px-5 py-3 text-right font-medium ${c.team}`}>{g.home_team}</td>

                  <td className="px-5 py-3 text-center">
                    {g.home_score == null || g.away_score == null ? (
                      <span className={`text-xs ${c.tbd}`}>—</span>
                    ) : (
                      <span className={`font-mono tabular-nums text-xs ${c.score}`}>
                        <span className={g.home_score > g.away_score ? "font-semibold" : ""}>{g.home_score}</span>
                        <span className={`mx-1 ${c.dash}`}>–</span>
                        <span className={g.away_score > g.home_score ? "font-semibold" : ""}>{g.away_score}</span>
                      </span>
                    )}
                  </td>

                  <td className={`px-5 py-3 font-medium ${c.team}`}>{g.away_team}</td>

                  <td className={`px-5 py-3 text-center font-mono text-xs tabular-nums ${c.pts}`}>
                    {g.home_total_pts != null && g.away_total_pts != null
                      ? `${g.home_total_pts} / ${g.away_total_pts}` : "—"}
                  </td>

                  <td className={`px-5 py-3 text-xs min-w-[240px] ${c.note}`}>{g.note || ""}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        {/* ── Pagination ── */}
        {totalPages > 1 && (
          <div className={`flex items-center justify-between mt-4 text-xs ${c.pageTxt}`}>
            <span>Page {page} of {totalPages}</span>
            <div className="flex gap-1.5">
              <button disabled={page === 1} onClick={() => fetchGames(page - 1)}
                className={`px-3 py-1.5 rounded-md border transition-colors disabled:opacity-30 disabled:cursor-not-allowed ${c.pageBtn}`}>
                ← Prev
              </button>
              <button disabled={page === totalPages} onClick={() => fetchGames(page + 1)}
                className={`px-3 py-1.5 rounded-md border transition-colors disabled:opacity-30 disabled:cursor-not-allowed ${c.pageBtn}`}>
                Next →
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
