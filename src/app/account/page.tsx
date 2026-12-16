import Link from "next/link";
import { redirect } from "next/navigation";
import { getCurrentUser } from "@/lib/auth";
import { purchaseSubscriptionWithWalletAction } from "@/lib/actions/subscription";
import { SUBSCRIPTION_PRICE_MNT } from "@/lib/billing";
import { getWalletHistoryForUser } from "@/lib/actions/wallet";
import { getReadingHistoryForUser } from "@/lib/actions/history";
import { getBookmarksForUser } from "@/lib/actions/bookmarks";
import { getBadgesForUser, ensureReferralCode } from "@/lib/gamification";
import PointsPanel from "@/components/PointsPanel";
import WalletTopUp from "@/components/WalletTopUp";

const dateFormatter = new Intl.DateTimeFormat("en-US", {
  year: "numeric",
  month: "long",
  day: "numeric",
});
const currency = new Intl.NumberFormat("en-US");

async function purchaseSubscription() {
  "use server";
  await purchaseSubscriptionWithWalletAction();
}

export default async function AccountPage() {
  const user = await getCurrentUser();
  if (!user) {
    redirect("/login");
  }

  const [bookmarks, history, badges, referralCode, walletHistory] = await Promise.all([
    getBookmarksForUser(user.id),
    getReadingHistoryForUser(user.id),
    getBadgesForUser(user.id),
    ensureReferralCode(user.id),
    getWalletHistoryForUser(user.id),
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

          <form action={purchaseSubscription}>
            <button
              type="submit"
              disabled={user.walletBalance < SUBSCRIPTION_PRICE_MNT}
              className="rounded-md border border-border px-3 py-2 text-sm font-medium transition-colors hover:border-primary hover:text-primary disabled:cursor-not-allowed disabled:opacity-50"
            >
              {isSubscriptionActive ? "Extend" : "Subscribe"} 30 days - {currency.format(SUBSCRIPTION_PRICE_MNT)}₮
            </button>
          </form>
        </div>
        <p className="mt-3 text-xs text-muted">
          Paid from your wallet balance below. Top up your wallet with QPay first if you don&apos;t
          have enough.
        </p>
      </section>

      {/* Wallet */}
      <section className="mt-6 rounded-lg border border-border bg-surface p-6">
        <h2 className="text-lg font-semibold">Wallet</h2>
        <p className="mt-1 text-2xl font-bold">{currency.format(user.walletBalance)}₮</p>
        <p className="mt-1 text-xs text-muted">Top up via QPay - scan the QR code with your banking app.</p>
        <div className="mt-4">
          <WalletTopUp />
        </div>

        {walletHistory.length > 0 && (
          <div className="mt-6">
            <h3 className="text-sm font-semibold">Recent activity</h3>
            <ul className="mt-2 divide-y divide-border">
              {walletHistory.map((tx) => (
                <li key={tx.id} className="flex items-center justify-between gap-3 py-2 text-sm">
                  <div className="min-w-0">
                    <p className="truncate text-foreground">{tx.description}</p>
                    <p className="text-xs text-muted">{dateFormatter.format(new Date(tx.createdAt))}</p>
                  </div>
                  <p className={`flex-shrink-0 font-medium ${tx.amount >= 0 ? "text-success" : "text-danger"}`}>
                    {tx.amount >= 0 ? "+" : ""}
                    {currency.format(tx.amount)}₮
                  </p>
                </li>
              ))}
            </ul>
          </div>
        )}
      </section>

      {/* Referral points */}
      <section className="mt-6 rounded-lg border border-border bg-surface p-6">
        <h2 className="text-lg font-semibold">Referral points</h2>
        <p className="mt-1 text-xs text-muted">
          Earn points by referring friends, reading daily, and hitting streak milestones. Spend
          them on subscription time for yourself or someone else.
        </p>
        <div className="mt-4">
          <PointsPanel referralLink={`/register?ref=${referralCode}`} points={user.referralPoints} />
        </div>
      </section>

      {/* Reading streak + badges */}
      <section className="mt-6 rounded-lg border border-border bg-surface p-6">
        <h2 className="text-lg font-semibold">Reading streak</h2>
        <p className="mt-3 text-2xl font-bold">
          🔥 {user.currentStreak} {user.currentStreak === 1 ? "day" : "days"}
        </p>
        <p className="mt-1 text-xs text-muted">Longest streak: {user.longestStreak} days</p>

        <h3 className="mt-6 text-sm font-semibold">Badges</h3>
        <div className="mt-3 grid grid-cols-2 gap-3 sm:grid-cols-3 md:grid-cols-6">
          {badges.map((badge) => (
            <div
              key={badge.key}
              className={`rounded-md border p-3 text-center ${
                badge.earned
                  ? "border-primary/40 bg-primary/10"
                  : "border-border bg-surface-raised opacity-50"
              }`}
              title={badge.description}
            >
              <p className="text-2xl">{badge.earned ? "🏅" : "🔒"}</p>
              <p className="mt-1 text-xs font-medium text-foreground">{badge.name}</p>
              <p className="mt-0.5 text-[10px] text-muted">{badge.description}</p>
            </div>
          ))}
        </div>
      </section>

      {/* Bookmarks */}
      <section className="mt-6 rounded-lg border border-border bg-surface p-6">
        <div className="flex items-center justify-between">
          <h2 className="text-lg font-semibold">Bookmarks</h2>
          {bookmarks.length > 0 && (
            <Link href="/bookmarks" className="text-sm text-primary hover:underline">
              View all
            </Link>
          )}
        </div>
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
