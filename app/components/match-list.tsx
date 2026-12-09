import { TeamLabel } from "./team-logo";
import { MatchScoreLink } from "./match-score-link";
import { gameDateLabel, hasMatchPage, type GameRecord } from "@/lib/game-records";

export function MatchList({ rows, currentCompetitionId }: {
  rows: GameRecord[];
  currentCompetitionId?: number;
}) {
  return (
    <ul className="matches" aria-label="Match records">
      {rows.map((game) => (
        <li key={game.id}>
          <article className="match match-card">
            <div className="match-row">
              <span className="match-meta">
                {game.date && <time dateTime={game.date.slice(0, 10)}>{gameDateLabel(game.date)}</time>}
                {currentCompetitionId !== game.championship_id && <span>{game.championship}</span>}
              </span>
              <span className="scoreline">
                <TeamLabel linked accented name={game.home_team} />
                <MatchScoreLink game={game} />
                <TeamLabel linked accented name={game.away_team} />
              </span>
            </div>
            {hasMatchPage(game)
              ? <span className="match-entry-action" aria-hidden="true">{game.played ? "Match details" : "Fixture details"} <span>→</span></span>
              : game.note && <p className="match-entry-note">{game.note}</p>}
          </article>
        </li>
      ))}
    </ul>
  );
}
