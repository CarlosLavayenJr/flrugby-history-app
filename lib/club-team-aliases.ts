import { neon, NeonDbError } from "@neondatabase/serverless";
import { cache } from "react";
import { floridaDirectorySlugs } from "@/lib/florida-clubs";
import type { TeamProgram } from "@/lib/team-clubs";
import { clubProgramByKey, clubsBySlug, teamIdentityByKey } from "@/lib/team-directory";

const floridaSlugs = new Set(floridaDirectorySlugs);

export function isReviewableTeamKey(key: string) {
  return key !== "bye" && floridaSlugs.has(key) && !clubsBySlug.has(key) &&
    !clubProgramByKey.has(key) && !teamIdentityByKey.has(key);
}

type Assignment = { id: number; team_key: string; club_slug: string; program: TeamProgram };
type Decision = Assignment | { id: number; team_key: string; club_slug: null; program: null };

export const readTeamAliasDecisions = cache(async () => {
  const sql = neon(process.env.DATABASE_URL!);
  try {
    const rows = await sql`
      SELECT id, team_key, club_slug, program FROM public.club_team_aliases WHERE revoked_at IS NULL
    ` as Decision[];
    return rows.filter(({ team_key, club_slug, program }) =>
      isReviewableTeamKey(team_key) && (club_slug === null || clubsBySlug.get(club_slug)?.programs.has(program)));
  } catch (error) {
    if (error instanceof NeonDbError && error.code === "42P01") return null;
    throw error;
  }
});

export async function readClubTeamAliases() {
  return (await readTeamAliasDecisions())?.filter((entry): entry is Assignment => entry.club_slug !== null);
}

export async function saveClubTeamAliasDecision(key: string, target: { slug: string; program: TeamProgram } | null, actor: string) {
  const sql = neon(process.env.DATABASE_URL!);
  const rows = await sql`
    INSERT INTO public.club_team_aliases (team_key, club_slug, program, assigned_by)
    VALUES (${key}, ${target?.slug ?? null}, ${target?.program ?? null}, ${actor})
    ON CONFLICT (team_key) WHERE revoked_at IS NULL DO NOTHING
    RETURNING id
  `;
  return rows.length === 1;
}

export async function revokeClubTeamAlias(id: number, key: string, actor: string) {
  const sql = neon(process.env.DATABASE_URL!);
  const rows = await sql`
    UPDATE public.club_team_aliases SET revoked_at = now(), revoked_by = ${actor}
    WHERE id = ${id} AND team_key = ${key} AND revoked_at IS NULL
    RETURNING id
  `;
  return rows.length === 1;
}
