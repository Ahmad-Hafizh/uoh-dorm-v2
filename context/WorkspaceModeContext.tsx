"use client";

import {
  Suspense,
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

const DEFAULT_WORKSPACE_MODE: WorkspaceModeContextValue = {
  workspaceMode: "student",
  canSwitchMode: false,
  setWorkspaceMode: () => {},
};

const WorkspaceModeContext = createContext<WorkspaceModeContextValue>(DEFAULT_WORKSPACE_MODE);

function WorkspacePathnameObserver({
  canSwitchMode,
  hybridCookieMode,
  onAutoSwitchStaff,
}: {
  canSwitchMode: boolean;
  hybridCookieMode: WorkspaceMode;
  onAutoSwitchStaff: () => void;
}) {
  const pathname = usePathname();

  useEffect(() => {
    if (!canSwitchMode || !pathname) return;
    if (isStaffOnlyRoute(pathname) && hybridCookieMode !== "staff") {
      onAutoSwitchStaff();
    }
  }, [canSwitchMode, pathname, hybridCookieMode, onAutoSwitchStaff]);

  return null;
}

export function WorkspaceModeProvider({ children }: { children: ReactNode }) {
  const { user, isHybridStaff } = useAuth();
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

  const handleAutoSwitchStaff = useCallback(() => {
    writeWorkspaceModeCookie("staff");
    setHybridCookieMode("staff");
  }, []);

  const setWorkspaceMode = useCallback(
    (nextMode: WorkspaceMode) => {
      if (!canSwitchMode) return;
      writeWorkspaceModeCookie(nextMode);
      setHybridCookieMode(nextMode);

      const currentPath =
        typeof window !== "undefined" ? window.location.pathname : "";
      if (nextMode === "student" && currentPath && isStaffOnlyRoute(currentPath)) {
        router.push("/");
      } else if (nextMode === "staff" && currentPath && isStudentOnlyRoute(currentPath)) {
        router.push("/");
      }
    },
    [canSwitchMode, router],
  );

  const value = useMemo(
    () => ({ workspaceMode, canSwitchMode, setWorkspaceMode }),
    [workspaceMode, canSwitchMode, setWorkspaceMode],
  );

  return (
    <WorkspaceModeContext.Provider value={value}>
      <Suspense fallback={null}>
        <WorkspacePathnameObserver
          canSwitchMode={canSwitchMode}
          hybridCookieMode={hybridCookieMode}
          onAutoSwitchStaff={handleAutoSwitchStaff}
        />
      </Suspense>
      {children}
    </WorkspaceModeContext.Provider>
  );
}

export function useWorkspaceMode(): WorkspaceModeContextValue {
  return useContext(WorkspaceModeContext);
}
