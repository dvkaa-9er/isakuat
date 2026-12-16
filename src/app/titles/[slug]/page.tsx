import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { prisma } from "@/lib/db";
import { getCurrentUser } from "@/lib/auth";
import { canAccessChapter } from "@/lib/access";
import { isBookmarkedByCurrentUser } from "@/lib/actions/bookmarks";
import { getTitleRatingSummary } from "@/lib/actions/ratings";
import { SITE_URL } from "@/lib/site";
import BookmarkButton from "@/components/BookmarkButton";
import RatingWidget from "@/components/RatingWidget";
import ReviewsList from "@/components/ReviewsList";
import CommentSection from "@/components/CommentSection";

const TYPE_LABELS: Record<string, string> = {
  MANGA: "Manga",
  MANHWA: "Manhwa",
  MANHUA: "Manhua",
  NOVEL: "Novel",
};

const STATUS_LABELS: Record<string, string> = {
  ONGOING: "Ongoing",
  COMPLETED: "Completed",
  HIATUS: "Hiatus",
  DROPPED: "Dropped",
};

type TitlePageProps = {
  params: Promise<{ slug: string }>;
};

export async function generateMetadata({ params }: TitlePageProps): Promise<Metadata> {
  const { slug } = await params;
  const title = await prisma.title.findUnique({
    where: { slug },
    select: { name: true, description: true, coverUrl: true, type: true },
  });
  if (!title) return {};

  const label = TYPE_LABELS[title.type] ?? title.type;
  return {
    title: `${title.name} - Read ${label} on IsakuAT`,
    description: title.description,
    openGraph: {
      title: title.name,
      description: title.description,
      images: title.coverUrl ? [title.coverUrl] : undefined,
    },
  };
}

export default async function TitlePage({ params }: TitlePageProps) {
  const { slug } = await params;

  const title = await prisma.title.findUnique({
    where: { slug },
    include: {
      genres: { include: { genre: true } },
      chapters: { orderBy: { number: "asc" } },
    },
  });

  if (!title) {
    notFound();
  }

  const user = await getCurrentUser();

  const [bookmarked, ratingSummary, userRating] = await Promise.all([
    isBookmarkedByCurrentUser(title.id, user?.id),
    getTitleRatingSummary(title.id),
    user
      ? prisma.rating.findUnique({
          where: { userId_titleId: { userId: user.id, titleId: title.id } },
        })
      : Promise.resolve(null),
  ]);

  const coverUrl = title.coverUrl
    ? title.coverUrl.startsWith("http")
      ? title.coverUrl
      : `${SITE_URL}${title.coverUrl}`
    : undefined;

  const jsonLd = {
    "@context": "https://schema.org",
    "@type": "Book",
    name: title.name,
    description: title.description,
    url: `${SITE_URL}/titles/${title.slug}`,
    image: coverUrl,
    genre: title.genres.map(({ genre }) => genre.name),
    bookFormat: title.type === "NOVEL" ? undefined : "https://schema.org/GraphicNovel",
    ...(ratingSummary.count > 0
      ? {
          aggregateRating: {
            "@type": "AggregateRating",
            ratingValue: ratingSummary.average,
            ratingCount: ratingSummary.count,
          },
        }
      : {}),
  };

  return (
    <div className="mx-auto flex max-w-5xl flex-col gap-8 px-4 py-8 sm:px-6">
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }} />
      <div className="flex flex-col gap-6 sm:flex-row">
        <div className="mx-auto aspect-[2/3] w-48 shrink-0 overflow-hidden rounded-lg border border-border bg-surface-raised sm:mx-0">
          {title.coverUrl ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={title.coverUrl} alt={title.name} className="h-full w-full object-cover" />
          ) : (
            <div className="flex h-full w-full items-center justify-center text-xs text-muted">
              No Cover
            </div>
          )}
        </div>

        <div className="flex flex-1 flex-col gap-3">
          <h1 className="text-2xl font-bold text-foreground sm:text-3xl">{title.name}</h1>

          <div className="flex flex-wrap items-center gap-2">
            <span className="rounded bg-surface-raised px-2 py-1 text-xs font-medium uppercase tracking-wide text-accent">
              {TYPE_LABELS[title.type] ?? title.type}
            </span>
            <span className="rounded bg-surface-raised px-2 py-1 text-xs font-medium text-foreground">
              {STATUS_LABELS[title.status] ?? title.status}
            </span>
            {title.genres.map(({ genre }) => (
              <span
                key={genre.id}
                className="rounded-full border border-border px-2 py-1 text-xs text-muted"
              >
                {genre.name}
              </span>
            ))}
          </div>

          <p className="whitespace-pre-wrap text-sm leading-relaxed text-muted">
            {title.description}
          </p>

          <div className="flex flex-wrap items-center gap-4 pt-2">
            <BookmarkButton
              titleId={title.id}
              titleSlug={title.slug}
              initiallyBookmarked={bookmarked}
              isLoggedIn={!!user}
            />
          </div>

          <RatingWidget
            titleId={title.id}
            average={ratingSummary.average}
            count={ratingSummary.count}
            userScore={userRating?.score ?? null}
            userReview={userRating?.review ?? null}
            isLoggedIn={!!user}
          />
        </div>
      </div>

      <ReviewsList titleId={title.id} />

      <div className="flex flex-col gap-2">
        <h2 className="text-lg font-semibold text-foreground">Chapters</h2>
        {title.chapters.length === 0 ? (
          <p className="text-sm text-muted">No chapters have been published yet.</p>
        ) : (
          <ul className="flex flex-col divide-y divide-border overflow-hidden rounded-lg border border-border bg-surface">
            {[...title.chapters].reverse().map((chapter) => {
              const locked = !canAccessChapter(chapter.isPremium, user);
              return (
                <li key={chapter.id}>
                  <Link
                    href={`/titles/${title.slug}/chapter/${chapter.number}`}
                    className="flex items-center justify-between gap-3 px-4 py-3 text-sm transition-colors hover:bg-surface-raised"
                  >
                    <span className="flex items-center gap-2 text-foreground">
                      {locked && <span aria-hidden title="Premium">🔒</span>}
                      Chapter {chapter.number}
                      {chapter.name ? ` — ${chapter.name}` : ""}
                    </span>
                    <span className="text-xs text-muted">
                      {new Date(chapter.publishAt).toLocaleDateString()}
                    </span>
                  </Link>
                </li>
              );
            })}
          </ul>
        )}
      </div>

      <CommentSection
        titleId={title.id}
        titleSlug={title.slug}
        currentUserId={user?.id}
        isLoggedIn={!!user}
      />
    </div>
  );
}
