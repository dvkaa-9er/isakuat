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

const UPLOAD_ROOT = path.join(process.cwd(), "public", "uploads");

/**
 * Saves an uploaded image under public/uploads/<subdir>, using a
 * server-generated filename (never the client-supplied name) so the
 * result can't escape UPLOAD_ROOT and can't collide or overwrite.
 */
export async function saveUploadedImage(file: File, subdir: string): Promise<string> {
  if (!(file instanceof File)) throw new Error("Invalid file upload");
  if (file.size === 0) throw new Error("Empty file");
  if (file.size > MAX_FILE_BYTES) throw new Error("File too large (max 15MB)");

  const ext = ALLOWED_TYPES[file.type];
  if (!ext) throw new Error("Unsupported file type. Use JPEG, PNG, WEBP, or AVIF.");

  // subdir comes from our own code (title id / chapter id), never raw user text,
  // but we still normalize it defensively. Sanitize per path segment so
  // intended nesting (e.g. "<titleId>/<chapterId>") is preserved while any
  // ".." or other unsafe segment is stripped rather than just the slash.
  const safeSubdir = subdir
    .split("/")
    .map((segment) => segment.replace(/[^a-zA-Z0-9_-]/g, ""))
    .filter(Boolean)
    .join("/");
  const dir = path.join(UPLOAD_ROOT, safeSubdir);
  const resolvedDir = path.resolve(dir);
  if (!resolvedDir.startsWith(path.resolve(UPLOAD_ROOT))) {
    throw new Error("Invalid upload path");
  }

  await mkdir(resolvedDir, { recursive: true });

  const filename = `${randomUUID()}.${ext}`;
  const destination = path.join(resolvedDir, filename);

  const buffer = Buffer.from(await file.arrayBuffer());
  await writeFile(destination, buffer);

  return `/uploads/${safeSubdir}/${filename}`;
}
