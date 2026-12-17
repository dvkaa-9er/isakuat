import { redirect } from "next/navigation";
import { prisma } from "@/lib/db";
import { requireAdmin } from "@/lib/auth";
import { adjustWalletAction } from "@/lib/actions/admin";

const PAGE_SIZE = 50;

const currency = new Intl.NumberFormat("en-US");

async function adjustByUsername(formData: FormData) {
  "use server";
  const username = (formData.get("username") as string | null)?.trim();
  if (!username) return;

  const target = await prisma.user.findUnique({ where: { username } });
  if (!target) return;

  const adjust = new FormData();
  adjust.set("userId", target.id);
  adjust.set("amount", String(formData.get("amount") ?? ""));
  adjust.set("note", String(formData.get("note") ?? ""));
  await adjustWalletAction(adjust);
}

export default async function AdminWalletPage() {
  // ADMIN-only, like /admin/users and /admin/audit-log - moving real money
  // between a wallet and a subscription isn't something PUBLISHER needs.
  try {
    await requireAdmin();
  } catch {
    redirect("/admin");
  }

  const [transactions, pendingInvoiceCount] = await Promise.all([
    prisma.walletTransaction.findMany({
      orderBy: { createdAt: "desc" },
      take: PAGE_SIZE,
      include: { user: { select: { username: true, email: true } } },
    }),
    prisma.qpayInvoice.count({ where: { status: "PENDING" } }),
  ]);

  return (
    <div className="flex flex-col gap-6">
      <div>
        <h1 className="text-2xl font-bold text-foreground">Wallet</h1>
        <p className="mt-1 text-sm text-muted">
          Wallet ledger across all users, and manual balance adjustments for refunds or support.
          {pendingInvoiceCount > 0 && ` ${pendingInvoiceCount} QPay top-up invoice(s) still pending.`}
        </p>
      </div>

      <form action={adjustByUsername} className="rounded-lg border border-border bg-surface p-4">
        <h2 className="text-sm font-semibold">Adjust a user&apos;s balance</h2>
        <p className="mt-1 text-xs text-muted">
          Positive amount credits, negative debits. Never use this to simulate a QPay payment -
          it&apos;s for refunds and support corrections only.
        </p>
        <div className="mt-3 flex flex-wrap items-end gap-3">
          <div>
            <label className="block text-xs font-medium text-muted">Username</label>
            <input
              name="username"
              required
              className="mt-1 w-40 rounded-md border border-border bg-surface-raised px-2 py-1.5 text-sm outline-none focus:border-primary"
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-muted">Amount (₮)</label>
            <input
              name="amount"
              type="number"
              required
              className="mt-1 w-32 rounded-md border border-border bg-surface-raised px-2 py-1.5 text-sm outline-none focus:border-primary"
            />
          </div>
          <div className="flex-1">
            <label className="block text-xs font-medium text-muted">Note</label>
            <input
              name="note"
              required
              placeholder="Reason for this adjustment"
              className="mt-1 w-full rounded-md border border-border bg-surface-raised px-2 py-1.5 text-sm outline-none focus:border-primary"
            />
          </div>
          <button
            type="submit"
            className="rounded-md border border-border px-3 py-1.5 text-sm font-medium transition-colors hover:border-primary hover:text-primary"
          >
            Apply
          </button>
        </div>
      </form>

      <div className="overflow-x-auto rounded-lg border border-border bg-surface">
        <table className="w-full min-w-[720px] text-left text-sm">
          <thead>
            <tr className="border-b border-border text-xs uppercase tracking-wide text-muted">
              <th className="px-4 py-3 font-medium">When</th>
              <th className="px-4 py-3 font-medium">User</th>
              <th className="px-4 py-3 font-medium">Type</th>
              <th className="px-4 py-3 font-medium">Amount</th>
              <th className="px-4 py-3 font-medium">Balance after</th>
              <th className="px-4 py-3 font-medium">Description</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-border">
            {transactions.length === 0 ? (
              <tr>
                <td colSpan={6} className="px-4 py-6 text-center text-muted">
                  No wallet activity yet.
                </td>
              </tr>
            ) : (
              transactions.map((tx) => (
                <tr key={tx.id}>
                  <td className="px-4 py-3 whitespace-nowrap text-muted">{tx.createdAt.toLocaleString()}</td>
                  <td className="px-4 py-3 text-foreground">{tx.user.username}</td>
                  <td className="px-4 py-3">
                    <span className="rounded bg-surface-raised px-2 py-1 text-xs font-medium uppercase tracking-wide text-accent">
                      {tx.type}
                    </span>
                  </td>
                  <td className={`px-4 py-3 font-medium ${tx.amount >= 0 ? "text-success" : "text-danger"}`}>
                    {tx.amount >= 0 ? "+" : ""}
                    {currency.format(tx.amount)}₮
                  </td>
                  <td className="px-4 py-3 text-muted">{currency.format(tx.balanceAfter)}₮</td>
                  <td className="px-4 py-3 text-muted">{tx.description}</td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}
