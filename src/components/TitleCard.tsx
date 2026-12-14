import Link from "next/link";

type TitleCardProps = {
  slug: string;
  name: string;
  coverUrl: string | null;
  type: "MANGA" | "MANHWA" | "MANHUA" | "NOVEL";
  averageRating?: number | null;
  latestChapterNumber?: number | null;
};

const TYPE_LABELS: Record<TitleCardProps["type"], string> = {
  MANGA: "Manga",
  MANHWA: "Manhwa",
  MANHUA: "Manhua",
  NOVEL: "Novel",
};

export default function TitleCard({
  slug,
  name,
  coverUrl,
  type,
  averageRating,
  latestChapterNumber,
}: TitleCardProps) {
  return (
    <Link
      href={`/titles/${slug}`}
      className="group flex flex-col overflow-hidden rounded-lg border border-border bg-surface transition-colors hover:border-primary"
    >
      <div className="relative aspect-[2/3] w-full overflow-hidden bg-surface-raised">
        {coverUrl ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img
            src={coverUrl}
            alt={name}
            className="h-full w-full object-cover transition-transform duration-200 group-hover:scale-105"
          />
        ) : (
          <div className="flex h-full w-full items-center justify-center bg-surface-raised text-xs text-muted">
            No Cover
          </div>
        )}

        <span className="absolute left-2 top-2 rounded bg-background/80 px-1.5 py-0.5 text-[11px] font-medium uppercase tracking-wide text-accent backdrop-blur">
          {TYPE_LABELS[type]}
        </span>

        {typeof averageRating === "number" && (
          <span className="absolute right-2 top-2 rounded bg-background/80 px-1.5 py-0.5 text-[11px] font-semibold text-foreground backdrop-blur">
            ★ {averageRating.toFixed(1)}
          </span>
        )}
      </div>

      <div className="flex flex-1 flex-col gap-1 p-2.5">
        <h3 className="line-clamp-2 text-sm font-medium leading-snug text-foreground">
          {name}
        </h3>
        {typeof latestChapterNumber === "number" && (
          <p className="text-xs text-muted">Ch. {latestChapterNumber}</p>
        )}
      </div>
    </Link>
  );
}
