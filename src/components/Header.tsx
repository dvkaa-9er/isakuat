import Image from "next/image";
import Link from "next/link";
import { getCurrentUser } from "@/lib/auth";
import { logoutAction } from "@/lib/actions/auth";
import MobileNav from "@/components/MobileNav";

export default async function Header() {
  const user = await getCurrentUser();

  return (
    <header className="sticky top-0 z-40 border-b border-border bg-background/95 backdrop-blur">
      <div className="h-1 bg-gradient-brand-full" />
      <div className="relative mx-auto flex max-w-7xl items-center gap-6 px-4 py-3 sm:px-6">
        <Link href="/" className="flex items-center gap-2 text-lg font-bold tracking-tight">
          <Image
            src="/logo.jpg"
            alt="IsakuAT logo"
            width={40}
            height={40}
            className="h-10 w-10 rounded-full object-cover"
          />
          <span>
            Isaku<span className="text-gradient-brand">AT</span>
          </span>
        </Link>

        <nav className="hidden items-center gap-5 text-sm text-muted sm:flex">
          <Link href="/browse" className="transition-colors hover:text-foreground">
            Browse
          </Link>
          <Link href="/browse?type=MANGA" className="transition-colors hover:text-foreground">
            Manga
          </Link>
          <Link href="/browse?type=MANHWA" className="transition-colors hover:text-foreground">
            Manhwa
          </Link>
          <Link href="/browse?type=NOVEL" className="transition-colors hover:text-foreground">
            Novels
          </Link>
        </nav>

        <form action="/browse" className="hidden flex-1 max-w-xs md:block">
          <input
            type="text"
            name="q"
            placeholder="Search titles..."
            className="w-full rounded-md border border-border bg-surface px-3 py-1.5 text-sm text-foreground placeholder:text-muted focus:border-primary focus:outline-none"
          />
        </form>

        <div className="ml-auto hidden items-center gap-3 sm:flex">
          {user ? (
            <>
              <Link
                href="/bookmarks"
                className="rounded-md px-3 py-1.5 text-sm text-muted transition-colors hover:text-foreground"
              >
                Bookmarks
              </Link>
              <Link
                href="/account"
                className="rounded-md px-3 py-1.5 text-sm text-muted transition-colors hover:text-foreground"
              >
                {user.username}
              </Link>
              {(user.role === "ADMIN" || user.role === "PUBLISHER") && (
                <Link
                  href="/admin"
                  className="rounded-md border border-border px-3 py-1.5 text-sm transition-colors hover:border-primary hover:text-primary"
                >
                  Admin
                </Link>
              )}
              <form action={logoutAction}>
                <button
                  type="submit"
                  className="rounded-md px-3 py-1.5 text-sm text-muted transition-colors hover:text-foreground"
                >
                  Log out
                </button>
              </form>
            </>
          ) : (
            <>
              <Link
                href="/login"
                className="rounded-md px-3 py-1.5 text-sm text-muted transition-colors hover:text-foreground"
              >
                Log in
              </Link>
              <Link
                href="/register"
                className="rounded-md bg-primary px-3 py-1.5 text-sm font-medium text-primary-foreground transition-opacity hover:opacity-90"
              >
                Sign up
              </Link>
            </>
          )}
        </div>

        <MobileNav user={user ? { username: user.username, role: user.role } : null} />
      </div>
    </header>
  );
}
