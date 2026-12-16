import type { NextRequest } from "next/server";
import { checkRateLimit, formatRetryAfter } from "@/lib/rate-limit";

// General per-IP throttle for page requests (60/min), on top of the
// stricter per-action limits already applied inside login/register/
// password-reset/comment actions. Excludes /uploads (a single chapter can
// legitimately load dozens of page images well over this rate) and Next's
// own static/image asset paths.
const PUBLIC_READ_LIMIT = 60;
const PUBLIC_READ_WINDOW_MS = 60 * 1000;

function getClientIp(request: NextRequest): string {
  const forwardedFor = request.headers.get("x-forwarded-for");
  if (forwardedFor) return forwardedFor.split(",")[0].trim();
  const realIp = request.headers.get("x-real-ip");
  if (realIp) return realIp.trim();
  return "unknown";
}

export function proxy(request: NextRequest) {
  const ip = getClientIp(request);
  const { allowed, retryAfterMs } = checkRateLimit(
    "public-read",
    `public-read:${ip}`,
    PUBLIC_READ_LIMIT,
    PUBLIC_READ_WINDOW_MS,
  );

  if (!allowed) {
    return new Response(`Too many requests. Try again in ${formatRetryAfter(retryAfterMs)}.`, {
      status: 429,
      headers: { "Retry-After": String(Math.ceil(retryAfterMs / 1000)) },
    });
  }
}

export const config = {
  matcher: ["/((?!_next/static|_next/image|uploads|favicon.ico|icon.jpg).*)"],
};
