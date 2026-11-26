// Optional opening hours per form: submissions are accepted only between opensAt and closesAt.

export type ScheduleState =
  | { state: "open" }
  | { state: "notOpen"; at: string }
  | { state: "closed"; at: string };

type Hours = { opensAt?: Date | string | null; closesAt?: Date | string | null };

const toTime = (v: Date | string | null | undefined) => (v ? new Date(v).getTime() : NaN);

/** Whether the form accepts submissions at `now`. Unset bounds are open-ended. */
export function scheduleState(form: Hours, now = Date.now()): ScheduleState {
  const opens = toTime(form.opensAt);
  const closes = toTime(form.closesAt);
  if (Number.isFinite(opens) && now < opens) {
    return { state: "notOpen", at: new Date(opens).toISOString() };
  }
  if (Number.isFinite(closes) && now > closes) {
    return { state: "closed", at: new Date(closes).toISOString() };
  }
  return { state: "open" };
}

export type FormLifecycleStatus = "draft" | "published" | "scheduled" | "closed";

export function formStatus(
  form: { draft: boolean; opensAt?: Date | string | null; closesAt?: Date | string | null },
  now = Date.now(),
): FormLifecycleStatus {
  if (form.draft) return "draft";
  const sch = scheduleState(form, now);
  if (sch.state === "closed") return "closed";
  if (sch.state === "notOpen") return "scheduled";
  return "published";
}

/**
 * Validates admin input: each bound is an ISO date string or null (no bound).
 * Returns the parsed dates, or null if invalid (bad date, or closing <= opening).
 */
export function cleanSchedule(
  opensAt: unknown,
  closesAt: unknown,
): { opensAt: Date | null; closesAt: Date | null } | null {
  const parse = (v: unknown): Date | null | undefined => {
    if (v === null || v === "" || v === undefined) return null;
    if (typeof v !== "string") return undefined;
    const d = new Date(v);
    return Number.isNaN(d.getTime()) ? undefined : d;
  };
  const o = parse(opensAt);
  const c = parse(closesAt);
  if (o === undefined || c === undefined) return null;
  if (o && c && c.getTime() <= o.getTime()) return null;
  return { opensAt: o, closesAt: c };
}
