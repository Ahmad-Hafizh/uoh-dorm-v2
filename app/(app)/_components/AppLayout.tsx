"use client";
import Image from "next/image";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import {
  type LucideIcon,
  Bus,
  Home,
  Users,
  MessageSquareWarning,
  FileText,
  Megaphone,
  CalendarCheck,
  CalendarDays,
  CalendarRange,
  UserCircle2,
  LogOut,
  Menu,
  Globe,
  ShieldCheck,
  ClipboardList,
  MoreVertical,
  Check,
  Briefcase,
  GraduationCap,
} from "lucide-react";
import { useAuth } from "@/context/AuthContext";
import { useWorkspaceMode } from "@/context/WorkspaceModeContext";
import { useI18n } from "@/context/I18nContext";
import { useNotifications } from "@/context/NotificationsContext";
import { api } from "@/lib/api";
import { Button } from "@/components/ui/button";
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetTitle,
  SheetTrigger,
} from "@/components/ui/sheet";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
  DropdownMenuLabel,
  DropdownMenuSeparator,
} from "@/components/ui/dropdown-menu";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";

// ─── NavItem ──────────────────────────────────────────────────────────────────
function NavItem({
  to,
  icon: Icon,
  label,
  testid,
  badge,
}: {
  to: string;
  icon: LucideIcon;
  label: string;
  testid: string;
  badge?: React.ReactNode;
}) {
  const pathname = usePathname() ?? "/";
  const isActive = to === "/" ? pathname === to : pathname === to || pathname.startsWith(to + "/");
  return (
    <Link
      href={to}
      data-testid={testid}
      className={`group flex items-center gap-3.5 rounded-xl px-3.5 py-2.5 text-sm transition-colors min-w-0 ${
        isActive
          ? "bg-slate-100 text-slate-900 font-semibold"
          : "text-slate-500 font-medium hover:bg-slate-100/70 hover:text-slate-900"
      }`}
    >
      <Icon
        className={`h-[1.125rem] w-[1.125rem] shrink-0 transition-colors ${
          isActive
            ? "text-slate-900 stroke-[2.2]"
            : "text-slate-400 stroke-[1.75] group-hover:text-slate-700"
        }`}
      />
      <span className="truncate flex-1 min-w-0">{label}</span>
      {badge}
    </Link>
  );
}

// ─── NumberBadge ─────────────────────────────────────────────────────────────
function NumberBadge({ count, testid }: { count?: number; testid: string }) {
  if (!count) return null;
  return (
    <span
      className="ms-auto grid min-w-5 h-5 px-1.5 place-items-center rounded-full bg-rose-500 text-white text-[0.625rem] font-bold tabular-nums shrink-0"
      data-testid={testid}
    >
      {count > 99 ? "99+" : count}
    </span>
  );
}

