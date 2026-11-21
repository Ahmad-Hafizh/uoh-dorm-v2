import AppLayout from "./_components/AppLayout";

// Auth and role redirects run in proxy.ts before these pages render.
export default function AppGroupLayout({ children }: { children: React.ReactNode }) {
  return <AppLayout>{children}</AppLayout>;
}
