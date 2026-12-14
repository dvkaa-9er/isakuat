"use client";

import Link from "next/link";
import { useTransition } from "react";
import { rateTitleAction } from "@/lib/actions/ratings";

type RatingWidgetProps = {
  titleId: string;
  average: number | null;
  count: number;
  userScore?: number | null;
  isLoggedIn: boolean;
};

const SCORES = Array.from({ length: 10 }, (_, i) => i + 1);

export default function RatingWidget({
  titleId,
  average,
  count,
  userScore,
  isLoggedIn,
}: RatingWidgetProps) {
  const [isPending, startTransition] = useTransition();

  function submitScore(score: number) {
    const formData = new FormData();
    formData.set("titleId", titleId);
    formData.set("score", String(score));
    startTransition(async () => {
      await rateTitleAction(formData);
    });
  }

  return (
    <div className="flex flex-col gap-2">
      <div className="flex items-baseline gap-2">
        <span className="text-2xl font-semibold text-foreground">
          {average !== null ? average.toFixed(1) : "—"}
        </span>
        <span className="text-sm text-muted">
          {count > 0 ? `(${count} rating${count === 1 ? "" : "s"})` : "No ratings yet"}
        </span>
      </div>

      {isLoggedIn ? (
        <div className="flex flex-wrap items-center gap-1">
          {SCORES.map((score) => {
            const active = userScore === score;
            return (
              <button
                key={score}
                type="button"
                disabled={isPending}
                onClick={() => submitScore(score)}
                aria-pressed={active}
                title={`Rate ${score}`}
                className={
                  active
                    ? "flex h-8 w-8 items-center justify-center rounded border border-primary bg-primary text-xs font-semibold text-primary-foreground disabled:opacity-60"
                    : "flex h-8 w-8 items-center justify-center rounded border border-border text-xs text-muted transition-colors hover:border-primary hover:text-foreground disabled:opacity-60"
                }
              >
                {score}
              </button>
            );
          })}
          {userScore != null && (
            <span className="ml-2 text-xs text-muted">Your rating: {userScore}</span>
          )}
        </div>
      ) : (
        <p className="text-sm text-muted">
          <Link href="/login" className="text-primary hover:underline">
            Log in
          </Link>{" "}
          to rate this title.
        </p>
      )}
    </div>
  );
}
