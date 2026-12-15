import Link from "next/link";
import { formatRelativeTime } from "@/lib/time";

type LatestUpdateTitle = {
  slug: string;
  name: string;
  coverUrl: string | null;
  type: string;
  chapters: { id: string; number: number; name: string | null; createdAt: Date | string }[];
};

type LatestUpdatesListProps = {
  titles: LatestUpdateTitle[];
  page: number;
  totalPages: number;
};

const TYPE_LABELS: Record<string, string> = {
  MANGA: "Manga",
  MANHWA: "Manhwa",
  MANHUA: "Manhua",
  NOVEL: "Novel",
};

export default function LatestUpdatesList({ titles, page, totalPages }: LatestUpdatesListProps) {
  return (
    <section className="flex flex-col gap-4">
      <h2 className="text-xl font-semibold tracking-tight">Latest Updates</h2>

      {titles.length === 0 ? (
        <p className="text-sm text-muted">No chapters have been published yet.</p>
      ) : (
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {titles.map((title) => (
            <div
              key={title.slug}
              className="flex gap-3 rounded-lg border border-border bg-surface p-3"
            >
              <Link href={`/titles/${title.slug}`} className="shrink-0">
                <div className="h-20 w-14 overflow-hidden rounded bg-surface-raised">
                  {title.coverUrl ? (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img
                      src={title.coverUrl}
                      alt={title.name}
                      className="h-full w-full object-cover"
                    />
                  ) : null}
                </div>
              </Link>

              <div className="flex min-w-0 flex-1 flex-col gap-1">
                <Link href={`/titles/${title.slug}`} className="min-w-0">
                  <span className="truncate text-sm font-medium text-foreground hover:text-primary">
                    {title.name}
                  </span>
                </Link>
                <span className="text-[11px] uppercase tracking-wide text-muted">
                  {TYPE_LABELS[title.type] ?? title.type}
                </span>

                <ul className="mt-1 flex flex-col gap-0.5">
                  {title.chapters.map((chapter) => (
                    <li key={chapter.id}>
                      <Link
                        href={`/titles/${title.slug}/chapter/${chapter.number}`}
                        className="flex items-center justify-between gap-2 text-xs text-muted transition-colors hover:text-foreground"
                      >
                        <span className="truncate">
                          Ch. {chapter.number}
                          {chapter.name ? ` — ${chapter.name}` : ""}
                        </span>
                        <span className="shrink-0">{formatRelativeTime(chapter.createdAt)}</span>
                      </Link>
                    </li>
                  ))}
                </ul>
              </div>
            </div>
          ))}
        </div>
      )}

      {totalPages > 1 && (
        <div className="flex items-center justify-center gap-3 pt-2 text-sm">
          {page > 1 ? (
            <Link
              href={`/?page=${page - 1}`}
              className="rounded-md border border-border px-3 py-1.5 text-foreground transition-colors hover:border-primary"
            >
              ← Previous
            </Link>
          ) : (
            <span className="rounded-md border border-border px-3 py-1.5 text-muted opacity-50">
              ← Previous
            </span>
          )}
          <span className="text-muted">
            Page {page} of {totalPages}
          </span>
          {page < totalPages ? (
            <Link
              href={`/?page=${page + 1}`}
              className="rounded-md border border-border px-3 py-1.5 text-foreground transition-colors hover:border-primary"
            >
              Next →
            </Link>
          ) : (
            <span className="rounded-md border border-border px-3 py-1.5 text-muted opacity-50">
              Next →
            </span>
          )}
        </div>
      )}
    </section>
  );
}
