"use client";

import { useState, useTransition, type FormEvent } from "react";
import { redeemPointsAction, giftPointsAction, transferPointsAction } from "@/lib/actions/points";

type PointsPanelProps = {
  referralLink: string;
  points: number;
};

export default function PointsPanel({ referralLink, points }: PointsPanelProps) {
  const [message, setMessage] = useState<{ type: "error" | "success"; text: string } | null>(null);
  const [isPending, startTransition] = useTransition();

  function handleRedeem() {
    setMessage(null);
    startTransition(async () => {
      const result = await redeemPointsAction();
      setMessage(
        result.ok
          ? { type: "success", text: "Redeemed! 7 days of subscription added to your account." }
          : { type: "error", text: result.error },
      );
    });
  }

  function handleGift(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setMessage(null);
    const form = event.currentTarget;
    const formData = new FormData(form);
    startTransition(async () => {
      const result = await giftPointsAction(formData);
      setMessage(
        result.ok
          ? { type: "success", text: "Gifted! They now have 7 extra days of subscription." }
          : { type: "error", text: result.error },
      );
      if (result.ok) form.reset();
    });
  }

  function handleTransfer(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setMessage(null);
    const form = event.currentTarget;
    const formData = new FormData(form);
    startTransition(async () => {
      const result = await transferPointsAction(formData);
      setMessage(
        result.ok
          ? { type: "success", text: "Points transferred." }
          : { type: "error", text: result.error },
      );
      if (result.ok) form.reset();
    });
  }

  return (
    <div className="space-y-4">
      <div>
        <p className="text-2xl font-bold">{points.toLocaleString()} points</p>
        <p className="mt-1 text-xs text-muted">
          Your referral link:{" "}
          <code className="rounded bg-surface-raised px-1.5 py-0.5 text-foreground">{referralLink}</code>
        </p>
      </div>

      {message && (
        <div
          className={`rounded-md border px-3 py-2 text-sm ${
            message.type === "success"
              ? "border-success/40 bg-success/10 text-success"
              : "border-danger/40 bg-danger/10 text-danger"
          }`}
        >
          {message.text}
        </div>
      )}

      <div className="grid gap-4 sm:grid-cols-3">
        <div className="rounded-md border border-border p-3">
          <p className="text-sm font-medium">Redeem for yourself</p>
          <p className="mt-1 text-xs text-muted">100 points → 7 days of subscription</p>
          <button
            type="button"
            onClick={handleRedeem}
            disabled={isPending || points < 100}
            className="mt-2 w-full rounded-md border border-border px-3 py-1.5 text-sm font-medium transition-colors hover:border-primary hover:text-primary disabled:cursor-not-allowed disabled:opacity-50"
          >
            Redeem 100 points
          </button>
        </div>

        <form onSubmit={handleGift} className="rounded-md border border-border p-3">
          <p className="text-sm font-medium">Gift a subscription</p>
          <p className="mt-1 text-xs text-muted">100 points → 7 days for someone else</p>
          <input
            name="toUsername"
            placeholder="Their username"
            required
            className="mt-2 w-full rounded-md border border-border bg-surface-raised px-2 py-1.5 text-sm outline-none focus:border-primary"
          />
          <button
            type="submit"
            disabled={isPending || points < 100}
            className="mt-2 w-full rounded-md border border-border px-3 py-1.5 text-sm font-medium transition-colors hover:border-primary hover:text-primary disabled:cursor-not-allowed disabled:opacity-50"
          >
            Gift 100 points
          </button>
        </form>

        <form onSubmit={handleTransfer} className="rounded-md border border-border p-3">
          <p className="text-sm font-medium">Transfer points</p>
          <p className="mt-1 text-xs text-muted">100–1000 points to another user</p>
          <input
            name="toUsername"
            placeholder="Their username"
            required
            className="mt-2 w-full rounded-md border border-border bg-surface-raised px-2 py-1.5 text-sm outline-none focus:border-primary"
          />
          <input
            name="amount"
            type="number"
            min={100}
            max={1000}
            placeholder="Amount (100–1000)"
            required
            className="mt-2 w-full rounded-md border border-border bg-surface-raised px-2 py-1.5 text-sm outline-none focus:border-primary"
          />
          <button
            type="submit"
            disabled={isPending || points < 100}
            className="mt-2 w-full rounded-md border border-border px-3 py-1.5 text-sm font-medium transition-colors hover:border-primary hover:text-primary disabled:cursor-not-allowed disabled:opacity-50"
          >
            Transfer
          </button>
        </form>
      </div>
    </div>
  );
}
