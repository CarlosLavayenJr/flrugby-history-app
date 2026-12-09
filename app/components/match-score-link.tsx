import Link from "next/link";
import { finalScore, hasMatchPage, matchHref, matchTitle, type GameRecord } from "@/lib/game-records";

export function MatchScoreLink({ game, fallback = "—" }: { game: GameRecord; fallback?: string }) {
  const score = finalScore(game)?.join(" – ");
  if (!hasMatchPage(game)) {
    return <span className="score">{score ?? fallback}</span>;
  }
  const status = score ?? (game.played ? "Score not recorded" : "Fixture");
  return (
    <Link className="score match-score-link" href={matchHref(game.id)} prefetch={false} aria-label={`Match page: ${matchTitle(game)}, ${status}`}>
      {score ?? fallback}
    </Link>
  );
}
