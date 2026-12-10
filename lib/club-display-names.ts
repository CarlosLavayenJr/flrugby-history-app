import { neon, NeonDbError } from "@neondatabase/serverless";

type DisplayName = { slug: string; display_name: string; revision: number };
type DisplayNameChange = {
  revision: number;
  previous_name: string;
  display_name: string;
  github_account_id: string;
  changed_at: string;
};

function isMissingTable(error: unknown) {
  return error instanceof NeonDbError && error.code === "42P01";
}

export async function readClubDisplayNames(slug?: string) {
  const sql = neon(process.env.DATABASE_URL!);
  try {
    const rows = await (slug
      ? sql`SELECT slug, display_name, revision FROM public.club_display_names WHERE slug = ${slug}`
      : sql`SELECT slug, display_name, revision FROM public.club_display_names`) as DisplayName[];
    return new Map(rows.map((row) => [row.slug, row]));
  } catch (error) {
    if (isMissingTable(error)) return null;
    throw error;
  }
}

export async function listClubDisplayNameChanges(slug: string, revision: number) {
  const sql = neon(process.env.DATABASE_URL!);
  const changes = await sql`
    SELECT revision, previous_name, display_name, github_account_id, to_jsonb(changed_at) AS changed_at
    FROM public.club_display_name_changes
    WHERE slug = ${slug} AND revision <= ${revision}
    ORDER BY revision DESC
    LIMIT 12
  `;
  return changes as DisplayNameChange[];
}

export async function updateClubDisplayName({ slug, name, baseName, revision, accountId }: {
  slug: string;
  name: string;
  baseName: string;
  revision: number;
  accountId: string;
}) {
  const sql = neon(process.env.DATABASE_URL!);
  const rows = await sql`
    WITH before AS (
      SELECT display_name FROM public.club_display_names WHERE slug = ${slug}
    ), changed AS (
      INSERT INTO public.club_display_names AS existing (slug, display_name, revision)
      SELECT ${slug}, ${name}, 1
      WHERE ${revision}::integer = 0 OR EXISTS (SELECT 1 FROM before)
      ON CONFLICT (slug) DO UPDATE
      SET display_name = EXCLUDED.display_name, revision = existing.revision + 1
      WHERE existing.revision = ${revision}
      RETURNING revision
    )
    INSERT INTO public.club_display_name_changes (slug, revision, previous_name, display_name, github_account_id)
    SELECT ${slug}, revision, COALESCE((SELECT display_name FROM before), ${baseName}), ${name}, ${accountId}
    FROM changed
    RETURNING revision
  `;
  return rows.length === 1;
}
