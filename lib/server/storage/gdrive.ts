import crypto from "node:crypto";
import fs from "node:fs/promises";
import type { FileStorageAdapter, UploadInput } from "./index";

const TOKEN_ALLOWED_HOSTS = new Set(["oauth2.googleapis.com"]);
const DRIVE_ALLOWED_HOSTS = new Set(["www.googleapis.com", "googleapis.com"]);
const DRIVE_ID_RE = /^[a-zA-Z0-9_-]{10,128}$/;

const DEFAULT_GDRIVE_TOKEN_URL = "https://oauth2.googleapis.com/token";
const DEFAULT_GDRIVE_UPLOAD_URL =
  "https://www.googleapis.com/upload/drive/v3/files?uploadType=multipart&supportsAllDrives=true";
const DEFAULT_GDRIVE_FILES_URL = "https://www.googleapis.com/drive/v3/files";
const DEFAULT_GDRIVE_SCOPE = "https://www.googleapis.com/auth/drive.file";

const TOKEN_TIMEOUT_MS = 10_000;
const UPLOAD_TIMEOUT_MS = 30_000;
const DOWNLOAD_TIMEOUT_MS = 30_000;
const DELETE_TIMEOUT_MS = 10_000;

function requireEnv(name: string): string {
  const value = process.env[name]?.trim();
  if (!value) throw new Error(`${name} is not configured`);
  return value;
}

function requireGoogleUrl(name: string, allowedHosts: Set<string>, fallback: string): string {
  const raw = process.env[name]?.trim() || fallback;
  let parsed: URL;
  try {
    parsed = new URL(raw);
  } catch {
    throw new Error(`${name} is not a valid URL`);
  }
  if (parsed.protocol !== "https:" || !allowedHosts.has(parsed.hostname)) {
    throw new Error(`${name} must use https on an allowed Google API host`);
  }
  return raw;
}

function assertDriveId(id: string, label: string): string {
  if (!DRIVE_ID_RE.test(id)) {
    throw new Error(`Invalid Google Drive ${label}`);
  }
  return id;
}

function getGdriveConfig() {
  return {
    tokenUrl: requireGoogleUrl("GDRIVE_TOKEN_URL", TOKEN_ALLOWED_HOSTS, DEFAULT_GDRIVE_TOKEN_URL),
    uploadUrl: requireGoogleUrl("GDRIVE_UPLOAD_URL", DRIVE_ALLOWED_HOSTS, DEFAULT_GDRIVE_UPLOAD_URL),
    filesUrl: requireGoogleUrl(
      "GDRIVE_FILES_URL",
      DRIVE_ALLOWED_HOSTS,
      DEFAULT_GDRIVE_FILES_URL,
    ).replace(/\/+$/, ""),
    scope: process.env.GDRIVE_SCOPE?.trim() || DEFAULT_GDRIVE_SCOPE,
  };
}

type CachedToken = { token: string; expiresAt: number };
let cachedToken: CachedToken | null = null;
let inFlightToken: Promise<string> | null = null;

