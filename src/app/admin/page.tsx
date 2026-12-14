import Link from "next/link";
import { prisma } from "@/lib/db";

export default async function AdminDashboardPage() {
  const [titleCount, chapterCount, userCount, commentCount] = await Promise.all([
    prisma.title.count(),
    prisma.chapter.count(),
    prisma.user.count(),
    prisma.comment.count(),
  ]);

  const stats = [
    { label: "Titles", value: titleCount },
    { label: "Chapters", value: chapterCount },
    { label: "Users", value: userCount },
    { label: "Comments", value: commentCount },
  ];

  return (
    <div className="flex flex-col gap-8">
      <div>
        <h1 className="text-2xl font-bold text-foreground">Admin Dashboard</h1>
        <p className="mt-1 text-sm text-muted">Overview of IsakuAT content and users.</p>
      </div>

      <div className="grid grid-cols-2 gap-4 sm:grid-cols-4">
        {stats.map((stat) => (
          <div
            key={stat.label}
            className="rounded-lg border border-border bg-surface p-4"
          >
            <p className="text-xs font-medium uppercase tracking-wide text-muted">
              {stat.label}
            </p>
            <p className="mt-1 text-2xl font-bold text-foreground">{stat.value}</p>
          </div>
        ))}
      </div>

      <div>
        <Link
          href="/admin/titles"
          className="inline-flex items-center rounded-md bg-primary px-4 py-2 text-sm font-semibold text-primary-foreground transition-opacity hover:opacity-90"
        >
          Create new title
        </Link>
      </div>
    </div>
  );
}
