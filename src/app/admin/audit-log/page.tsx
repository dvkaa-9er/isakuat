import { redirect } from "next/navigation";
import { prisma } from "@/lib/db";
import { requireAdmin } from "@/lib/auth";

const PAGE_SIZE = 50;

function formatDetails(details: string | null): string {
  if (!details) return "—";
  try {
    const parsed = JSON.parse(details) as Record<string, unknown>;
    return Object.entries(parsed)
      .map(([key, value]) => `${key}=${value}`)
      .join(", ");
  } catch {
    return details;
  }
}

export default async function AdminAuditLogPage() {
  // ADMIN-only, like /admin/users - this is a security/accountability log,
  // not a content-management tool PUBLISHER needs.
  try {
    await requireAdmin();
  } catch {
    redirect("/admin");
  }

  const entries = await prisma.auditLog.findMany({
    orderBy: { createdAt: "desc" },
    take: PAGE_SIZE,
  });

  return (
    <div className="flex flex-col gap-6">
      <div>
        <h1 className="text-2xl font-bold text-foreground">Audit Log</h1>
        <p className="mt-1 text-sm text-muted">
          Every content and user-management action taken by an admin or publisher. Most recent {PAGE_SIZE} shown.
        </p>
      </div>

      <div className="overflow-x-auto rounded-lg border border-border bg-surface">
        <table className="w-full min-w-[720px] text-left text-sm">
          <thead>
            <tr className="border-b border-border text-xs uppercase tracking-wide text-muted">
              <th className="px-4 py-3 font-medium">When</th>
              <th className="px-4 py-3 font-medium">Actor</th>
              <th className="px-4 py-3 font-medium">Action</th>
              <th className="px-4 py-3 font-medium">Details</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-border">
            {entries.length === 0 ? (
              <tr>
                <td colSpan={4} className="px-4 py-6 text-center text-muted">
                  No actions recorded yet.
                </td>
              </tr>
            ) : (
              entries.map((entry) => (
                <tr key={entry.id}>
                  <td className="px-4 py-3 whitespace-nowrap text-muted">
                    {entry.createdAt.toLocaleString()}
                  </td>
                  <td className="px-4 py-3 text-foreground">{entry.actorEmail}</td>
                  <td className="px-4 py-3">
                    <span className="rounded bg-surface-raised px-2 py-1 text-xs font-medium uppercase tracking-wide text-accent">
                      {entry.action}
                    </span>
                  </td>
                  <td className="px-4 py-3 text-muted">{formatDetails(entry.details)}</td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}
