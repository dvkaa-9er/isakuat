import { redirect } from "next/navigation";
import type { Role } from "@prisma/client";
import { prisma } from "@/lib/db";
import { requireAdmin } from "@/lib/auth";
import { setUserRoleAction } from "@/lib/actions/admin";
import ConfirmSubmitButton from "@/app/admin/_components/confirm-submit-button";

const ALL_ROLES: Role[] = ["USER", "PUBLISHER", "ADMIN"];

async function setUserRole(userId: string, role: Role) {
  "use server";
  await setUserRoleAction(userId, role);
}

export default async function AdminUsersPage() {
  // This page stays ADMIN-only even though the layout also lets PUBLISHER
  // in for the rest of /admin - a PUBLISHER should never grant roles.
  let currentUser;
  try {
    currentUser = await requireAdmin();
  } catch {
    redirect("/admin");
  }

  const users = await prisma.user.findMany({ orderBy: { createdAt: "desc" } });

  return (
    <div className="flex flex-col gap-6">
      <div>
        <h1 className="text-2xl font-bold text-foreground">Users</h1>
        <p className="mt-1 text-sm text-muted">Manage user accounts and roles.</p>
      </div>

      <div className="overflow-x-auto rounded-lg border border-border bg-surface">
        <table className="w-full min-w-[720px] text-left text-sm">
          <thead>
            <tr className="border-b border-border text-xs uppercase tracking-wide text-muted">
              <th className="px-4 py-3 font-medium">Username</th>
              <th className="px-4 py-3 font-medium">Email</th>
              <th className="px-4 py-3 font-medium">Role</th>
              <th className="px-4 py-3 font-medium">Subscribed</th>
              <th className="px-4 py-3 font-medium">Joined</th>
              <th className="px-4 py-3 font-medium">Actions</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-border">
            {users.map((user) => {
              const isSelf = user.id === currentUser?.id;
              const otherRoles = ALL_ROLES.filter((role) => role !== user.role);
              return (
                <tr key={user.id}>
                  <td className="px-4 py-3 text-foreground">{user.username}</td>
                  <td className="px-4 py-3 text-muted">{user.email}</td>
                  <td className="px-4 py-3">
                    <span
                      className={
                        user.role === "ADMIN"
                          ? "rounded bg-surface-raised px-2 py-1 text-xs font-medium uppercase tracking-wide text-accent"
                          : "rounded bg-surface-raised px-2 py-1 text-xs font-medium uppercase tracking-wide text-muted"
                      }
                    >
                      {user.role}
                    </span>
                  </td>
                  <td className="px-4 py-3 text-muted">{user.isSubscribed ? "Yes" : "No"}</td>
                  <td className="px-4 py-3 text-muted">
                    {new Date(user.createdAt).toLocaleDateString()}
                  </td>
                  <td className="px-4 py-3">
                    {isSelf ? (
                      <span className="text-xs text-muted">This is you</span>
                    ) : (
                      <div className="flex flex-wrap gap-3">
                        {otherRoles.map((role) => (
                          <form key={role} action={setUserRole.bind(null, user.id, role)}>
                            <ConfirmSubmitButton
                              confirmMessage={`Change ${user.username}'s role to ${role}?`}
                              className="text-xs font-medium text-accent hover:underline"
                            >
                              Make {role}
                            </ConfirmSubmitButton>
                          </form>
                        ))}
                      </div>
                    )}
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </div>
  );
}
