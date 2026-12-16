import "server-only";
import { randomUUID } from "crypto";
import path from "path";
import { mkdir, writeFile } from "fs/promises";

const ALLOWED_TYPES: Record<string, string> = {
  "image/jpeg": "jpg",
  "image/png": "png",
  "image/webp": "webp",
  "image/avif": "avif",
};

const MAX_FILE_BYTES = 15 * 1024 * 1024; // 15MB per page image

// Deliberately NOT under public/ - Next.js snapshots the public folder's
// contents at server startup, so a file written there after boot 404s until
// the next restart. These are served instead by a dynamic route handler
// (see src/app/uploads/[...path]/route.ts) that reads the filesystem per
// request, so a freshly uploaded image is servable immediately.
export const UPLOAD_ROOT = process.env.UPLOADS_DIR
  ? path.resolve(process.env.UPLOADS_DIR)
  : path.join(process.cwd(), "uploads");

/**
 * Sanitizes a list of path segments (e.g. from a URL or a caller-supplied
 * subdir) down to a path that is guaranteed to resolve inside UPLOAD_ROOT:
 * each segment is stripped to a safe character set, empty segments (which
 * would otherwise collapse ".." traversal attempts) are dropped, and the
 * final resolved path is re-checked against UPLOAD_ROOT as a last line of
 * defense. Shared by saveUploadedImage and the uploads route handler so
 * both enforce exactly the same rule.
 */
export function resolveUploadPath(segments: string[]): string {
  const safeSegments = segments
    .flatMap((segment) => segment.split("/"))
    .map((segment) => segment.replace(/[^a-zA-Z0-9_.-]/g, ""))
    .filter((segment) => segment && segment !== "." && segment !== "..");

  const resolved = path.resolve(UPLOAD_ROOT, ...safeSegments);
  if (resolved !== UPLOAD_ROOT && !resolved.startsWith(UPLOAD_ROOT + path.sep)) {
    throw new Error("Invalid upload path");
  }
  return resolved;
}

/**
 * Saves an uploaded image under UPLOAD_ROOT/<subdir>, using a
 * server-generated filename (never the client-supplied name) so the
 * result can't escape UPLOAD_ROOT and can't collide or overwrite.
 */
export async function saveUploadedImage(file: File, subdir: string): Promise<string> {
  if (!(file instanceof File)) throw new Error("Invalid file upload");
  if (file.size === 0) throw new Error("Empty file");
  if (file.size > MAX_FILE_BYTES) throw new Error("File too large (max 15MB)");

  const ext = ALLOWED_TYPES[file.type];
  if (!ext) throw new Error("Unsupported file type. Use JPEG, PNG, WEBP, or AVIF.");

  const filename = `${randomUUID()}.${ext}`;
  const resolvedDir = resolveUploadPath(subdir.split("/"));
  const safeSubdir = path.relative(UPLOAD_ROOT, resolvedDir).split(path.sep).join("/");

  await mkdir(resolvedDir, { recursive: true });

  const destination = path.join(resolvedDir, filename);
  const buffer = Buffer.from(await file.arrayBuffer());
  await writeFile(destination, buffer);

  return safeSubdir ? `/uploads/${safeSubdir}/${filename}` : `/uploads/${filename}`;
}
