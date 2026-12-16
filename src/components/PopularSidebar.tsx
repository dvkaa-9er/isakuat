"use client";

import Link from "next/link";
import { useState } from "react";

type PopularItem = {
  slug: string;
  name: string;
  coverUrl: string | null;
  viewCount: number;
};

type PopularSidebarProps = {
  weekly: PopularItem[];
  monthly: PopularItem[];
  allTime: PopularItem[];
};

const TABS = [
  { key: "weekly", label: "Weekly" },
  { key: "monthly", label: "Monthly" },
  { key: "allTime", label: "All-time" },
] as const;

type TabKey = (typeof TABS)[number]["key"];

export default function PopularSidebar({ weekly, monthly, allTime }: PopularSidebarProps) {
  const [tab, setTab] = useState<TabKey>("weekly");
  const lists: Record<TabKey, PopularItem[]> = { weekly, monthly, allTime };
  const items = lists[tab];

  return (
    <aside className="flex h-fit flex-col gap-4 rounded-lg border border-border bg-surface p-4">
      <h2 className="text-lg font-semibold text-foreground">Popular</h2>

      <div className="flex gap-1 rounded-md bg-surface-raised p-1">
        {TABS.map((t) => (
          <button
            key={t.key}
            type="button"
            onClick={() => setTab(t.key)}
            className={`flex-1 rounded px-2 py-1.5 text-xs font-medium transition-colors ${
              tab === t.key
                ? "bg-primary text-primary-foreground"
                : "text-muted hover:text-foreground"
            }`}
          >
            {t.label}
          </button>
        ))}
      </div>

      {items.length === 0 ? (
        <p className="text-sm text-muted">No data yet.</p>
      ) : (
        <ol className="flex flex-col gap-3">
          {items.map((item, i) => (
            <li key={item.slug}>
              <Link href={`/titles/${item.slug}`} className="group flex items-center gap-3">
                <span className="w-5 shrink-0 text-center text-sm font-bold text-muted group-hover:text-primary">
                  {i + 1}
                </span>
                <div className="h-14 w-10 shrink-0 overflow-hidden rounded bg-surface-raised">
                  {item.coverUrl ? (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img
                      src={item.coverUrl}
                      alt={item.name}
                      className="h-full w-full object-cover"
                    />
                  ) : null}
                </div>
                <div className="flex min-w-0 flex-col gap-0.5">
                  <span className="line-clamp-2 text-xs font-medium leading-snug text-foreground group-hover:text-primary">
                    {item.name}
                  </span>
                  <span className="text-[11px] text-muted">
                    {item.viewCount} {item.viewCount === 1 ? "view" : "views"}
                  </span>
                </div>
              </Link>
            </li>
          ))}
        </ol>
      )}
    </aside>
  );
}
