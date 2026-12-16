"use server";

import { revalidatePath } from "next/cache";
import type { Role } from "@prisma/client";
import { prisma } from "@/lib/db";
import { requireAdmin, requireStaff } from "@/lib/auth";
import { announcementSchema, chapterSchema, titleSchema, walletAdjustSchema } from "@/lib/validators";
import { slugify } from "@/lib/slug";
import { saveUploadedImage } from "@/lib/upload";
import { logAdminAction } from "@/lib/audit";
import { creditWallet, debitWallet } from "@/lib/wallet";
import type { ActionResult } from "@/lib/actions/auth";

async function uniqueSlugFor(name: string, excludeId?: string): Promise<string> {
  const base = slugify(name) || "title";
  let candidate = base;
  let suffix = 1;
  // eslint-disable-next-line no-constant-condition
  while (true) {
    const existing = await prisma.title.findUnique({ where: { slug: candidate } });
    if (!existing || existing.id === excludeId) return candidate;
    suffix += 1;
    candidate = `${base}-${suffix}`;
  }
}

export async function createTitleAction(formData: FormData): Promise<ActionResult & { slug?: string }> {
  let actor;
  try {
    actor = await requireStaff();
  } catch {
    return { ok: false, error: "Not authorized" };
  }

  const genreNames = (formData.get("genres") as string | null)?.split(",").map((g) => g.trim()).filter(Boolean) ?? [];

  const parsed = titleSchema.safeParse({
    name: formData.get("name"),
    description: formData.get("description"),
    type: formData.get("type"),
    status: formData.get("status"),
    coverUrl: formData.get("coverUrl") || null,
    genreNames,
    isEditorsPick: formData.get("isEditorsPick") === "on" || formData.get("isEditorsPick") === "true",
  });
  if (!parsed.success) {
    return { ok: false, error: parsed.error.issues[0]?.message ?? "Invalid input" };
  }

  const { name, description, type, status, coverUrl, genreNames: genres, isEditorsPick } = parsed.data;
  const slug = await uniqueSlugFor(name);

  const title = await prisma.title.create({
    data: {
      slug,
      name,
      description,
      type,
      status,
      coverUrl: coverUrl || null,
      isEditorsPick,
      genres: {
        create: await Promise.all(
          genres.map(async (genreName) => ({
            genre: {
              connectOrCreate: {
                where: { name: genreName },
                create: { name: genreName },
              },
            },
          }))
        ),
      },
    },
  });

  await logAdminAction(actor, "title.create", { titleId: title.id, slug: title.slug, name: title.name });

  revalidatePath("/admin/titles");
  revalidatePath("/browse");
  revalidatePath("/");
  return { ok: true, slug: title.slug };
}

export async function updateTitleAction(titleId: string, formData: FormData): Promise<ActionResult> {
  let actor;
  try {
    actor = await requireStaff();
  } catch {
    return { ok: false, error: "Not authorized" };
  }

  const existing = await prisma.title.findUnique({ where: { id: titleId } });
  if (!existing) return { ok: false, error: "Title not found" };

  const genreNames = (formData.get("genres") as string | null)?.split(",").map((g) => g.trim()).filter(Boolean) ?? [];

  const parsed = titleSchema.safeParse({
    name: formData.get("name"),
    description: formData.get("description"),
    type: formData.get("type"),
    status: formData.get("status"),
    coverUrl: formData.get("coverUrl") || null,
    genreNames,
    isEditorsPick: formData.get("isEditorsPick") === "on" || formData.get("isEditorsPick") === "true",
  });
  if (!parsed.success) {
    return { ok: false, error: parsed.error.issues[0]?.message ?? "Invalid input" };
  }

  const { name, description, type, status, coverUrl, genreNames: genres, isEditorsPick } = parsed.data;

  await prisma.$transaction([
    prisma.titleGenre.deleteMany({ where: { titleId } }),
    prisma.title.update({
      where: { id: titleId },
      data: {
        name,
        description,
        type,
        status,
        coverUrl: coverUrl || null,
        isEditorsPick,
        genres: {
          create: await Promise.all(
            genres.map(async (genreName) => ({
              genre: {
                connectOrCreate: {
                  where: { name: genreName },
                  create: { name: genreName },
                },
              },
            }))
          ),
        },
      },
    }),
  ]);

  await logAdminAction(actor, "title.update", { titleId, slug: existing.slug, name });

  revalidatePath("/admin/titles");
  revalidatePath(`/titles/${existing.slug}`);
  revalidatePath("/");
  return { ok: true };
}

