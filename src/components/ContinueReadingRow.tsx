import Link from "next/link";

type ContinueReadingItem = {
  titleSlug: string;
  titleName: string;
  coverUrl: string | null;
  chapterNumber: number;
  chapterName: string | null;
};

type ContinueReadingRowProps = {
  items: ContinueReadingItem[];
};

export default function ContinueReadingRow({ items }: ContinueReadingRowProps) {
  if (items.length === 0) return null;

  return (
    <section className="flex flex-col gap-4">
      <h2 className="text-xl font-semibold tracking-tight">Continue Reading</h2>

      <div className="-mx-4 flex gap-4 overflow-x-auto px-4 pb-2 sm:-mx-6 sm:px-6">
        {items.map((item) => (
          <Link
            key={item.titleSlug}
            href={`/titles/${item.titleSlug}/chapter/${item.chapterNumber}`}
            className="group w-32 shrink-0 sm:w-40"
          >
            <div className="aspect-[2/3] w-full overflow-hidden rounded-md border border-border bg-surface-raised">
              {item.coverUrl ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img
                  src={item.coverUrl}
                  alt={item.titleName}
                  className="h-full w-full object-cover transition-opacity group-hover:opacity-80"
                />
              ) : (
                <div className="flex h-full w-full items-center justify-center text-xs text-muted">
                  No cover
                </div>
              )}
            </div>
            <p className="mt-1.5 truncate text-sm text-foreground group-hover:text-primary">
              {item.titleName}
            </p>
            <p className="truncate text-xs text-muted">
              Ch. {item.chapterNumber}
              {item.chapterName ? ` — ${item.chapterName}` : ""}
            </p>
          </Link>
        ))}
      </div>
    </section>
  );
}