// ─── SidebarContent ───────────────────────────────────────────────────────────
function SidebarContent({
  variant = "desktop",
  onNav,
  docsIncomplete,
  counts,
  userName,
  userSubtitle,
  initials,
  onProfile,
  onSignOut,
}: {
  variant?: "desktop" | "mobile";
  onNav?: () => void;
  docsIncomplete?: boolean;
  counts?: {
    forms_unread: number;
    announcements_unread: number;
    permissions_updates?: number;
    permissions_pending?: number;
    documents_updates?: number;
    documents_pending?: number;
  };
  userName: string;
  userSubtitle: string;
  initials: string;
  onProfile: () => void;
  onSignOut: () => void;
}) {
  const { t, lang, setLang } = useI18n();
  const { user, hasScope, hasAnyScope } = useAuth();
  const { workspaceMode, canSwitchMode, setWorkspaceMode } = useWorkspaceMode();
  const isStaffMode = workspaceMode === "staff";
  const isAdmin = user ? user.role === "admin" : false;
  const isMobileDrawer = variant === "mobile";

  const showSchedule = !isStaffMode && user !== false && user !== null && user.role === "student";
  const showTransport = isStaffMode && hasAnyScope(["transport:read", "transport:manage"]);
  const showCalendar = !isStaffMode || hasScope("calendar:manage");
  const showPermissions =
    !isStaffMode || hasAnyScope(["permissions:read", "permissions:approve"]);
  const showComplaints = !isStaffMode || hasAnyScope(["complaints:read", "complaints:manage"]);
  const showDocuments =
    !isStaffMode ||
    hasAnyScope(["documents:read", "documents:process", "documents:export", "travel:manage"]);
  const showStudents = isStaffMode && hasScope("students:read_basic");
  const showAnnouncements = !isStaffMode || hasScope("announcements:manage");
  const showForms = !isStaffMode || hasAnyScope(["forms:read", "forms:manage"]);
  const showStaff = isStaffMode && isAdmin;
  const canReadDocCounts = hasAnyScope(["documents:read", "documents:process", "documents:export"]);
  const canReadPermCounts = hasAnyScope(["permissions:read", "permissions:approve"]);

  return (
    <div className="flex h-full flex-col w-full min-w-0 overflow-hidden bg-white">
      {/* Top Emblem */}
      <div
        className={`flex items-center shrink-0 ${
          isMobileDrawer ? "px-5 pt-6 pb-4 pe-14" : "px-6 pt-7 pb-6"
        }`}
      >
        <Link
          href="/"
          onClick={onNav}
          className="inline-flex items-center gap-3 rounded-xl focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-slate-300"
          title={t("app_full")}
        >
          <Image
            src="/uoh-crest.png"
            alt={t("app_full")}
            width={36}
            height={44}
            className={`${isMobileDrawer ? "h-10" : "h-11"} w-auto object-contain shrink-0`}
            priority
          />
          <span className="text-xl font-bold leading-none tracking-tight text-[#0B3B8C]">
            UOH Dorm
          </span>
        </Link>
      </div>

      {/* Mobile Drawer: User Identity right below Brand Header */}
      {isMobileDrawer && (
        <div className="flex items-center gap-3 px-5 pb-5 shrink-0">
          <Avatar className="h-10 w-10 shrink-0">
            <AvatarFallback className="bg-slate-100 text-slate-700 text-xs font-semibold">
              {initials}
            </AvatarFallback>
          </Avatar>
          <div className="min-w-0 flex-1 leading-tight">
            <div className="text-sm font-semibold text-slate-900 truncate">{userName}</div>
            <div dir="ltr" className="text-xs text-slate-400 truncate text-start mt-0.5">
              {userSubtitle}
            </div>
          </div>
        </div>
      )}

      {/* Hybrid Student Mode Switcher (only shown for Hybrid Student Assistants) */}
      {canSwitchMode && (
        <div className="px-4 pb-3 shrink-0">
          <div
            role="group"
            aria-label={t("workspace_mode_label")}
            className="grid grid-cols-2 gap-1 rounded-full bg-slate-100 p-1"
            data-testid="workspace-mode-switcher"
          >
            <button
              type="button"
              onClick={() => {
                setWorkspaceMode("student");
                onNav?.();
              }}
              data-testid="switch-mode-student"
              className={`inline-flex h-8 min-w-0 items-center justify-center gap-1 rounded-full px-2 text-xs transition-all ${
                workspaceMode === "student"
                  ? "bg-white font-semibold text-slate-900 shadow-xs"
                  : "font-medium text-slate-500 hover:text-slate-800"
              }`}
            >
              <GraduationCap className="h-3.5 w-3.5 shrink-0" />
              <span className="truncate">{t("workspace_mode_student")}</span>
            </button>
            <button
              type="button"
              onClick={() => {
                setWorkspaceMode("staff");
                onNav?.();
              }}
              data-testid="switch-mode-staff"
              className={`inline-flex h-8 min-w-0 items-center justify-center gap-1 rounded-full px-2 text-xs transition-all ${
                workspaceMode === "staff"
                  ? "bg-white font-semibold text-[#1D4ED8] shadow-xs"
                  : "font-medium text-slate-500 hover:text-slate-800"
              }`}
            >
              <Briefcase className="h-3.5 w-3.5 shrink-0" />
              <span className="truncate">{t("workspace_mode_staff")}</span>
            </button>
          </div>
        </div>
      )}

      {/* Navigation Links (FigCraft menu structure) */}
      <nav className="flex-1 space-y-1.5 px-4 py-1 overflow-y-auto min-h-0" onClick={onNav}>
        <NavItem to="/" icon={Home} label={t("dashboard")} testid="nav-dashboard" />
        {showSchedule && (
          <NavItem
            to="/schedule"
            icon={CalendarDays}
            label={t("class_schedule")}
            testid="nav-schedule"
          />
        )}
        {showTransport && (
          <NavItem
            to="/transport"
            icon={Bus}
            label={t("transport_and_schedules")}
            testid="nav-transport"
          />
        )}
        {showCalendar && (
          <NavItem
            to="/calendar"
            icon={CalendarRange}
            label={t("nav_calendar")}
            testid="nav-calendar"
          />
        )}
        {showPermissions && (
          <NavItem
            to="/permissions"
            icon={CalendarCheck}
            label={t("permissions")}
            testid="nav-permissions"
            badge={
              <NumberBadge
                count={
                  !isStaffMode
                    ? counts?.permissions_updates
                    : canReadPermCounts
                      ? counts?.permissions_pending
                      : 0
                }
                testid="badge-permissions"
              />
            }
          />
        )}
        {showComplaints && (
          <NavItem
            to="/complaints"
            icon={MessageSquareWarning}
            label={t("complaints")}
            testid="nav-complaints"
          />
        )}
        {showDocuments && (
          <NavItem
            to="/documents"
            icon={FileText}
            label={t("documents")}
            testid="nav-documents"
            badge={
              (!isStaffMode ? counts?.documents_updates : canReadDocCounts ? counts?.documents_pending : 0) ? (
                <NumberBadge
                  count={!isStaffMode ? counts?.documents_updates : counts?.documents_pending}
                  testid="badge-documents"
                />
              ) : !isStaffMode && docsIncomplete ? (
                <span
                  className="ms-auto grid h-5 w-5 place-items-center rounded-full bg-rose-500 text-white text-[0.625rem] font-bold shrink-0"
                  data-testid="profile-badge-missing"
                  title={t("missing_documents")}
                >
                  !
                </span>
              ) : null
            }
          />
        )}
        {showStudents && (
          <NavItem to="/students" icon={Users} label={t("students")} testid="nav-students" />
        )}
        {showAnnouncements && (
          <NavItem
            to="/announcements"
            icon={Megaphone}
            label={t("announcements")}
            testid="nav-announcements"
            badge={
              !isStaffMode ? (
                <NumberBadge count={counts?.announcements_unread} testid="badge-announcements" />
              ) : undefined
            }
          />
        )}
        {showForms && (
          <NavItem
            to="/forms"
            icon={ClipboardList}
            label={t("forms")}
            testid="nav-forms"
            badge={
              !isStaffMode ? (
                <NumberBadge count={counts?.forms_unread} testid="badge-forms" />
              ) : undefined
            }
          />
        )}
        {showStaff && (
          <NavItem
            to="/staff"
            icon={ShieldCheck}
            label={t("staff_management")}
            testid="nav-staff"
          />
        )}
      </nav>

      {/* Bottom Section: Inline Account Controls on Mobile Drawer, Popover on Desktop */}
      {isMobileDrawer ? (
        <div className="mt-auto shrink-0 border-t border-slate-100 px-4 pt-4 pb-6 space-y-1">
          <button
            type="button"
            onClick={() => {
              onNav?.();
              onProfile();
            }}
            data-testid="user-menu-profile"
            className="flex w-full items-center gap-3 rounded-xl px-3.5 py-2.5 text-sm font-medium text-slate-600 transition-colors hover:bg-slate-100/70 hover:text-slate-900"
          >
            <UserCircle2 className="h-[1.125rem] w-[1.125rem] text-slate-500 shrink-0" />
            <span>{t("profile")}</span>
          </button>

          <div className="pt-1">
            <div className="flex items-center gap-3 px-3.5 py-2 text-sm font-medium text-slate-600">
              <Globe className="h-[1.125rem] w-[1.125rem] text-slate-500 shrink-0" />
              <span>{t("language")}</span>
            </div>
            <div className="space-y-0.5 ps-9 pe-2">
              <button
                type="button"
                onClick={() => setLang("en")}
                data-testid="lang-en"
                className={`flex w-full items-center justify-between rounded-xl px-3 py-2 text-sm transition-colors hover:bg-slate-100/70 ${
                  lang === "en" ? "font-semibold text-slate-900" : "font-normal text-slate-500"
                }`}
              >
                <span>English</span>
                {lang === "en" && <Check className="h-4 w-4 text-slate-600" />}
              </button>
              <button
                type="button"
                onClick={() => setLang("ar")}
                data-testid="lang-ar"
                className={`flex w-full items-center justify-between rounded-xl px-3 py-2 text-sm transition-colors hover:bg-slate-100/70 ${
                  lang === "ar" ? "font-semibold text-slate-900" : "font-normal text-slate-500"
                }`}
              >
                <span>العربية</span>
                {lang === "ar" && <Check className="h-4 w-4 text-slate-600" />}
              </button>
            </div>
          </div>

          <button
            type="button"
            onClick={onSignOut}
            data-testid="user-menu-logout"
            className="mt-1 flex w-full items-center gap-3 rounded-xl px-3.5 py-2.5 text-sm font-medium text-rose-600 transition-colors hover:bg-rose-50/70"
          >
            <LogOut className="h-[1.125rem] w-[1.125rem] text-rose-600 shrink-0 rtl-flip" />
            <span>{t("sign_out")}</span>
          </button>
        </div>
      ) : (
        <div className="px-4 py-4 mt-auto shrink-0">
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <button
                type="button"
                data-testid="user-menu"
                className="flex w-full items-center gap-3 rounded-2xl p-2 hover:bg-slate-100/80 transition-colors text-start focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-slate-300"
              >
                <Avatar className="h-10 w-10 shrink-0">
                  <AvatarFallback className="bg-slate-100 text-slate-700 text-xs font-semibold">
                    {initials}
                  </AvatarFallback>
                </Avatar>
                <div className="min-w-0 flex-1 leading-tight">
                  <div className="text-[0.8125rem] font-semibold text-slate-900 truncate">
                    {userName}
                  </div>
                  <div dir="ltr" className="text-[0.6875rem] text-slate-400 truncate text-start mt-0.5">
                    {userSubtitle}
                  </div>
                </div>
                <span className="grid h-8 w-8 place-items-center rounded-lg text-slate-400 shrink-0">
                  <MoreVertical className="h-4 w-4" />
                </span>
              </button>
            </DropdownMenuTrigger>
            <DropdownMenuContent
              side="top"
              align="end"
              sideOffset={10}
              className="w-[14.5rem] overflow-hidden rounded-2xl border border-slate-200/80 bg-white p-0 shadow-[0_0.625rem_1.75rem_rgba(15,23,42,0.08)]"
            >
              {/* Account Header */}
              <DropdownMenuLabel className="px-4 py-3.5 font-normal">
                <div className="truncate text-base font-bold leading-snug text-slate-900">
                  {userName}
                </div>
                <div dir="ltr" className="mt-0.5 truncate text-start text-xs font-normal text-slate-500">
                  {userSubtitle}
                </div>
              </DropdownMenuLabel>
              <DropdownMenuSeparator className="my-0 bg-slate-100" />

              {/* Profile */}
              <div className="p-1.5">
                <DropdownMenuItem
                  onClick={() => {
                    onNav?.();
                    onProfile();
                  }}
                  data-testid="user-menu-profile"
                  className="gap-2.5 rounded-xl px-2.5 py-2 text-xs font-medium text-slate-800 focus:bg-slate-50 focus:text-slate-950"
                >
                  <UserCircle2 className="h-4 w-4 text-slate-600" />
                  <span>{t("profile")}</span>
                </DropdownMenuItem>
              </div>

              <DropdownMenuSeparator className="my-0 bg-slate-100" />

              {/* Language */}
              <div className="p-1.5">
                <DropdownMenuLabel className="flex items-center gap-2.5 px-2.5 py-1.5 text-xs font-medium text-slate-800">
                  <Globe className="h-4 w-4 text-slate-700" />
                  <span>{t("language")}</span>
                </DropdownMenuLabel>
                <div className="mt-0.5 space-y-0.5 ps-6">
                  <DropdownMenuItem
                    onClick={() => setLang("en")}
                    data-testid="lang-en"
                    className={`justify-between rounded-xl px-2.5 py-1.5 text-xs focus:bg-slate-50 ${
                      lang === "en"
                        ? "font-semibold text-slate-900"
                        : "font-normal text-slate-500 hover:text-slate-800"
                    }`}
                  >
                    <span>English</span>
                    {lang === "en" && <Check className="h-3.5 w-3.5 text-slate-900" />}
                  </DropdownMenuItem>
                  <DropdownMenuItem
                    onClick={() => setLang("ar")}
                    data-testid="lang-ar"
                    className={`justify-between rounded-xl px-2.5 py-1.5 text-xs focus:bg-slate-50 ${
                      lang === "ar"
                        ? "font-semibold text-slate-900"
                        : "font-normal text-slate-500 hover:text-slate-800"
                    }`}
                  >
                    <span>العربية</span>
                    {lang === "ar" && <Check className="h-3.5 w-3.5 text-slate-900" />}
                  </DropdownMenuItem>
                </div>
              </div>

              <DropdownMenuSeparator className="my-0 bg-slate-100" />

              {/* Sign out */}
              <div className="p-1.5">
                <DropdownMenuItem
                  onClick={onSignOut}
                  className="gap-2.5 rounded-xl px-2.5 py-2 text-xs font-medium text-rose-600 focus:bg-rose-50/70 focus:text-rose-700"
                  data-testid="user-menu-logout"
                >
                  <LogOut className="h-4 w-4 text-rose-600 rtl-flip" />
                  <span>{t("sign_out")}</span>
                </DropdownMenuItem>
              </div>
            </DropdownMenuContent>
          </DropdownMenu>
        </div>
      )}
    </div>
  );
}

