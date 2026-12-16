"use client";

import Link from "next/link";
import { useState, useTransition } from "react";
import { rateTitleAction } from "@/lib/actions/ratings";

type RatingWidgetProps = {
  titleId: string;
  average: number | null;
  count: number;
  userScore?: number | null;
  userReview?: string | null;
  isLoggedIn: boolean;
};

const SCORES = Array.from({ length: 10 }, (_, i) => i + 1);

export default function RatingWidget({
  titleId,
  average,
  count,
  userScore,
  userReview,
  isLoggedIn,
}: RatingWidgetProps) {
  const [isPending, startTransition] = useTransition();
  const [selectedScore, setSelectedScore] = useState<number | null>(userScore ?? null);
  const [reviewText, setReviewText] = useState(userReview ?? "");
  const [saved, setSaved] = useState(false);

  function submit() {
    if (selectedScore === null) return;
    const formData = new FormData();
    formData.set("titleId", titleId);
    formData.set("score", String(selectedScore));
    formData.set("review", reviewText);
    startTransition(async () => {
      await rateTitleAction(formData);
      setSaved(true);
    });
  }

  return (
    <div className="flex flex-col gap-3">
      <div className="flex items-baseline gap-2">
        <span className="text-2xl font-semibold text-foreground">
          {average !== null ? average.toFixed(1) : "—"}
        </span>
        <span className="text-sm text-muted">
          {count > 0 ? `(${count} rating${count === 1 ? "" : "s"})` : "No ratings yet"}
        </span>
      </div>

      {isLoggedIn ? (
        <div className="flex flex-col gap-2">
          <div className="flex flex-wrap items-center gap-1">
            {SCORES.map((score) => {
              const active = selectedScore === score;
              return (
                <button
                  key={score}
                  type="button"
                  disabled={isPending}
                  onClick={() => {
                    setSelectedScore(score);
                    setSaved(false);
                  }}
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
          </div>

          <textarea
            value={reviewText}
            onChange={(e) => {
              setReviewText(e.target.value);
              setSaved(false);
            }}
            maxLength={500}
            rows={2}
            placeholder="Leave a short review (optional)..."
            className="w-full resize-y rounded-md border border-border bg-surface px-3 py-2 text-sm text-foreground placeholder:text-muted focus:border-primary focus:outline-none"
          />

          <div className="flex items-center gap-3">
            <button
              type="button"
              disabled={isPending || selectedScore === null}
              onClick={submit}
              className="self-start rounded-md bg-primary px-4 py-2 text-sm font-medium text-primary-foreground transition-opacity hover:opacity-90 disabled:opacity-50"
            >
              {userScore != null ? "Update rating" : "Submit rating"}
            </button>
            {selectedScore === null && (
              <span className="text-xs text-muted">Pick a score to rate this title.</span>
            )}
            {saved && <span className="text-xs text-success">Saved!</span>}
          </div>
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
