"use server";

import { revalidatePath } from "next/cache";
import { prisma } from "@/lib/db";
import { requireUser } from "@/lib/auth";
import { checkCollectorBadge } from "@/lib/gamification";
import type { ActionResult } from "@/lib/actions/auth";

export async function toggleBookmarkAction(titleId: string, titleSlug: string): Promise<ActionResult> {
  try {
    const user = await requireUser();

    const existing = await prisma.bookmark.findUnique({
      where: { userId_titleId: { userId: user.id, titleId } },
    });

    if (existing) {
      await prisma.bookmark.delete({ where: { userId_titleId: { userId: user.id, titleId } } });
    } else {
      await prisma.bookmark.create({ data: { userId: user.id, titleId } });
      await checkCollectorBadge(user.id);
    }

    revalidatePath(`/titles/${titleSlug}`);
    revalidatePath("/account");
    return { ok: true };
  } catch {
    return { ok: false, error: "You must be signed in to bookmark" };
  }
}

export async function isBookmarkedByCurrentUser(titleId: string, userId?: string): Promise<boolean> {
  if (!userId) return false;
  const existing = await prisma.bookmark.findUnique({
    where: { userId_titleId: { userId, titleId } },
  });
  return Boolean(existing);
}

export async function getBookmarksForUser(userId: string, limit?: number) {
  return prisma.bookmark.findMany({
    where: { userId },
    include: { title: { select: { slug: true, name: true, coverUrl: true } } },
    orderBy: { createdAt: "desc" },
    ...(limit ? { take: limit } : {}),
  });
}
