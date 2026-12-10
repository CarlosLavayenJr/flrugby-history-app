"use server";

import { revalidatePath } from "next/cache";
import { notFound, redirect } from "next/navigation";
import { adminAuthConfigured, getAdminAccount, signIn, signOut } from "@/lib/admin-auth";
import { readClubDisplayNames, updateClubDisplayName } from "@/lib/club-display-names";
import { readTeamAliasDecisions, revokeClubTeamAlias, saveClubTeamAliasDecision } from "@/lib/club-team-aliases";
import { teamPrograms } from "@/lib/team-clubs";
import { clubsBySlug } from "@/lib/team-directory";
import { listFloridaTeams, listReviewableTeamLabels } from "@/lib/teams";

function refreshAliasPages(status: "saved" | "separate" | "restored") {
  revalidatePath("/teams");
  revalidatePath("/teams/[slug]", "page");
  revalidatePath("/api/teams");
  revalidatePath("/sitemap.xml");
  redirect(`/admin/aliases?status=${status}`);
}

export async function saveTeamAlias(form: FormData) {
  const accountId = await getAdminAccount();
  if (!accountId) redirect("/admin");
  const key = form.get("key");
  const target = form.get("target");
  if (typeof key !== "string" || typeof target !== "string") notFound();

  let assignment = null;
  if (target !== "separate") {
    const [slug, selectedProgram, ...extra] = target.split(":");
    const program = teamPrograms.find((entry) => entry === selectedProgram);
    if (extra.length || !program || !clubsBySlug.get(slug)?.programs.has(program)) redirect("/admin/aliases?status=invalid");
    assignment = { slug, program };
  }
  if (!(await readTeamAliasDecisions())) redirect("/admin/aliases?status=unavailable");
  if (!(await listReviewableTeamLabels()).some((entry) => entry.key === key)) notFound();

  if (!(await saveClubTeamAliasDecision(key, assignment, accountId))) redirect("/admin/aliases?status=conflict");
  refreshAliasPages(assignment ? "saved" : "separate");
}

export async function undoTeamAlias(form: FormData) {
  const accountId = await getAdminAccount();
  if (!accountId) redirect("/admin");
  const key = form.get("key");
  const id = form.get("assignment");
  if (typeof key !== "string" || typeof id !== "string" || !/^[1-9]\d{0,9}$/.test(id) || Number(id) > 2147483647) notFound();
  const assignment = (await readTeamAliasDecisions())?.find((entry) => entry.id === Number(id) && entry.team_key === key);
  if (!assignment || !(await revokeClubTeamAlias(assignment.id, key, accountId))) redirect("/admin/aliases?status=conflict");
  refreshAliasPages("restored");
}

export async function signInToAdmin() {
  if (!adminAuthConfigured()) notFound();
  await signIn("github", { redirectTo: "/admin" });
}

export async function signOutOfAdmin() {
  if (!adminAuthConfigured()) notFound();
  await signOut({ redirectTo: "/admin" });
}

export async function saveClubDisplayName(form: FormData) {
  const accountId = await getAdminAccount();
  if (!accountId) redirect("/admin");

  const slug = form.get("slug");
  const submittedName = form.get("displayName");
  const submittedRevision = form.get("revision");
  if (typeof slug !== "string" || !/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(slug)) notFound();
  const href = `/admin?club=${slug}`;
  const name = typeof submittedName === "string" ? submittedName.trim().replace(/\s+/g, " ") : "";
  if (!name || name.length > 100 || /\p{Cc}/u.test(name) || typeof submittedRevision !== "string" || !/^\d{1,9}$/.test(submittedRevision)) {
    redirect(`${href}&status=invalid`);
  }

  const [teams, displayNames] = await Promise.all([listFloridaTeams(), readClubDisplayNames(slug)]);
  const team = teams.find((entry) => entry.slug === slug);
  if (!team) notFound();
  if (!displayNames) redirect(`${href}&status=unavailable`);
  const current = displayNames.get(slug);
  const revision = Number(submittedRevision);
  if ((current?.revision ?? 0) !== revision) redirect(`${href}&status=conflict`);
  if (name === (current?.display_name ?? team.name)) redirect(href);

  const changed = await updateClubDisplayName({ slug, name, baseName: team.name, revision, accountId });
  if (!changed) redirect(`${href}&status=conflict`);

  revalidatePath("/teams");
  revalidatePath(`/teams/${slug}`);
  revalidatePath("/api/teams");
  redirect(`${href}&status=saved`);
}
