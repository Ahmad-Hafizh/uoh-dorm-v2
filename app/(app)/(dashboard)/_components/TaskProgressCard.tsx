"use client";

import { DashboardData } from "../_lib/adminDashboard";
import { AdminDashboardState } from "../_lib/useAdminDashboard";

function arcPath(cx: number, cy: number, r: number, startDeg: number, endDeg: number): string {
  const a0 = (startDeg * Math.PI) / 180;
  const a1 = (endDeg * Math.PI) / 180;
  const x0 = cx + r * Math.cos(a0);
  const y0 = cy - r * Math.sin(a0);
  const x1 = cx + r * Math.cos(a1);
  const y1 = cy - r * Math.sin(a1);
  const largeArc = Math.abs(startDeg - endDeg) > 180 ? 1 : 0;
  return `M ${x0.toFixed(2)} ${y0.toFixed(2)} A ${r.toFixed(2)} ${r.toFixed(2)} 0 ${largeArc} 1 ${x1.toFixed(2)} ${y1.toFixed(2)}`;
}

export function TaskProgressCard({
  state,
  data,
  className = "",
}: {
  state: AdminDashboardState;
  data: DashboardData;
  className?: string;
}) {
  const { lang, range } = state;

  const progress = data.task_progress ?? {
    solved: (data.documents?.completed ?? 0) + (data.complaints?.resolved ?? 0),
    in_progress: (data.documents?.in_progress ?? 0) + (data.complaints?.in_progress ?? 0),
    pending:
      (data.permissions_pending ?? 0) +
      (data.documents?.pending ?? 0) +
      (data.complaints?.pending ?? 0),
    total: 0,
    solved_pct: 0,
  };

  const total = progress.total || progress.solved + progress.in_progress + progress.pending;
  const solvedPct = total > 0 ? Math.round((progress.solved / total) * 100) : 0;
  const inProgCumPct =
    total > 0 ? Math.min(100, Math.round(((progress.solved + progress.in_progress) / total) * 100)) : 0;

  const cx = 156;
  const cy = 136;
  const r = 96;
  const sw = 32;
  const rOut = r + sw / 2;
  const rIn = r - sw / 2;
  const capR = sw / 2;

  const trackOutline =
    `M ${(cx - rOut).toFixed(2)} ${cy.toFixed(2)} ` +
    `A ${rOut.toFixed(2)} ${rOut.toFixed(2)} 0 0 1 ${(cx + rOut).toFixed(2)} ${cy.toFixed(2)} ` +
    `A ${capR.toFixed(2)} ${capR.toFixed(2)} 0 0 1 ${(cx + rIn).toFixed(2)} ${cy.toFixed(2)} ` +
    `A ${rIn.toFixed(2)} ${rIn.toFixed(2)} 0 0 0 ${(cx - rIn).toFixed(2)} ${cy.toFixed(2)} ` +
    `A ${capR.toFixed(2)} ${capR.toFixed(2)} 0 0 1 ${(cx - rOut).toFixed(2)} ${cy.toFixed(2)} Z`;

  const solvedEndDeg = 180 - (Math.max(0, Math.min(100, solvedPct)) / 100) * 180;
  const inProgEndDeg = 180 - (Math.max(0, Math.min(100, inProgCumPct)) / 100) * 180;

  const hatchOffsets: number[] = [];
  for (let x = -120; x <= 440; x += 10) hatchOffsets.push(x);

  return (
    <section
      className={`flex flex-col justify-between rounded-card border border-[#EAEFF5] bg-white p-5 sm:p-6 shadow-card ${className}`}
      data-testid="task-progress-card"
    >
      {/* Header */}
      <div>
        <h2 className="text-lg sm:text-base font-bold text-slate-900 tracking-tight">
          {lang === "ar" ? "تقدّم المهام" : "Task Progress"}
        </h2>
        <p className="mt-0.5 text-sm sm:text-xs text-slate-500">
          {range === "1d"
            ? lang === "ar"
              ? "نشاط اليوم"
              : "Today's activity"
            : range === "7d"
              ? lang === "ar"
                ? "النشاط الأسبوعي"
                : "Weekly activity"
              : range === "30d"
                ? lang === "ar"
                  ? "النشاط الشهري"
                  : "Monthly activity"
                : lang === "ar"
                  ? "النشاط السنوي"
                  : "Yearly activity"}
        </p>
      </div>

      {/* Half-Circle Progress Gauge */}
      <div className="my-2 flex items-center justify-center">
        <svg
          viewBox="36 18 240 140"
          className="w-full max-w-[21.25rem] overflow-visible"
          role="img"
          aria-label={
            lang === "ar"
              ? `تم إنجاز ${solvedPct}% (${progress.solved} من ${total} مهمة)`
              : `${solvedPct}% solved (${progress.solved} of ${total} tasks)`
          }
        >
          <defs>
            <clipPath id="uoh-task-track-clip">
              <path d={trackOutline} />
            </clipPath>
            <linearGradient id="uoh-task-solved-grad" x1="0" y1="1" x2="1" y2="0">
              <stop offset="0%" stopColor="#1F74FF" />
              <stop offset="100%" stopColor="#4A94FF" />
            </linearGradient>
          </defs>

          {/* Pending diagonal-hatched track */}
          <g clipPath="url(#uoh-task-track-clip)">
            <rect x="0" y="0" width="312" height="164" fill="#F1F5F9" />
            {hatchOffsets.map((x) => (
              <line
                key={x}
                x1={x}
                y1={170}
                x2={x + 170}
                y2={0}
                stroke="#94A3B8"
                strokeWidth="3"
                strokeOpacity="0.6"
              />
            ))}
          </g>

          {/* In Progress overlapping arc */}
          {progress.in_progress > 0 && inProgCumPct > 0 && (
            <path
              d={arcPath(cx, cy, r, 180, inProgEndDeg)}
              fill="none"
              stroke="#1E3A8A"
              strokeWidth={sw}
              strokeLinecap="round"
            />
          )}

          {/* Solved overlapping arc */}
          {progress.solved > 0 && solvedPct > 0 && (
            <path
              d={arcPath(cx, cy, r, 180, solvedEndDeg)}
              fill="none"
              stroke="url(#uoh-task-solved-grad)"
              strokeWidth={sw}
              strokeLinecap="round"
            />
          )}

          {/* Center percentage & count */}
          <text
            x={cx}
            y={114}
            textAnchor="middle"
            className="fill-slate-900 font-bold tabular-nums"
            style={{ fontSize: "36px" }}
          >
            {solvedPct}%
          </text>
          <text
            x={cx}
            y={138}
            textAnchor="middle"
            className="fill-slate-500 tabular-nums"
            style={{ fontSize: "12px" }}
          >
            {lang === "ar"
              ? `${progress.solved} / ${total} مهمة منجزة`
              : `${progress.solved} / ${total} Tasks Solved`}
          </text>
        </svg>
      </div>

      {/* Bottom 3-item Legend */}
      <div className="flex flex-wrap items-center justify-between gap-x-3 gap-y-1.5 pt-1 text-sm sm:text-xs text-slate-500">
        <span className="inline-flex items-center gap-1.5 tabular-nums">
          <span className="h-2.5 w-2.5 rounded-full bg-[#2563EB] shrink-0" />
          <span>
            {lang === "ar" ? `منجز (${progress.solved})` : `Solved (${progress.solved})`}
          </span>
        </span>
        <span className="inline-flex items-center gap-1.5 tabular-nums">
          <span className="h-2.5 w-2.5 rounded-full bg-[#1E3A8A] shrink-0" />
          <span>
            {lang === "ar"
              ? `قيد العمل (${progress.in_progress})`
              : `In Progress (${progress.in_progress})`}
          </span>
        </span>
        <span className="inline-flex items-center gap-1.5 tabular-nums">
          <svg width="10" height="10" viewBox="0 0 12 12" className="shrink-0" aria-hidden="true">
            <defs>
              <clipPath id="uoh-pending-dot">
                <circle cx="6" cy="6" r="5.5" />
              </clipPath>
            </defs>
            <g clipPath="url(#uoh-pending-dot)">
              <rect width="12" height="12" fill="#F1F5F9" />
              <line x1="-6" y1="14" x2="8" y2="0" stroke="#94A3B8" strokeWidth="1.6" />
              <line x1="-2" y1="14" x2="12" y2="0" stroke="#94A3B8" strokeWidth="1.6" />
              <line x1="2" y1="14" x2="16" y2="0" stroke="#94A3B8" strokeWidth="1.6" />
              <line x1="6" y1="14" x2="20" y2="0" stroke="#94A3B8" strokeWidth="1.6" />
            </g>
            <circle cx="6" cy="6" r="5.5" fill="none" stroke="#CBD5E1" strokeWidth="0.8" />
          </svg>
          <span>
            {lang === "ar" ? `معلق (${progress.pending})` : `Pending (${progress.pending})`}
          </span>
        </span>
      </div>
    </section>
  );
}
