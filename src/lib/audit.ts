import "server-only";
import { prisma } from "@/lib/db";

type Actor = { id: string; email: string };

/**
 * Records an admin/publisher action for the audit log. Call this after the
 * mutation it describes has actually succeeded, with just enough `details`
 * to reconstruct what happened (ids, names, before/after values) - never
 * the full request payload.
 */
export async function logAdminAction(
  actor: Actor,
  action: string,
  details?: Record<string, unknown>,
): Promise<void> {
  await prisma.auditLog.create({
    data: {
      actorId: actor.id,
      actorEmail: actor.email,
      action,
      details: details ? JSON.stringify(details) : null,
    },
  });
}
