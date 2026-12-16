import { stat, readFile } from "fs/promises";
import path from "path";
import { resolveUploadPath } from "@/lib/upload";
import { verifyUploadSignature } from "@/lib/signedUrl";

// Serves files written by saveUploadedImage(). This exists instead of
// public/uploads because Next.js snapshots the public folder at server
// startup - a file an admin uploads after boot would 404 until the next
// restart if it were served as a static public asset. Reading the
// filesystem here, per request, makes a new upload servable immediately.
export const dynamic = "force-dynamic";

const CONTENT_TYPES: Record<string, string> = {
  ".jpg": "image/jpeg",
  ".jpeg": "image/jpeg",
  ".png": "image/png",
  ".webp": "image/webp",
  ".avif": "image/avif",
  // Not produced by saveUploadedImage(), but the dev seed script's
  // generated placeholder covers/pages are SVG.
  ".svg": "image/svg+xml",
};

type RouteParams = { params: Promise<{ path: string[] }> };

export async function GET(request: Request, { params }: RouteParams) {
  const { path: segments } = await params;

  let filePath: string;
  try {
    filePath = resolveUploadPath(segments);
  } catch {
    return new Response("Not found", { status: 404 });
  }

  const ext = path.extname(filePath).toLowerCase();
  const contentType = CONTENT_TYPES[ext];
  if (!contentType) {
    return new Response("Not found", { status: 404 });
  }

  // Premium chapter pages are saved under a "premium/" subdir (see admin.ts)
  // and require a valid, unexpired signature minted by signUploadUrl() -
  // otherwise the raw URL would bypass the paywall for anyone who has it.
  const isPremium = segments[0] === "premium";
  if (isPremium) {
    const url = new URL(request.url);
    const ok = verifyUploadSignature(url.pathname, url.searchParams.get("exp"), url.searchParams.get("sig"));
    if (!ok) {
      return new Response("Not found", { status: 404 });
    }
  }

  try {
    const fileStat = await stat(filePath);
    if (!fileStat.isFile()) {
      return new Response("Not found", { status: 404 });
    }

    const data = await readFile(filePath);
    return new Response(new Uint8Array(data), {
      headers: {
        "Content-Type": contentType,
        "Content-Length": String(fileStat.size),
        // Premium URLs embed their own expiry and are re-signed on every
        // page render, so caching one for as long as the signature is
        // valid is safe but caching it past that would serve stale access.
        // Free content's URLs are permanent, so they can cache forever.
        "Cache-Control": isPremium ? "private, max-age=600" : "public, max-age=31536000, immutable",
      },
    });
  } catch {
    return new Response("Not found", { status: 404 });
  }
}
