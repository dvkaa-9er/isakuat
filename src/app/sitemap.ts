import type { MetadataRoute } from "next";
import { prisma } from "@/lib/db";
import { SITE_URL } from "@/lib/site";

// Forces this to render per-request instead of being prerendered at build
// time. Two reasons: the Docker build stage has no DATABASE_URL or database
// at all (see docker-entrypoint.sh - the DB lives on a volume attached only
// at runtime), so a build-time Prisma query here would fail the build; and
// even if it didn't, a sitemap frozen at build time would miss every title/
// chapter added between deploys.
export const dynamic = "force-dynamic";

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const titles = await prisma.title.findMany({
    select: {
      slug: true,
      updatedAt: true,
      chapters: { select: { number: true, createdAt: true } },
    },
  });

  const staticEntries: MetadataRoute.Sitemap = [
    { url: SITE_URL, changeFrequency: "daily", priority: 1 },
    { url: `${SITE_URL}/browse`, changeFrequency: "daily", priority: 0.8 },
  ];

  const titleEntries: MetadataRoute.Sitemap = titles.map((title) => ({
    url: `${SITE_URL}/titles/${title.slug}`,
    lastModified: title.updatedAt,
    changeFrequency: "weekly",
    priority: 0.7,
  }));

  const chapterEntries: MetadataRoute.Sitemap = titles.flatMap((title) =>
    title.chapters.map((chapter) => ({
      url: `${SITE_URL}/titles/${title.slug}/chapter/${chapter.number}`,
      lastModified: chapter.createdAt,
      changeFrequency: "monthly" as const,
      priority: 0.5,
    })),
  );

  return [...staticEntries, ...titleEntries, ...chapterEntries];
}