export async function deleteTitleAction(titleId: string): Promise<ActionResult> {
  let actor;
  try {
    actor = await requireStaff();
  } catch {
    return { ok: false, error: "Not authorized" };
  }

  const existing = await prisma.title.findUnique({ where: { id: titleId } });
  if (!existing) return { ok: false, error: "Title not found" };

  await prisma.title.delete({ where: { id: titleId } });
  await logAdminAction(actor, "title.delete", { titleId, slug: existing.slug, name: existing.name });

  revalidatePath("/admin/titles");
  revalidatePath("/browse");
  revalidatePath("/");
  return { ok: true };
}

export async function createChapterAction(formData: FormData): Promise<ActionResult & { chapterId?: string }> {
  let actor;
  try {
    actor = await requireStaff();
  } catch {
    return { ok: false, error: "Not authorized" };
  }

  const parsed = chapterSchema.safeParse({
    titleId: formData.get("titleId"),
    number: formData.get("number"),
    name: formData.get("name") || null,
    isPremium: formData.get("isPremium") === "on" || formData.get("isPremium") === "true",
  });
  if (!parsed.success) {
    return { ok: false, error: parsed.error.issues[0]?.message ?? "Invalid input" };
  }

  const title = await prisma.title.findUnique({ where: { id: parsed.data.titleId } });
  if (!title) return { ok: false, error: "Title not found" };

  const existingChapter = await prisma.chapter.findUnique({
    where: { titleId_number: { titleId: parsed.data.titleId, number: parsed.data.number } },
  });
  if (existingChapter) return { ok: false, error: `Chapter ${parsed.data.number} already exists for this title` };

  const chapter = await prisma.chapter.create({
    data: {
      titleId: parsed.data.titleId,
      number: parsed.data.number,
      name: parsed.data.name,
      isPremium: parsed.data.isPremium,
    },
  });

  const pageFiles = formData.getAll("pages").filter((f): f is File => f instanceof File && f.size > 0);
  if (pageFiles.length > 0) {
    const subdir = `${chapter.isPremium ? "premium/" : ""}${title.id}/${chapter.id}`;
    const savedUrls: string[] = [];
    for (const file of pageFiles) {
      const url = await saveUploadedImage(file, subdir);
      savedUrls.push(url);
    }
    await prisma.page.createMany({
      data: savedUrls.map((imageUrl, index) => ({ chapterId: chapter.id, index, imageUrl })),
    });
  }

  await logAdminAction(actor, "chapter.create", {
    chapterId: chapter.id,
    titleId: title.id,
    number: chapter.number,
    isPremium: chapter.isPremium,
    pageCount: pageFiles.length,
  });

  revalidatePath(`/admin/titles/${title.id}`);
  revalidatePath(`/titles/${title.slug}`);
  return { ok: true, chapterId: chapter.id };
}

export async function deleteChapterAction(chapterId: string, titleId: string): Promise<ActionResult> {
  let actor;
  try {
    actor = await requireStaff();
  } catch {
    return { ok: false, error: "Not authorized" };
  }

  const chapter = await prisma.chapter.findUnique({ where: { id: chapterId }, include: { title: true } });
  if (!chapter) return { ok: false, error: "Chapter not found" };

  await prisma.chapter.delete({ where: { id: chapterId } });
  await logAdminAction(actor, "chapter.delete", { chapterId, titleId, number: chapter.number });

  revalidatePath(`/admin/titles/${titleId}`);
  revalidatePath(`/titles/${chapter.title.slug}`);
  return { ok: true };
}

export async function addPagesToChapterAction(chapterId: string, formData: FormData): Promise<ActionResult> {
  let actor;
  try {
    actor = await requireStaff();
  } catch {
    return { ok: false, error: "Not authorized" };
  }

  const chapter = await prisma.chapter.findUnique({
    where: { id: chapterId },
    include: { title: true, pages: { orderBy: { index: "desc" }, take: 1 } },
  });
  if (!chapter) return { ok: false, error: "Chapter not found" };

  const pageFiles = formData.getAll("pages").filter((f): f is File => f instanceof File && f.size > 0);
  if (pageFiles.length === 0) return { ok: false, error: "No files provided" };

  const subdir = `${chapter.isPremium ? "premium/" : ""}${chapter.title.id}/${chapter.id}`;
  let nextIndex = (chapter.pages[0]?.index ?? -1) + 1;
  const data: { chapterId: string; index: number; imageUrl: string }[] = [];
  for (const file of pageFiles) {
    const url = await saveUploadedImage(file, subdir);
    data.push({ chapterId, index: nextIndex, imageUrl: url });
    nextIndex += 1;
  }

  await prisma.page.createMany({ data });
  await logAdminAction(actor, "chapter.addPages", {
    chapterId,
    titleId: chapter.title.id,
    pageCount: pageFiles.length,
  });

  revalidatePath(`/admin/titles/${chapter.title.id}`);
  revalidatePath(`/titles/${chapter.title.slug}/chapter/${chapter.number}`);
  return { ok: true };
}

