import "server-only";
import type { Title, TitleType } from "@prisma/client";
import { prisma } from "@/lib/db";

const COMIC_TYPES: TitleType[] = ["MANGA", "MANHWA", "MANHUA"];
const NOVEL_TYPES: TitleType[] = ["NOVEL"];
const TRENDING_WINDOW_DAYS = 7;

export { COMIC_TYPES, NOVEL_TYPES };

/** Most recently added titles with a cover - the homepage hero rotation. */
export async function getHeroTitles(limit = 5): Promise<Title[]> {
  return prisma.title.findMany({
    where: { coverUrl: { not: null } },
    orderBy: { createdAt: "desc" },
    take: limit,
  });
}

/**
 * Titles ranked by chapter views in the last `TRENDING_WINDOW_DAYS` days,
 * restricted to `typeFilter`. Padded with recently-updated titles of the
 * same types when there isn't enough view history yet (e.g. right after
 * launch), so the row is never sparse.
 */
export async function getTrendingTitles(typeFilter: TitleType[], limit = 10): Promise<Title[]> {
  const since = new Date(Date.now() - TRENDING_WINDOW_DAYS * 24 * 60 * 60 * 1000);

  const grouped = await prisma.chapterView.groupBy({
    by: ["titleId"],
    where: { viewedAt: { gte: since }, title: { type: { in: typeFilter } } },
    _count: { titleId: true },
    orderBy: { _count: { titleId: "desc" } },
    take: limit,
  });

  const trendingIds = grouped.map((g) => g.titleId);
  const trendingTitles = trendingIds.length
    ? await prisma.title.findMany({ where: { id: { in: trendingIds } } })
    : [];
  const byId = new Map(trendingTitles.map((t) => [t.id, t]));
  const ordered = trendingIds
    .map((id) => byId.get(id))
    .filter((t): t is Title => !!t);

  if (ordered.length >= limit) return ordered;

  const padding = await prisma.title.findMany({
    where: { type: { in: typeFilter }, id: { notIn: ordered.map((t) => t.id) } },
    orderBy: { updatedAt: "desc" },
    take: limit - ordered.length,
  });

  return [...ordered, ...padding];
}

export type LatestUpdateTitle = Title & {
  chapters: { id: string; number: number; name: string | null; createdAt: Date }[];
};

/** Titles ordered by their most recent chapter, each with its 3 newest chapters, paginated. */
export async function getLatestUpdatesGrouped(
  page: number,
  pageSize = 12,
): Promise<{ titles: LatestUpdateTitle[]; total: number; pageSize: number }> {
  const allGroups = await prisma.chapter.groupBy({
    by: ["titleId"],
    _max: { createdAt: true },
    orderBy: { _max: { createdAt: "desc" } },
  });

  const total = allGroups.length;
  const skip = (page - 1) * pageSize;
  const pageTitleIds = allGroups.slice(skip, skip + pageSize).map((g) => g.titleId);

  const titles = pageTitleIds.length
    ? await prisma.title.findMany({
        where: { id: { in: pageTitleIds } },
        include: {
          chapters: {
            orderBy: { number: "desc" },
            take: 3,
            select: { id: true, number: true, name: true, createdAt: true },
          },
        },
      })
    : [];

  const byId = new Map(titles.map((t) => [t.id, t]));
  const ordered = pageTitleIds
    .map((id) => byId.get(id))
    .filter((t): t is LatestUpdateTitle => !!t);

  return { titles: ordered, total, pageSize };
}

export type PopularWindow = "weekly" | "monthly" | "allTime";

const POPULAR_WINDOW_DAYS: Record<Exclude<PopularWindow, "allTime">, number> = {
  weekly: 7,
  monthly: 30,
};

export type PopularTitle = Title & { viewCount: number };

/**
 * Titles ranked by total chapter views within `window` (all types - this
 * powers the Popular sidebar, not the type-split Trending rows). Padded with
 * recently-updated titles (viewCount 0) when there isn't enough view history
 * yet, same rationale as getTrendingTitles.
 */
export async function getPopularTitles(window: PopularWindow, limit = 10): Promise<PopularTitle[]> {
  const where =
    window === "allTime"
      ? {}
      : { viewedAt: { gte: new Date(Date.now() - POPULAR_WINDOW_DAYS[window] * 24 * 60 * 60 * 1000) } };

  const grouped = await prisma.chapterView.groupBy({
    by: ["titleId"],
    where,
    _count: { titleId: true },
    orderBy: { _count: { titleId: "desc" } },
    take: limit,
  });

  const ids = grouped.map((g) => g.titleId);
  const titles = ids.length ? await prisma.title.findMany({ where: { id: { in: ids } } }) : [];
  const byId = new Map(titles.map((t) => [t.id, t]));
  const countById = new Map(grouped.map((g) => [g.titleId, g._count.titleId]));

  const ordered = ids
    .map((id) => byId.get(id))
    .filter((t): t is Title => !!t)
    .map((t) => ({ ...t, viewCount: countById.get(t.id) ?? 0 }));

  if (ordered.length >= limit) return ordered;

  const padding = await prisma.title.findMany({
    where: { id: { notIn: ordered.map((t) => t.id) } },
    orderBy: { updatedAt: "desc" },
    take: limit - ordered.length,
  });

  return [...ordered, ...padding.map((t) => ({ ...t, viewCount: 0 }))];
}

export async function getEditorsPickTitles(limit = 10): Promise<Title[]> {
  return prisma.title.findMany({
    where: { isEditorsPick: true },
    orderBy: { updatedAt: "desc" },
    take: limit,
  });
}

export async function getActiveAnnouncements(limit = 5) {
  return prisma.announcement.findMany({
    where: { isActive: true },
    orderBy: { createdAt: "desc" },
    take: limit,
  });
}

/** Merges each title's average rating in, for display on TitleCard. */
export async function withAverageRatings<T extends { id: string }>(
  titles: T[],
): Promise<(T & { averageRating: number | null })[]> {
  if (titles.length === 0) return [];

  const aggregates = await prisma.rating.groupBy({
    by: ["titleId"],
    where: { titleId: { in: titles.map((t) => t.id) } },
    _avg: { score: true },
  });
  const avgById = new Map(aggregates.map((a) => [a.titleId, a._avg.score]));

  return titles.map((t) => ({ ...t, averageRating: avgById.get(t.id) ?? null }));
}
