"use server";

import { revalidatePath } from "next/cache";
import { notFound, redirect } from "next/navigation";
import { adminAuthConfigured, getAdminAccount, signIn, signOut } from "@/lib/admin-auth";
import { readClubDisplayNames, updateClubDisplayName } from "@/lib/club-display-names";
import { listFloridaTeams } from "@/lib/teams";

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
