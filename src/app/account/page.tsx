import Link from "next/link";
import { redirect } from "next/navigation";
import { getCurrentUser } from "@/lib/auth";
import { devToggleSubscriptionAction } from "@/lib/actions/subscription";
import { getReadingHistoryForUser } from "@/lib/actions/history";
import { prisma } from "@/lib/db";

const dateFormatter = new Intl.DateTimeFormat("en-US", {
  year: "numeric",
  month: "long",
  day: "numeric",
});

async function toggleSubscription() {
  "use server";
  await devToggleSubscriptionAction();
}

export default async function AccountPage() {
  const user = await getCurrentUser();
  if (!user) {
    redirect("/login");
  }

  const [bookmarks, history] = await Promise.all([
    prisma.bookmark.findMany({
      where: { userId: user.id },
      include: { title: { select: { slug: true, name: true, coverUrl: true } } },
      orderBy: { createdAt: "desc" },
    }),
    getReadingHistoryForUser(user.id),
  ]);

  const isSubscriptionActive =
    user.isSubscribed && (!user.subscriptionExpiresAt || user.subscriptionExpiresAt > new Date());

  return (
    <div className="mx-auto max-w-5xl px-4 py-8">
      <h1 className="text-2xl font-bold tracking-tight">My account</h1>

      {/* Profile summary */}
      <section className="mt-6 rounded-lg border border-border bg-surface p-6">
        <div className="flex flex-wrap items-center gap-4">
          <div className="flex h-16 w-16 items-center justify-center rounded-full bg-surface-raised text-xl font-bold text-foreground">
            {user.username.slice(0, 2).toUpperCase()}
          </div>
          <div className="min-w-0 flex-1">
            <div className="flex flex-wrap items-center gap-2">
              <h2 className="truncate text-lg font-semibold">{user.username}</h2>
              <span
                className={`rounded-full px-2 py-0.5 text-xs font-medium ${
                  user.role === "ADMIN"
                    ? "bg-accent/15 text-accent"
                    : "bg-surface-raised text-muted"
                }`}
              >
                {user.role}
              </span>
            </div>
            <p className="truncate text-sm text-muted">{user.email}</p>
            <p className="mt-1 text-xs text-muted">
              Member since {dateFormatter.format(new Date(user.createdAt))}
            </p>
          </div>
        </div>
      </section>

      {/* Subscription */}
      <section className="mt-6 rounded-lg border border-border bg-surface p-6">
        <h2 className="text-lg font-semibold">Subscription</h2>
        <div className="mt-3 flex flex-wrap items-center justify-between gap-4">
          <div>
            <p className="text-sm">
              Status:{" "}
              <span
                className={`font-medium ${isSubscriptionActive ? "text-success" : "text-muted"}`}
              >
                {isSubscriptionActive ? "Active" : "Inactive"}
              </span>
            </p>
            {user.subscriptionExpiresAt && (
              <p className="mt-1 text-xs text-muted">
                {isSubscriptionActive ? "Renews / expires" : "Expired"} on{" "}
                {dateFormatter.format(new Date(user.subscriptionExpiresAt))}
              </p>
            )}
          </div>

          <form action={toggleSubscription}>
            <button
              type="submit"
              className="rounded-md border border-border px-3 py-2 text-sm font-medium transition-colors hover:border-primary hover:text-primary"
            >
              {isSubscriptionActive
                ? "Toggle subscription off (dev mode — no payment)"
                : "Toggle subscription (dev mode — no payment)"}
            </button>
          </form>
        </div>
        <p className="mt-3 text-xs text-muted">
          This is a development/demo toggle only. Real billing is not wired up yet — no payment
          is processed and no money changes hands.
        </p>
      </section>

      {/* Bookmarks */}
      <section className="mt-6 rounded-lg border border-border bg-surface p-6">
        <h2 className="text-lg font-semibold">Bookmarks</h2>
        {bookmarks.length === 0 ? (
          <p className="mt-3 text-sm text-muted">
            You haven&apos;t bookmarked any titles yet.{" "}
            <Link href="/browse" className="font-medium text-primary hover:underline">
              Browse titles
            </Link>{" "}
            to get started.
          </p>
        ) : (
          <div className="mt-4 grid grid-cols-2 gap-4 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-6">
            {bookmarks.map((bookmark) => (
              <Link
                key={bookmark.titleId}
                href={`/titles/${bookmark.title.slug}`}
                className="group block"
              >
                <div className="aspect-[2/3] w-full overflow-hidden rounded-md border border-border bg-surface-raised">
                  {bookmark.title.coverUrl ? (
                    <img
                      src={bookmark.title.coverUrl}
                      alt={bookmark.title.name}
                      className="h-full w-full object-cover transition-opacity group-hover:opacity-80"
                    />
                  ) : (
                    <div className="flex h-full w-full items-center justify-center text-xs text-muted">
                      No cover
                    </div>
                  )}
                </div>
                <p className="mt-1.5 truncate text-sm text-foreground group-hover:text-primary">
                  {bookmark.title.name}
                </p>
              </Link>
            ))}
          </div>
        )}
      </section>

      {/* Reading history */}
      <section className="mt-6 rounded-lg border border-border bg-surface p-6">
        <h2 className="text-lg font-semibold">Reading history</h2>
        {history.length === 0 ? (
          <p className="mt-3 text-sm text-muted">
            You haven&apos;t read any chapters yet. Pick up a title and your progress will show
            up here.
          </p>
        ) : (
          <ul className="mt-4 divide-y divide-border">
            {history.map((entry) => (
              <li key={`${entry.userId}-${entry.titleId}`} className="py-3">
                <Link
                  href={`/titles/${entry.title.slug}/chapter/${entry.chapter.number}`}
                  className="flex items-center gap-3"
                >
                  <div className="h-14 w-10 flex-shrink-0 overflow-hidden rounded-md border border-border bg-surface-raised">
                    {entry.title.coverUrl ? (
                      <img
                        src={entry.title.coverUrl}
                        alt={entry.title.name}
                        className="h-full w-full object-cover"
                      />
                    ) : null}
                  </div>
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-sm font-medium text-foreground hover:text-primary">
                      {entry.title.name}
                    </p>
                    <p className="truncate text-xs text-muted">
                      Chapter {entry.chapter.number}
                      {entry.chapter.name ? ` — ${entry.chapter.name}` : ""}
                    </p>
                  </div>
                  <p className="flex-shrink-0 text-xs text-muted">
                    {dateFormatter.format(new Date(entry.readAt))}
                  </p>
                </Link>
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}
