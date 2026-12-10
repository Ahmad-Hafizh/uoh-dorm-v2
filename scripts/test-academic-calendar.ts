import assert from "node:assert/strict";
import {
  buildCalendarDedupKey,
  calendarEventInputSchema,
  computeNextSaudiAcademicDay,
  formatHijriRange,
  formatHijriUmmAlQura,
  getEffectiveResumeDate,
  getEventStatus,
  isSafeActionUrl,
} from "../lib/calendar/calendar-validation";
import {
  computeCalendarTransportSuggestions,
  expandAcademicDaysInRange,
} from "../lib/calendar/transport-suggestions";
import { resolveActiveBreakEvent } from "../lib/server/calendar";
import {
  buildCalendarTemplateWorkbook,
  classifyCalendarImportPreview,
  parseCalendarUpload,
} from "../lib/server/calendar-import";
import { isAllowedUohUrl, parseUohCalendarHtml } from "../lib/server/uoh-calendar-fetch";
import { buildAcademicCalendarIcs } from "../lib/schedule/ics";

async function main() {
  let passed = 0;
  function test(name: string, fn: () => void | Promise<void>) {
    return Promise.resolve(fn()).then(() => {
      passed++;
      console.log(`  ✓ ${name}`);
    });
  }

  console.log("Running Academic Calendar (Tahap 6A) unit tests...\n");

  // 1. isSafeActionUrl
  await test("isSafeActionUrl accepts safe internal paths and https URLs, rejects unsafe schemes", () => {
    assert.equal(isSafeActionUrl("/forms/123"), true);
    assert.equal(isSafeActionUrl("/calendar?year=1448"), true);
    assert.equal(isSafeActionUrl("https://uoh.edu.sa"), true);
    assert.equal(isSafeActionUrl("https://www.uoh.edu.sa/Ar/Pages/AcademicCalender.aspx"), true);

    assert.equal(isSafeActionUrl("javascript:alert(1)"), false);
    assert.equal(isSafeActionUrl("JAVASCRIPT:alert(1)"), false);
    assert.equal(isSafeActionUrl("data:text/html,<script>alert(1)</script>"), false);
    assert.equal(isSafeActionUrl("//evil.com/phish"), false);
    assert.equal(isSafeActionUrl("http://uoh.edu.sa"), false);
    assert.equal(isSafeActionUrl("/foo\\bar"), false);
    assert.equal(isSafeActionUrl(""), false);
  });

  // 2. buildCalendarDedupKey & formatHijriUmmAlQura
  await test("buildCalendarDedupKey is deterministic, strips kashida, and respects 120-char limit", () => {
    const key1 = buildCalendarDedupKey({
      startDate: "2026-11-22",
      category: "HOLIDAY",
      titleEn: "Autumn Break!",
      titleAr: "إجــــازة الخريف",
    });
    const key2 = buildCalendarDedupKey({
      startDate: "2026-11-22",
      category: "HOLIDAY",
      titleEn: "  autumn   break  ",
      titleAr: "إجازة الخريف",
    });
    assert.equal(key1, key2);
    assert.ok(key1.length <= 120);

    const keyAr1 = buildCalendarDedupKey({
      startDate: "2027-02-21",
      category: "HOLIDAY",
      titleEn: "",
      titleAr: "يـــــوم التأسيس",
    });
    const keyAr2 = buildCalendarDedupKey({
      startDate: "2027-02-21",
      category: "HOLIDAY",
      titleEn: "",
      titleAr: "يوم التأسيس",
    });
    assert.equal(keyAr1, keyAr2);
    assert.ok(!keyAr1.includes("\u0640"));

    const longKey = buildCalendarDedupKey({
      startDate: "2026-09-01",
      category: "DEADLINE",
      titleEn: "A ".repeat(100),
      titleAr: "عنوان طويل",
    });
    assert.ok(longKey.length <= 120);
  });

  await test("formatHijriUmmAlQura and formatHijriRange return valid Hijri dates", () => {
    const enDate = formatHijriUmmAlQura("2026-11-22", "en");
    const arDate = formatHijriUmmAlQura("2026-11-22", "ar");
    assert.ok(enDate.length > 5 && enDate !== "2026-11-22", `Expected Hijri EN, got: ${enDate}`);
    assert.ok(arDate.length > 5 && arDate !== "2026-11-22", `Expected Hijri AR, got: ${arDate}`);
    const range = formatHijriRange("2026-11-22", "2026-11-26", "en");
    assert.ok(range.includes("–"), `Expected range separator in: ${range}`);
    const single = formatHijriRange("2026-11-22", "2026-11-22", "en");
    assert.equal(single, enDate);
  });

  await test("calendarEventInputSchema validates cross-field dates & getEventStatus computes countdowns", () => {
    const badRange = calendarEventInputSchema.safeParse({
      academicYear: "1448",
      category: "HOLIDAY",
      titleEn: "Test",
      titleAr: "تجربة",
      startDate: "2026-11-26",
      endDate: "2026-11-22",
    });
    assert.equal(badRange.success, false);

    const statusActive = getEventStatus(
      { startDate: "2026-11-22", endDate: "2026-11-26", resumeDate: "2026-11-29" },
      "2026-11-24",
    );
    assert.equal(statusActive.status, "ACTIVE");
    assert.equal(statusActive.daysUntilStart, -2);
    assert.equal(statusActive.daysUntilEnd, 2);
    assert.equal(statusActive.daysUntilResume, 5);
  });

  // 3. parseCalendarUpload round-trip + validation
  await test("parseCalendarUpload round-trips template workbook and rejects endDate < startDate", async () => {
    const templateBuffer = await buildCalendarTemplateWorkbook("en");
    assert.ok(templateBuffer.byteLength > 1000);

    const parsed = await parseCalendarUpload(templateBuffer, "uoh-calendar-template.xlsx", []);
    assert.equal(parsed.errors.length, 0, `Unexpected errors: ${JSON.stringify(parsed.errors)}`);
    assert.equal(parsed.validRows.length, 3);
    assert.equal(parsed.validRows[0].category, "HOLIDAY");
    assert.equal(parsed.validRows[0].resumeDate, "2026-11-29");
    assert.equal(parsed.validRows[1].category, "DEADLINE");
    assert.equal(parsed.validRows[2].category, "DORM_EVENT");
    assert.equal(parsed.validRows[2].location, "UoH Sports Complex");

    // Smart preview classification
    const existingKeys = new Set([`${parsed.validRows[0].academicYear}|${parsed.validRows[0].dedupKey}`]);
    const preview = classifyCalendarImportPreview(parsed.validRows, existingKeys);
    assert.equal(preview.updateCount, 1);
    assert.equal(preview.newCount, 2);
    assert.equal(preview.rows[0].action, "UPDATE");
    assert.equal(preview.rows[1].action, "CREATE");

    // CSV with invalid endDate < startDate and unsafe actionUrl
    const badCsv = [
      "academicYear,category,titleEn,titleAr,startDate,endDate,actionUrl",
      "1448,HOLIDAY,Bad Range,نطاق خاطئ,2026-11-26,2026-11-22,",
      "1448,DEADLINE,Bad Link,رابط خاطئ,2026-11-20,2026-11-21,javascript:alert(1)",
    ].join("\n");
    const badParsed = await parseCalendarUpload(
      new TextEncoder().encode(badCsv),
      "bad.csv",
      [],
    );
    assert.equal(badParsed.validRows.length, 0);
    assert.equal(badParsed.errors.length, 2);
  });

  // 4. parseUohCalendarHtml + SSRF guard
  await test("parseUohCalendarHtml filters kashida awareness noise and keeps academic events", () => {
    const sampleHtml = `
      <html>
        <head><title>التقويم الأكاديمي 1448</title></head>
        <body>
          <table>
            <tr><th>الحدث</th><th>التاريخ الهجري</th><th>التاريخ الميلادي</th></tr>
            <tr>
              <td>يـــــوم الأوزون العالمي</td>
              <td>1448/04/05</td>
              <td>2026/09/16</td>
            </tr>
            <tr>
              <td>بداية إجـــــازة الخريف</td>
              <td>1448/06/12</td>
              <td>2026/11/22 - 2026/11/26</td>
            </tr>
            <tr>
              <td>فترة الانسحاب من المقرر</td>
              <td>1448/05/07</td>
              <td>2026/10/18 - 2026/10/29</td>
            </tr>
          </table>
        </body>
      </html>
    `;

    const parsed = parseUohCalendarHtml(sampleHtml, "1448");
    assert.equal(parsed.rows.length, 3);
    assert.equal(parsed.summary.noiseCount, 1);
    assert.equal(parsed.summary.academicCount, 2);

    const ozone = parsed.rows.find((r) => r.titleAr.includes("الأوزون"));
    assert.ok(ozone);
    assert.equal(ozone.isNonAcademicNoise, true);
    assert.equal(ozone.selectedByDefault, false);
    assert.ok(!ozone.titleAr.includes("\u0640"));

    const autumn = parsed.rows.find((r) => r.titleAr.includes("الخريف"));
    assert.ok(autumn);
    assert.equal(autumn.isNonAcademicNoise, false);
    assert.equal(autumn.selectedByDefault, true);
    assert.equal(autumn.category, "HOLIDAY");
    assert.equal(autumn.suggestedTransportAction, "ENABLE_BREAK_MODE");
    assert.equal(autumn.startDate, "2026-11-22");
    assert.equal(autumn.endDate, "2026-11-26");

    const withdrawal = parsed.rows.find((r) => r.titleAr.includes("الانسحاب"));
    assert.ok(withdrawal);
    assert.equal(withdrawal.isNonAcademicNoise, false);
    assert.equal(withdrawal.selectedByDefault, true);
    assert.equal(withdrawal.category, "DEADLINE");

    // SSRF whitelist check
    assert.equal(isAllowedUohUrl("https://www.uoh.edu.sa/Ar/Pages/AcademicCalender.aspx"), true);
    assert.equal(isAllowedUohUrl("https://uoh.edu.sa/test"), true);
    assert.equal(isAllowedUohUrl("http://www.uoh.edu.sa/Ar/Pages/AcademicCalender.aspx"), false);
    assert.equal(isAllowedUohUrl("https://uoh.edu.sa.evil.com/"), false);
    assert.equal(isAllowedUohUrl("https://127.0.0.1/admin"), false);
  });

  // 5. expandAcademicDaysInRange & computeCalendarTransportSuggestions
  await test("expandAcademicDaysInRange & computeCalendarTransportSuggestions handle modes and overrides", () => {
    // 2027-02-21 is Sunday, 2027-02-22 is Monday -> 2 Saudi academic days
    assert.deepEqual(expandAcademicDaysInRange("2027-02-21", "2027-02-22"), [
      "2027-02-21",
      "2027-02-22",
    ]);

    // 2027-02-18 (Thu) .. 2027-02-21 (Sun) -> excludes 2027-02-19 (Fri) & 2027-02-20 (Sat)
    assert.deepEqual(expandAcademicDaysInRange("2027-02-18", "2027-02-21"), [
      "2027-02-18",
      "2027-02-21",
    ]);

    const foundingDayEvent = {
      id: "ev-founding",
      academicYear: "1448",
      category: "HOLIDAY" as const,
      titleEn: "Saudi Founding Day",
      titleAr: "يوم التأسيس",
      startDate: "2027-02-21",
      endDate: "2027-02-22",
      resumeDate: null,
      suggestedTransportAction: "SUSPEND_DAY" as const,
      isPublished: true,
    };

    const autumnBreakEvent = {
      id: "ev-autumn",
      academicYear: "1448",
      category: "HOLIDAY" as const,
      titleEn: "Autumn Break",
      titleAr: "إجازة الخريف",
      startDate: "2026-11-22",
      endDate: "2026-11-26",
      resumeDate: "2026-11-29",
      suggestedTransportAction: "ENABLE_BREAK_MODE" as const,
      isPublished: true,
    };

    // H-2 before Founding Day with no overrides -> suggests SUSPEND_DAY for both dates
    const s1 = computeCalendarTransportSuggestions({
      events: [foundingDayEvent],
      todayRiyadhIso: "2027-02-19",
      activeMode: "REGULAR",
      existingOverrideDates: new Set(),
    });
    assert.equal(s1.length, 1);
    assert.equal(s1[0].action, "SUSPEND_DAY");
    assert.deepEqual(s1[0].targetDates, ["2027-02-21", "2027-02-22"]);

    // Once both dates are already overridden -> suggestion disappears
    const s1Done = computeCalendarTransportSuggestions({
      events: [foundingDayEvent],
      todayRiyadhIso: "2027-02-19",
      activeMode: "REGULAR",
      existingOverrideDates: new Set(["2027-02-21", "2027-02-22"]),
    });
    assert.equal(s1Done.length, 0);

    // H-1 before Autumn Break in REGULAR mode -> suggests ENABLE_BREAK_MODE with resumeDate notice
    const s2 = computeCalendarTransportSuggestions({
      events: [autumnBreakEvent],
      todayRiyadhIso: "2026-11-21",
      activeMode: "REGULAR",
      existingOverrideDates: new Set(),
    });
    assert.equal(s2.length, 1);
    assert.equal(s2[0].action, "ENABLE_BREAK_MODE");
    assert.ok(s2[0].suggestedBreakNoticeEn?.includes("2026-11-29"));
    assert.ok(s2[0].suggestedBreakNoticeAr?.includes("2026-11-29"));

    // Already in BREAK mode at H-1 before Autumn Break -> ENABLE_BREAK_MODE suppressed
    const s2AlreadyBreak = computeCalendarTransportSuggestions({
      events: [autumnBreakEvent],
      todayRiyadhIso: "2026-11-21",
      activeMode: "BREAK",
      existingOverrideDates: new Set(),
    });
    assert.equal(s2AlreadyBreak.length, 0);

    // H-1 before resumeDate (2026-11-28) while still in BREAK mode -> suggests RESUME_REGULAR
    const s3Resume = computeCalendarTransportSuggestions({
      events: [autumnBreakEvent],
      todayRiyadhIso: "2026-11-28",
      activeMode: "BREAK",
      existingOverrideDates: new Set(),
    });
    assert.equal(s3Resume.length, 1);
    assert.equal(s3Resume[0].action, "RESUME_REGULAR");
  });

  // 6. buildAcademicCalendarIcs
  await test("buildAcademicCalendarIcs emits RFC 5545 all-day VALUE=DATE with exclusive DTEND+1 and VALARM", () => {
    const ics = buildAcademicCalendarIcs(
      [
        {
          id: "evt-autumn-1448",
          academicYear: "1448",
          category: "HOLIDAY",
          titleEn: "Autumn Break",
          titleAr: "إجازة الخريف",
          startDate: "2026-11-22",
          endDate: "2026-11-26",
          resumeDate: "2026-11-29",
        },
      ],
      { academicYear: "1448", lang: "en", enableAlarm: true, reminderDays: [1, 3] },
    );

    assert.ok(ics.includes("BEGIN:VCALENDAR\r\n"));
    assert.ok(ics.includes("UID:uoh-dorm-kaldik-evt-autumn-1448@uoh-dorm.local\r\n"));
    assert.ok(ics.includes("DTSTART;VALUE=DATE:20261122\r\n"));
    // Inclusive endDate 2026-11-26 -> exclusive DTEND 2026-11-27
    assert.ok(ics.includes("DTEND;VALUE=DATE:20261127\r\n"));
    assert.ok(ics.includes("BEGIN:VALARM\r\n"));
    assert.ok(ics.includes("TRIGGER:-P1D\r\n"));
    assert.ok(ics.includes("TRIGGER:-P3D\r\n"));
    assert.ok(ics.includes("END:VCALENDAR\r\n"));
  });

  // 7. computeNextSaudiAcademicDay
  await test("computeNextSaudiAcademicDay skips Saudi weekend (Fri/Sat) to return next Sun..Thu", () => {
    // 2026-12-10 is Thursday -> Sunday 2026-12-13 (+3 days)
    assert.equal(computeNextSaudiAcademicDay("2026-12-10"), "2026-12-13");
    // 2026-12-11 is Friday -> Sunday 2026-12-13 (+2 days)
    assert.equal(computeNextSaudiAcademicDay("2026-12-11"), "2026-12-13");
    // 2026-12-12 is Saturday -> Sunday 2026-12-13 (+1 day)
    assert.equal(computeNextSaudiAcademicDay("2026-12-12"), "2026-12-13");
    // 2026-12-14 is Monday -> Tuesday 2026-12-15 (+1 day)
    assert.equal(computeNextSaudiAcademicDay("2026-12-14"), "2026-12-15");
  });

  // 8. getEffectiveResumeDate
  await test("getEffectiveResumeDate prioritizes manual override, auto-calculates HOLIDAY/BREAK, returns null for MILESTONE", () => {
    // Manual override wins over auto-calc
    assert.equal(
      getEffectiveResumeDate({
        category: "HOLIDAY",
        endDate: "2026-12-12",
        resumeDate: "2026-12-15",
      }),
      "2026-12-15",
    );

    // Blank resumeDate on HOLIDAY auto-calculates next Saudi academic day
    assert.equal(
      getEffectiveResumeDate({
        category: "HOLIDAY",
        endDate: "2026-12-12",
        resumeDate: null,
      }),
      "2026-12-13",
    );

    // Blank resumeDate on ENABLE_BREAK_MODE auto-calculates even if non-HOLIDAY
    assert.equal(
      getEffectiveResumeDate({
        category: "DORM_EVENT",
        endDate: "2026-12-10",
        resumeDate: "",
        suggestedTransportAction: "ENABLE_BREAK_MODE",
      }),
      "2026-12-13",
    );

    // Blank resumeDate on MILESTONE returns null
    assert.equal(
      getEffectiveResumeDate({
        category: "MILESTONE",
        endDate: "2026-12-10",
        resumeDate: null,
      }),
      null,
    );
  });

  // 9. resolveActiveBreakEvent window + auto-calculated effectiveResumeDate
  await test("resolveActiveBreakEvent enforces active-today or H-0..H-2 window and populates effectiveResumeDate", () => {
    const farHoliday = {
      id: "ev-far",
      isPublished: true,
      category: "HOLIDAY",
      suggestedTransportAction: "ENABLE_BREAK_MODE",
      startDate: "2027-01-07",
      endDate: "2027-01-14",
      resumeDate: null,
    };

    // Holiday 29 days away -> must NOT be selected
    assert.equal(resolveActiveBreakEvent([farHoliday], "2026-12-09"), null);

    // Holiday starting tomorrow (H-1) with blank resumeDate -> selected with auto-calculated resumeDate
    const h1Holiday = {
      id: "ev-h1",
      isPublished: true,
      category: "HOLIDAY",
      suggestedTransportAction: "ENABLE_BREAK_MODE",
      startDate: "2026-12-10",
      endDate: "2026-12-12",
      resumeDate: null,
    };
    const resolvedH1 = resolveActiveBreakEvent([farHoliday, h1Holiday], "2026-12-09");
    assert.ok(resolvedH1);
    assert.equal(resolvedH1.id, "ev-h1");
    assert.equal(resolvedH1.effectiveResumeDate, "2026-12-13");

    // Active holiday today -> selected with effectiveResumeDate (preferred over H-1)
    const activeHoliday = {
      id: "ev-active",
      isPublished: true,
      category: "HOLIDAY",
      suggestedTransportAction: "NONE",
      startDate: "2026-12-08",
      endDate: "2026-12-10",
      resumeDate: null,
    };
    const resolvedActive = resolveActiveBreakEvent([h1Holiday, activeHoliday], "2026-12-09");
    assert.ok(resolvedActive);
    assert.equal(resolvedActive.id, "ev-active");
    assert.equal(resolvedActive.effectiveResumeDate, "2026-12-13");

    // Draft/unpublished holiday is never selected
    const draftHoliday = { ...activeHoliday, id: "ev-draft", isPublished: false };
    assert.equal(resolveActiveBreakEvent([draftHoliday], "2026-12-09"), null);
  });

  // 10. transport-suggestions uses auto-calculated effectiveResumeDate when resumeDate is blank
  await test("computeCalendarTransportSuggestions uses auto-calculated resumeDate when blank", () => {
    const holidayWithoutManualResume = {
      id: "ev-auto-resume",
      academicYear: "1448",
      category: "HOLIDAY" as const,
      titleEn: "Mid-Term Break",
      titleAr: "إجازة منتصف الفصل",
      startDate: "2026-12-10",
      endDate: "2026-12-12",
      resumeDate: null,
      suggestedTransportAction: "ENABLE_BREAK_MODE" as const,
      isPublished: true,
    };

    // H-1 in REGULAR -> ENABLE_BREAK_MODE draft notice includes auto-calculated 2026-12-13
    const breakSuggestion = computeCalendarTransportSuggestions({
      events: [holidayWithoutManualResume],
      todayRiyadhIso: "2026-12-09",
      activeMode: "REGULAR",
      existingOverrideDates: new Set(),
    });
    assert.equal(breakSuggestion.length, 1);
    assert.equal(breakSuggestion[0].action, "ENABLE_BREAK_MODE");
    assert.equal(breakSuggestion[0].resumeDate, "2026-12-13");
    assert.ok(breakSuggestion[0].suggestedBreakNoticeEn?.includes("2026-12-13"));
    assert.ok(breakSuggestion[0].suggestedBreakNoticeAr?.includes("2026-12-13"));

    // H-1 before auto-calculated resumeDate (2026-12-12) while in BREAK -> suggests RESUME_REGULAR
    const resumeSuggestion = computeCalendarTransportSuggestions({
      events: [holidayWithoutManualResume],
      todayRiyadhIso: "2026-12-12",
      activeMode: "BREAK",
      existingOverrideDates: new Set(),
    });
    assert.equal(resumeSuggestion.length, 1);
    assert.equal(resumeSuggestion[0].action, "RESUME_REGULAR");
    assert.equal(resumeSuggestion[0].resumeDate, "2026-12-13");
  });

  console.log(`\nAll ${passed} Academic Calendar unit tests PASSED!`);
}

main().catch((err) => {
  console.error("Test failed:", err);
  process.exit(1);
});
