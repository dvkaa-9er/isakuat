import { stat, readFile } from "fs/promises";
import path from "path";
import { resolveUploadPath } from "@/lib/upload";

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

export async function GET(_request: Request, { params }: RouteParams) {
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
        // Uploaded filenames are random UUIDs - the same URL never points
        // to different content, so this is safe to cache aggressively.
        "Cache-Control": "public, max-age=31536000, immutable",
      },
    });
  } catch {
    return new Response("Not found", { status: 404 });
  }
}
