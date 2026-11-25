import { gdriveStorage } from "./gdrive";
import { localStorageAdapter } from "./local";

export type StorageProvider = "gdrive" | "local";

export interface UploadInput {
  buffer: Buffer;
  filename: string;
  contentType: string;
}

export interface FileStorageAdapter {
  readonly provider: StorageProvider;
  upload(input: UploadInput): Promise<{ storageKey: string }>;
  download(storageKey: string): Promise<{ body: ReadableStream<Uint8Array>; contentLength?: number }>;
  remove(storageKey: string): Promise<void>;
}

/**
 * Resolves the active storage adapter.
 * - Uses Google Drive when `STORAGE_PROVIDER=gdrive` (or when GDrive credentials + folder are set).
 * - Falls back to local disk (`STORAGE_PROVIDER=local`) for local dev and future self-hosted servers.
 */
export function getStorage(provider?: string): FileStorageAdapter {
  const chosen =
    provider ??
    process.env.STORAGE_PROVIDER ??
    (process.env.GDRIVE_FOLDER_ID &&
    (process.env.GDRIVE_REFRESH_TOKEN ||
      process.env.GOOGLE_SERVICE_ACCOUNT_JSON ||
      process.env.GOOGLE_SERVICE_ACCOUNT_FILE)
      ? "gdrive"
      : "local");

  if (chosen === "gdrive") return gdriveStorage;
  return localStorageAdapter;
}
