"use client";

import { useEffect, useRef, useState, useTransition } from "react";
import { createTopUpInvoiceAction, checkTopUpInvoiceAction, type CreateTopUpResult } from "@/lib/actions/wallet";
import { WALLET_TOPUP_AMOUNTS } from "@/lib/validators";

type Invoice = Extract<CreateTopUpResult, { ok: true }>;

const POLL_INTERVAL_MS = 3000;
const MAX_POLLS = 100; // ~5 minutes

export default function WalletTopUp() {
  const [isPending, startTransition] = useTransition();
  const [error, setError] = useState<string | null>(null);
  const [invoice, setInvoice] = useState<Invoice | null>(null);
  const [paid, setPaid] = useState(false);
  const [gaveUp, setGaveUp] = useState(false);
  const pollCount = useRef(0);

  function startTopUp(amount: number) {
    setError(null);
    setPaid(false);
    setGaveUp(false);
    pollCount.current = 0;
    startTransition(async () => {
      const formData = new FormData();
      formData.set("amount", String(amount));
      const result = await createTopUpInvoiceAction(formData);
      if (!result.ok) {
        setError(result.error);
        return;
      }
      setInvoice(result);
    });
  }

  useEffect(() => {
    if (!invoice || paid || gaveUp) return;

    const interval = setInterval(async () => {
      pollCount.current += 1;
      const result = await checkTopUpInvoiceAction(invoice.invoiceDbId);
      if (result.ok && result.paid) {
        setPaid(true);
      } else if (pollCount.current >= MAX_POLLS) {
        setGaveUp(true);
      }
    }, POLL_INTERVAL_MS);

    return () => clearInterval(interval);
  }, [invoice, paid, gaveUp]);

  if (paid) {
    return (
      <div className="rounded-md border border-success/40 bg-success/10 p-4 text-sm text-success">
        Payment received! Your wallet balance has been updated.
      </div>
    );
  }

  if (invoice) {
    return (
      <div className="rounded-md border border-border p-4">
        <p className="text-sm font-medium">Scan to pay {invoice.amount.toLocaleString()}₮</p>
        <img
          src={`data:image/png;base64,${invoice.qrImage}`}
          alt="QPay QR code"
          className="mt-3 h-48 w-48 rounded-md border border-border bg-white p-2"
        />
        {invoice.bankUrls.length > 0 && (
          <div className="mt-3 flex flex-wrap gap-2">
            {invoice.bankUrls.map((bank) => (
              <a
                key={bank.link}
                href={bank.link}
                className="rounded-md border border-border px-2 py-1 text-xs transition-colors hover:border-primary hover:text-primary"
              >
                {bank.name}
              </a>
            ))}
          </div>
        )}
        {gaveUp ? (
          <p className="mt-3 text-xs text-muted">
            Still haven&apos;t seen the payment. If you already paid, it can take a minute to confirm -
            refresh this page shortly. Otherwise, start over below.
          </p>
        ) : (
          <p className="mt-3 text-xs text-muted">Waiting for payment - this checks automatically every few seconds.</p>
        )}
        <button
          type="button"
          onClick={() => setInvoice(null)}
          className="mt-2 text-xs text-muted hover:underline"
        >
          Choose a different amount
        </button>
      </div>
    );
  }

  return (
    <div>
      {error && <p className="mb-2 text-sm text-danger">{error}</p>}
      <div className="flex flex-wrap gap-2">
        {WALLET_TOPUP_AMOUNTS.map((amount) => (
          <button
            key={amount}
            type="button"
            disabled={isPending}
            onClick={() => startTopUp(amount)}
            className="rounded-md border border-border px-3 py-2 text-sm font-medium transition-colors hover:border-primary hover:text-primary disabled:cursor-not-allowed disabled:opacity-50"
          >
            {amount.toLocaleString()}₮
          </button>
        ))}
      </div>
    </div>
  );
}
