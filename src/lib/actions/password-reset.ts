"use server";

import { randomBytes, createHash } from "crypto";
import { prisma } from "@/lib/db";
import { hashPassword } from "@/lib/auth";
import { forgotPasswordSchema, resetPasswordSchema } from "@/lib/validators";
import type { ActionResult } from "@/lib/actions/auth";
import { checkRateLimit, formatRetryAfter, getClientIp } from "@/lib/rate-limit";

const RESET_TOKEN_TTL_MS = 60 * 60 * 1000; // 1 hour

function hashToken(rawToken: string) {
  return createHash("sha256").update(rawToken).digest("hex");
}

/**
 * No email provider is configured yet, so this returns the reset link
 * directly instead of sending it — clearly dev-only. Swap in a real mailer
 * before launch and stop returning devResetUrl.
 */
export type RequestPasswordResetResult = { ok: true; devResetUrl?: string } | { ok: false; error: string };

export async function requestPasswordResetAction(
  formData: FormData,
): Promise<RequestPasswordResetResult> {
  const parsed = forgotPasswordSchema.safeParse({ email: formData.get("email") });
  if (!parsed.success) {
    return { ok: false, error: parsed.error.issues[0]?.message ?? "Invalid email" };
  }

  const { email } = parsed.data;

  const ip = await getClientIp();
  const perAccountLimit = checkRateLimit(
    "forgot-password-account",
    `forgot-password:${ip}:${email}`,
    3,
    15 * 60 * 1000,
  );
  if (!perAccountLimit.allowed) {
    return {
      ok: false,
      error: `Too many requests. Try again in ${formatRetryAfter(perAccountLimit.retryAfterMs)}.`,
    };
  }
  const perIpLimit = checkRateLimit("forgot-password-ip", `forgot-password-ip:${ip}`, 10, 15 * 60 * 1000);
  if (!perIpLimit.allowed) {
    return {
      ok: false,
      error: `Too many requests. Try again in ${formatRetryAfter(perIpLimit.retryAfterMs)}.`,
    };
  }

  const user = await prisma.user.findUnique({ where: { email } });

  // Always respond the same way whether or not the email matched, so this
  // can't be used to enumerate registered accounts.
  if (!user) {
    return { ok: true };
  }

  await prisma.passwordResetToken.deleteMany({ where: { userId: user.id } });

  const rawToken = randomBytes(32).toString("hex");
  await prisma.passwordResetToken.create({
    data: {
      userId: user.id,
      tokenHash: hashToken(rawToken),
      expiresAt: new Date(Date.now() + RESET_TOKEN_TTL_MS),
    },
  });

  return { ok: true, devResetUrl: `/reset-password?token=${rawToken}` };
}

export async function resetPasswordAction(formData: FormData): Promise<ActionResult> {
  const parsed = resetPasswordSchema.safeParse({
    token: formData.get("token"),
    password: formData.get("password"),
    confirmPassword: formData.get("confirmPassword"),
  });
  if (!parsed.success) {
    return { ok: false, error: parsed.error.issues[0]?.message ?? "Invalid input" };
  }
  const { token, password } = parsed.data;

  const resetToken = await prisma.passwordResetToken.findUnique({
    where: { tokenHash: hashToken(token) },
  });

  if (!resetToken || resetToken.expiresAt < new Date()) {
    return { ok: false, error: "This reset link is invalid or has expired" };
  }

  const passwordHash = await hashPassword(password);
  await prisma.$transaction([
    // Rotating sessionId here too invalidates any existing session on this
    // account (any device) the same way a new login would - a reset is
    // meant to lock out anyone who had the old password/an active session.
    prisma.user.update({
      where: { id: resetToken.userId },
      data: { passwordHash, sessionId: randomBytes(16).toString("hex") },
    }),
    prisma.passwordResetToken.deleteMany({ where: { userId: resetToken.userId } }),
  ]);

  return { ok: true };
}
