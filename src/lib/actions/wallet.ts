"use server";

import { randomBytes } from "crypto";
import { revalidatePath } from "next/cache";
import { prisma } from "@/lib/db";
import { requireUser } from "@/lib/auth";
import { createInvoice, isInvoicePaid, QpayConfigError, QpayApiError } from "@/lib/qpay";
import { settleTopUpInvoice } from "@/lib/wallet";
import { SITE_URL } from "@/lib/site";
import { topUpAmountSchema } from "@/lib/validators";

export type CreateTopUpResult =
  | {
      ok: true;
      invoiceDbId: string;
      qrImage: string;
      qrText: string;
      shortUrl: string;
      bankUrls: { name: string; logo: string; link: string }[];
      amount: number;
    }
  | { ok: false; error: string };

/** Creates a QPay invoice for a wallet top-up and stores it as PENDING. */
export async function createTopUpInvoiceAction(formData: FormData): Promise<CreateTopUpResult> {
  const parsed = topUpAmountSchema.safeParse({ amount: formData.get("amount") });
  if (!parsed.success) {
    return { ok: false, error: parsed.error.issues[0]?.message ?? "Invalid amount" };
  }

  let user;
  try {
    user = await requireUser();
  } catch {
    return { ok: false, error: "You must be signed in" };
  }

  const { amount } = parsed.data;
  // QPay caps sender_invoice_no at 45 chars - the user id + timestamp + random
  // suffix we used to build this routinely went over that. Ownership is
  // already tracked via QpayInvoice.userId, so this just needs to be short
  // and unique, which the timestamp + random suffix alone already guarantee.
  const senderInvoiceNo = `tu-${Date.now().toString(36)}-${randomBytes(6).toString("hex")}`;

  let invoice;
  try {
    invoice = await createInvoice({
      senderInvoiceNo,
      amount,
      description: `IsakuAT wallet top-up - ${amount.toLocaleString()}₮`,
      callbackUrl: `${SITE_URL}/api/qpay/callback`,
    });
  } catch (err) {
    if (err instanceof QpayConfigError) {
      return { ok: false, error: "Wallet top-ups aren't available yet - payments are not configured." };
    }
    if (err instanceof QpayApiError) {
      console.error("QPay createInvoice failed:", err.message);
      return { ok: false, error: "QPay couldn't create an invoice right now. Try again shortly." };
    }
    throw err;
  }

  const row = await prisma.qpayInvoice.create({
    data: {
      userId: user.id,
      invoiceId: invoice.invoiceId,
      senderInvoiceNo,
      amount,
      qrText: invoice.qrText,
      qrImage: invoice.qrImage,
      shortUrl: invoice.shortUrl,
    },
  });

  return {
    ok: true,
    invoiceDbId: row.id,
    qrImage: invoice.qrImage,
    qrText: invoice.qrText,
    shortUrl: invoice.shortUrl,
    bankUrls: invoice.bankUrls,
    amount,
  };
}

const HISTORY_PAGE_SIZE = 20;

export async function getWalletHistoryForUser(userId: string) {
  return prisma.walletTransaction.findMany({
    where: { userId },
    orderBy: { createdAt: "desc" },
    take: HISTORY_PAGE_SIZE,
  });
}

export type CheckTopUpResult = { ok: true; paid: boolean } | { ok: false; error: string };

/** Polled by the client while the top-up QR code is on screen. */
export async function checkTopUpInvoiceAction(invoiceDbId: string): Promise<CheckTopUpResult> {
  let user;
  try {
    user = await requireUser();
  } catch {
    return { ok: false, error: "You must be signed in" };
  }

  const invoice = await prisma.qpayInvoice.findUnique({ where: { id: invoiceDbId } });
  if (!invoice || invoice.userId !== user.id) {
    return { ok: false, error: "Invoice not found" };
  }

  if (invoice.status === "PAID") return { ok: true, paid: true };
  if (invoice.status !== "PENDING") return { ok: true, paid: false };

  let paid: boolean;
  try {
    paid = await isInvoicePaid(invoice.invoiceId);
  } catch (err) {
    console.error("QPay isInvoicePaid failed:", err instanceof Error ? err.message : err);
    return { ok: true, paid: false };
  }
  if (!paid) return { ok: true, paid: false };

  await settleTopUpInvoice(invoice.id);
  revalidatePath("/account");
  return { ok: true, paid: true };
}
