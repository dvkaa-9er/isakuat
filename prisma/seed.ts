import { PrismaClient } from "@prisma/client";
import bcrypt from "bcryptjs";
import { mkdir, writeFile } from "fs/promises";
import path from "path";

const prisma = new PrismaClient();

// Mirrors UPLOAD_ROOT in src/lib/upload.ts (duplicated rather than imported
// since this script runs under tsx, outside the Next.js server context).
const UPLOAD_ROOT = process.env.UPLOADS_DIR
  ? path.resolve(process.env.UPLOADS_DIR)
  : path.join(process.cwd(), "uploads");

const PALETTE = ["#7c5cff", "#ffb020", "#22c55e", "#ef4444", "#06b6d4", "#ec4899"];

async function makePlaceholderPage(titleSlug: string, chapterNumber: number, pageIndex: number): Promise<string> {
  const dir = path.join(UPLOAD_ROOT, "_seed", titleSlug, String(chapterNumber));
  await mkdir(dir, { recursive: true });
  const color = PALETTE[(pageIndex + chapterNumber) % PALETTE.length];
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="900" height="1300">
    <rect width="900" height="1300" fill="${color}"/>
    <text x="450" y="620" font-size="48" fill="white" text-anchor="middle" font-family="sans-serif">Chapter ${chapterNumber}</text>
    <text x="450" y="690" font-size="32" fill="white" text-anchor="middle" font-family="sans-serif">Page ${pageIndex + 1}</text>
  </svg>`;
  const filename = `page-${pageIndex + 1}.svg`;
  await writeFile(path.join(dir, filename), svg, "utf-8");
  return `/uploads/_seed/${titleSlug}/${chapterNumber}/${filename}`;
}

async function makeCover(titleSlug: string, label: string): Promise<string> {
  const dir = path.join(UPLOAD_ROOT, "_seed", titleSlug);
  await mkdir(dir, { recursive: true });
  const color = PALETTE[label.length % PALETTE.length];
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="600" height="840">
    <rect width="600" height="840" fill="${color}"/>
    <text x="300" y="420" font-size="36" fill="white" text-anchor="middle" font-family="sans-serif">${label}</text>
  </svg>`;
  await writeFile(path.join(dir, "cover.svg"), svg, "utf-8");
  return `/uploads/_seed/${titleSlug}/cover.svg`;
}

async function main() {
  const adminEmail = process.env.ADMIN_EMAIL ?? "admin@isakuat.local";
  const adminPassword = process.env.ADMIN_PASSWORD ?? "ChangeMe123!";

  if (!process.env.ADMIN_EMAIL || !process.env.ADMIN_PASSWORD) {
    console.warn(
      "ADMIN_EMAIL / ADMIN_PASSWORD not set - seeding the default dev admin credentials. " +
        "Set both env vars before seeding a production database.",
    );
  }

  const admin = await prisma.user.upsert({
    where: { email: adminEmail },
    update: { avatarUrl: "/logo.jpg" },
    create: {
      email: adminEmail,
      username: "admin",
      passwordHash: await bcrypt.hash(adminPassword, 12),
      role: "ADMIN",
      avatarUrl: "/logo.jpg",
    },
  });

  const genreNames = ["Action", "Fantasy", "Adventure", "Drama", "Comedy", "Romance"];
  const genres = await Promise.all(
    genreNames.map((name) => prisma.genre.upsert({ where: { name }, update: {}, create: { name } }))
  );
  const genreByName = Object.fromEntries(genres.map((g) => [g.name, g]));

  const sampleTitles = [
    {
      slug: "the-sample-chronicles",
      name: "The Sample Chronicles",
      description:
        "A placeholder adventure series used for development and demos. Replace with your own story and artwork before launch.",
      type: "MANHWA" as const,
      status: "ONGOING" as const,
      genreNames: ["Action", "Fantasy", "Adventure"],
      chapterCount: 5,
      premiumFrom: 4,
    },
    {
      slug: "placeholder-protagonist",
      name: "Placeholder Protagonist",
      description: "Demo title #2 - shows off comments, ratings, and bookmarks with sample chapters.",
      type: "MANGA" as const,
      status: "ONGOING" as const,
      genreNames: ["Comedy", "Drama"],
      chapterCount: 3,
      premiumFrom: null,
    },
    {
      slug: "the-demo-novel",
      name: "The Demo Novel",
      description: "A text-forward demo to show the novel reading experience.",
      type: "NOVEL" as const,
      status: "COMPLETED" as const,
      genreNames: ["Romance", "Drama"],
      chapterCount: 2,
      premiumFrom: null,
    },
  ];

  for (const sample of sampleTitles) {
    const coverUrl = await makeCover(sample.slug, sample.name);

    const title = await prisma.title.upsert({
      where: { slug: sample.slug },
      update: {},
      create: {
        slug: sample.slug,
        name: sample.name,
        description: sample.description,
        type: sample.type,
        status: sample.status,
        coverUrl,
        genres: {
          create: sample.genreNames.map((name) => ({ genre: { connect: { id: genreByName[name].id } } })),
        },
      },
    });

    for (let chapterNumber = 1; chapterNumber <= sample.chapterCount; chapterNumber += 1) {
      const isPremium = sample.premiumFrom !== null && chapterNumber >= sample.premiumFrom;

      const chapter = await prisma.chapter.upsert({
        where: { titleId_number: { titleId: title.id, number: chapterNumber } },
        update: {},
        create: {
          titleId: title.id,
          number: chapterNumber,
          name: `Chapter ${chapterNumber}`,
          isPremium,
        },
      });

      const existingPages = await prisma.page.findMany({ where: { chapterId: chapter.id } });
      if (existingPages.length === 0) {
        const pageCount = 4;
        const pageUrls = await Promise.all(
          Array.from({ length: pageCount }, (_, i) => makePlaceholderPage(sample.slug, chapterNumber, i))
        );
        await prisma.page.createMany({
          data: pageUrls.map((imageUrl, index) => ({ chapterId: chapter.id, index, imageUrl })),
        });
      }
    }
  }

  // eslint-disable-next-line no-console
  console.log(`Seed complete. Admin login: ${adminEmail} / ${adminPassword}`);
}

main()
  .catch((err) => {
    // eslint-disable-next-line no-console
    console.error(err);
    process.exitCode = 1;
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