// ─── Layout (default export) ──────────────────────────────────────────────────
export default function Layout({ children }: { children: React.ReactNode }) {
  const { user, logout, isHybridStaff, staffTitle, staffPreset } = useAuth();
  const { workspaceMode, canSwitchMode, setWorkspaceMode } = useWorkspaceMode();
  const { t, dir } = useI18n();
  const { counts } = useNotifications();
  const [mobileOpen, setMobileOpen] = useState(false);
  const [studentProfile, setStudentProfile] = useState<{
    passport_file_id: string | null;
    iqomah_file_id: string | null;
  } | null>(null);
  const router = useRouter();

  const authUser = user || undefined;
  const userName = authUser?.name ?? "?";
  const userEmail = authUser?.email ?? "";
  const userSubtitle =
    userEmail || authUser?.universityId || authUser?.role || "";

  const isStudentMode = workspaceMode === "student";

  useEffect(() => {
    if (authUser?.role === "student" && isStudentMode) {
      api
        .get("/students/me")
        .then((r) => setStudentProfile(r.data))
        .catch(() => {});
    } else {
      // eslint-disable-next-line react-hooks/set-state-in-effect
      setStudentProfile(null);
    }
  }, [authUser?.role, isStudentMode]);

  const docsIncomplete =
    authUser?.role === "student" &&
    isStudentMode &&
    studentProfile != null &&
    (!studentProfile.passport_file_id || !studentProfile.iqomah_file_id);

  const initials = userName
    .split(" ")
    .map((s: string) => s[0])
    .slice(0, 2)
    .join("")
    .toUpperCase();

  const handleSignOut = async () => {
    await logout();
    router.push("/login");
  };

  const handleProfile = () => {
    router.push("/profile");
  };

  const hybridBannerLabel =
    staffTitle ||
    (staffPreset ? t(`preset_${staffPreset.toLowerCase()}`) : t("workspace_mode_staff"));

  return (
    <div className="min-h-dvh bg-slate-50/80">
      {/* ── Desktop floating rounded sidebar ─────────────── */}
      <aside className="hidden lg:flex fixed inset-y-3 start-3 w-[16.5rem] rounded-3xl bg-white border border-border-subtle shadow-shell z-30 overflow-hidden print:hidden">
        <SidebarContent
          docsIncomplete={docsIncomplete}
          counts={counts}
          userName={userName}
          userSubtitle={userSubtitle}
          initials={initials}
          onProfile={handleProfile}
          onSignOut={handleSignOut}
        />
      </aside>

      {/* ── Content wrapper ──────────────────────────────── */}
      <div className="lg:ps-[18rem] min-h-dvh min-w-0 flex flex-col print:ps-0 print:m-0">
        {/* Mobile / Tablet sticky topbar with white-to-bg gradient fade (hidden on desktop) */}
        <header className="sticky top-0 z-20 flex h-16 items-center justify-between gap-2 bg-gradient-to-b from-white via-white/90 to-slate-50/0 px-4 sm:px-6 lg:hidden print:hidden">
          <Link
            href="/"
            className="inline-flex items-center gap-3 min-w-0 rounded-xl focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-slate-300"
            title={t("app_full")}
          >
            <Image
              src="/uoh-crest.png"
              alt={t("app_full")}
              width={32}
              height={40}
              className="h-9 w-auto object-contain shrink-0"
              priority
            />
            <span className="truncate text-xl font-bold leading-none tracking-tight text-[#0B3B8C]">
              UOH Dorm
            </span>
          </Link>

          <Sheet open={mobileOpen} onOpenChange={setMobileOpen}>
            <SheetTrigger asChild>
              <Button
                variant="ghost"
                size="icon"
                className="h-10 w-10 shrink-0 rounded-full text-slate-700 hover:bg-slate-100/80 hover:text-slate-900"
                aria-label={t("open_menu")}
                data-testid="menu-toggle"
              >
                <Menu className="h-6 w-6" />
              </Button>
            </SheetTrigger>
            <SheetContent
              side={dir === "rtl" ? "right" : "left"}
              className="w-[17rem] p-0 pb-[max(1rem,env(safe-area-inset-bottom))] overflow-hidden rounded-e-3xl border-0"
            >
              <SheetTitle className="sr-only">{t("app_name")}</SheetTitle>
              <SheetDescription className="sr-only">{t("tagline")}</SheetDescription>
              <SidebarContent
                variant="mobile"
                onNav={() => setMobileOpen(false)}
                docsIncomplete={docsIncomplete}
                counts={counts}
                userName={userName}
                userSubtitle={userSubtitle}
                initials={initials}
                onProfile={handleProfile}
                onSignOut={handleSignOut}
              />
            </SheetContent>
          </Sheet>
        </header>

        {isHybridStaff && workspaceMode === "staff" && canSwitchMode && (
          <div
            className="mx-4 mt-2 sm:mx-6 lg:mx-8 lg:mt-6 flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-blue-200/80 bg-blue-50/90 px-4 py-2.5 text-xs text-slate-700 print:hidden"
            data-testid="hybrid-staff-banner"
          >
            <div className="flex items-center gap-2 min-w-0">
              <span className="inline-flex h-6 items-center gap-1.5 rounded-full bg-white px-2.5 font-semibold text-[#1D4ED8] shadow-xs shrink-0">
                <Briefcase className="h-3 w-3" />
                {t("workspace_mode_staff")}
              </span>
              <span className="truncate font-medium text-slate-700">{hybridBannerLabel}</span>
            </div>
            <button
              type="button"
              onClick={() => setWorkspaceMode("student")}
              className="inline-flex h-7 items-center gap-1.5 rounded-full border border-blue-200 bg-white px-3 text-xs font-semibold text-[#1D4ED8] transition-colors hover:bg-blue-100/60"
              data-testid="banner-back-to-student"
            >
              <GraduationCap className="h-3.5 w-3.5" />
              <span>{t("workspace_back_to_student")}</span>
            </button>
          </div>
        )}

        <main className="flex-1 min-w-0 p-4 sm:p-6 lg:p-8 print:p-0 print:m-0">{children}</main>
      </div>
    </div>
  );
}
