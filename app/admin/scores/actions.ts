"use server";

import { revalidatePath } from "next/cache";
import { notFound, redirect } from "next/navigation";
import { getAdminAccount } from "@/lib/admin-auth";
import { matchIdInput, readEditableScoreMatch, saveScoreCorrection, scoreCorrectionsAvailable } from "@/lib/admin-match-scores";
import { matchHref } from "@/lib/game-records";
import { competitionHref } from "@/lib/competition-catalog";

function scoreInput(value: FormDataEntryValue | null) {
  if (typeof value !== "string" || !/^\d{1,10}$/.test(value)) return null;
  const score = Number(value);
  return score <= 2147483647 ? score : null;
}

export async function correctMatchScore(form: FormData) {
  const account = await getAdminAccount();
  if (!account) redirect("/admin");
  const id = matchIdInput(form.get("match"));
  if (id === null) notFound();
  const href = `/admin/scores?match=${id}`;
  const revision = form.get("revision");
  const submittedReason = form.get("reason");
  const reason = typeof submittedReason === "string" ? submittedReason.trim() : "";
  const home = scoreInput(form.get("homeScore"));
  const away = scoreInput(form.get("awayScore"));
  if (typeof revision !== "string" || !/^\d{1,10}$/.test(revision) ||
    home === null || away === null || !reason || reason.length > 400 || reason.includes("\0")) {
    redirect(`${href}&status=invalid`);
  }

  const match = await readEditableScoreMatch(id);
  if (!match) notFound();
  if (!(await scoreCorrectionsAvailable())) redirect(`${href}&status=setup`);
  const outcome = await saveScoreCorrection({ id, revision, scores: [home, away], account, reason });
  if (outcome === "saved") {
    revalidatePath("/");
    revalidatePath(matchHref(id));
    revalidatePath("/matches");
    revalidatePath("/teams/[slug]", "page");
    revalidatePath("/api/games");
    if (match.championship_id !== null) revalidatePath(competitionHref(match.championship_id));
  }
  redirect(`${href}&status=${outcome}`);
}
