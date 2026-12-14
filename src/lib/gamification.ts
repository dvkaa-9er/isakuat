import { Prisma } from "@prisma/client";
import { prisma } from "@/lib/db";

export type BadgeKey =
  | "first_steps"
  | "streak_3"
  | "streak_7"
  | "streak_30"
  | "collector"
  | "critic";

export const BADGES: Record<BadgeKey, { name: string; description: string }> = {
  first_steps: { name: "First Steps", description: "Read your first chapter" },
  streak_3: { name: "3-Day Streak", description: "Read on 3 days in a row" },
  streak_7: { name: "7-Day Streak", description: "Read on 7 days in a row" },
  streak_30: { name: "30-Day Streak", description: "Read on 30 days in a row" },
  collector: { name: "Collector", description: "Bookmark 5 titles" },
  critic: { name: "Critic", description: "Leave your first rating or comment" },
};

const STREAK_BADGES: [number, BadgeKey][] = [
  [3, "streak_3"],
  [7, "streak_7"],
  [30, "streak_30"],
];

function startOfUtcDay(date: Date): Date {
  return new Date(Date.UTC(date.getUTCFullYear(), date.getUTCMonth(), date.getUTCDate()));
}

async function notifyDiscord(message: string): Promise<void> {
  const webhookUrl = process.env.DISCORD_WEBHOOK_URL;
  if (!webhookUrl) return;

  try {
    await fetch(webhookUrl, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ content: message }),
    });
  } catch {
    // A Discord outage or bad webhook URL must never break the app.
  }
}

async function awardBadge(userId: string, username: string, badgeKey: BadgeKey): Promise<void> {
  try {
    await prisma.userBadge.create({ data: { userId, badgeKey } });
  } catch (error) {
    if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === "P2002") {
      return; // already earned
    }
    throw error;
  }

  const badge = BADGES[badgeKey];
  await notifyDiscord(`🏅 **${username}** just earned **${badge.name}**!`);
}

/**
 * Updates the user's reading streak and awards any badges newly earned as a
 * result. Called from recordReadingProgress, the one place chapter reads are
 * already tracked.
 */
export async function recordReadingStreak(userId: string): Promise<void> {
  const user = await prisma.user.findUnique({
    where: { id: userId },
    select: { username: true, currentStreak: true, longestStreak: true, lastReadDate: true },
  });
  if (!user) return;

  const today = startOfUtcDay(new Date());
  const lastRead = user.lastReadDate ? startOfUtcDay(user.lastReadDate) : null;
  const isFirstReadEver = lastRead === null;

  if (lastRead && lastRead.getTime() === today.getTime()) {
    return; // already read today, streak unchanged
  }

  const yesterday = new Date(today);
  yesterday.setUTCDate(yesterday.getUTCDate() - 1);
  const isConsecutive = lastRead !== null && lastRead.getTime() === yesterday.getTime();

  const newStreak = isConsecutive ? user.currentStreak + 1 : 1;
  const newLongest = Math.max(user.longestStreak, newStreak);

  await prisma.user.update({
    where: { id: userId },
    data: { currentStreak: newStreak, longestStreak: newLongest, lastReadDate: today },
  });

  if (isFirstReadEver) {
    await awardBadge(userId, user.username, "first_steps");
  }

  for (const [threshold, badgeKey] of STREAK_BADGES) {
    if (newStreak === threshold) {
      await awardBadge(userId, user.username, badgeKey);
    }
  }
}

/** Called after a bookmark is created. Awards the Collector badge at 5+ bookmarks. */
export async function checkCollectorBadge(userId: string): Promise<void> {
  const [user, bookmarkCount] = await Promise.all([
    prisma.user.findUnique({ where: { id: userId }, select: { username: true } }),
    prisma.bookmark.count({ where: { userId } }),
  ]);
  if (!user || bookmarkCount < 5) return;

  await awardBadge(userId, user.username, "collector");
}

/** Called after a rating or comment is created. Awards the Critic badge on the first one. */
export async function checkCriticBadge(userId: string): Promise<void> {
  const user = await prisma.user.findUnique({ where: { id: userId }, select: { username: true } });
  if (!user) return;

  await awardBadge(userId, user.username, "critic");
}

export async function getBadgesForUser(userId: string) {
  const earned = await prisma.userBadge.findMany({ where: { userId } });
  const earnedKeys = new Set(earned.map((b) => b.badgeKey));

  return (Object.keys(BADGES) as BadgeKey[]).map((key) => ({
    key,
    ...BADGES[key],
    earned: earnedKeys.has(key),
    earnedAt: earned.find((b) => b.badgeKey === key)?.earnedAt,
  }));
}
