"use server";

import { revalidatePath } from "next/cache";
import { prisma } from "@/lib/db";
import { requireUser } from "@/lib/auth";
import { commentSchema } from "@/lib/validators";
import { checkCriticBadge } from "@/lib/gamification";
import { checkRateLimit, formatRetryAfter } from "@/lib/rate-limit";
import type { ActionResult } from "@/lib/actions/auth";

export async function addCommentAction(formData: FormData): Promise<ActionResult> {
  const parsed = commentSchema.safeParse({
    titleId: formData.get("titleId"),
    chapterId: formData.get("chapterId") || null,
    parentId: formData.get("parentId") || null,
    body: formData.get("body"),
  });
  if (!parsed.success) {
    return { ok: false, error: parsed.error.issues[0]?.message ?? "Invalid comment" };
  }

  let user;
  try {
    user = await requireUser();
  } catch {
    return { ok: false, error: "You must be signed in to comment" };
  }

  const commentLimit = checkRateLimit("comment", `comment:${user.id}`, 10, 60 * 1000);
  if (!commentLimit.allowed) {
    return { ok: false, error: `Too many comments. Try again in ${formatRetryAfter(commentLimit.retryAfterMs)}.` };
  }

  const { titleId, chapterId, parentId, body } = parsed.data;

  const title = await prisma.title.findUnique({ where: { id: titleId }, select: { slug: true } });
  if (!title) return { ok: false, error: "Title not found" };

  await prisma.comment.create({
    data: { userId: user.id, titleId, chapterId: chapterId ?? null, parentId: parentId ?? null, body },
  });
  await checkCriticBadge(user.id);

  revalidatePath(`/titles/${title.slug}`);
  return { ok: true };
}

export async function deleteCommentAction(commentId: string, titleSlug: string): Promise<ActionResult> {
  let user;
  try {
    user = await requireUser();
  } catch {
    return { ok: false, error: "You must be signed in" };
  }

  const comment = await prisma.comment.findUnique({ where: { id: commentId } });
  if (!comment) return { ok: false, error: "Comment not found" };
  if (comment.userId !== user.id && user.role !== "ADMIN") {
    return { ok: false, error: "Not authorized" };
  }

  await prisma.comment.delete({ where: { id: commentId } });
  revalidatePath(`/titles/${titleSlug}`);
  return { ok: true };
}

export async function getCommentsForTitle(titleId: string) {
  return prisma.comment.findMany({
    where: { titleId },
    orderBy: { createdAt: "desc" },
    include: { user: { select: { id: true, username: true, avatarUrl: true, role: true } } },
  });
}
