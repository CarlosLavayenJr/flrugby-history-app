import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { adminAuthConfigured, getAdminAccount } from "@/lib/admin-auth";
import { listClubDisplayNameChanges, readClubDisplayNames } from "@/lib/club-display-names";
import { filterTeams, teamProfileHref } from "@/lib/team-directory";
import { listFloridaTeams } from "@/lib/teams";
import { saveClubDisplayName, signInToAdmin, signOutOfAdmin } from "./actions";

export const metadata: Metadata = { title: "Club admin", robots: { index: false, follow: false } };
export const dynamic = "force-dynamic";

const statusMessages: Record<string, string> = {
  saved: "Club name saved.",
  conflict: "This club was updated while you were editing. Review the current name and try again.",
  invalid: "Enter a club name between 1 and 100 characters.",
  unavailable: "The club admin database migration is pending.",
};

const auditDate = new Intl.DateTimeFormat("en-US", {
  timeZone: "America/New_York", dateStyle: "medium", timeStyle: "short",
});

export default async function AdminPage({ searchParams }: PageProps<"/admin">) {
  if (!adminAuthConfigured()) notFound();
  const accountId = await getAdminAccount();
  if (!accountId) {
    return (
      <main className="wrap team-page">
        <h1>Club admin</h1>
        <form action={signInToAdmin}><button className="primary" type="submit">Sign in with GitHub</button></form>
      </main>
    );
  }

  const [params, teams] = await Promise.all([searchParams, listFloridaTeams()]);
  const term = typeof params.q === "string" ? params.q.slice(0, 100) : "";
  const selected = typeof params.club === "string" ? teams.find(({ slug }) => slug === params.club) : undefined;
  if (params.club && !selected) notFound();
  const overrides = selected ? await readClubDisplayNames(selected.slug) : null;
  const override = selected ? overrides?.get(selected.slug) : undefined;
  const revision = override?.revision ?? 0;
  const displayName = override?.display_name ?? selected?.name;
  const changes = selected && override ? await listClubDisplayNameChanges(selected.slug, revision) : [];
  const status = typeof params.status === "string" && Object.hasOwn(statusMessages, params.status) ? statusMessages[params.status] : undefined;

  return (
    <main className="wrap team-page">
      <div className="hub-section-heading">
        <h1>Club admin</h1>
        <form action={signOutOfAdmin}><button type="submit" className="secondary">Sign out</button></form>
      </div>
      <Link className="secondary" href="/admin/imports">Match imports</Link>
      <Link className="secondary" href="/admin/scores">Score corrections</Link>
      {status && <p className="message" role="status">{status}</p>}
      {selected ? (
        <section aria-labelledby="admin-club-name">
          <Link className="back-link" href="/admin">← Clubs</Link>
          <h2 id="admin-club-name">{displayName}</h2>
          <p><Link href={teamProfileHref(selected.slug)}>View public profile</Link></p>
          {overrides ? (
            <form className="filters" action={saveClubDisplayName}>
              <input type="hidden" name="slug" value={selected.slug} />
              <input type="hidden" name="revision" value={revision} />
              <label>Display name <input name="displayName" defaultValue={displayName} maxLength={100} required /></label>
              <button className="primary" type="submit">Save name</button>
            </form>
          ) : <p className="message">The club admin database migration is pending.</p>}
          {changes.length > 0 && (
            <section aria-labelledby="admin-club-history">
              <h3 id="admin-club-history">Name changes</h3>
              <ul>
                {changes.map((change) => (
                  <li key={change.revision}>
                    {change.previous_name} → {change.display_name} · <time dateTime={change.changed_at}>{auditDate.format(new Date(change.changed_at))}</time> · GitHub account {change.github_account_id}
                  </li>
                ))}
              </ul>
              <form action={saveClubDisplayName}>
                <input type="hidden" name="slug" value={selected.slug} />
                <input type="hidden" name="revision" value={revision} />
                <input type="hidden" name="displayName" value={changes[0].previous_name} />
                <button className="secondary" type="submit">Restore previous name</button>
              </form>
            </section>
          )}
        </section>
      ) : (
        <section aria-labelledby="admin-club-directory">
          <h2 id="admin-club-directory">Florida clubs</h2>
          <form className="filters" action="/admin">
            <label>Search clubs <input type="search" name="q" defaultValue={term} maxLength={100} /></label>
            <button className="primary" type="submit">Search</button>
          </form>
          <ul className="team-grid">
            {filterTeams(teams, term).map((team) => (
              <li key={team.slug}>
                <Link className="team-card" href={`/admin?club=${team.slug}`} prefetch={false}>
                  <span className="team-directory-entry"><strong>{team.name}</strong></span>
                </Link>
              </li>
            ))}
          </ul>
        </section>
      )}
    </main>
  );
}
