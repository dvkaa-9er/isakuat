import "server-only";
import type { WalletTxType } from "@prisma/client";
import { prisma } from "@/lib/db";

/**
 * Credits userId's wallet and writes the matching ledger row, atomically.
 * Always succeeds (a credit never needs a balance guard) and always
 * returns the resulting balance.
 */
export async function creditWallet(params: {
  userId: string;
  amount: number;
  type: WalletTxType;
  description: string;
  qpayInvoiceId?: string;
}): Promise<number> {
  const { userId, amount, type, description, qpayInvoiceId } = params;
  if (amount <= 0) throw new Error("creditWallet amount must be positive");

  return prisma.$transaction(async (tx) => {
    const user = await tx.user.update({
      where: { id: userId },
      data: { walletBalance: { increment: amount } },
    });
    await tx.walletTransaction.create({
      data: { userId, type, amount, balanceAfter: user.walletBalance, description, qpayInvoiceId },
    });
    return user.walletBalance;
  });
}

/**
 * Debits userId's wallet by amount, but only if the balance is still
 * sufficient at write time - guards against a concurrent spend double
 * dipping on a stale balance check, the same way src/lib/actions/points.ts's
 * trySpendPoints does for referral points. Returns false (no ledger row
 * written) if the balance was insufficient.
 */
export async function debitWallet(params: {
  userId: string;
  amount: number;
  type: WalletTxType;
  description: string;
}): Promise<boolean> {
  const { userId, amount, type, description } = params;
  if (amount <= 0) throw new Error("debitWallet amount must be positive");

  return prisma.$transaction(async (tx) => {
    const result = await tx.user.updateMany({
      where: { id: userId, walletBalance: { gte: amount } },
      data: { walletBalance: { decrement: amount } },
    });
    if (result.count === 0) return false;

    const user = await tx.user.findUniqueOrThrow({ where: { id: userId } });
    await tx.walletTransaction.create({
      data: { userId, type, amount: -amount, balanceAfter: user.walletBalance, description },
    });
    return true;
  });
}

/**
 * Marks a PENDING QpayInvoice PAID and credits the wallet, but only once -
 * the status flip is guarded the same way debitWallet guards a balance, so
 * calling this twice for the same invoice (e.g. the webhook and a client
 * poll both landing after QPay confirms payment) credits the wallet exactly
 * once. Returns false if the invoice was already PAID/CANCELLED/EXPIRED or
 * doesn't exist.
 */
export async function settleTopUpInvoice(invoiceDbId: string): Promise<boolean> {
  return prisma.$transaction(async (tx) => {
    const result = await tx.qpayInvoice.updateMany({
      where: { id: invoiceDbId, status: "PENDING" },
      data: { status: "PAID", paidAt: new Date() },
    });
    if (result.count === 0) return false;

    const invoice = await tx.qpayInvoice.findUniqueOrThrow({ where: { id: invoiceDbId } });
    const user = await tx.user.update({
      where: { id: invoice.userId },
      data: { walletBalance: { increment: invoice.amount } },
    });
    await tx.walletTransaction.create({
      data: {
        userId: invoice.userId,
        type: "TOPUP",
        amount: invoice.amount,
        balanceAfter: user.walletBalance,
        description: `QPay top-up (${invoice.senderInvoiceNo})`,
        qpayInvoiceId: invoice.id,
      },
    });
    return true;
  });
}
