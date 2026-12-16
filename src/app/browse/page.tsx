import type { Prisma, TitleStatus, TitleType } from "@prisma/client";
import { prisma } from "@/lib/db";
import { withAverageRatings } from "@/lib/homepage";
import TitleCard from "@/components/TitleCard";

const TITLE_TYPES: TitleType[] = ["MANGA", "MANHWA", "MANHUA", "NOVEL"];
const TITLE_STATUSES: TitleStatus[] = [
  "ONGOING",
  "COMPLETED",
  "HIATUS",
  "DROPPED",
];

function firstParam(value: string | string[] | undefined): string | undefined {
  return Array.isArray(value) ? value[0] : value;
}

type BrowsePageProps = {
  searchParams: Promise<{ [key: string]: string | string[] | undefined }>;
};

export default async function BrowsePage({ searchParams }: BrowsePageProps) {
  const sp = await searchParams;

  const q = firstParam(sp.q)?.trim() || "";
  const typeParam = firstParam(sp.type);
  const statusParam = firstParam(sp.status);
  const genreParam = firstParam(sp.genre);
  const sortParam = firstParam(sp.sort) === "name" ? "name" : "latest";

  const type: TitleType | undefined = TITLE_TYPES.includes(typeParam as TitleType)
    ? (typeParam as TitleType)
    : undefined;
  const status: TitleStatus | undefined = TITLE_STATUSES.includes(
    statusParam as TitleStatus
  )
    ? (statusParam as TitleStatus)
    : undefined;

  const where: Prisma.TitleWhereInput = {
    ...(type ? { type } : {}),
    ...(status ? { status } : {}),
    ...(genreParam
      ? { genres: { some: { genre: { name: genreParam } } } }
      : {}),
    ...(q ? { name: { contains: q } } : {}),
  };

  const orderBy: Prisma.TitleOrderByWithRelationInput =
    sortParam === "name" ? { name: "asc" } : { updatedAt: "desc" };

  const [rawTitles, genres] = await Promise.all([
    prisma.title.findMany({
      where,
      orderBy,
      take: 48,
    }),
    prisma.genre.findMany({ orderBy: { name: "asc" } }),
  ]);
  const titles = await withAverageRatings(rawTitles);

  return (
    <div className="mx-auto flex max-w-7xl flex-col gap-8 px-4 py-8 sm:px-6">
      <div className="flex flex-col gap-2">
        <h1 className="text-2xl font-bold tracking-tight">Browse</h1>
        <p className="text-sm text-muted">
          Search and filter manga, manhwa, manhua and novels.
        </p>
      </div>

      <form
        method="get"
        action="/browse"
        className="flex flex-col gap-3 rounded-lg border border-border bg-surface p-4 sm:flex-row sm:flex-wrap sm:items-end"
      >
        <div className="flex flex-1 min-w-[200px] flex-col gap-1">
          <label htmlFor="q" className="text-xs text-muted">
            Search
          </label>
          <input
            id="q"
            type="text"
            name="q"
            defaultValue={q}
            placeholder="Search by title name..."
            className="rounded-md border border-border bg-background px-3 py-2 text-sm text-foreground placeholder:text-muted focus:border-primary focus:outline-none"
          />
        </div>

        <div className="flex min-w-[140px] flex-col gap-1">
          <label htmlFor="type" className="text-xs text-muted">
            Type
          </label>
          <select
            id="type"
            name="type"
            defaultValue={type ?? ""}
            className="rounded-md border border-border bg-background px-3 py-2 text-sm text-foreground focus:border-primary focus:outline-none"
          >
            <option value="">All</option>
            {TITLE_TYPES.map((t) => (
              <option key={t} value={t}>
                {t}
              </option>
            ))}
          </select>
        </div>

        <div className="flex min-w-[140px] flex-col gap-1">
          <label htmlFor="status" className="text-xs text-muted">
            Status
          </label>
          <select
            id="status"
            name="status"
            defaultValue={status ?? ""}
            className="rounded-md border border-border bg-background px-3 py-2 text-sm text-foreground focus:border-primary focus:outline-none"
          >
            <option value="">All</option>
            {TITLE_STATUSES.map((s) => (
              <option key={s} value={s}>
                {s}
              </option>
            ))}
          </select>
        </div>

        <div className="flex min-w-[160px] flex-col gap-1">
          <label htmlFor="genre" className="text-xs text-muted">
            Genre
          </label>
          <select
            id="genre"
            name="genre"
            defaultValue={genreParam ?? ""}
            className="rounded-md border border-border bg-background px-3 py-2 text-sm text-foreground focus:border-primary focus:outline-none"
          >
            <option value="">All</option>
            {genres.map((genre) => (
              <option key={genre.id} value={genre.name}>
                {genre.name}
              </option>
            ))}
          </select>
        </div>

        <div className="flex min-w-[140px] flex-col gap-1">
          <label htmlFor="sort" className="text-xs text-muted">
            Sort by
          </label>
          <select
            id="sort"
            name="sort"
            defaultValue={sortParam}
            className="rounded-md border border-border bg-background px-3 py-2 text-sm text-foreground focus:border-primary focus:outline-none"
          >
            <option value="latest">Latest updates</option>
            <option value="name">Name (A-Z)</option>
          </select>
        </div>

        <button
          type="submit"
          className="rounded-md bg-primary px-4 py-2 text-sm font-medium text-primary-foreground transition-opacity hover:opacity-90"
        >
          Apply Filters
        </button>
      </form>

      {titles.length === 0 ? (
        <div className="flex flex-col items-center justify-center gap-2 rounded-lg border border-border bg-surface py-16 text-center">
          <p className="text-base font-medium text-foreground">
            No titles found
          </p>
          <p className="text-sm text-muted">
            Try adjusting your search or filters.
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-2 gap-4 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-6">
          {titles.map((title) => (
            <TitleCard
              key={title.id}
              slug={title.slug}
              name={title.name}
              coverUrl={title.coverUrl}
              type={title.type}
              averageRating={title.averageRating}
            />
          ))}
        </div>
      )}
    </div>
  );
}
