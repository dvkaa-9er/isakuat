"use server";

import { Prisma } from "@prisma/client";
import { prisma } from "@/lib/db";
import { createSession, destroySession, hashPassword, verifyPassword } from "@/lib/auth";
import { loginSchema, registerSchema } from "@/lib/validators";
import { createReferralCode } from "@/lib/gamification";
import { checkRateLimit, formatRetryAfter, getClientIp } from "@/lib/rate-limit";

export type ActionResult = { ok: true } | { ok: false; error: string };

export async function registerAction(formData: FormData): Promise<ActionResult> {
  const parsed = registerSchema.safeParse({
    email: formData.get("email"),
    username: formData.get("username"),
    password: formData.get("password"),
  });
  if (!parsed.success) {
    return { ok: false, error: parsed.error.issues[0]?.message ?? "Invalid input" };
  }
  const { email, username, password } = parsed.data;

  const ip = await getClientIp();
  const registerLimit = checkRateLimit("register", `register:${ip}`, 10, 60 * 60 * 1000);
  if (!registerLimit.allowed) {
    return {
      ok: false,
      error: `Too many signup attempts. Try again in ${formatRetryAfter(registerLimit.retryAfterMs)}.`,
    };
  }

  const existing = await prisma.user.findFirst({
    where: { OR: [{ email }, { username }] },
  });
  if (existing) {
    return { ok: false, error: "An account with that email or username already exists" };
  }

  const refCode = formData.get("ref");
  const referrer =
    typeof refCode === "string" && refCode.length > 0
      ? await prisma.user.findUnique({ where: { referralCode: refCode } })
      : null;

  const passwordHash = await hashPassword(password);

  let user;
  for (let attempt = 0; attempt < 5; attempt++) {
    try {
      user = await prisma.user.create({
        data: {
          email,
          username,
          passwordHash,
          referralCode: createReferralCode(),
          referredById: referrer?.id ?? null,
        },
      });
      break;
    } catch (error) {
      if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === "P2002") {
        continue; // referral code collision, retry with a new one
      }
      throw error;
    }
  }
  if (!user) {
    return { ok: false, error: "Could not create your account, please try again" };
  }

  await createSession(user.id);
  return { ok: true };
}

export async function loginAction(formData: FormData): Promise<ActionResult> {
  const parsed = loginSchema.safeParse({
    email: formData.get("email"),
    password: formData.get("password"),
  });
  if (!parsed.success) {
    return { ok: false, error: "Invalid email or password" };
  }
  const { email, password } = parsed.data;

  const ip = await getClientIp();
  const perAccountLimit = checkRateLimit("login-account", `login:${ip}:${email}`, 5, 15 * 60 * 1000);
  if (!perAccountLimit.allowed) {
    return {
      ok: false,
      error: `Too many attempts. Try again in ${formatRetryAfter(perAccountLimit.retryAfterMs)}.`,
    };
  }
  const perIpLimit = checkRateLimit("login-ip", `login-ip:${ip}`, 20, 15 * 60 * 1000);
  if (!perIpLimit.allowed) {
    return {
      ok: false,
      error: `Too many attempts. Try again in ${formatRetryAfter(perIpLimit.retryAfterMs)}.`,
    };
  }

  const user = await prisma.user.findUnique({ where: { email } });
  if (!user) {
    return { ok: false, error: "Invalid email or password" };
  }

  const valid = await verifyPassword(password, user.passwordHash);
  if (!valid) {
    return { ok: false, error: "Invalid email or password" };
  }

  await createSession(user.id);
  return { ok: true };
}

export async function logoutAction(): Promise<void> {
  await destroySession();
}
