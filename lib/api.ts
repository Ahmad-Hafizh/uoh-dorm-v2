import axios from "axios";
import { translations } from "@/i18n/translations";
import { withCallbackUrl } from "@/lib/callback-url";

export const API = "/api";
export const api = axios.create({ baseURL: API, withCredentials: true, timeout: 15000 });

function getFallbackErrorMessage(): string {
  const lang =
    typeof document !== "undefined" && document.documentElement.lang === "en" ? "en" : "ar";
  return translations[lang].something_went_wrong;
}

export function formatApiError(detail: unknown, fallback?: string): string {
  if (detail == null || detail === "") return fallback ?? getFallbackErrorMessage();
  if (typeof detail === "string") return detail;
  if (Array.isArray(detail)) return detail.map((item) => formatApiError(item, fallback)).join(" ");
  if (typeof detail === "object" && "msg" in detail && typeof detail.msg === "string") return detail.msg;
  return String(detail);
}

/** Must match PASSWORD_CHANGE_REQUIRED in lib/server/http.ts. */
const PASSWORD_CHANGE_REQUIRED = "Password change required";

// An account still on its initial password gets 403 from every API route but the
// change-password one; send it to that page (proxy.ts does the same for page loads).
api.interceptors.response.use(undefined, (error) => {
  if (
    typeof window !== "undefined" &&
    axios.isAxiosError(error) &&
    error.response?.status === 403 &&
    error.response.data?.detail === PASSWORD_CHANGE_REQUIRED &&
    window.location.pathname !== "/change-password"
  ) {
    // Full load on purpose: this runs outside React, and proxy.ts re-checks the session.
    window.location.assign(
      withCallbackUrl("/change-password", window.location.pathname + window.location.search),
    );
  }
  return Promise.reject(error);
});
