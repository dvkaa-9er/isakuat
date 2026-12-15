import Link from "next/link";
import TitleCard from "@/components/TitleCard";

type TitleRowItem = {
  slug: string;
  name: string;
  coverUrl: string | null;
  type: "MANGA" | "MANHWA" | "MANHUA" | "NOVEL";
  averageRating?: number | null;
};

type TitleRowProps = {
  heading: string;
  titles: TitleRowItem[];
  viewAllHref?: string;
};

export default function TitleRow({ heading, titles, viewAllHref }: TitleRowProps) {
  if (titles.length === 0) return null;

  return (
    <section className="flex flex-col gap-4">
      <div className="flex items-center justify-between">
        <h2 className="text-xl font-semibold tracking-tight">{heading}</h2>
        {viewAllHref && (
          <Link
            href={viewAllHref}
            className="text-sm text-muted transition-colors hover:text-foreground"
          >
            View all
          </Link>
        )}
      </div>

      <div className="-mx-4 flex gap-4 overflow-x-auto px-4 pb-2 sm:-mx-6 sm:px-6">
        {titles.map((title) => (
          <div key={title.slug} className="w-32 shrink-0 sm:w-40">
            <TitleCard
              slug={title.slug}
              name={title.name}
              coverUrl={title.coverUrl}
              type={title.type}
              averageRating={title.averageRating}
            />
          </div>
        ))}
      </div>
    </section>
  );
}
