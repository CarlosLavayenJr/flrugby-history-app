import Link from "next/link";
import { competitionHref, type Competition } from "@/lib/competition-catalog";
import { matchCountLabel } from "@/lib/team-directory";

export function CompetitionCard({ competition }: { competition: Competition }) {
  return (
    <Link className="competition-card" href={competitionHref(competition.id)} prefetch={false}>
      <span className="competition-card-category">
        {competition.category}{competition.draft && " · Draft"}
      </span>
      <strong>{competition.name}</strong>
      <span className="competition-card-footer">
        {matchCountLabel(competition.matches)}
        <span aria-hidden="true">↗</span>
      </span>
    </Link>
  );
}
