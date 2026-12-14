"use server";

import { prisma } from "@/lib/db";
import { getCurrentUser } from "@/lib/auth";
import { recordReadingStreak } from "@/lib/gamification";

/**
 * Records that the current user (if signed in) read a chapter.
 * Silently no-ops for anonymous visitors - reading doesn't require an account.
 */
export async function recordReadingProgress(titleId: string, chapterId: string): Promise<void> {
  const user = await getCurrentUser();
  if (!user) return;

  await prisma.readingHistory.upsert({
    where: { userId_titleId: { userId: user.id, titleId } },
    update: { chapterId, readAt: new Date() },
    create: { userId: user.id, titleId, chapterId },
  });

  await recordReadingStreak(user.id);
}

export async function getReadingHistoryForUser(userId: string) {
  return prisma.readingHistory.findMany({
    where: { userId },
    orderBy: { readAt: "desc" },
    include: {
      title: { select: { slug: true, name: true, coverUrl: true } },
      chapter: { select: { number: true, name: true } },
    },
  });
}
