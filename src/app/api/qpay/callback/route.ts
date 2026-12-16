import { prisma } from "@/lib/db";
import { isInvoicePaid } from "@/lib/qpay";
import { settleTopUpInvoice } from "@/lib/wallet";

// QPay POSTs {"invoice_id": "..."} here once a payment completes. Per QPay's
// own guidance, the callback body is never trusted on its own - it's only a
// prompt to call back into QPay's /v2/payment/check and verify, which is
// what settleTopUpInvoice's caller (isInvoicePaid, below) does. QPay expects
// 200 regardless of outcome, so every path here returns it; a real problem
// is only visible in the server logs.
export const dynamic = "force-dynamic";

export async function POST(request: Request) {
  let invoiceId: unknown;
  try {
    const body = await request.json();
    invoiceId = body?.invoice_id;
  } catch {
    return new Response("ignored", { status: 200 });
  }

  if (typeof invoiceId !== "string" || !invoiceId) {
    return new Response("ignored", { status: 200 });
  }

  try {
    const invoice = await prisma.qpayInvoice.findUnique({ where: { invoiceId } });
    if (!invoice || invoice.status !== "PENDING") {
      return new Response("ok", { status: 200 });
    }

    const paid = await isInvoicePaid(invoice.invoiceId);
    if (paid) {
      await settleTopUpInvoice(invoice.id);
    }
  } catch (err) {
    console.error("QPay callback processing failed:", err instanceof Error ? err.message : err);
  }

  return new Response("ok", { status: 200 });
}
