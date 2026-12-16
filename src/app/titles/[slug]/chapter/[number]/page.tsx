import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { prisma } from "@/lib/db";
import { getCurrentUser } from "@/lib/auth";
import { canAccessChapter } from "@/lib/access";
import { signUploadUrl } from "@/lib/signedUrl";
import { recordReadingProgress } from "@/lib/actions/history";
import { recordChapterView } from "@/lib/actions/views";
import ChapterReader from "@/components/ChapterReader";
import CommentSection from "@/components/CommentSection";

type ChapterPageProps = {
  params: Promise<{ slug: string; number: string }>;
};

export async function generateMetadata({ params }: ChapterPageProps): Promise<Metadata> {
  const { slug, number } = await params;
  const chapterNumber = Number(number);
  if (!Number.isFinite(chapterNumber)) return {};

  const title = await prisma.title.findUnique({ where: { slug }, select: { id: true, name: true } });
  if (!title) return {};

  const chapter = await prisma.chapter.findUnique({
    where: { titleId_number: { titleId: title.id, number: chapterNumber } },
    select: { name: true },
  });

  const chapterLabel = chapter?.name ? `Chapter ${chapterNumber} - ${chapter.name}` : `Chapter ${chapterNumber}`;
  return {
    title: `${chapterLabel} - ${title.name} | IsakuAT`,
  };
}

export default async function ChapterPage({ params }: ChapterPageProps) {
  const { slug, number } = await params;
  const chapterNumber = Number(number);

  if (!Number.isFinite(chapterNumber)) {
    notFound();
  }

  const title = await prisma.title.findUnique({ where: { slug } });
  if (!title) {
    notFound();
  }

  const chapter = await prisma.chapter.findUnique({
    where: { titleId_number: { titleId: title.id, number: chapterNumber } },
    include: { pages: { orderBy: { index: "asc" } } },
  });

  if (!chapter) {
    notFound();
  }

  const user = await getCurrentUser();
  const allowed = canAccessChapter(chapter.isPremium, user);

  const [previousChapter, nextChapter] = await Promise.all([
    prisma.chapter.findFirst({
      where: { titleId: title.id, number: { lt: chapter.number } },
      orderBy: { number: "desc" },
      select: { number: true },
    }),
    prisma.chapter.findFirst({
      where: { titleId: title.id, number: { gt: chapter.number } },
      orderBy: { number: "asc" },
      select: { number: true },
    }),
  ]);

  if (allowed) {
    await Promise.all([
      recordReadingProgress(title.id, chapter.id),
      recordChapterView(chapter.id, title.id),
    ]);
  }

  const navBar = (
    <div className="mx-auto flex max-w-3xl items-center justify-between gap-2 text-sm">
      <Link
        href={`/titles/${title.slug}`}
        className="rounded-md border border-border px-3 py-1.5 text-muted transition-colors hover:border-primary hover:text-foreground"
      >
        Back to title
      </Link>
      <div className="flex items-center gap-2">
        {previousChapter ? (
          <Link
            href={`/titles/${title.slug}/chapter/${previousChapter.number}`}
            className="rounded-md border border-border px-3 py-1.5 text-foreground transition-colors hover:border-primary"
          >
            ← Previous
          </Link>
        ) : (
          <span className="rounded-md border border-border px-3 py-1.5 text-muted opacity-50">
            ← Previous
          </span>
        )}
        {nextChapter ? (
          <Link
            href={`/titles/${title.slug}/chapter/${nextChapter.number}`}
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
    </div>
  );

  return (
    <div className="mx-auto flex max-w-5xl flex-col gap-6 px-4 py-6 sm:px-6">
      <div className="flex flex-col gap-1 text-center">
        <h1 className="text-lg font-semibold text-foreground">{title.name}</h1>
        <p className="text-sm text-muted">
          Chapter {chapter.number}
          {chapter.name ? ` — ${chapter.name}` : ""}
        </p>
      </div>

      {navBar}

      {allowed ? (
        <ChapterReader
          pages={
            chapter.isPremium
              ? chapter.pages.map((page) => ({
                  ...page,
                  // Minted fresh per render - the uploads route enforces
                  // both the signature and its 10-minute expiry, so a
                  // premium page's URL can't be copied and reused later.
                  imageUrl: signUploadUrl(page.imageUrl, 600),
                }))
              : chapter.pages
          }
        />
      ) : (
        <div className="mx-auto flex max-w-3xl flex-col items-center gap-4 rounded-lg border border-border bg-surface p-10 text-center">
          <span className="text-3xl" aria-hidden>
            🔒
          </span>
          <h2 className="text-lg font-semibold text-foreground">This chapter is premium</h2>
          <p className="max-w-md text-sm text-muted">
            Chapter {chapter.number} requires an active subscription to read. Subscribe from your
            account page to unlock this chapter and all other premium content.
          </p>
          <Link
            href="/account"
            className="rounded-md bg-primary px-4 py-2 text-sm font-medium text-primary-foreground transition-opacity hover:opacity-90"
          >
            Go to account / subscribe
          </Link>
        </div>
      )}

      {navBar}

      <CommentSection
        titleId={title.id}
        titleSlug={title.slug}
        chapterId={chapter.id}
        currentUserId={user?.id}
        isLoggedIn={!!user}
      />
    </div>
  );
}
