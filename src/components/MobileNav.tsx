"use client";

import Link from "next/link";
import { useState } from "react";
import type { Role } from "@prisma/client";
import { logoutAction } from "@/lib/actions/auth";

type MobileNavProps = {
  user: { username: string; role: Role } | null;
};

const BROWSE_LINKS = [
  { href: "/browse", label: "Browse" },
  { href: "/browse?type=MANGA", label: "Manga" },
  { href: "/browse?type=MANHWA", label: "Manhwa" },
  { href: "/browse?type=NOVEL", label: "Novels" },
];

export default function MobileNav({ user }: MobileNavProps) {
  const [open, setOpen] = useState(false);

  return (
    <div className="ml-auto sm:hidden">
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        aria-label={open ? "Close menu" : "Open menu"}
        aria-expanded={open}
        className="flex h-9 w-9 items-center justify-center rounded-md text-foreground transition-colors hover:bg-surface-raised"
      >
        {open ? (
          <svg viewBox="0 0 24 24" className="h-5 w-5" fill="none" stroke="currentColor" strokeWidth={2}>
            <path strokeLinecap="round" strokeLinejoin="round" d="M6 18L18 6M6 6l12 12" />
          </svg>
        ) : (
          <svg viewBox="0 0 24 24" className="h-5 w-5" fill="none" stroke="currentColor" strokeWidth={2}>
            <path strokeLinecap="round" strokeLinejoin="round" d="M4 6h16M4 12h16M4 18h16" />
          </svg>
        )}
      </button>

      {open && (
        <div className="absolute inset-x-0 top-full z-50 border-b border-border bg-background px-4 py-4">
          <form action="/browse" className="mb-4">
            <input
              type="text"
              name="q"
              placeholder="Search titles..."
              className="w-full rounded-md border border-border bg-surface px-3 py-2 text-sm text-foreground placeholder:text-muted focus:border-primary focus:outline-none"
            />
          </form>

          <nav className="flex flex-col gap-1 text-sm">
            {BROWSE_LINKS.map((link) => (
              <Link
                key={link.href}
                href={link.href}
                onClick={() => setOpen(false)}
                className="rounded-md px-2 py-2 text-muted transition-colors hover:bg-surface-raised hover:text-foreground"
              >
                {link.label}
              </Link>
            ))}
          </nav>

          <div className="my-3 border-t border-border" />

          {user ? (
            <nav className="flex flex-col gap-1 text-sm">
              <Link
                href="/bookmarks"
                onClick={() => setOpen(false)}
                className="rounded-md px-2 py-2 text-muted transition-colors hover:bg-surface-raised hover:text-foreground"
              >
                Bookmarks
              </Link>
              <Link
                href="/account"
                onClick={() => setOpen(false)}
                className="rounded-md px-2 py-2 text-muted transition-colors hover:bg-surface-raised hover:text-foreground"
              >
                {user.username}
              </Link>
              {(user.role === "ADMIN" || user.role === "PUBLISHER") && (
                <Link
                  href="/admin"
                  onClick={() => setOpen(false)}
                  className="rounded-md px-2 py-2 text-muted transition-colors hover:bg-surface-raised hover:text-foreground"
                >
                  Admin
                </Link>
              )}
              <form action={logoutAction}>
                <button
                  type="submit"
                  className="w-full rounded-md px-2 py-2 text-left text-muted transition-colors hover:bg-surface-raised hover:text-foreground"
                >
                  Log out
                </button>
              </form>
            </nav>
          ) : (
            <nav className="flex flex-col gap-1 text-sm">
              <Link
                href="/login"
                onClick={() => setOpen(false)}
                className="rounded-md px-2 py-2 text-muted transition-colors hover:bg-surface-raised hover:text-foreground"
              >
                Log in
              </Link>
              <Link
                href="/register"
                onClick={() => setOpen(false)}
                className="rounded-md bg-primary px-2 py-2 text-center font-medium text-primary-foreground transition-opacity hover:opacity-90"
              >
                Sign up
              </Link>
            </nav>
          )}
        </div>
      )}
    </div>
  );
}
