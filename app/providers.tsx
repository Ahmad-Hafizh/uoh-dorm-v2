"use client";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { Toaster } from "sonner";
import { AuthProvider } from "@/context/AuthContext";
import { WorkspaceModeProvider } from "@/context/WorkspaceModeContext";
import { I18nProvider } from "@/context/I18nContext";
import { NotificationsProvider } from "@/context/NotificationsContext";

const makeQueryClient = () =>
  new QueryClient({
    defaultOptions: { queries: { staleTime: 60000, refetchOnWindowFocus: false } },
  });

let browserQueryClient: QueryClient | undefined;

// Per Next 16 docs (client-side-data-fetching/tanstack-query): isolate server renders,
// reuse one client in the browser. Avoids creating it in render state under Cache Components.
function getQueryClient() {
  if (typeof window === "undefined") return makeQueryClient();
  browserQueryClient ??= makeQueryClient();
  return browserQueryClient;
}

export default function Providers({ children }: { children: React.ReactNode }) {
  return (
    <QueryClientProvider client={getQueryClient()}>
      <I18nProvider>
        <AuthProvider>
          <WorkspaceModeProvider>
            <NotificationsProvider>
              {children}
              <Toaster position="top-center" richColors closeButton />
            </NotificationsProvider>
          </WorkspaceModeProvider>
        </AuthProvider>
      </I18nProvider>
    </QueryClientProvider>
  );
}
