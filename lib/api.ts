import axios from "axios";

export const API = "/api";
export const api = axios.create({ baseURL: API, withCredentials: true, timeout: 15000 });

export function formatApiError(detail: unknown): string {
  if (detail == null) return "Something went wrong.";
  if (typeof detail === "string") return detail;
  if (Array.isArray(detail)) return detail.map(formatApiError).join(" ");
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
    // eslint-disable-next-line @next/next/no-location-assign-relative-destination
    window.location.assign("/change-password");
  }
  return Promise.reject(error);
});
