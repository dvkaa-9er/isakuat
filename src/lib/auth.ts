import "server-only";
import bcrypt from "bcryptjs";
import { randomBytes } from "crypto";
import { SignJWT, jwtVerify } from "jose";
import { cookies } from "next/headers";
import { prisma } from "@/lib/db";

const SESSION_COOKIE = "isakuat_session";
const SESSION_DURATION_SECONDS = 60 * 60 * 24 * 30; // 30 days

const DEV_SESSION_SECRET = "dev-only-secret-change-me-in-production-0123456789";

/**
 * Validated session secret as a raw string. Exported (unlike getSecretKey)
 * so other server-only code that needs to derive its own HMAC from the same
 * secret - e.g. src/lib/signedUrl.ts for premium chapter-page URLs - doesn't
 * need its own copy of these production safety checks.
 */
export function getSessionSecret(): string {
  const secret = process.env.SESSION_SECRET;
  if (!secret) throw new Error("SESSION_SECRET is not set");

  if (process.env.NODE_ENV === "production") {
    if (secret === DEV_SESSION_SECRET) {
      throw new Error(
        "SESSION_SECRET is still the development placeholder - set a real, random secret before running in production",
      );
    }
    if (secret.length < 32) {
      throw new Error("SESSION_SECRET is too short for production - use at least 32 random characters");
    }
  }

  return secret;
}

function getSecretKey() {
  return new TextEncoder().encode(getSessionSecret());
}

export async function hashPassword(password: string) {
  return bcrypt.hash(password, 12);
}

export async function verifyPassword(password: string, hash: string) {
  return bcrypt.compare(password, hash);
}

/**
 * Creates a session for userId and invalidates any other session on that
 * account - the user's sessionId is overwritten with a fresh one here, and
 * only a token carrying the current sessionId verifies (see getCurrentUser).
 * So the most recent login always wins; every earlier one stops working.
 */
export async function createSession(userId: string) {
  const sessionId = randomBytes(16).toString("hex");
  await prisma.user.update({ where: { id: userId }, data: { sessionId } });

  const token = await new SignJWT({ userId, sessionId })
    .setProtectedHeader({ alg: "HS256" })
    .setIssuedAt()
    .setExpirationTime(`${SESSION_DURATION_SECONDS}s`)
    .sign(getSecretKey());

  const cookieStore = await cookies();
  cookieStore.set(SESSION_COOKIE, token, {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    path: "/",
    maxAge: SESSION_DURATION_SECONDS,
  });
}

/**
 * Clears the cookie and rotates the user's sessionId server-side, so a
 * copy of the token made before logout (or a stolen cookie) can't keep
 * working afterward either.
 */
export async function destroySession() {
  const cookieStore = await cookies();
  const token = cookieStore.get(SESSION_COOKIE)?.value;
  cookieStore.delete(SESSION_COOKIE);
  if (!token) return;

  try {
    const { payload } = await jwtVerify(token, getSecretKey());
    if (typeof payload.userId === "string") {
      await prisma.user.update({
        where: { id: payload.userId },
        data: { sessionId: randomBytes(16).toString("hex") },
      });
    }
  } catch {
    // Token already invalid/expired - nothing to invalidate.
  }
}

type SessionPayload = { userId: string; sessionId: string };

async function getSessionPayload(): Promise<SessionPayload | null> {
  const cookieStore = await cookies();
  const token = cookieStore.get(SESSION_COOKIE)?.value;
  if (!token) return null;

  try {
    const { payload } = await jwtVerify(token, getSecretKey());
    if (typeof payload.userId === "string" && typeof payload.sessionId === "string") {
      return { userId: payload.userId, sessionId: payload.sessionId };
    }
    return null;
  } catch {
    return null;
  }
}

export async function getCurrentUser() {
  const session = await getSessionPayload();
  if (!session) return null;

  const user = await prisma.user.findUnique({ where: { id: session.userId } });
  if (!user) return null;

  // A newer login (on this device or another) has since overwritten the
  // user's sessionId - this token is from an earlier session, so treat it
  // the same as not being logged in at all.
  if (user.sessionId !== session.sessionId) return null;

  const { passwordHash: _passwordHash, ...safeUser } = user;
  return safeUser;
}

export async function requireUser() {
  const user = await getCurrentUser();
  if (!user) throw new AuthError("Not authenticated");
  return user;
}

export async function requireAdmin() {
  const user = await requireUser();
  if (user.role !== "ADMIN") throw new AuthError("Not authorized");
  return user;
}

/**
 * ADMIN or PUBLISHER - content management (titles/chapters/pages). User
 * management stays ADMIN-only; use requireAdmin() for that.
 */
export async function requireStaff() {
  const user = await requireUser();
  if (user.role !== "ADMIN" && user.role !== "PUBLISHER") throw new AuthError("Not authorized");
  return user;
}

export class AuthError extends Error {}
