import "server-only";

export type AccessUser = { isSubscribed: boolean; subscriptionExpiresAt: Date | null; role: string } | null;

/**
 * Single source of truth for "can this user read this chapter".
 * A chapter marked isPremium requires an active (non-expired) subscription,
 * or an ADMIN/PUBLISHER role (so staff can preview premium chapters, their
 * own included, without needing a subscription). Keep all paywall decisions
 * routed through this function so the reader page and any future API can't
 * drift out of sync.
 */
export function canAccessChapter(chapterIsPremium: boolean, user: AccessUser): boolean {
  if (!chapterIsPremium) return true;
  if (!user) return false;
  if (user.role === "ADMIN" || user.role === "PUBLISHER") return true;
  if (!user.isSubscribed) return false;
  if (user.subscriptionExpiresAt && user.subscriptionExpiresAt.getTime() < Date.now()) return false;
  return true;
}
