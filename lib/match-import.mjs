import { parse } from "csv-parse/sync";

const columns = [
  "source_match_id", "championship_id", "date", "home_team", "away_team",
  "status", "home_score", "away_score",
];

const postgresIntMax = 2147483647;
const dayInMs = 86_400_000;

export function isImportSource(source) {
  return typeof source === "string" && /^[a-z0-9][a-z0-9.-]{0,63}$/.test(source);
}

function teamKey(name) {
  return name.trim().replace(/[^A-Za-z0-9]+/g, "-").replace(/^-|-$/g, "").toLowerCase();
}

function calendarDate(value) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value) || value.startsWith("0000")) return false;
  const date = new Date(value + "T00:00:00Z");
  return !Number.isNaN(date.valueOf()) && date.toISOString().slice(0, 10) === value;
}

function score(value) {
  if (value === "") return null;
  if (!/^\d{1,10}$/.test(value) || Number(value) > postgresIntMax) return undefined;
  return Number(value);
}

export function parseMatchImport(contents) {
  const rows = parse(contents, { bom: true, trim: true, skip_empty_lines: true, info: true });
  const header = rows.shift()?.record ?? [];
  if (header.length !== columns.length || new Set(header).size !== columns.length || !columns.every((name) => header.includes(name))) {
    throw new Error(`Expected these CSV columns: ${columns.join(", ")}.`);
  }
  if (!rows.length) throw new Error("The CSV contains no matches.");

  return rows.map(({ record, info }) => {
    const values = Object.fromEntries(header.map((name, index) => [name, record[index]]));
    const issues = [];
    const championshipId = Number(values.championship_id);
    const homeScore = score(values.home_score);
    const awayScore = score(values.away_score);
    const homeKey = teamKey(values.home_team);
    const awayKey = teamKey(values.away_team);
    if (!values.source_match_id || values.source_match_id.length > 160 || /\p{Cc}/u.test(values.source_match_id)) {
      issues.push("invalid_source_match_id");
    }
    if (!/^[1-9]\d{0,9}$/.test(values.championship_id) || championshipId > postgresIntMax) issues.push("invalid_championship_id");
    if (!calendarDate(values.date)) issues.push("invalid_date");
    if (!homeKey || !awayKey || homeKey === "bye" || awayKey === "bye" || homeKey === awayKey ||
        values.home_team.length > 160 || values.away_team.length > 160 ||
        /\p{Cc}/u.test(values.home_team + values.away_team)) issues.push("invalid_teams");
    if (values.status === "final") {
      if (homeScore == null || awayScore == null) issues.push("final_requires_scores");
    } else if (values.status === "scheduled") {
      if (homeScore !== null || awayScore !== null) issues.push("scheduled_requires_blank_scores");
    } else {
      issues.push("invalid_status");
    }

    return {
      line: info.lines,
      source_match_id: values.source_match_id,
      championship_id: championshipId,
      date: values.date,
      home_team: values.home_team,
      away_team: values.away_team,
      status: values.status,
      home_score: homeScore ?? null,
      away_score: awayScore ?? null,
      issues,
    };
  });
}

export function fixtureKey(game, { unordered = false, normalize = teamKey } = {}) {
  const sides = [normalize(game.home_team ?? ""), normalize(game.away_team ?? "")];
  return JSON.stringify([game.championship_id, game.date, ...(unordered ? sides.sort() : sides)]);
}

export function mergeImportArchive(stored, snapshot) {
  const rawLabel = (name) => name.trim().toLowerCase();
  const storedKeys = new Set(stored.map((game) => fixtureKey(game, { normalize: rawLabel })));
  return [...stored, ...snapshot.filter((game) => !storedKeys.has(fixtureKey(game, { normalize: rawLabel })))];
}

function addToIndex(index, key, value) {
  const group = index.get(key) ?? [];
  group.push(value);
  index.set(key, group);
}

function pairKey(championshipId, home, away) {
  return JSON.stringify([championshipId, ...[home, away].sort()]);
}

function teamDateKey(championshipId, date, team) {
  return JSON.stringify([championshipId, date, team]);
}

export function previewMatchImport(rows, competitions, archive) {
  const sourceIds = new Map();
  const fileFixtures = new Map();
  const archiveFixtures = new Map();
  const archivePairs = new Map();
  const scheduledTeamsByDate = new Map();
  const knownTeams = new Set();
  for (const row of rows) {
    if (row.source_match_id) addToIndex(sourceIds, row.source_match_id, row);
    if (!row.issues.length) addToIndex(fileFixtures, fixtureKey(row, { unordered: true }), row);
  }
  for (const game of archive) {
    const home = teamKey(game.home_team ?? "");
    const away = teamKey(game.away_team ?? "");
    addToIndex(archiveFixtures, fixtureKey(game, { unordered: true }), game);
    addToIndex(archivePairs, pairKey(game.championship_id, home, away), game);
    for (const team of new Set([home, away])) {
      knownTeams.add(teamDateKey(game.championship_id, null, team));
      if (game.played === false) addToIndex(scheduledTeamsByDate, teamDateKey(game.championship_id, game.date, team), game);
    }
  }

  return rows.map(({ issues, ...row }) => {
    const base = { ...row, competition: competitions.get(row.championship_id) ?? null };
    const report = (action, reasons = [], matches = []) => ({
      ...base, action, reasons, archive_match_ids: matches.map(({ id }) => id),
    });
    if ((sourceIds.get(row.source_match_id)?.length ?? 0) > 1) issues = [...issues, "duplicate_source_match_id"];
    const key = fixtureKey(row, { unordered: true });
    if ((fileFixtures.get(key)?.length ?? 0) > 1) issues = [...issues, "duplicate_fixture_in_file"];
    if (issues.length) return report("invalid", issues);
    if (!base.competition) return report("invalid", ["unknown_competition"]);

    const exact = archiveFixtures.get(key) ?? [];
    if (exact.length > 1) return report("review", ["multiple_archive_matches"], exact);
    if (exact.length) {
      const [game] = exact;
      if (fixtureKey(game) !== fixtureKey(row)) return report("review", ["reversed_home_and_away"], exact);
      if (game.played === false && row.status === "final") return report("complete_fixture", [], exact);
      if ((game.played === true && row.status === "final" && game.home_score === row.home_score && game.away_score === row.away_score) ||
          (game.played === false && row.status === "scheduled")) return report("unchanged", [], exact);
      return report("review", ["archive_result_differs"], exact);
    }

    const home = teamKey(row.home_team);
    const away = teamKey(row.away_team);
    const date = Date.parse(row.date);
    const nearby = (archivePairs.get(pairKey(row.championship_id, home, away)) ?? [])
      .filter((game) => !game.date || Math.abs(Date.parse(game.date) - date) <= 14 * dayInMs);
    // A scheduled archive row on the same date could have a different spelling or opponent.
    const similar = [...new Set([
      ...nearby,
      ...(scheduledTeamsByDate.get(teamDateKey(row.championship_id, row.date, home)) ?? []),
      ...(scheduledTeamsByDate.get(teamDateKey(row.championship_id, row.date, away)) ?? []),
    ])];
    const reasons = [];
    if (similar.length) reasons.push("possible_archive_match");
    if ([home, away].some((team) => !knownTeams.has(teamDateKey(row.championship_id, null, team)))) reasons.push("unrecognized_team_label");
    return reasons.length ? report("review", reasons, similar) : report("new");
  });
}
