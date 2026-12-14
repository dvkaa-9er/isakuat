"use server";

import { revalidatePath } from "next/cache";
import { prisma } from "@/lib/db";
import { requireUser } from "@/lib/auth";
import type { ActionResult } from "@/lib/actions/auth";

/**
 * DEV STUB: flips the subscription flag directly with no payment taken.
 * There is no payment processor wired up. Before launching with real money,
 * replace this with a Stripe (or similar) checkout + webhook flow that sets
 * isSubscribed/subscriptionExpiresAt only after a confirmed payment event.
 */
export async function devToggleSubscriptionAction(): Promise<ActionResult> {
  let user;
  try {
    user = await requireUser();
  } catch {
    return { ok: false, error: "You must be signed in" };
  }

  const thirtyDaysFromNow = new Date(Date.now() + 30 * 24 * 60 * 60 * 1000);

  await prisma.user.update({
    where: { id: user.id },
    data: user.isSubscribed
      ? { isSubscribed: false, subscriptionExpiresAt: null }
      : { isSubscribed: true, subscriptionExpiresAt: thirtyDaysFromNow },
  });

  revalidatePath("/account");
  return { ok: true };
}