function base64Url(input: Buffer | string) {
  return Buffer.from(input)
    .toString("base64")
    .replace(/\+/g, "-")
    .replace(/\//g, "_")
    .replace(/=+$/g, "");
}

async function readServiceAccount(): Promise<{ client_email: string; private_key: string } | null> {
  const inline = process.env.GOOGLE_SERVICE_ACCOUNT_JSON?.trim();
  if (inline) return JSON.parse(inline);
  const filePath = process.env.GOOGLE_SERVICE_ACCOUNT_FILE?.trim();
  if (filePath) {
    const raw = await fs.readFile(filePath, "utf8");
    return JSON.parse(raw);
  }
  return null;
}

async function fetchAccessToken(): Promise<string> {
  const { tokenUrl, scope } = getGdriveConfig();
  const clientId = process.env.GDRIVE_CLIENT_ID?.trim();
  const clientSecret = process.env.GDRIVE_CLIENT_SECRET?.trim();
  const refreshToken = process.env.GDRIVE_REFRESH_TOKEN?.trim();

  let formBody: URLSearchParams;

  if (clientId && clientSecret && refreshToken) {
    formBody = new URLSearchParams({
      grant_type: "refresh_token",
      client_id: clientId,
      client_secret: clientSecret,
      refresh_token: refreshToken,
    });
  } else {
    const sa = await readServiceAccount();
    if (!sa?.client_email || !sa?.private_key) {
      throw new Error(
        "Google Drive storage requires either GDRIVE_CLIENT_ID/SECRET/REFRESH_TOKEN or GOOGLE_SERVICE_ACCOUNT_JSON/FILE",
      );
    }
    const now = Math.floor(Date.now() / 1000);
    const header = base64Url(JSON.stringify({ alg: "RS256", typ: "JWT" }));
    const claim = base64Url(
      JSON.stringify({
        iss: sa.client_email,
        scope,
        aud: tokenUrl,
        iat: now,
        exp: now + 3600,
      }),
    );
    const unsigned = `${header}.${claim}`;
    const signer = crypto.createSign("RSA-SHA256");
    signer.update(unsigned);
    const signature = base64Url(signer.sign(sa.private_key));
    formBody = new URLSearchParams({
      grant_type: "urn:ietf:params:oauth:grant-type:jwt-bearer",
      assertion: `${unsigned}.${signature}`,
    });
  }

  const res = await fetch(tokenUrl, {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body: formBody,
    redirect: "error",
    signal: AbortSignal.timeout(TOKEN_TIMEOUT_MS),
  });
  if (!res.ok) {
    throw new Error(`Google OAuth token exchange failed (${res.status})`);
  }
  const data = (await res.json()) as { access_token?: unknown; expires_in?: unknown };
  if (typeof data.access_token !== "string" || !data.access_token) {
    throw new Error("Google OAuth token exchange returned an invalid access_token");
  }
  const expiresIn =
    typeof data.expires_in === "number" && Number.isFinite(data.expires_in)
      ? data.expires_in
      : 3600;
  cachedToken = {
    token: data.access_token,
    expiresAt: Date.now() + Math.max(60, expiresIn - 300) * 1000,
  };
  return data.access_token;
}

/**
 * Obtains a short-lived Google OAuth2 access token without any third-party SDK:
 * 1. OAuth2 Refresh Token flow (works with personal My Drive)
 * 2. Service Account JWT Bearer flow (works with Google Workspace Shared Drives)
 */
async function getAccessToken(): Promise<string> {
  if (cachedToken && Date.now() < cachedToken.expiresAt) {
    return cachedToken.token;
  }
  if (!inFlightToken) {
    inFlightToken = fetchAccessToken().finally(() => {
      inFlightToken = null;
    });
  }
  return inFlightToken;
}

export const gdriveStorage: FileStorageAdapter = {
  provider: "gdrive",

  async upload({ buffer, filename, contentType }: UploadInput) {
    const folderId = assertDriveId(requireEnv("GDRIVE_FOLDER_ID"), "folderId");
    if (/[\r\n]/.test(contentType)) {
      throw new Error("Invalid contentType header");
    }

    const token = await getAccessToken();
    const boundary = `uoh_${crypto.randomBytes(12).toString("hex")}`;
    const metadata = JSON.stringify({
      name: filename,
      parents: [folderId],
    });

    const preamble = Buffer.from(
      `--${boundary}\r\nContent-Type: application/json; charset=UTF-8\r\n\r\n${metadata}\r\n` +
        `--${boundary}\r\nContent-Type: ${contentType}\r\n\r\n`,
      "utf8",
    );
    const epilogue = Buffer.from(`\r\n--${boundary}--`, "utf8");
    const body = Buffer.concat([preamble, buffer, epilogue]);

    const { uploadUrl } = getGdriveConfig();
    const res = await fetch(uploadUrl, {
      method: "POST",
      headers: {
        Authorization: `Bearer ${token}`,
        "Content-Type": `multipart/related; boundary=${boundary}`,
        "Content-Length": String(body.length),
      },
      body,
      redirect: "error",
      signal: AbortSignal.timeout(UPLOAD_TIMEOUT_MS),
    });
    if (!res.ok) {
      throw new Error(`Google Drive upload failed (${res.status})`);
    }
    const created = (await res.json()) as { id?: unknown };
    if (typeof created.id !== "string") {
      throw new Error("Google Drive upload returned an invalid file id");
    }
    return { storageKey: assertDriveId(created.id, "file id") };
  },

  async download(storageKey: string) {
    const validKey = assertDriveId(storageKey, "storageKey");
    const { filesUrl } = getGdriveConfig();
    const token = await getAccessToken();
    const url = `${filesUrl}/${encodeURIComponent(validKey)}?alt=media&supportsAllDrives=true`;
    const res = await fetch(url, {
      headers: { Authorization: `Bearer ${token}` },
      signal: AbortSignal.timeout(DOWNLOAD_TIMEOUT_MS),
    });
    if (!res.ok || !res.body) {
      throw new Error(`Google Drive download failed (${res.status})`);
    }
    const len = res.headers.get("content-length");
    return {
      body: res.body,
      contentLength: len ? Number(len) : undefined,
    };
  },

  async remove(storageKey: string) {
    const validKey = assertDriveId(storageKey, "storageKey");
    const { filesUrl } = getGdriveConfig();
    const token = await getAccessToken();
    const url = `${filesUrl}/${encodeURIComponent(validKey)}?supportsAllDrives=true`;
    const res = await fetch(url, {
      method: "DELETE",
      headers: { Authorization: `Bearer ${token}` },
      redirect: "error",
      signal: AbortSignal.timeout(DELETE_TIMEOUT_MS),
    });
    if (!res.ok && res.status !== 404) {
      throw new Error(`Google Drive delete failed (${res.status})`);
    }
  },
};
