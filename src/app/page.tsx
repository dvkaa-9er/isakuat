import Link from "next/link";
import { prisma } from "@/lib/db";
import TitleCard from "@/components/TitleCard";

export default async function Home() {
  const [latestChapters, recentTitles] = await Promise.all([
    prisma.chapter.findMany({
      orderBy: { createdAt: "desc" },
      take: 12,
      include: { title: true },
    }),
    prisma.title.findMany({
      orderBy: { createdAt: "desc" },
      take: 12,
    }),
  ]);

  return (
    <div className="mx-auto flex max-w-7xl flex-col gap-12 px-4 py-8 sm:px-6">
      <section className="flex flex-col gap-3 rounded-xl border border-border bg-surface px-6 py-10 text-center sm:py-14">
        <h1 className="text-3xl font-bold tracking-tight sm:text-4xl">
          Welcome to <span className="text-accent">IsakuAT</span>
        </h1>
        <p className="mx-auto max-w-2xl text-sm text-muted sm:text-base">
          Read manga, manhwa, manhua and novels — all in one place. Track your
          progress, bookmark your favorites, and never miss the latest
          chapter.
        </p>
        <div className="mx-auto mt-2 flex gap-3">
          <Link
            href="/browse"
            className="rounded-md bg-primary px-4 py-2 text-sm font-medium text-primary-foreground transition-opacity hover:opacity-90"
          >
            Browse Titles
          </Link>
        </div>
      </section>

      <section className="flex flex-col gap-4">
        <div className="flex items-center justify-between">
          <h2 className="text-xl font-semibold tracking-tight">
            Latest Chapters
          </h2>
        </div>

        {latestChapters.length === 0 ? (
          <p className="text-sm text-muted">No chapters have been published yet.</p>
        ) : (
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {latestChapters.map((chapter) => (
              <Link
                key={chapter.id}
                href={`/titles/${chapter.title.slug}/chapter/${chapter.number}`}
                className="flex items-center gap-3 rounded-lg border border-border bg-surface p-3 transition-colors hover:border-primary"
              >
                <div className="h-16 w-12 flex-shrink-0 overflow-hidden rounded bg-surface-raised">
                  {chapter.title.coverUrl ? (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img
                      src={chapter.title.coverUrl}
                      alt={chapter.title.name}
                      className="h-full w-full object-cover"
                    />
                  ) : null}
                </div>
                <div className="flex min-w-0 flex-col gap-0.5">
                  <span className="truncate text-sm font-medium text-foreground">
                    {chapter.title.name}
                  </span>
                  <span className="text-xs text-muted">
                    Chapter {chapter.number}
                    {chapter.name ? ` — ${chapter.name}` : ""}
                    {chapter.isPremium ? " · Premium" : ""}
                  </span>
                </div>
              </Link>
            ))}
          </div>
        )}
      </section>

      <section className="flex flex-col gap-4">
        <div className="flex items-center justify-between">
          <h2 className="text-xl font-semibold tracking-tight">All Titles</h2>
          <Link
            href="/browse"
            className="text-sm text-muted transition-colors hover:text-foreground"
          >
            View all
          </Link>
        </div>

        {recentTitles.length === 0 ? (
          <p className="text-sm text-muted">No titles have been added yet.</p>
        ) : (
          <div className="grid grid-cols-2 gap-4 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-6">
            {recentTitles.map((title) => (
              <TitleCard
                key={title.id}
                slug={title.slug}
                name={title.name}
                coverUrl={title.coverUrl}
                type={title.type}
              />
            ))}
          </div>
        )}
      </section>
    </div>
  );
}
