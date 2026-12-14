"use server";

import { revalidatePath } from "next/cache";
import { prisma } from "@/lib/db";
import { requireUser } from "@/lib/auth";
import { giftPointsSchema, transferPointsSchema } from "@/lib/validators";
import type { ActionResult } from "@/lib/actions/auth";

const REDEEM_COST = 100;
const REDEEM_SUBSCRIPTION_DAYS = 7;

function extendedExpiry(currentExpiry: Date | null): Date {
  const base = currentExpiry && currentExpiry > new Date() ? currentExpiry : new Date();
  const extended = new Date(base);
  extended.setUTCDate(extended.getUTCDate() + REDEEM_SUBSCRIPTION_DAYS);
  return extended;
}

/**
 * Decrements userId's points by amount, but only if they still have enough -
 * guards against a concurrent spend double-dipping on a stale balance check.
 * Returns whether the spend succeeded.
 */
async function trySpendPoints(userId: string, amount: number): Promise<boolean> {
  const result = await prisma.user.updateMany({
    where: { id: userId, referralPoints: { gte: amount } },
    data: { referralPoints: { decrement: amount } },
  });
  return result.count > 0;
}

/** Spends 100 of the current user's points for 7 days of subscription, for themselves. */
export async function redeemPointsAction(): Promise<ActionResult> {
  let user;
  try {
    user = await requireUser();
  } catch {
    return { ok: false, error: "You must be signed in" };
  }

  const spent = await trySpendPoints(user.id, REDEEM_COST);
  if (!spent) {
    return { ok: false, error: `You need at least ${REDEEM_COST} points to redeem` };
  }

  await prisma.user.update({
    where: { id: user.id },
    data: {
      isSubscribed: true,
      subscriptionExpiresAt: extendedExpiry(user.subscriptionExpiresAt),
    },
  });

  revalidatePath("/account");
  return { ok: true };
}

/** Spends 100 of the current user's points to gift 7 days of subscription to another user. */
export async function giftPointsAction(formData: FormData): Promise<ActionResult> {
  const parsed = giftPointsSchema.safeParse({ toUsername: formData.get("toUsername") });
  if (!parsed.success) {
    return { ok: false, error: parsed.error.issues[0]?.message ?? "Invalid username" };
  }

  let user;
  try {
    user = await requireUser();
  } catch {
    return { ok: false, error: "You must be signed in" };
  }

  const { toUsername } = parsed.data;
  if (toUsername.toLowerCase() === user.username.toLowerCase()) {
    return { ok: false, error: "You can't gift points to yourself" };
  }

  const recipient = await prisma.user.findUnique({ where: { username: toUsername } });
  if (!recipient) {
    return { ok: false, error: "No user found with that username" };
  }

  const spent = await trySpendPoints(user.id, REDEEM_COST);
  if (!spent) {
    return { ok: false, error: `You need at least ${REDEEM_COST} points to gift` };
  }

  await prisma.user.update({
    where: { id: recipient.id },
    data: {
      isSubscribed: true,
      subscriptionExpiresAt: extendedExpiry(recipient.subscriptionExpiresAt),
    },
  });

  revalidatePath("/account");
  return { ok: true };
}

/** Transfers 100-1000 of the current user's points to another user. */
export async function transferPointsAction(formData: FormData): Promise<ActionResult> {
  const parsed = transferPointsSchema.safeParse({
    toUsername: formData.get("toUsername"),
    amount: formData.get("amount"),
  });
  if (!parsed.success) {
    return { ok: false, error: parsed.error.issues[0]?.message ?? "Invalid input" };
  }

  let user;
  try {
    user = await requireUser();
  } catch {
    return { ok: false, error: "You must be signed in" };
  }

  const { toUsername, amount } = parsed.data;
  if (toUsername.toLowerCase() === user.username.toLowerCase()) {
    return { ok: false, error: "You can't transfer points to yourself" };
  }

  const recipient = await prisma.user.findUnique({ where: { username: toUsername } });
  if (!recipient) {
    return { ok: false, error: "No user found with that username" };
  }

  const spent = await trySpendPoints(user.id, amount);
  if (!spent) {
    return { ok: false, error: "You don't have enough points for that transfer" };
  }

  await prisma.user.update({
    where: { id: recipient.id },
    data: { referralPoints: { increment: amount } },
  });

  revalidatePath("/account");
  return { ok: true };
}