export async function setUserRoleAction(userId: string, role: Role): Promise<ActionResult> {
  let actor;
  try {
    actor = await requireAdmin();
  } catch {
    return { ok: false, error: "Not authorized" };
  }

  const target = await prisma.user.findUnique({ where: { id: userId } });
  if (!target) return { ok: false, error: "User not found" };

  await prisma.user.update({ where: { id: userId }, data: { role } });
  await logAdminAction(actor, "user.setRole", {
    userId,
    targetEmail: target.email,
    fromRole: target.role,
    toRole: role,
  });

  revalidatePath("/admin/users");
  return { ok: true };
}

/**
 * Manually credits or debits a user's wallet - for refunds and support
 * corrections, never to simulate a QPay payment. Positive amount credits,
 * negative debits (a debit fails with an error if the balance is too low).
 */
export async function adjustWalletAction(formData: FormData): Promise<ActionResult> {
  let actor;
  try {
    actor = await requireAdmin();
  } catch {
    return { ok: false, error: "Not authorized" };
  }

  const parsed = walletAdjustSchema.safeParse({
    userId: formData.get("userId"),
    amount: formData.get("amount"),
    note: formData.get("note"),
  });
  if (!parsed.success) {
    return { ok: false, error: parsed.error.issues[0]?.message ?? "Invalid input" };
  }

  const { userId, amount, note } = parsed.data;
  const target = await prisma.user.findUnique({ where: { id: userId } });
  if (!target) return { ok: false, error: "User not found" };

  const description = `Admin adjustment: ${note}`;
  if (amount > 0) {
    await creditWallet({ userId, amount, type: "ADMIN_ADJUST", description });
  } else {
    const applied = await debitWallet({ userId, amount: -amount, type: "ADMIN_ADJUST", description });
    if (!applied) return { ok: false, error: "User doesn't have enough balance for that debit" };
  }

  await logAdminAction(actor, "wallet.adjust", { userId, targetEmail: target.email, amount, note });

  revalidatePath("/admin/wallet");
  revalidatePath("/account");
  return { ok: true };
}

export async function createAnnouncementAction(formData: FormData): Promise<ActionResult> {
  let actor;
  try {
    actor = await requireStaff();
  } catch {
    return { ok: false, error: "Not authorized" };
  }

  const parsed = announcementSchema.safeParse({
    title: formData.get("title"),
    body: formData.get("body"),
    isActive: formData.get("isActive") === "on" || formData.get("isActive") === "true",
  });
  if (!parsed.success) {
    return { ok: false, error: parsed.error.issues[0]?.message ?? "Invalid input" };
  }

  const announcement = await prisma.announcement.create({ data: parsed.data });
  await logAdminAction(actor, "announcement.create", {
    announcementId: announcement.id,
    title: announcement.title,
  });

  revalidatePath("/admin/announcements");
  revalidatePath("/");
  return { ok: true };
}

export async function updateAnnouncementAction(
  announcementId: string,
  formData: FormData
): Promise<ActionResult> {
  let actor;
  try {
    actor = await requireStaff();
  } catch {
    return { ok: false, error: "Not authorized" };
  }

  const parsed = announcementSchema.safeParse({
    title: formData.get("title"),
    body: formData.get("body"),
    isActive: formData.get("isActive") === "on" || formData.get("isActive") === "true",
  });
  if (!parsed.success) {
    return { ok: false, error: parsed.error.issues[0]?.message ?? "Invalid input" };
  }

  await prisma.announcement.update({ where: { id: announcementId }, data: parsed.data });
  await logAdminAction(actor, "announcement.update", { announcementId, title: parsed.data.title });

  revalidatePath("/admin/announcements");
  revalidatePath("/");
  return { ok: true };
}

export async function deleteAnnouncementAction(announcementId: string): Promise<ActionResult> {
  let actor;
  try {
    actor = await requireStaff();
  } catch {
    return { ok: false, error: "Not authorized" };
  }

  const existing = await prisma.announcement.findUnique({ where: { id: announcementId } });
  if (!existing) return { ok: false, error: "Announcement not found" };

  await prisma.announcement.delete({ where: { id: announcementId } });
  await logAdminAction(actor, "announcement.delete", { announcementId, title: existing.title });

  revalidatePath("/admin/announcements");
  revalidatePath("/");
  return { ok: true };
}
