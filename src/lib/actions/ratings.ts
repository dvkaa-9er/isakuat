"use server";

import { revalidatePath } from "next/cache";
import { prisma } from "@/lib/db";
import { requireUser } from "@/lib/auth";
import { ratingSchema } from "@/lib/validators";
import { checkCriticBadge } from "@/lib/gamification";
import type { ActionResult } from "@/lib/actions/auth";

export async function rateTitleAction(formData: FormData): Promise<ActionResult> {
  const parsed = ratingSchema.safeParse({
    titleId: formData.get("titleId"),
    score: formData.get("score"),
  });
  if (!parsed.success) {
    return { ok: false, error: "Invalid rating" };
  }

  let user;
  try {
    user = await requireUser();
  } catch {
    return { ok: false, error: "You must be signed in to rate" };
  }

  const { titleId, score } = parsed.data;
  const title = await prisma.title.findUnique({ where: { id: titleId }, select: { slug: true } });
  if (!title) return { ok: false, error: "Title not found" };

  await prisma.rating.upsert({
    where: { userId_titleId: { userId: user.id, titleId } },
    update: { score },
    create: { userId: user.id, titleId, score },
  });
  await checkCriticBadge(user.id);

  revalidatePath(`/titles/${title.slug}`);
  return { ok: true };
}

export async function getTitleRatingSummary(titleId: string) {
  const agg = await prisma.rating.aggregate({
    where: { titleId },
    _avg: { score: true },
    _count: { score: true },
  });
  return {
    average: agg._avg.score ?? null,
    count: agg._count.score,
  };
}
