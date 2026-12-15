"use server";

import { prisma } from "@/lib/db";

/**
 * Logs one chapter page view for Trending/Popular ranking. Fires for every
 * visitor regardless of login state (unlike ReadingHistory, which is
 * per-user progress and signed-in only).
 */
export async function recordChapterView(chapterId: string, titleId: string): Promise<void> {
  await prisma.chapterView.create({ data: { chapterId, titleId } });
}
