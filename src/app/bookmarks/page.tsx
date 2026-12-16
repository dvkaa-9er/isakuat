import Link from "next/link";
import { redirect } from "next/navigation";
import { getCurrentUser } from "@/lib/auth";
import { getBookmarksForUser } from "@/lib/actions/bookmarks";

export default async function BookmarksPage() {
  const user = await getCurrentUser();
  if (!user) {
    redirect("/login");
  }

  const bookmarks = await getBookmarksForUser(user.id);

  return (
    <div className="mx-auto max-w-7xl px-4 py-8 sm:px-6">
      <h1 className="text-2xl font-bold tracking-tight">Bookmarks</h1>
      <p className="mt-1 text-sm text-muted">Titles you&apos;ve saved to read later.</p>

      {bookmarks.length === 0 ? (
        <div className="mt-8 flex flex-col items-center justify-center gap-2 rounded-lg border border-border bg-surface py-16 text-center">
          <p className="text-base font-medium text-foreground">No bookmarks yet</p>
          <p className="text-sm text-muted">
            <Link href="/browse" className="font-medium text-primary hover:underline">
              Browse titles
            </Link>{" "}
            to get started.
          </p>
        </div>
      ) : (
        <div className="mt-6 grid grid-cols-2 gap-4 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-6">
          {bookmarks.map((bookmark) => (
            <Link key={bookmark.titleId} href={`/titles/${bookmark.title.slug}`} className="group block">
              <div className="aspect-[2/3] w-full overflow-hidden rounded-md border border-border bg-surface-raised">
                {bookmark.title.coverUrl ? (
                  // eslint-disable-next-line @next/next/no-img-element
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
    </div>
  );
}
