"use server";

import { revalidatePath } from "next/cache";
import { prisma } from "@/lib/db";
import { requireUser } from "@/lib/auth";
import { debitWallet } from "@/lib/wallet";
import { SUBSCRIPTION_PRICE_MNT, SUBSCRIPTION_DAYS } from "@/lib/billing";
import type { ActionResult } from "@/lib/actions/auth";

function extendedExpiry(currentExpiry: Date | null): Date {
  const base = currentExpiry && currentExpiry > new Date() ? currentExpiry : new Date();
  const extended = new Date(base);
  extended.setUTCDate(extended.getUTCDate() + SUBSCRIPTION_DAYS);
  return extended;
}

/** Spends SUBSCRIPTION_PRICE_MNT of the current user's wallet balance for 30 days of subscription. */
export async function purchaseSubscriptionWithWalletAction(): Promise<ActionResult> {
  let user;
  try {
    user = await requireUser();
  } catch {
    return { ok: false, error: "You must be signed in" };
  }

  const spent = await debitWallet({
    userId: user.id,
    amount: SUBSCRIPTION_PRICE_MNT,
    type: "SUBSCRIPTION_PURCHASE",
    description: "30-day subscription",
  });
  if (!spent) {
    return { ok: false, error: `You need at least ${SUBSCRIPTION_PRICE_MNT.toLocaleString()}₮ in your wallet` };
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
