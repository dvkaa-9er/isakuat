import Link from "next/link";
import {
  COMIC_TYPES,
  NOVEL_TYPES,
  getActiveAnnouncements,
  getEditorsPickTitles,
  getHeroTitles,
  getLatestUpdatesGrouped,
  getPopularTitles,
  getTrendingTitles,
  withAverageRatings,
} from "@/lib/homepage";
import { getCurrentUser } from "@/lib/auth";
import { getReadingHistoryForUser } from "@/lib/actions/history";
import HeroCarousel from "@/components/HeroCarousel";
import TitleRow from "@/components/TitleRow";
import LatestUpdatesList from "@/components/LatestUpdatesList";
import PopularSidebar from "@/components/PopularSidebar";
import ContinueReadingRow from "@/components/ContinueReadingRow";
import AnnouncementsBanner from "@/components/AnnouncementsBanner";

const LATEST_UPDATES_PAGE_SIZE = 12;

function firstParam(value: string | string[] | undefined): string | undefined {
  return Array.isArray(value) ? value[0] : value;
}

type HomeProps = {
  searchParams: Promise<{ [key: string]: string | string[] | undefined }>;
};

export default async function Home({ searchParams }: HomeProps) {
  const sp = await searchParams;
  const pageParam = Number(firstParam(sp.page));
  const page = Number.isFinite(pageParam) && pageParam > 0 ? Math.floor(pageParam) : 1;

  const user = await getCurrentUser();

  const [
    heroTitles,
    trendingComics,
    trendingNovels,
    latestUpdates,
    popularWeekly,
    popularMonthly,
    popularAllTime,
    readingHistory,
    editorsPickTitles,
    announcements,
  ] = await Promise.all([
    getHeroTitles(5),
    getTrendingTitles(COMIC_TYPES, 10),
    getTrendingTitles(NOVEL_TYPES, 10),
    getLatestUpdatesGrouped(page, LATEST_UPDATES_PAGE_SIZE),
    getPopularTitles("weekly", 10),
    getPopularTitles("monthly", 10),
    getPopularTitles("allTime", 10),
    user ? getReadingHistoryForUser(user.id) : Promise.resolve([]),
    getEditorsPickTitles(10),
    getActiveAnnouncements(5),
  ]);

  const continueReadingItems = readingHistory.slice(0, 10).map((entry) => ({
    titleSlug: entry.title.slug,
    titleName: entry.title.name,
    coverUrl: entry.title.coverUrl,
    chapterNumber: entry.chapter.number,
    chapterName: entry.chapter.name,
  }));

  const [comicsWithRatings, novelsWithRatings, editorsPickWithRatings] = await Promise.all([
    withAverageRatings(trendingComics),
    withAverageRatings(trendingNovels),
    withAverageRatings(editorsPickTitles),
  ]);

  const totalPages = Math.max(1, Math.ceil(latestUpdates.total / latestUpdates.pageSize));

  return (
    <div className="mx-auto flex max-w-7xl flex-col gap-12 px-4 py-8 sm:px-6">
      {heroTitles.length > 0 ? (
        <HeroCarousel
          slides={heroTitles.map((t) => ({
            slug: t.slug,
            name: t.name,
            description: t.description,
            coverUrl: t.coverUrl,
            type: t.type,
          }))}
        />
      ) : (
        <section className="flex flex-col gap-3 rounded-xl border border-border bg-surface px-6 py-10 text-center sm:py-14">
          <h1 className="text-3xl font-bold tracking-tight sm:text-4xl">
            Welcome to Isaku<span className="text-gradient-brand">AT</span>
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
      )}

      <AnnouncementsBanner announcements={announcements} />

      <ContinueReadingRow items={continueReadingItems} />

      <TitleRow heading="Editor's Picks" titles={editorsPickWithRatings} />

      <TitleRow
        heading="Trending Comics"
        titles={comicsWithRatings}
        viewAllHref="/browse?type=MANHWA"
      />

      <TitleRow heading="Trending Novels" titles={novelsWithRatings} viewAllHref="/browse?type=NOVEL" />

      <div className="flex flex-col gap-8 lg:flex-row lg:items-start">
        <div className="min-w-0 flex-1">
          <LatestUpdatesList titles={latestUpdates.titles} page={page} totalPages={totalPages} />
        </div>
        <div className="w-full lg:w-72 lg:shrink-0">
          <PopularSidebar weekly={popularWeekly} monthly={popularMonthly} allTime={popularAllTime} />
        </div>
      </div>
    </div>
  );
}
