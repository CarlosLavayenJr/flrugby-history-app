# Florida Rugby History

A searchable archive of Florida rugby matches and championships.

## Local development

1. Run `npm ci`.
2. Set `DATABASE_URL` in `.env.local` to a Neon PostgreSQL database with the archive's `games` and `championships` tables.
3. Run `npm run dev` and open [localhost:3000](http://localhost:3000).

The archive uses the existing database and ships without a database dump. Run `npm run lint` and `npm run build` to check changes.

Set `SITE_URL` to the public origin on deployment to populate canonical match links, `robots.txt`, and `sitemap.xml`. When available, the app defaults to the Vercel production hostname.

## Archive API

- `GET /api/championships` returns championship IDs and titles.
- `GET /api/games` returns a page of up to 50 matches and the total matching count. It accepts `championship`, `team`, `played` (`true` or `false`), `dateFrom` and `dateTo` (`YYYY-MM-DD`, inclusive), a one-based `page`, and optional `order=asc` for chronological order.
- `GET /api/teams` returns Florida directory entries with archived aliases, available programs, unique match counts, and location when available.

## Club admin

`/admin` lets one authorized GitHub account update Florida club display names. The directory and club profiles show the saved name. Club URLs, historical match labels, and standings preserve their original identifiers. Each change records the previous name, the editor’s GitHub account ID, and the time. Restoring the previous name creates another audit entry.

1. Apply `db/migrations/002_club_display_names.sql` to the Neon database for the environment.
2. Create a GitHub OAuth app with a callback URL like `https://flrugby.com/api/auth/callback/github` for production or `http://localhost:3000/api/auth/callback/github` for local development.
3. Set `AUTH_GITHUB_ID`, `AUTH_GITHUB_SECRET`, a randomly generated `AUTH_SECRET`, and `ADMIN_GITHUB_ACCOUNT_ID` in the server environment. The admin account ID is the numeric GitHub user ID. `gh api users/YOUR_GITHUB_LOGIN --jq .id` returns it.
4. Open `/admin` and select a club to edit. Use a separate Neon branch when testing the workflow from a deployment preview.

## Team identities

`lib/team-clubs.ts` assigns reviewed archive labels to clubs and their Men’s, Youth, or Women’s programs. The team directory shows one entry per reviewed club, and old squad URLs open the relevant program. Florida directory entries use Youth when neither a reviewed program nor competition records classify them.

`lib/team-aliases.ts` maps alternate names for the same squad. Use club entries for distinct squads from the same club. Match records retain their original labels, and standings aggregate by squad so two sides from the same club can have separate records.

## Florida club directory

`lib/florida-club-directory.json` stores public club names, Florida locations, founding years, websites, RugbyFL club IDs, and historical labels linked to those IDs. `lib/florida-clubs.ts` applies reviewed associations and determines which archive entries appear in the team search. Visiting opponents still have match records and linked archive profiles.

Run `python3 scripts/refresh-florida-clubs.py` to refresh public details and discover clubs in the latest RugbyFL directory. The refresh carries forward historical label links. The website reads the saved snapshot and makes no live requests to RugbyFL.

The Teams map groups records by their listed club city and county. Its local geometry uses the [2025 Census cartographic boundaries](https://www.census.gov/geographies/mapping-files/time-series/geo/cartographic-boundary.2025.html) and [Florida place points](https://www2.census.gov/geo/docs/maps-data/data/gazetteer/2025_Gazetteer/2025_gaz_place_12.txt). The directory defaults to descending archived match count.

## Team crests

`lib/team-logos.json` maps normalized team slugs to locally served crests in `public/team-logos`. Multiple squads may share a crest when their club affiliation is verified. Sources for each asset are kept in `lib/team-logo-sources.json`. Florida directory entries without a verified crest display initials and appear under `/teams?crests=missing` for review.

## Competition standings

RugbyFL season and category metadata are keyed by championship ID in `lib/competition-metadata.ts`. Verified pool assignments are stored separately in `lib/competition-pools.ts`.

Archive standings count scored matches with a nonzero recorded table-points award or deduction on at least one side. They exclude marked knockout matches, explicitly non-points results, bye entries and games where both labels resolve to the same team. Pools are ranked separately when they are known. The sort uses table points followed by points difference. The full results and fixture views preserve the remaining records.

## Published season data

`lib/seasons/2026-2027.json` is a snapshot of RugbyFL's published 2026–27 competitions, team lists, fixtures, and results, checked December 8, 2026. The app reads it alongside Neon. A Neon record takes precedence for a fixture with the same competition, date, home team, and away team. The snapshot preserves draft status.

## Match pages

`/matches/[id]` uses the saved match ID. Published snapshot matches use negative IDs. If a matching fixture is later imported into Neon, its original link redirects to the stored match.

The existing columns supply dates, participants, results, notes, tries, and competition points. Match pages also read an optional `games.match_details` JSON object, defined in `lib/matches.ts`, for kickoff timestamps with an offset, venue and address, officials, video, scheduling status, and additional home and away statistics. Apply `db/migrations/001_match_details.sql` before writing those fields to Neon. Existing databases can serve match pages before the migration. Verified published details for selected current matches are kept in `lib/seasons/2026-2027-match-details.json`.

## Preview match imports

Run `npm run --silent import:preview -- SOURCE results.csv` from the repository root. Give each row a stable ID from that source. The command compares results with Neon and the saved season snapshot using a read-only database transaction and prints a JSON report.

```csv
source_match_id,championship_id,date,home_team,away_team,status,home_score,away_score
example-123,202,2027-03-13,Tampa Krewe (D2),Lakeland (D3),scheduled,,
```

Use a championship ID already shown by `/api/championships`. Use a date in `YYYY-MM-DD` format, blank scores for `scheduled`, and both scores for `final`. The report distinguishes new records, completed fixtures, unchanged records, rows needing review, and invalid rows. Results with different scores, reversed teams, competing records, or unfamiliar team labels require review. Each row includes the source file line and any matching archive IDs. Exit code 2 means the report contains rows requiring attention, and 1 indicates a file, format, or database error. The utility accepts UTF-8 CSV files up to 2 MiB.

### Apply a reviewed import

Apply `db/migrations/004_match_import_ledger.sql` to the target database. Generate the preview against the same database used to apply it.

```sh
npm run --silent import:preview -- SOURCE results.csv > reviewed-preview.json
npm run --silent import:apply -- SOURCE results.csv reviewed-preview.json
```

Review the report before running the second command. The entire file must clear validation and conflict checks. The apply command compares the reviewed report again inside its write transaction, records the source identifiers and archive match IDs, and returns a receipt. Repeating an applied file with its original report returns the saved receipt. Completing a fixture in Neon retains its ID and other stored data. A final score alone leaves tries and competition points as recorded. Start with a separate Neon branch when testing an import.

With club admin sign-in configured, apply `db/migrations/005_admin_match_import_drafts.sql` to use `/admin/imports`. Browser uploads accept UTF-8 CSV files up to 750 KiB. Each review stays available to its uploader for 24 hours. Approved browser imports record the approver’s GitHub account ID in the ledger. The original upload is cleared after approval or when the preview is discarded. A later upload clears expired drafts belonging to that account.

### Correct a recorded score

Apply `db/migrations/006_match_score_changes.sql` to enable edits from `/admin/scores`. Look up a played match stored in Neon by team name, match ID, or its FLRugby URL. Both scores and a reason are required. The game keeps its existing URL and stored tries and league points. Each edit records the old scores, new scores, reason, time, and editor’s GitHub account ID. If another write changes the match while you are editing, review the current score before resubmitting.
