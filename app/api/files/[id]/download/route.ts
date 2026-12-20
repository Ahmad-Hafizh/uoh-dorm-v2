import { handle, requireSession } from "@/lib/server/http";
import { requireAccessibleFile } from "@/lib/server/files";
import { getStorage } from "@/lib/server/storage";

type Ctx = { params: Promise<{ id: string }> };

/** GET /api/files/[id]/download — streams file bytes from active storage (IDOR-protected). */
export const GET = handle(async (_req: Request, { params }: Ctx) => {
  const session = await requireSession();
  const file = await requireAccessibleFile((await params).id, session);
  const storage = getStorage(file.provider);
  const { body, contentLength } = await storage.download(file.storageKey);

  const asciiFallback =
    file.originalFilename.replace(/[^\x20-\x7E]/g, "_").replace(/["\\]/g, "") || "file";
  const encodedName = encodeURIComponent(file.originalFilename);

  const headers = new Headers({
    "Content-Type": file.contentType,
    "Content-Disposition": `inline; filename="${asciiFallback}"; filename*=UTF-8''${encodedName}`,
    "X-Content-Type-Options": "nosniff",
    "Cache-Control": "private, max-age=300",
    "Content-Security-Policy":
      file.contentType === "application/pdf"
        ? "default-src 'none'; script-src 'none'; object-src 'self'; form-action 'none'; base-uri 'none'; frame-ancestors 'self'"
        : "default-src 'none'; frame-ancestors 'self'",
  });
  if (contentLength !== undefined) {
    headers.set("Content-Length", String(contentLength));
  }
  return new Response(body, { status: 200, headers });
});
