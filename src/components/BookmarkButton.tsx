"use client";

import Link from "next/link";
import { useState, useTransition } from "react";
import { toggleBookmarkAction } from "@/lib/actions/bookmarks";

type BookmarkButtonProps = {
  titleId: string;
  titleSlug: string;
  initiallyBookmarked: boolean;
  isLoggedIn: boolean;
};

export default function BookmarkButton({
  titleId,
  titleSlug,
  initiallyBookmarked,
  isLoggedIn,
}: BookmarkButtonProps) {
  const [bookmarked, setBookmarked] = useState(initiallyBookmarked);
  const [isPending, startTransition] = useTransition();
  const [error, setError] = useState<string | null>(null);

  if (!isLoggedIn) {
    return (
      <Link
        href="/login"
        className="inline-flex items-center gap-1.5 rounded-md border border-border px-4 py-2 text-sm font-medium text-muted transition-colors hover:border-primary hover:text-foreground"
      >
        <span aria-hidden>☆</span> Bookmark
      </Link>
    );
  }

  function handleClick() {
    setError(null);
    const next = !bookmarked;
    setBookmarked(next);
    startTransition(async () => {
      const result = await toggleBookmarkAction(titleId, titleSlug);
      if (!result.ok) {
        setBookmarked(!next);
        setError(result.error);
      }
    });
  }

  return (
    <div className="flex flex-col gap-1">
      <button
        type="button"
        onClick={handleClick}
        disabled={isPending}
        aria-pressed={bookmarked}
        className={
          bookmarked
            ? "inline-flex items-center gap-1.5 rounded-md bg-primary px-4 py-2 text-sm font-medium text-primary-foreground transition-opacity hover:opacity-90 disabled:opacity-60"
            : "inline-flex items-center gap-1.5 rounded-md border border-border px-4 py-2 text-sm font-medium text-foreground transition-colors hover:border-primary disabled:opacity-60"
        }
      >
        <span aria-hidden>{bookmarked ? "★" : "☆"}</span>
        {bookmarked ? "Bookmarked" : "Bookmark"}
      </button>
      {error && <p className="text-xs text-danger">{error}</p>}
    </div>
  );
}
