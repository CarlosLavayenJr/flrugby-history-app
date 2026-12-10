"use server";

import { revalidatePath } from "next/cache";
import { notFound, redirect } from "next/navigation";
import { getAdminAccount } from "@/lib/admin-auth";
import {
  approveImportDraft, createImportDraft, discardImportDraft, importDraftsAvailable, isMatchImportDraftId,
} from "@/lib/admin-match-imports";
import { ImportApprovalError } from "@/lib/apply-match-import.mjs";
import { isImportSource } from "@/lib/match-import.mjs";

export async function uploadMatchImport(form: FormData) {
  const account = await getAdminAccount();
  if (!account) redirect("/admin");
  const source = form.get("source");
  const file = form.get("csv");
  if (typeof source !== "string" || !isImportSource(source) || !(file instanceof File) || !file.size || file.size > 750 * 1024) {
    redirect("/admin/imports?status=file");
  }
  if (!(await importDraftsAvailable())) redirect("/admin/imports?status=setup");

  let contents;
  try {
    contents = new TextDecoder("utf-8", { fatal: true }).decode(await file.arrayBuffer());
  } catch {
    redirect("/admin/imports?status=file");
  }

  let id;
  try {
    id = await createImportDraft(account, source, contents);
  } catch (error) {
    if (error instanceof ImportApprovalError) redirect("/admin/imports?status=format");
    throw error;
  }
  redirect(`/admin/imports?draft=${id}`);
}

export async function applyMatchImport(form: FormData) {
  const account = await getAdminAccount();
  if (!account) redirect("/admin");
  const id = form.get("draft");
  if (!isMatchImportDraftId(id)) notFound();
  try {
    await approveImportDraft(id, account);
  } catch (error) {
    if (error instanceof ImportApprovalError) redirect(`/admin/imports?draft=${id}&status=review`);
    if (typeof error === "object" && error && "code" in error && (error.code === "55P03" || error.code === "57014")) {
      redirect(`/admin/imports?draft=${id}&status=busy`);
    }
    throw error;
  }
  revalidatePath("/");
  revalidatePath("/competitions", "layout");
  revalidatePath("/matches", "layout");
  revalidatePath("/teams", "layout");
  revalidatePath("/api/games");
  revalidatePath("/api/championships");
  revalidatePath("/api/teams");
  revalidatePath("/sitemap.xml");
  redirect(`/admin/imports?draft=${id}`);
}

export async function removeMatchImport(form: FormData) {
  const account = await getAdminAccount();
  if (!account) redirect("/admin");
  const id = form.get("draft");
  if (!isMatchImportDraftId(id)) notFound();
  await discardImportDraft(id, account);
  redirect("/admin/imports");
}
