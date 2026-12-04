import crypto from "node:crypto";
import fs from "node:fs";
import fsp from "node:fs/promises";
import path from "node:path";
import { Readable } from "node:stream";
import type { FileStorageAdapter, UploadInput } from "./index";

const UPLOAD_ROOT = path.resolve(
  /*turbopackIgnore: true*/ process.cwd(),
  process.env.LOCAL_UPLOAD_DIR || ".uploads",
);

/** Ensures storageKey is a single safe filename inside UPLOAD_ROOT (prevents path traversal). */
function safeFilePath(storageKey: string): string {
  const base = path.basename(storageKey);
  if (!base || base !== storageKey || base.includes("..")) {
    throw new Error("Invalid storage key");
  }
  const resolved = path.resolve(/*turbopackIgnore: true*/ UPLOAD_ROOT, base);
  if (!resolved.startsWith(`${UPLOAD_ROOT}${path.sep}`)) {
    throw new Error("Invalid storage path");
  }
  return resolved;
}

const MIME_TO_EXT: Record<string, string> = {
  "application/pdf": ".pdf",
  "image/jpeg": ".jpg",
  "image/png": ".png",
  "image/gif": ".gif",
  "image/webp": ".webp",
};

export const localStorageAdapter: FileStorageAdapter = {
  provider: "local",

  async upload({ buffer, contentType }: UploadInput) {
    await fsp.mkdir(UPLOAD_ROOT, { recursive: true });
    // Always derive on-disk extension from magic-byte-verified MIME type, never client filename.
    const ext = MIME_TO_EXT[contentType] ?? ".bin";
    const storageKey = `${crypto.randomUUID()}${ext}`;
    const fullPath = safeFilePath(storageKey);
    await fsp.writeFile(fullPath, buffer);
    return { storageKey };
  },

  async download(storageKey: string) {
    const fullPath = safeFilePath(storageKey);
    const stat = await fsp.stat(fullPath);
    const nodeStream = fs.createReadStream(fullPath);
    const body = Readable.toWeb(nodeStream) as ReadableStream<Uint8Array>;
    return { body, contentLength: stat.size };
  },

  async remove(storageKey: string) {
    const fullPath = safeFilePath(storageKey);
    await fsp.unlink(fullPath).catch((e: NodeJS.ErrnoException) => {
      if (e.code !== "ENOENT") throw e;
    });
  },
};
