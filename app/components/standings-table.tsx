import Link from "next/link";
import { TeamLabel } from "./team-logo";
import type { competitionStandings } from "@/lib/standings";
import { clubProgramByKey, teamHref } from "@/lib/team-directory";

type Props = { table: ReturnType<typeof competitionStandings> } & (
  { fixtures: number; preview?: false } |
  { preview: true; fixtures?: never }
);

export function StandingsTable({ table, fixtures, preview }: Props) {
  if (table.rows.length === 0) return <p className="message">No teams have been recorded for this competition.</p>;
  const unranked = table.rows.every((row) => row.rank === null);

  return (
    <>
      {!preview && <p className="standings-note">
        {table.counted > 0
          ? `Archive standings use ${table.counted} ${table.counted === 1 ? "match" : "matches"} with recorded table points. Marked playoffs are excluded.`
          : fixtures ? "No table points have been recorded yet." : "This competition has no recorded table points."}
      </p>}
      <div className={preview ? "standings-scroll standings-preview" : "standings-scroll"} role="region" aria-label="Standings table" tabIndex={preview ? undefined : 0}>
        <table className={unranked ? "standings-table standings-unranked" : "standings-table"}>
          <caption className="sr-only">Archive standings sorted by table points, then points difference.</caption>
          <thead>
            <tr>
              <th scope="col" className="standing-position"><abbr title="Position">Pos</abbr></th>
              <th scope="col" className="standing-team">Team</th>
              {table.showsPools && <th scope="col" className="standing-wide">Pool</th>}
              <th scope="col"><abbr title="Played">P</abbr></th>
              <th scope="col" className="standing-wide"><abbr title="Won">W</abbr></th>
              <th scope="col" className="standing-wide"><abbr title="Lost">L</abbr></th>
              <th scope="col" className="standing-wide"><abbr title="Drawn">D</abbr></th>
              <th scope="col" className="standing-compact"><abbr title="Wins, losses and draws">W–L–D</abbr></th>
              <th scope="col" className="standing-wide"><abbr title="Points difference">PD</abbr></th>
              <th scope="col" className="standing-wide"><abbr title="Bonus points">BP</abbr></th>
              <th scope="col"><abbr title="Table points">Pts</abbr></th>
            </tr>
          </thead>
          <tbody>
            {table.rows.map((row) => {
              const difference = row.for - row.against;
              return (
                <tr key={row.slug}>
                  <td className="standing-position">{row.rank ?? "—"}</td>
                  <th scope="row" className="standing-team">
                    {row.hasMatch || clubProgramByKey.has(row.slug)
                      ? <Link href={teamHref(row.name)} prefetch={false}><TeamLabel name={row.name} slug={row.slug} /></Link>
                      : <TeamLabel name={row.name} slug={row.slug} />}
                    {row.pool && <span className="pool-label standing-compact-pool">{row.pool}</span>}
                  </th>
                  {table.showsPools && <td className="standing-wide">{row.pool ? <span className="pool-label">{row.pool}</span> : "—"}</td>}
                  <td>{row.played}</td>
                  <td className="standing-wide">{row.wins}</td><td className="standing-wide">{row.losses}</td><td className="standing-wide">{row.draws}</td>
                  <td className="standing-compact">{row.wins}–{row.losses}–{row.draws}</td>
                  <td className="standing-wide">{difference > 0 ? `+${difference}` : difference}</td>
                  <td className="standing-wide">{row.bonus}</td>
                  <td className="standing-points">{row.points}</td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </>
  );
}
