"use client";

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from "react";
import { usePathname, useRouter } from "next/navigation";
import { useAuth } from "@/context/AuthContext";
import {
  type WorkspaceMode,
  isStaffOnlyRoute,
  isStudentOnlyRoute,
  readWorkspaceModeCookie,
  writeWorkspaceModeCookie,
} from "@/lib/workspace-mode";

interface WorkspaceModeContextValue {
  workspaceMode: WorkspaceMode;
  canSwitchMode: boolean;
  setWorkspaceMode: (mode: WorkspaceMode) => void;
}

const WorkspaceModeContext = createContext<WorkspaceModeContextValue | null>(null);

export function WorkspaceModeProvider({ children }: { children: ReactNode }) {
  const { user, isHybridStaff } = useAuth();
  const pathname = usePathname();
  const router = useRouter();

  const [hybridCookieMode, setHybridCookieMode] = useState<WorkspaceMode>(() => {
    return readWorkspaceModeCookie() ?? "student";
  });

  const canSwitchMode = Boolean(user && isHybridStaff);

  const workspaceMode: WorkspaceMode = useMemo(() => {
    if (!user) return "student";
    if (user.role === "admin" || user.role === "staff") return "staff";
    if (user.isHybridStaff) return hybridCookieMode;
    return "student";
  }, [user, hybridCookieMode]);

  // Auto-switch hybrid students into Staff Desk mode when directly navigating to staff-only routes
  useEffect(() => {
    if (!canSwitchMode || !pathname) return;
    if (isStaffOnlyRoute(pathname) && hybridCookieMode !== "staff") {
      writeWorkspaceModeCookie("staff");
      // eslint-disable-next-line react-hooks/set-state-in-effect
      setHybridCookieMode("staff");
    }
  }, [canSwitchMode, pathname, hybridCookieMode]);

  const setWorkspaceMode = useCallback(
    (nextMode: WorkspaceMode) => {
      if (!canSwitchMode) return;
      writeWorkspaceModeCookie(nextMode);
      setHybridCookieMode(nextMode);

      if (nextMode === "student" && pathname && isStaffOnlyRoute(pathname)) {
        router.push("/");
      } else if (nextMode === "staff" && pathname && isStudentOnlyRoute(pathname)) {
        router.push("/");
      }
    },
    [canSwitchMode, pathname, router],
  );

  const value = useMemo(
    () => ({ workspaceMode, canSwitchMode, setWorkspaceMode }),
    [workspaceMode, canSwitchMode, setWorkspaceMode],
  );

  return (
    <WorkspaceModeContext.Provider value={value}>{children}</WorkspaceModeContext.Provider>
  );
}

export function useWorkspaceMode(): WorkspaceModeContextValue {
  const ctx = useContext(WorkspaceModeContext);
  if (!ctx) throw new Error("useWorkspaceMode must be used within WorkspaceModeProvider");
  return ctx;
}
