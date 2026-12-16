import "server-only";
import { createHmac, timingSafeEqual } from "crypto";
import { getSessionSecret } from "@/lib/auth";

/**
 * Signed, short-lived access to premium chapter-page images. Without this,
 * once a subscriber's browser loads a premium page's /uploads/... URL,
 * that URL would work for anyone, forever, bypassing the paywall entirely -
 * uploaded files have no auth of their own (see the uploads route handler).
 * Only pages saved under a "premium/" subdir (see saveUploadedImage call
 * sites in admin.ts) are required to carry a valid signature; free content
 * is served unsigned, same as before.
 */

function sign(pathname: string, expiresAt: number): string {
  return createHmac("sha256", getSessionSecret()).update(`${pathname}:${expiresAt}`).digest("hex");
}

/** Appends a signature + expiry to an /uploads/... pathname, valid for ttlSeconds. */
export function signUploadUrl(pathname: string, ttlSeconds: number): string {
  const expiresAt = Math.floor(Date.now() / 1000) + ttlSeconds;
  const sig = sign(pathname, expiresAt);
  return `${pathname}?exp=${expiresAt}&sig=${sig}`;
}

/** Verifies a signature minted by signUploadUrl, for this exact pathname. */
export function verifyUploadSignature(pathname: string, exp: string | null, sig: string | null): boolean {
  if (!exp || !sig) return false;

  const expiresAt = Number(exp);
  if (!Number.isFinite(expiresAt) || expiresAt < Math.floor(Date.now() / 1000)) return false;

  const expected = Buffer.from(sign(pathname, expiresAt), "hex");
  const actual = Buffer.from(sig, "hex");
  if (expected.length !== actual.length) return false;
  return timingSafeEqual(expected, actual);
}
