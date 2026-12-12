"use client";
import {
  createContext,
  useContext,
  useEffect,
  useState,
  useCallback,
  useMemo,
  useRef,
  type ReactNode,
} from "react";
import { toast } from "sonner";
import { api } from "@/lib/api";
import { useAuth } from "@/context/AuthContext";
import { useWorkspaceMode } from "@/context/WorkspaceModeContext";
import { useI18n } from "@/context/I18nContext";

export interface NotificationCounts {
  forms_unread: number;
  announcements_unread: number;
  permissions_pending?: number;
  permissions_updates?: number;
  documents_pending?: number;
  documents_updates?: number;
}

interface NotificationsValue {
  counts: NotificationCounts;
  refresh(): Promise<void>;
  markRead(resource: "announcements" | "permissions" | "documents"): Promise<void>;
}

const POLL_INTERVAL_MS = 30_000;
const EMPTY_COUNTS: NotificationCounts = { forms_unread: 0, announcements_unread: 0 };

const NotificationsContext = createContext<NotificationsValue | null>(null);

export function NotificationsProvider({ children }: { children: ReactNode }) {
  const { user, hasAnyScope } = useAuth();
  const { workspaceMode } = useWorkspaceMode();
  const { lang } = useI18n();
  const [counts, setCounts] = useState<NotificationCounts>(EMPTY_COUNTS);
  const prevCountsRef = useRef<NotificationCounts | null>(null);
  const langRef = useRef(lang);
  useEffect(() => {
    langRef.current = lang;
  }, [lang]);

  const refresh = useCallback(async () => {
    if (!user) {
      prevCountsRef.current = null;
      setCounts(EMPTY_COUNTS);
      return;
    }
    const isStaffView = workspaceMode === "staff";
    try {
      const { data } = await api.get<NotificationCounts>("/notifications/counts", {
        params: isStaffView ? { view: "staff" } : undefined,
      });
      const prev = prevCountsRef.current;

      // Notify on live increases after the initial load completes.
      if (prev) {
        const ar = langRef.current === "ar";
        if (!isStaffView) {
          if (data.announcements_unread > prev.announcements_unread) {
            toast.info(ar ? "تم نشر إعلان جديد" : "New announcement published");
          } else if (data.forms_unread > prev.forms_unread) {
            toast.info(ar ? "تم نشر نموذج جديد" : "New form available");
          } else if ((data.documents_updates ?? 0) > (prev.documents_updates ?? 0)) {
            toast.info(ar ? "تم تحديث حالة طلب وثيقة" : "Document request status updated");
          } else if ((data.permissions_updates ?? 0) > (prev.permissions_updates ?? 0)) {
            toast.info(ar ? "تم تحديث حالة طلب الإذن" : "Leave permission status updated");
          }
        } else {
          if (
            hasAnyScope(["documents:read", "documents:process", "documents:export"]) &&
            (data.documents_pending ?? 0) > (prev.documents_pending ?? 0)
          ) {
            toast.info(ar ? "وصل طلب وثيقة جديد" : "New document request received");
          } else if (
            hasAnyScope(["permissions:read", "permissions:approve"]) &&
            (data.permissions_pending ?? 0) > (prev.permissions_pending ?? 0)
          ) {
            toast.info(ar ? "وصل طلب إذن جديد" : "New leave permission request received");
          }
        }
      }

      prevCountsRef.current = data;
      setCounts(data);
    } catch {
      /* Keep previous counts. */
    }
  }, [user, workspaceMode, hasAnyScope]);

  useEffect(() => {
    prevCountsRef.current = null;
    void refresh();
    if (!user) return;

    const timer = window.setInterval(() => {
      if (document.visibilityState === "visible") {
        void refresh();
      }
    }, POLL_INTERVAL_MS);

    const onFocus = () => void refresh();
    const onVisibility = () => {
      if (document.visibilityState === "visible") void refresh();
    };
    window.addEventListener("focus", onFocus);
    document.addEventListener("visibilitychange", onVisibility);

    return () => {
      window.clearInterval(timer);
      window.removeEventListener("focus", onFocus);
      document.removeEventListener("visibilitychange", onVisibility);
    };
  }, [user, refresh]);

  const markRead = useCallback(
    async (resource: "announcements" | "permissions" | "documents") => {
      try {
        await api.post("/notifications/mark-read", { resource });
        await refresh();
      } catch {
        /* Keep previous counts. */
      }
    },
    [refresh],
  );

  const value = useMemo(() => ({ counts, refresh, markRead }), [counts, refresh, markRead]);
  return <NotificationsContext.Provider value={value}>{children}</NotificationsContext.Provider>;
}

export function useNotifications(): NotificationsValue {
  const ctx = useContext(NotificationsContext);
  if (!ctx) throw new Error("useNotifications must be used within NotificationsProvider");
  return ctx;
}
