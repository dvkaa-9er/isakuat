import { z } from "zod";

export const registerSchema = z.object({
  email: z.string().trim().toLowerCase().email().max(254),
  username: z
    .string()
    .trim()
    .min(3)
    .max(24)
    .regex(/^[a-zA-Z0-9_]+$/, "Username can only contain letters, numbers, and underscores"),
  password: z.string().min(8).max(200),
});

export const loginSchema = z.object({
  email: z.string().trim().toLowerCase().email(),
  password: z.string().min(1),
});

export const titleSchema = z.object({
  name: z.string().trim().min(1).max(200),
  description: z.string().trim().min(1).max(5000),
  type: z.enum(["MANGA", "MANHWA", "MANHUA", "NOVEL"]),
  status: z.enum(["ONGOING", "COMPLETED", "HIATUS", "DROPPED"]),
  coverUrl: z.string().trim().max(500).optional().nullable(),
  genreNames: z.array(z.string().trim().min(1).max(40)).max(20).default([]),
  isEditorsPick: z.coerce.boolean().default(false),
});

export const announcementSchema = z.object({
  title: z.string().trim().min(1).max(200),
  body: z.string().trim().min(1).max(2000),
  isActive: z.coerce.boolean().default(true),
});

export const chapterSchema = z.object({
  titleId: z.string().min(1),
  number: z.coerce.number().positive(),
  name: z.string().trim().max(200).optional().nullable(),
  isPremium: z.coerce.boolean().default(false),
});

export const commentSchema = z.object({
  titleId: z.string().min(1),
  chapterId: z.string().min(1).optional().nullable(),
  parentId: z.string().min(1).optional().nullable(),
  body: z.string().trim().min(1).max(2000),
});

export const ratingSchema = z.object({
  titleId: z.string().min(1),
  score: z.coerce.number().int().min(1).max(10),
  review: z.string().trim().max(500).optional().nullable(),
});

export const forgotPasswordSchema = z.object({
  email: z.string().trim().toLowerCase().email(),
});

export const resetPasswordSchema = z
  .object({
    token: z.string().min(1),
    password: z.string().min(8).max(200),
    confirmPassword: z.string().min(1),
  })
  .refine((data) => data.password === data.confirmPassword, {
    message: "Passwords don't match",
    path: ["confirmPassword"],
  });

export const giftPointsSchema = z.object({
  toUsername: z
    .string()
    .trim()
    .min(3)
    .max(24)
    .regex(/^[a-zA-Z0-9_]+$/, "Username can only contain letters, numbers, and underscores"),
});

export const transferPointsSchema = z.object({
  toUsername: z
    .string()
    .trim()
    .min(3)
    .max(24)
    .regex(/^[a-zA-Z0-9_]+$/, "Username can only contain letters, numbers, and underscores"),
  amount: z.coerce.number().int().min(100).max(1000),
});

// Fixed packages only, in MNT - a free-text amount would let a user request
// an arbitrary invoice, and QPay's amount is what actually gets charged.
export const WALLET_TOPUP_AMOUNTS = [3000, 5000, 10000, 20000, 50000] as const;

export const topUpAmountSchema = z.object({
  amount: z.coerce.number().int().refine((n) => (WALLET_TOPUP_AMOUNTS as readonly number[]).includes(n), {
    message: "Not a valid top-up amount",
  }),
});

export const walletAdjustSchema = z.object({
  userId: z.string().min(1),
  // Positive credits, negative debits - admins use this for refunds and
  // support corrections, never to fabricate a payment.
  amount: z.coerce.number().int().min(-1_000_000).max(1_000_000).refine((n) => n !== 0, {
    message: "Amount can't be zero",
  }),
  note: z.string().trim().min(1).max(300),
});
