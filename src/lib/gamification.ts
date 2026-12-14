import { randomBytes } from "crypto";
import { Prisma } from "@prisma/client";
import { prisma } from "@/lib/db";

export type BadgeKey =
  | "first_steps"
  | "streak_3"
  | "streak_7"
  | "streak_30"
  | "collector"
  | "critic"
  | "recruiter";

export const BADGES: Record<BadgeKey, { name: string; description: string }> = {
  first_steps: { name: "First Steps", description: "Read your first chapter" },
  streak_3: { name: "3-Day Streak", description: "Read on 3 days in a row" },
  streak_7: { name: "7-Day Streak", description: "Read on 7 days in a row" },
  streak_30: { name: "30-Day Streak", description: "Read on 30 days in a row" },
  collector: { name: "Collector", description: "Bookmark 5 titles" },
  critic: { name: "Critic", description: "Leave your first rating or comment" },
  recruiter: { name: "Recruiter", description: "Refer a friend who starts reading" },
};

const DAILY_READ_POINTS = 5;
const REFERRAL_REWARD_POINTS = 100;

const STREAK_BADGES: [number, BadgeKey, number][] = [
  [3, "streak_3", 25],
  [7, "streak_7", 75],
  [30, "streak_30", 300],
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

/** Returns true if the badge was newly awarded, false if the user already had it. */
async function awardBadge(userId: string, username: string, badgeKey: BadgeKey): Promise<boolean> {
  try {
    await prisma.userBadge.create({ data: { userId, badgeKey } });
  } catch (error) {
    if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === "P2002") {
      return false; // already earned
    }
    throw error;
  }

  const badge = BADGES[badgeKey];
  await notifyDiscord(`🏅 **${username}** just earned **${badge.name}**!`);
  return true;
}

function generateReferralCode(): string {
  return randomBytes(5).toString("hex");
}

/** Called after a referred user's first-ever chapter read. Rewards the referrer once. */
async function rewardReferrer(referrerId: string): Promise<void> {
  const referrer = await prisma.user.findUnique({ where: { id: referrerId }, select: { username: true } });
  if (!referrer) return;

  await prisma.user.update({
    where: { id: referrerId },
    data: { referralPoints: { increment: REFERRAL_REWARD_POINTS } },
  });
  await awardBadge(referrerId, referrer.username, "recruiter");
}

/**
 * Updates the user's reading streak and awards any badges newly earned as a
 * result. Called from recordReadingProgress, the one place chapter reads are
 * already tracked.
 */
export async function recordReadingStreak(userId: string): Promise<void> {
  const user = await prisma.user.findUnique({
    where: { id: userId },
    select: {
      username: true,
      currentStreak: true,
      longestStreak: true,
      lastReadDate: true,
      referredById: true,
      referralRewardedAt: true,
    },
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
    data: {
      currentStreak: newStreak,
      longestStreak: newLongest,
      lastReadDate: today,
      referralPoints: { increment: DAILY_READ_POINTS },
    },
  });

  if (isFirstReadEver) {
    await awardBadge(userId, user.username, "first_steps");

    if (user.referredById && !user.referralRewardedAt) {
      await rewardReferrer(user.referredById);
      await prisma.user.update({ where: { id: userId }, data: { referralRewardedAt: new Date() } });
    }
  }

  for (const [threshold, badgeKey, bonusPoints] of STREAK_BADGES) {
    if (newStreak === threshold) {
      const awarded = await awardBadge(userId, user.username, badgeKey);
      if (awarded) {
        await prisma.user.update({
          where: { id: userId },
          data: { referralPoints: { increment: bonusPoints } },
        });
      }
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

/** Generates a referral code for use when creating a new user. */
export function createReferralCode(): string {
  return generateReferralCode();
}

/** Backfills a referral code for a user that doesn't have one yet (e.g. created before this feature). */
export async function ensureReferralCode(userId: string): Promise<string> {
  const user = await prisma.user.findUnique({ where: { id: userId }, select: { referralCode: true } });
  if (user?.referralCode) return user.referralCode;

  for (let attempt = 0; attempt < 5; attempt++) {
    const code = generateReferralCode();
    try {
      await prisma.user.update({ where: { id: userId }, data: { referralCode: code } });
      return code;
    } catch (error) {
      if (!(error instanceof Prisma.PrismaClientKnownRequestError && error.code === "P2002")) {
        throw error;
      }
      // code collision, retry with a new one
    }
  }
  throw new Error("Failed to generate a unique referral code");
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
