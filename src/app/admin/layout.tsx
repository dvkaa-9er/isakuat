import type { ReactNode } from "react";
import Link from "next/link";
import { redirect } from "next/navigation";
import { requireStaff } from "@/lib/auth";

const BASE_NAV_LINKS = [
  { href: "/admin", label: "Dashboard" },
  { href: "/admin/titles", label: "Titles" },
  { href: "/admin/announcements", label: "Announcements" },
];

export default async function AdminLayout({ children }: { children: ReactNode }) {
  let isAdmin = false;
  try {
    const user = await requireStaff();
    isAdmin = user.role === "ADMIN";
  } catch {
    redirect("/");
  }

  const navLinks = isAdmin
    ? [
        ...BASE_NAV_LINKS,
        { href: "/admin/users", label: "Users" },
        { href: "/admin/wallet", label: "Wallet" },
        { href: "/admin/audit-log", label: "Audit Log" },
      ]
    : BASE_NAV_LINKS;

  return (
    <div className="flex min-h-full flex-col">
      <nav className="border-b border-border bg-surface">
        <div className="mx-auto flex max-w-6xl flex-wrap items-center gap-1 px-4 py-3 sm:px-6">
          <span className="mr-4 text-sm font-semibold uppercase tracking-wide text-accent">
            Admin
          </span>
          {navLinks.map((link) => (
            <Link
              key={link.href}
              href={link.href}
              className="rounded px-3 py-1.5 text-sm font-medium text-muted transition-colors hover:bg-surface-raised hover:text-foreground"
            >
              {link.label}
            </Link>
          ))}
        </div>
      </nav>
      <div className="mx-auto w-full max-w-6xl flex-1 px-4 py-8 sm:px-6">{children}</div>
    </div>
  );
}
