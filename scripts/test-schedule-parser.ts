import assert from "node:assert/strict";
import { computeUniqueTotalCredits, formatMinuteTo24h } from "../lib/schedule/time";
import { normalizeCourseCode } from "../lib/schedule/validation";
import {
  matchesArabicKeyword,
  mergeAdjacentLineFragments,
  normalizeArabicDisplaySegment,
  normalizePdfText,
  parseArabic12hRange,
  parseDaysOfWeek,
  parseUohScheduleItems,
  type PdfGraphicMark,
  type PdfTextItem,
} from "../lib/schedule/pdf-parser";
import { buildScheduleIcs, buildScheduleIcsWithStats } from "../lib/schedule/ics";
import {
  estimateBusAllocation,
  parseBusCapacitiesCsv,
  parseRiyadhDateToDayOfWeek,
  parseWavesCsv,
} from "../lib/schedule/analytics-validation";

let passed = 0;

function test(name: string, fn: () => void) {
  try {
    fn();
    passed++;
    console.log(`  PASS  ${name}`);
  } catch (err) {
    console.error(`  FAIL  ${name}`);
    throw err;
  }
}

console.log("Running schedule parser & ICS unit tests...\n");

// 1. parseArabic12hRange tests on actual Banner 9 SSB RTL jumbled variations
test("parseArabic12hRange: '12:50 - 11:00 صباحا مساءً' -> 11:00–12:50", () => {
  const r = parseArabic12hRange("12:50 - 11:00 صباحا مساءً");
  assert.deepEqual(r, { startMinute: 660, endMinute: 770 });
  assert.equal(formatMinuteTo24h(r.startMinute), "11:00");
  assert.equal(formatMinuteTo24h(r.endMinute), "12:50");
});

test("parseArabic12hRange: '01:50 - مساءً مساءً01:00' -> 13:00–13:50", () => {
  const r = parseArabic12hRange("01:50 - مساءً مساءً01:00");
  assert.deepEqual(r, { startMinute: 780, endMinute: 830 });
  assert.equal(formatMinuteTo24h(r.startMinute), "13:00");
  assert.equal(formatMinuteTo24h(r.endMinute), "13:50");
});

test("parseArabic12hRange: '09:50 - 08:00 صباحا صباحا' -> 08:00–09:50", () => {
  const r = parseArabic12hRange("09:50 - 08:00 صباحا صباحا");
  assert.deepEqual(r, { startMinute: 480, endMinute: 590 });
});

test("parseArabic12hRange: '10:50 - صباحا صباحا08:00' -> 08:00–10:50", () => {
  const r = parseArabic12hRange("10:50 - صباحا صباحا08:00");
  assert.deepEqual(r, { startMinute: 480, endMinute: 650 });
});

test("parseArabic12hRange: '01:50 - مساءً مساءً12:00' -> 12:00–13:50", () => {
  const r = parseArabic12hRange("01:50 - مساءً مساءً12:00");
  assert.deepEqual(r, { startMinute: 720, endMinute: 830 });
});

test("parseArabic12hRange: '11:50 - 11:00 صباحا صباحا' -> 11:00–11:50", () => {
  const r = parseArabic12hRange("11:50 - 11:00 صباحا صباحا");
  assert.deepEqual(r, { startMinute: 660, endMinute: 710 });
});

test("parseArabic12hRange: Arabic-Indic digits '١٢:٥٠ - ١١:٠٠ صباحا مساءً' -> 11:00–12:50", () => {
  const r = parseArabic12hRange("١٢:٥٠ - ١١:٠٠ صباحا مساءً");
  assert.deepEqual(r, { startMinute: 660, endMinute: 770 });
});

// 2. courseCode normalization & unique CRN credit hours deduplication
test("normalizeCourseCode normalizes dashes, spacing, casing, and compact codes", () => {
  assert.equal(normalizeCourseCode("SHAR-220"), "SHAR 220");
  assert.equal(normalizeCourseCode("shar  220"), "SHAR 220");
  assert.equal(normalizeCourseCode("  law_230 "), "LAW 230");
  assert.equal(normalizeCourseCode("SHAR220"), "SHAR 220");
});

test("computeUniqueTotalCredits deduplicates multi-session CRN (42099 4 SKS x 2 days = 4)", () => {
  const total = computeUniqueTotalCredits([
    { crn: "42099", creditHours: 4 },
    { crn: "42099", creditHours: 4 },
    { crn: "42460", creditHours: 2 },
    { crn: null, creditHours: 3 },
  ]);
  assert.equal(total, 9);
});

// 3. Model A (PDF_SSB_DETAIL) multi-block CRN + stop boundary before visual grid
test("parseUohScheduleItems parses Model A multi-block CRN and stops before visual grid", () => {
  const items: PdfTextItem[] = [
    { page: 1, x: 40, y: 800, width: 140, height: 10, str: "reg.uoh.edu.sa/StudentRegistrationSsb" },
    { page: 1, x: 200, y: 780, width: 160, height: 12, str: "First Semester 2026/2027" },
    // Table headers (RTL layout: meetings on left, name on right)
    { page: 1, x: 60, y: 740, width: 120, height: 10, str: "مواعيد الاجتماع" },
    { page: 1, x: 230, y: 740, width: 70, height: 10, str: "الرقم المرجعي للمقرر" },
    { page: 1, x: 320, y: 740, width: 60, height: 10, str: "ساعات معتمدة" },
    { page: 1, x: 400, y: 740, width: 80, height: 10, str: "تفاصيل المقرر" },
    { page: 1, x: 510, y: 740, width: 70, height: 10, str: "الاسم" },
    // Course CRN 42099 with 2 meeting blocks
    { page: 1, x: 500, y: 700, width: 80, height: 10, str: "فقه العبادات" },
    { page: 1, x: 400, y: 700, width: 70, height: 10, str: "SHAR 203 006" },
    { page: 1, x: 335, y: 700, width: 20, height: 10, str: "4" },
    { page: 1, x: 245, y: 700, width: 40, height: 10, str: "42099" },
    // Block 1: Thursday 10:00–11:50
    { page: 1, x: 60, y: 700, width: 110, height: 10, str: "2026/08/23 - 2026/12/17" },
    { page: 1, x: 60, y: 688, width: 120, height: 10, str: "الخميس 11:50 - 10:00 صباحا صباحا" },
    { page: 1, x: 60, y: 676, width: 140, height: 10, str: "Shariah - Male, Shariah Male, 247" },
    { page: 1, x: 60, y: 664, width: 140, height: 10, str: "Alshammary, Abdullah / عبدالله الشمري" },
    // Block 2: Monday 12:00–13:50
    { page: 1, x: 60, y: 648, width: 110, height: 10, str: "2026/08/23 - 2026/12/17" },
    { page: 1, x: 60, y: 636, width: 120, height: 10, str: "الاثنين 01:50 - مساءً مساءً12:00" },
    { page: 1, x: 60, y: 624, width: 140, height: 10, str: "Shariah - Male, Shariah Male, 247" },
    // Summary & visual grid stop markers
    { page: 1, x: 200, y: 580, width: 140, height: 10, str: "إجمالي الساعات المسجلة: 4" },
    { page: 2, x: 200, y: 760, width: 160, height: 10, str: "هذا عرض عام لجدولك" },
    // Duplicate item on visual grid page that MUST NOT be parsed
    { page: 2, x: 245, y: 700, width: 40, height: 10, str: "42099" },
  ];

  const result = parseUohScheduleItems(items, 2);
  assert.equal(result.source, "PDF_SSB_DETAIL");
  assert.equal(result.metadata.detectedTermLabel, "First Semester 2026/2027");
  assert.equal(result.metadata.reportedTotalCredits, 4);
  assert.equal(result.metadata.computedTotalCredits, 4);
  assert.equal(result.entries.length, 2);

  assert.equal(result.entries[0].crn, "42099");
  assert.equal(result.entries[0].courseCode, "SHAR 203");
  assert.equal(result.entries[0].section, "006");
  assert.equal(result.entries[0].dayOfWeek, "THURSDAY");
  assert.equal(result.entries[0].startMinute, 600);
  assert.equal(result.entries[0].endMinute, 710);
  assert.equal(result.entries[0].campus, "Shariah - Male");
  assert.equal(result.entries[0].building, "Shariah Male");
  assert.equal(result.entries[0].room, "247");

  assert.equal(result.entries[1].dayOfWeek, "MONDAY");
  assert.equal(result.entries[1].startMinute, 720);
  assert.equal(result.entries[1].endMinute, 830);
});

// 4. Model B (PDF_CLASSIC_GRID) X-coordinate day matching + missing checkmark preservation
test("parseUohScheduleItems parses Model B X-coordinate checkmarks and retains missing-day row", () => {
  const items: PdfTextItem[] = [
    { page: 1, x: 30, y: 800, width: 180, height: 10, str: "ssome.uoh.edu.sa/ywlkssch.P_Print_StuSchedule" },
    { page: 1, x: 400, y: 780, width: 140, height: 10, str: "الرقم الجامعي 202312345" },
    { page: 1, x: 100, y: 780, width: 120, height: 10, str: "ساعات التسجيل 5" },
    // Table headers
    { page: 1, x: 40, y: 740, width: 40, height: 10, str: "النوع" },
    { page: 1, x: 90, y: 740, width: 35, height: 10, str: "الغرفة" },
    { page: 1, x: 135, y: 740, width: 45, height: 10, str: "المبني" },
    { page: 1, x: 200, y: 740, width: 24, height: 10, str: "الجمعة" },
    { page: 1, x: 230, y: 740, width: 24, height: 10, str: "الخميس" },
    { page: 1, x: 260, y: 740, width: 24, height: 10, str: "الاربعاء" },
    { page: 1, x: 290, y: 740, width: 24, height: 10, str: "الثلاثاء" },
    { page: 1, x: 320, y: 740, width: 24, height: 10, str: "الاثنين" },
    { page: 1, x: 350, y: 740, width: 24, height: 10, str: "الاحد" },
    { page: 1, x: 380, y: 740, width: 24, height: 10, str: "السبت" },
    { page: 1, x: 420, y: 740, width: 35, height: 10, str: "الساعات" },
    { page: 1, x: 470, y: 740, width: 45, height: 10, str: "الرقم المرجعي للشعبة" },
    // Row 1: has checkmark on Sunday (x=358)
    { page: 1, x: 40, y: 700, width: 40, height: 10, str: "LECTURE" },
    { page: 1, x: 95, y: 700, width: 25, height: 10, str: "247" },
    { page: 1, x: 135, y: 700, width: 45, height: 10, str: "SHAR-M" },
    { page: 1, x: 358, y: 700, width: 10, height: 10, str: "✓" },
    { page: 1, x: 430, y: 700, width: 15, height: 10, str: "3" },
    { page: 1, x: 475, y: 700, width: 35, height: 10, str: "42460" },
    { page: 1, x: 520, y: 700, width: 55, height: 10, str: "SHAR-220 006 08:00 09:50" },
    { page: 1, x: 580, y: 700, width: 70, height: 10, str: "أصول الفقه" },
    // Row 2: checkmark rendered as vector (missing in text stream) -> MUST be retained with needsReview=true
    { page: 1, x: 40, y: 670, width: 40, height: 10, str: "LABORATORY" },
    { page: 1, x: 95, y: 670, width: 25, height: 10, str: "102" },
    { page: 1, x: 135, y: 670, width: 45, height: 10, str: "SHAR-M" },
    { page: 1, x: 430, y: 670, width: 15, height: 10, str: "2" },
    { page: 1, x: 475, y: 670, width: 35, height: 10, str: "42500" },
    { page: 1, x: 520, y: 670, width: 55, height: 10, str: "CS-101 050 10:00 11:50" },
    { page: 1, x: 580, y: 670, width: 70, height: 10, str: "برمجة الحاسب" },
  ];

  const result = parseUohScheduleItems(items, 1);
  assert.equal(result.source, "PDF_CLASSIC_GRID");
  assert.equal(result.metadata.studentUniversityId, "202312345");
  assert.equal(result.metadata.reportedTotalCredits, 5);
  assert.equal(result.metadata.computedTotalCredits, 5);
  assert.equal(result.entries.length, 2);

  assert.equal(result.entries[0].dayOfWeek, "SUNDAY");
  assert.equal(result.entries[0].courseCode, "SHAR 220");
  assert.equal(result.entries[0].startMinute, 480);
  assert.equal(result.entries[0].endMinute, 590);
  assert.equal(result.entries[0].needsReview, false);

  assert.equal(result.entries[1].dayOfWeek, null);
  assert.equal(result.entries[1].courseCode, "CS 101");
  assert.equal(result.entries[1].sessionType, "LABORATORY");
  assert.equal(result.entries[1].needsReview, true);
  assert.ok(result.warnings.some((w) => w.code === "ROW_MISSING_DAY"));
});

// 5. ICS generator RFC 5545 check
test("buildScheduleIcs emits VTIMEZONE Asia/Riyadh, RRULE, VALARM, and CRLF", () => {
  const ics = buildScheduleIcs({
    termName: "First Semester 2026/2027",
    termCode: "2026-1",
    termStartDate: "2026-08-23",
    termEndDate: "2026-12-17",
    reminderMinutes: 15,
    entries: [
      {
        id: "entry-1",
        crn: "42460",
        courseCode: "SHAR 220",
        section: "006",
        courseName: "Usul Al-Fiqh, Part 1; Core",
        sessionType: "LECTURE",
        dayOfWeek: "MONDAY",
        startMinute: 480,
        endMinute: 590,
        building: "SHAR-M",
        room: "247",
        instructor: "Dr. Abdullah",
      },
    ],
  });

  assert.ok(ics.includes("\r\n"), "ICS must use CRLF line endings");
  assert.ok(ics.includes("BEGIN:VTIMEZONE\r\nTZID:Asia/Riyadh"), "Must include Asia/Riyadh VTIMEZONE");
  assert.ok(ics.includes("TZOFFSETFROM:+0300\r\nTZOFFSETTO:+0300\r\nTZNAME:AST"));
  assert.ok(ics.includes("DTSTART;TZID=Asia/Riyadh:20260824T080000"), "First Monday on/after 2026-08-23 (Sun) is 2026-08-24");
  assert.ok(ics.includes("DTEND;TZID=Asia/Riyadh:20260824T095000"));
  assert.ok(ics.includes("RRULE:FREQ=WEEKLY;BYDAY=MO;UNTIL=20261217T205959Z"));
  assert.ok(ics.includes("BEGIN:VALARM\r\nACTION:DISPLAY\r\nTRIGGER:-PT15M"));
  assert.ok(ics.includes("Usul Al-Fiqh\\, Part 1\\; Core"), "Commas and semicolons must be escaped");
  assert.ok(ics.includes("LOCATION:SHAR-M · 247"));
});

// 6. Bus fleet allocation & analytics query validation tests
test("estimateBusAllocation handles 0 riders, OK, NEAR_FULL (>=85%), and OVER_CAPACITY", () => {
  const zero = estimateBusAllocation(0, [55, 45, 30]);
  assert.equal(zero.busesNeeded, 0);
  assert.equal(zero.status, "OK");

  const ok = estimateBusAllocation(40, [30, 55, 45]);
  assert.equal(ok.busesNeeded, 1);
  assert.equal(ok.allocatedCapacity, 55);
  assert.equal(ok.remainingSeats, 15);
  assert.equal(ok.status, "OK");

  const nearFull = estimateBusAllocation(50, [55, 45, 30]);
  assert.equal(nearFull.busesNeeded, 1);
  assert.equal(nearFull.loadPercent, 91);
  assert.equal(nearFull.status, "NEAR_FULL");

  const twoBuses = estimateBusAllocation(90, [55, 45, 30]);
  assert.equal(twoBuses.busesNeeded, 2);
  assert.equal(twoBuses.allocatedCapacity, 100);
  assert.equal(twoBuses.status, "NEAR_FULL");

  const over = estimateBusAllocation(145, [55, 45, 30]);
  assert.equal(over.busesNeeded, 3);
  assert.equal(over.allocatedCapacity, 130);
  assert.equal(over.overflowRiders, 15);
  assert.equal(over.status, "OVER_CAPACITY");
});

test("parseRiyadhDateToDayOfWeek validates real calendar dates and derives Asia/Riyadh weekday", () => {
  assert.equal(parseRiyadhDateToDayOfWeek("2026-12-06"), "SUNDAY");
  assert.equal(parseRiyadhDateToDayOfWeek("2026-12-10"), "THURSDAY");
  assert.equal(parseRiyadhDateToDayOfWeek("2026-02-31"), null);
  assert.equal(parseRiyadhDateToDayOfWeek("invalid"), null);
});

test("parseWavesCsv & parseBusCapacitiesCsv parse and sort valid inputs and reject invalid ones", () => {
  assert.deepEqual(parseWavesCsv("15:00, 12:00, 780, 14:00"), [720, 780, 840, 900]);
  assert.equal(parseWavesCsv("25:00"), null);
  assert.deepEqual(parseBusCapacitiesCsv("55, 45, 30"), [55, 45, 30]);
  assert.equal(parseBusCapacitiesCsv("0, 45"), null);
  assert.equal(parseBusCapacitiesCsv("150"), null);
});

// 7. Calibration tests: Arabic Presentation Forms, fragment merging, visual-order reversal
test("normalizePdfText & matchesArabicKeyword handle Presentation Forms and visual-reversed text", () => {
  // Arabic Presentation Forms for "الأحد" (U+FE8D U+FEDF U+FE83 U+FEA3 U+FEAA)
  const presForm = "\uFE8D\uFEDF\uFE83\uFEA3\uFEAA";
  assert.equal(normalizePdfText(presForm), "الاحد");
  assert.ok(matchesArabicKeyword(presForm, ["الأحد"]));
  // Visual-reversed "الاحد" -> "دحالا"
  assert.ok(matchesArabicKeyword("دحالا", ["الأحد"]));
  // Reversed meridiem tokens in parseArabic12hRange
  assert.deepEqual(parseArabic12hRange("12:50 - 11:00 احابص ءاسم"), {
    startMinute: 660,
    endMinute: 770,
  });
});

test("mergeAdjacentLineFragments merges split Arabic glyphs on same y line into whole tokens", () => {
  const fragments: PdfTextItem[] = [
    { page: 1, x: 100, y: 740, width: 6, height: 10, str: "ال" },
    { page: 1, x: 106.5, y: 740.5, width: 8, height: 10, str: "احد" },
    { page: 1, x: 160, y: 740, width: 20, height: 10, str: "الاثنين" },
  ];
  const merged = mergeAdjacentLineFragments(fragments, 3);
  assert.equal(merged.length, 2);
  assert.equal(normalizePdfText(merged[0].str), "الاحد");
  assert.equal(normalizePdfText(merged[1].str), "الاثنين");
});

// 8. Model A Layer 2 ASCII fallback when Arabic headers are mangled + page 2 multi-block CRN
test("Model A Layer 2 fallback parses mangled headers, multi-line titles, and page 2 multi-block CRN", () => {
  const items: PdfTextItem[] = [
    { page: 1, x: 40, y: 800, width: 180, height: 10, str: "reg.uoh.edu.sa/StudentRegistrationSsb" },
    { page: 1, x: 200, y: 780, width: 160, height: 12, str: "First Semester 2026/2027" },
    // Corrupted/garbled Arabic header that Layer 1 cannot match
    { page: 1, x: 60, y: 745, width: 120, height: 10, str: "???" },
    // Page 1 Course 1 (RTL: Title on right x=500, Details x=400, Credits x=335, CRN x=250, Meetings x=60)
    { page: 1, x: 500, y: 700, width: 90, height: 10, str: "Evidences of Juristic" },
    { page: 1, x: 500, y: 688, width: 60, height: 10, str: "Regula(1)" },
    { page: 1, x: 400, y: 700, width: 55, height: 10, str: "SHAR 220" },
    { page: 1, x: 400, y: 688, width: 25, height: 10, str: "006" },
    { page: 1, x: 335, y: 700, width: 18, height: 10, str: "2.0" },
    { page: 1, x: 250, y: 700, width: 35, height: 10, str: "42460" },
    { page: 1, x: 60, y: 700, width: 110, height: 10, str: "2026/08/23 - 2026/12/17" },
    { page: 1, x: 60, y: 688, width: 120, height: 10, str: "دحالا 09:50 - 08:00 احابص احابص" },
    { page: 1, x: 60, y: 676, width: 140, height: 10, str: "Shariah - Male, Shariah Male, 247" },
    // Page 2 Course 2 (no repeated header): CRN 42099 / SHAR 203 with 2 meeting blocks
    { page: 2, x: 500, y: 760, width: 80, height: 10, str: "Fiqh Al-Ibadat" },
    { page: 2, x: 400, y: 760, width: 55, height: 10, str: "SHAR 203" },
    { page: 2, x: 400, y: 748, width: 25, height: 10, str: "001" },
    { page: 2, x: 335, y: 760, width: 18, height: 10, str: "4.0" },
    { page: 2, x: 250, y: 760, width: 35, height: 10, str: "42099" },
    { page: 2, x: 60, y: 760, width: 110, height: 10, str: "2026/08/23 - 2026/12/17" },
    { page: 2, x: 60, y: 748, width: 120, height: 10, str: "الخميس 11:50 - 10:00 صباحا صباحا" },
    { page: 2, x: 60, y: 736, width: 140, height: 10, str: "Shariah - Male, Shariah Male, 247" },
    { page: 2, x: 60, y: 720, width: 110, height: 10, str: "2026/08/23 - 2026/12/17" },
    { page: 2, x: 60, y: 708, width: 120, height: 10, str: "الاثنين 01:50 - مساءً مساءً12:00" },
    { page: 2, x: 60, y: 696, width: 140, height: 10, str: "Shariah - Male, Shariah Male, 247" },
    // Stop marker on Page 2 & duplicate on Page 3
    { page: 2, x: 200, y: 640, width: 140, height: 10, str: "إجمالي الساعات: 6" },
    { page: 3, x: 200, y: 760, width: 140, height: 10, str: "هذا عرض عام لجدولك" },
    { page: 3, x: 250, y: 700, width: 35, height: 10, str: "42099" },
  ];

  const result = parseUohScheduleItems(items, 3);
  assert.equal(result.source, "PDF_SSB_DETAIL");
  assert.equal(result.entries.length, 3);
  assert.equal(result.metadata.computedTotalCredits, 6);
  assert.ok(!result.warnings.some((w) => w.code === "UNSUPPORTED_OR_SCANNED_PDF"));

  assert.equal(result.entries[0].courseCode, "SHAR 220");
  assert.equal(result.entries[0].courseName, "Evidences of Juristic Regula(1)");
  assert.equal(result.entries[0].dayOfWeek, "SUNDAY");
  assert.equal(result.entries[0].startMinute, 480);
  assert.equal(result.entries[0].endMinute, 590);

  assert.equal(result.entries[1].crn, "42099");
  assert.equal(result.entries[1].dayOfWeek, "THURSDAY");
  assert.equal(result.entries[1].startMinute, 600);
  assert.equal(result.entries[1].endMinute, 710);

  assert.equal(result.entries[2].crn, "42099");
  assert.equal(result.entries[2].dayOfWeek, "MONDAY");
  assert.equal(result.entries[2].startMinute, 720);
  assert.equal(result.entries[2].endMinute, 830);
});

// 9. Model B Layer 2 geometric 7-day bin fallback (RTL & LTR), font-agnostic checkmarks, missing checkmark row
test("Model B Layer 2 RTL geometric fallback handles P/PUA checkmarks and missing-day rows without weekday headers", () => {
  // No Arabic weekday header row at all — pure ASCII row anchors in RTL order:
  // CRN(550) -> Code(490) -> Sec(450) -> Name(380) -> Credits(340) -> [7 days: 200..336] -> Start(175) -> End(140) -> Bld(95) -> Room(65) -> Type(20)
  const items: PdfTextItem[] = [
    { page: 1, x: 20, y: 810, width: 190, height: 10, str: "ssome.uoh.edu.sa/ywlkssch.P_Print_StuSchedule" },
    { page: 1, x: 350, y: 790, width: 120, height: 10, str: "الرقم الجامعي 202312111" },
    { page: 1, x: 100, y: 790, width: 110, height: 10, str: "ساعات التسجيل 5" },
    // Row 1: P checkmark in Sunday bin (RTL bin 1 from right: zone ~200..336, step ~19.4; Sat ~326, Sun ~307)
    { page: 1, x: 550, y: 700, width: 30, height: 10, str: "42460" },
    { page: 1, x: 490, y: 700, width: 45, height: 10, str: "SHAR-220" },
    { page: 1, x: 450, y: 700, width: 20, height: 10, str: "006" },
    { page: 1, x: 375, y: 700, width: 60, height: 10, str: "أصول الفقه" },
    { page: 1, x: 340, y: 700, width: 10, height: 10, str: "3" },
    { page: 1, x: 304, y: 700, width: 6, height: 10, str: "P" },
    { page: 1, x: 170, y: 700, width: 24, height: 10, str: "08:00" },
    { page: 1, x: 135, y: 700, width: 24, height: 10, str: "09:50" },
    { page: 1, x: 90, y: 700, width: 35, height: 10, str: "SHAR-M" },
    { page: 1, x: 60, y: 700, width: 20, height: 10, str: "247" },
    { page: 1, x: 15, y: 700, width: 38, height: 10, str: "LECTURE" },
    // Row 2: Private Use Area checkmark (\uE001) in Thursday bin (RTL bin 5 from right: ~229)
    { page: 1, x: 550, y: 675, width: 30, height: 10, str: "42461" },
    { page: 1, x: 490, y: 675, width: 45, height: 10, str: "LAW-230" },
    { page: 1, x: 450, y: 675, width: 20, height: 10, str: "001" },
    { page: 1, x: 375, y: 675, width: 60, height: 10, str: "مدخل القانون" },
    { page: 1, x: 340, y: 675, width: 10, height: 10, str: "2" },
    { page: 1, x: 226, y: 675, width: 6, height: 10, str: "\uE001" },
    { page: 1, x: 170, y: 675, width: 24, height: 10, str: "10:00" },
    { page: 1, x: 135, y: 675, width: 24, height: 10, str: "11:50" },
    { page: 1, x: 90, y: 675, width: 35, height: 10, str: "SHAR-M" },
    { page: 1, x: 60, y: 675, width: 20, height: 10, str: "112" },
    { page: 1, x: 15, y: 675, width: 38, height: 10, str: "LECTURE" },
    // Row 3: vector checkmark (no text token in weekday zone) -> retained with dayOfWeek: null & needsReview
    { page: 1, x: 550, y: 650, width: 30, height: 10, str: "42462" },
    { page: 1, x: 490, y: 650, width: 45, height: 10, str: "CS-101" },
    { page: 1, x: 450, y: 650, width: 20, height: 10, str: "050" },
    { page: 1, x: 375, y: 650, width: 60, height: 10, str: "معمل برمجة" },
    { page: 1, x: 340, y: 650, width: 10, height: 10, str: "0" },
    { page: 1, x: 170, y: 650, width: 24, height: 10, str: "12:00" },
    { page: 1, x: 135, y: 650, width: 24, height: 10, str: "13:50" },
    { page: 1, x: 90, y: 650, width: 35, height: 10, str: "ENG-M" },
    { page: 1, x: 60, y: 650, width: 20, height: 10, str: "LAB1" },
    { page: 1, x: 15, y: 650, width: 45, height: 10, str: "LABORATORY" },
  ];

  const result = parseUohScheduleItems(items, 1);
  assert.equal(result.source, "PDF_CLASSIC_GRID");
  assert.equal(result.entries.length, 3);
  assert.ok(!result.warnings.some((w) => w.code === "UNSUPPORTED_OR_SCANNED_PDF"));

  assert.equal(result.entries[0].courseCode, "SHAR 220");
  assert.equal(result.entries[0].dayOfWeek, "SUNDAY");
  assert.equal(result.entries[0].building, "SHAR-M");
  assert.equal(result.entries[0].room, "247");
  assert.equal(result.entries[0].needsReview, false);

  assert.equal(result.entries[1].courseCode, "LAW 230");
  assert.equal(result.entries[1].dayOfWeek, "THURSDAY");
  assert.equal(result.entries[1].needsReview, false);

  assert.equal(result.entries[2].courseCode, "CS 101");
  assert.equal(result.entries[2].dayOfWeek, null);
  assert.equal(result.entries[2].sessionType, "LABORATORY");
  assert.equal(result.entries[2].needsReview, true);
  assert.ok(result.warnings.some((w) => w.code === "ROW_MISSING_DAY"));
});

test("Model B Layer 2 LTR geometric fallback maps weekday bins left-to-right", () => {
  // LTR order: CRN(20) -> Code(65) -> Sec(120) -> Name(155) -> Credits(230) -> [7 days: 245..385] -> Start(390) -> End(425) -> Bld(460) -> Room(510) -> Type(545)
  const items: PdfTextItem[] = [
    { page: 1, x: 20, y: 810, width: 190, height: 10, str: "ssome.uoh.edu.sa/ywlkssch.P_Print_StuSchedule" },
    { page: 1, x: 20, y: 700, width: 30, height: 10, str: "42460" },
    { page: 1, x: 65, y: 700, width: 45, height: 10, str: "HIST-180" },
    { page: 1, x: 120, y: 700, width: 20, height: 10, str: "002" },
    { page: 1, x: 155, y: 700, width: 65, height: 10, str: "Islamic History" },
    { page: 1, x: 230, y: 700, width: 10, height: 10, str: "2" },
    // LTR bin 2 (Monday): zone ~245..385, step 20 -> Sat 255, Sun 275, Mon 295
    { page: 1, x: 292, y: 700, width: 6, height: 10, str: "✔" },
    { page: 1, x: 390, y: 700, width: 24, height: 10, str: "10:00" },
    { page: 1, x: 425, y: 700, width: 24, height: 10, str: "11:50" },
    { page: 1, x: 460, y: 700, width: 38, height: 10, str: "SHAR-M" },
    { page: 1, x: 510, y: 700, width: 20, height: 10, str: "205" },
    { page: 1, x: 545, y: 700, width: 40, height: 10, str: "LECTURE" },
  ];

  const result = parseUohScheduleItems(items, 1);
  assert.equal(result.source, "PDF_CLASSIC_GRID");
  assert.equal(result.entries.length, 1);
  assert.equal(result.entries[0].courseCode, "HIST 180");
  assert.equal(result.entries[0].dayOfWeek, "MONDAY");
  assert.equal(result.entries[0].building, "SHAR-M");
  assert.equal(result.entries[0].room, "205");
});

// 10. Regression tests for Chrome Print-to-PDF broken CMap ligatures, Model A & Model B calibration
test("normalizePdfText repairs Chrome Print-to-PDF broken Arabic CMap ligatures", () => {
  assert.equal(normalizePdfText("ًا+ربعاء"), "الاربعاء");
  assert.equal(normalizePdfText("الث?ثاء"), "الثلاثاء");
  assert.equal(normalizePdfText("ًاLثنJ"), "الاثنين");
  assert.equal(normalizePdfText("ا+حد"), "الاحد");
  assert.equal(normalizePdfText("ا:سم"), "الاسم");
  assert.equal(normalizePdfText("ا)قرر"), "المقرر");
  assert.equal(normalizePdfText("ا)رجعي"), "المرجعي");
  assert.equal(normalizePdfText("اHرجعي"), "المرجعي");
  assert.equal(normalizePdfText("اRستمر"), "المستمر");
  assert.equal(normalizePdfText("ا,ربعاء"), "الاربعاء");
  assert.equal(normalizePdfText("الثPثاء"), "الثلاثاء");
  assert.equal(normalizePdfText("ا,ثنL"), "الاثنين");
  assert.equal(normalizePdfText("ا,حد"), "الاحد");
});

test("Model A regression: CMap ligatures, RTL right-edge columns, Hijri dates, instructor cleanup, footer strip, and 21 credits", () => {
  const items: PdfTextItem[] = [
    { page: 1, x: 234.3, y: 721.5, width: 289.5, height: 12, str: "SYAM, ABDULLAH / First Semester 2026/2027" },
    // Wrapped Page 1 headers with broken CMap ligatures
    { page: 1, x: 537.1, y: 632.9, width: 16.9, height: 8, str: "ا:سم" },
    { page: 1, x: 414.3, y: 632.9, width: 15.9, height: 8, str: "ا)قرر" },
    { page: 1, x: 432.4, y: 632.9, width: 24.9, height: 8, str: "تفاصيل" },
    { page: 1, x: 388.1, y: 639.1, width: 22.2, height: 8, str: "ساعات" },
    { page: 1, x: 387.1, y: 627.1, width: 23.2, height: 8, str: "معتمدة" },
    { page: 1, x: 326.1, y: 639.1, width: 25.5, height: 8, str: "ا)رجعي" },
    { page: 1, x: 353.8, y: 639.1, width: 14.5, height: 8, str: "الرقم" },
    { page: 1, x: 349.0, y: 627.1, width: 19.3, height: 8, str: "للمقرر" },
    { page: 1, x: 260.2, y: 632.9, width: 27.6, height: 8, str: "ا:جتماع" },
    { page: 1, x: 290.0, y: 632.9, width: 22.2, height: 8, str: "مواعيد" },
    // Row 0: LAW 230 with only 3.3pt gap before "Basic Law of Saudi Arabia" + leading-slash instructor
    { page: 1, x: 460.6, y: 580.0, width: 93.4, height: 8, str: "Basic Law of Saudi Arabia" },
    { page: 1, x: 424.7, y: 580.0, width: 32.6, height: 8, str: "LAW 230" },
    { page: 1, x: 444.0, y: 568.8, width: 13.3, height: 8, str: "001" },
    { page: 1, x: 399.2, y: 580.0, width: 11.1, height: 8, str: "2.0" },
    { page: 1, x: 350.5, y: 580.0, width: 17.8, height: 8, str: "5098" },
    { page: 1, x: 205.7, y: 580.0, width: 106.5, height: 8, str: "١٤٤٨/رجب/٢٦ - ١٤٤٨/ا+ول ربيع/١٠" },
    { page: 1, x: 291.8, y: 568.0, width: 20.4, height: 8, str: "ًا+ربعاء" },
    { page: 1, x: 221.9, y: 556.0, width: 90.3, height: 8, str: "09:50 - 08:00 صباحا صباحا" },
    { page: 1, x: 190.8, y: 544.0, width: 121.4, height: 8, str: "Shariah - Male, Shariah Male, 233" },
    { page: 1, x: 223.3, y: 532.8, width: 88.9, height: 8, str: "/ Hussein, Khalid Ibrahim" },
    // Row 1: Holy Quran (3) with bilingual instructor + print footer on bottom of page 1
    { page: 1, x: 501.5, y: 171.0, width: 52.5, height: 8, str: "Holy Quran (3)" },
    { page: 1, x: 419.5, y: 171.0, width: 37.8, height: 8, str: "SHAR 201" },
    { page: 1, x: 444.0, y: 159.8, width: 13.3, height: 8, str: "002" },
    { page: 1, x: 399.2, y: 171.0, width: 11.1, height: 8, str: "1.0" },
    { page: 1, x: 350.5, y: 171.0, width: 17.8, height: 8, str: "5241" },
    { page: 1, x: 205.7, y: 171.0, width: 106.5, height: 8, str: "١٤٤٨/رجب/٢٦ - ١٤٤٨/ا+ول ربيع/١٠" },
    { page: 1, x: 293.8, y: 159.0, width: 18.5, height: 8, str: "الث?ثاء" },
    { page: 1, x: 223.1, y: 147.0, width: 89.1, height: 8, str: "11:50 - 11:00 صباحا صباحا" },
    { page: 1, x: 190.8, y: 135.0, width: 121.4, height: 8, str: "Shariah - Male, Shariah Male, 105" },
    { page: 1, x: 164.8, y: 123.8, width: 24.2, height: 8, str: "الشغدلي" },
    { page: 1, x: 191.3, y: 123.8, width: 14.2, height: 8, str: "حمود" },
    { page: 1, x: 207.7, y: 123.8, width: 13.0, height: 8, str: "خلف" },
    { page: 1, x: 223.0, y: 123.8, width: 89.2, height: 8, str: "/ Alshghdaly, Khlaf Hmud" },
    // Browser print footer on Page 1
    { page: 1, x: 40.0, y: 50.0, width: 259.1, height: 7, str: "https://reg.uoh.edu.sa/StudentRegistrationSsb/ssb/classRegistration/print" },
    { page: 1, x: 480.3, y: 50.0, width: 50.3, height: 7, str: "30/08/2026, 8" },
    { page: 1, x: 530.8, y: 50.0, width: 2.1, height: 7, str: ":" },
    { page: 1, x: 533.1, y: 50.0, width: 8.8, height: 7, str: "32" },
    { page: 1, x: 543.3, y: 50.0, width: 11.1, height: 7, str: "AM" },
    { page: 1, x: 515.3, y: 41.7, width: 38.9, height: 7, str: "Page 1 of 2" },
    // Page 2 total hours summary (must read 3 from مسجل, ignoring 0 from التعليم المستمر and 2 from المحاسبة)
    { page: 2, x: 310.0, y: 367.6, width: 10.7, height: 9.6, str: "0 :" },
    { page: 2, x: 320.7, y: 367.6, width: 24.4, height: 9.6, str: "اRستمر" },
    { page: 2, x: 347.8, y: 367.6, width: 21.0, height: 9.6, str: "التعليم" },
    { page: 2, x: 371.4, y: 367.6, width: 21.8, height: 9.6, str: "وحدات" },
    { page: 2, x: 395.4, y: 367.6, width: 20.8, height: 8.0, str: "| 2 :" },
    { page: 2, x: 416.2, y: 367.6, width: 28.1, height: 9.6, str: "اRحاسبة" },
    { page: 2, x: 446.5, y: 367.6, width: 20.8, height: 8.0, str: "| 3 :" },
    { page: 2, x: 467.3, y: 367.6, width: 21.7, height: 9.6, str: "مسجل" },
    { page: 2, x: 491.3, y: 367.6, width: 2.1, height: 8.0, str: "|" },
    { page: 2, x: 495.6, y: 367.6, width: 28.4, height: 9.6, str: "الساعات" },
    { page: 2, x: 526.6, y: 367.6, width: 24.7, height: 9.6, str: "إجمالي" },
  ];

  const result = parseUohScheduleItems(items, 2);
  assert.equal(result.source, "PDF_SSB_DETAIL");
  assert.equal(result.metadata.reportedTotalCredits, 3);
  assert.equal(result.metadata.computedTotalCredits, 3);
  assert.equal(result.warnings.length, 0);
  assert.equal(result.entries.length, 2);

  assert.equal(result.entries[0].courseCode, "LAW 230");
  assert.equal(result.entries[0].courseName, "Basic Law of Saudi Arabia");
  assert.equal(result.entries[0].dayOfWeek, "WEDNESDAY");
  assert.equal(result.entries[0].instructor, "Hussein, Khalid Ibrahim");
  assert.equal(result.entries[0].needsReview, false);

  assert.equal(result.entries[1].courseCode, "SHAR 201");
  assert.equal(result.entries[1].courseName, "Holy Quran (3)");
  assert.equal(result.entries[1].dayOfWeek, "TUESDAY");
  assert.equal(result.entries[1].instructor, "Alshghdaly, Khlaf Hmud / خلف حمود الشغدلي");
  assert.equal(result.entries[1].needsReview, false);
});

test("Model B regression: RTL metadata merge, multi-day header split, and graphic image checkmarks", () => {
  const items: PdfTextItem[] = [
    // Split Arabic metadata labels on top of page (visual LTR order on x-axis)
    { page: 1, x: 38.4, y: 544.0, width: 45.5, height: 12.8, str: "الجامعي" },
    { page: 1, x: 87.4, y: 544.0, width: 23.2, height: 12.8, str: "الرقم" },
    { page: 1, x: 136.0, y: 544.8, width: 62.2, height: 12.8, str: "202312111" },
    { page: 1, x: 451.0, y: 499.2, width: 45.5, height: 12.8, str: "التسجيل" },
    { page: 1, x: 500.0, y: 499.2, width: 35.6, height: 12.8, str: "ساعات" },
    { page: 1, x: 545.8, y: 500.0, width: 14.7, height: 11.5, str: "5" },
    // Table header at y=424.8 with single-token multi-day header and broken CMap ligatures
    { page: 1, x: 40.8, y: 424.8, width: 26.2, height: 9.2, str: "للشعبة" },
    { page: 1, x: 70.2, y: 424.8, width: 29.4, height: 9.2, str: "اHرجعي" },
    { page: 1, x: 102.7, y: 424.8, width: 16.7, height: 9.2, str: "الرقم" },
    { page: 1, x: 326.7, y: 424.8, width: 267.5, height: 9.2, str: "الوقت الجمعة الخميس ا,ربعاء الثPثاء ا,ثنL ا,حد السبت الوحدات" },
    { page: 1, x: 597.4, y: 424.8, width: 18.2, height: 9.2, str: "بداية" },
    { page: 1, x: 677.3, y: 424.8, width: 21.9, height: 9.2, str: "اHبني" },
    { page: 1, x: 708.5, y: 424.8, width: 21.5, height: 9.2, str: "الغرفة" },
    { page: 1, x: 751.2, y: 424.8, width: 20.0, height: 9.2, str: "النوع" },
    // Row 0 only 14.2pt below header (must NOT be swallowed by header band) — graphic checkmark on Wednesday
    { page: 1, x: 67.9, y: 410.6, width: 24.4, height: 7.7, str: "42460" },
    { page: 1, x: 126.8, y: 410.6, width: 39.4, height: 7.7, str: "SHAR-220" },
    { page: 1, x: 176.9, y: 410.6, width: 14.7, height: 7.7, str: "006" },
    { page: 1, x: 228.1, y: 410.6, width: 67.4, height: 7.7, str: "Hadith Derivation" },
    { page: 1, x: 339.9, y: 410.6, width: 4.9, height: 7.7, str: "2" },
    { page: 1, x: 582.7, y: 410.6, width: 23.0, height: 7.7, str: "11:00" },
    { page: 1, x: 632.8, y: 410.6, width: 23.0, height: 7.7, str: "12:50" },
    { page: 1, x: 672.7, y: 410.6, width: 31.2, height: 7.7, str: "SHAR-M" },
    { page: 1, x: 711.9, y: 410.6, width: 14.7, height: 7.7, str: "247" },
    { page: 1, x: 743.7, y: 410.6, width: 35.1, height: 7.7, str: "LECTURE" },
    // Row 1 — no text or graphic checkmark -> retained with ROW_MISSING_DAY
    { page: 1, x: 70.3, y: 379.4, width: 19.5, height: 7.7, str: "5172" },
    { page: 1, x: 126.8, y: 379.4, width: 39.4, height: 7.7, str: "SHAR-240" },
    { page: 1, x: 176.9, y: 379.4, width: 14.7, height: 7.7, str: "004" },
    { page: 1, x: 206.9, y: 379.4, width: 109.8, height: 7.7, str: "Evidences of Juristic Reg.(1)" },
    { page: 1, x: 339.9, y: 379.4, width: 4.9, height: 7.7, str: "3" },
    { page: 1, x: 582.7, y: 379.4, width: 23.0, height: 7.7, str: "08:00" },
    { page: 1, x: 632.8, y: 379.4, width: 23.0, height: 7.7, str: "10:50" },
    { page: 1, x: 672.7, y: 379.4, width: 31.2, height: 7.7, str: "SHAR-M" },
    { page: 1, x: 711.9, y: 379.4, width: 14.7, height: 7.7, str: "230" },
    { page: 1, x: 743.7, y: 379.4, width: 35.1, height: 7.7, str: "LECTURE" },
    // Browser print footer at bottom
    { page: 1, x: 36.0, y: 28.0, width: 231.2, height: 7.0, str: "https://ssome.uoh.edu.sa/prod_EN/ywlkssch.P_Print_StuSchedule" },
    { page: 1, x: 766.9, y: 19.7, width: 37.8, height: 7.0, str: "Page 1 of 1" },
  ];

  const graphicMarks: PdfGraphicMark[] = [
    { page: 1, cx: 486.5, cy: 411.4, width: 9.6, height: 9.6 }, // Wednesday on Row 0
  ];

  const result = parseUohScheduleItems(items, 1, [], graphicMarks);
  assert.equal(result.source, "PDF_CLASSIC_GRID");
  assert.equal(result.metadata.studentUniversityId, "202312111");
  assert.equal(result.metadata.reportedTotalCredits, 5);
  assert.equal(result.metadata.computedTotalCredits, 5);
  assert.equal(result.entries.length, 2);

  assert.equal(result.entries[0].courseCode, "SHAR 220");
  assert.equal(result.entries[0].dayOfWeek, "WEDNESDAY");
  assert.equal(result.entries[0].needsReview, false);

  assert.equal(result.entries[1].courseCode, "SHAR 240");
  assert.equal(result.entries[1].dayOfWeek, null);
  assert.equal(result.entries[1].needsReview, true);
  assert.ok(result.warnings.some((w) => w.code === "ROW_MISSING_DAY"));
});

// 11. Banner 9 SSB English (LTR) Mobile Print, multi-day splitting, online classes & Skia Arabic names
test("parseDaysOfWeek, English 12h time variants, and normalizeArabicDisplaySegment", () => {
  assert.deepEqual(parseDaysOfWeek("Sunday, Tuesday"), ["SUNDAY", "TUESDAY"]);
  assert.deepEqual(parseDaysOfWeek("Mon / Wed / Thu"), ["MONDAY", "WEDNESDAY", "THURSDAY"]);
  assert.deepEqual(parseDaysOfWeek("الاحد، الثلاثاء"), ["SUNDAY", "TUESDAY"]);

  assert.deepEqual(parseArabic12hRange("10:00 AM - 10:50 AM"), { startMinute: 600, endMinute: 650 });
  assert.deepEqual(parseArabic12hRange("03:00 PM 04:50 PM"), { startMinute: 900, endMinute: 1010 });
  assert.deepEqual(parseArabic12hRange("12:00 PM-01:50 PM"), { startMinute: 720, endMinute: 830 });

  // Android Skia/PDF visual-reversed Presentation Forms
  assert.equal(
    normalizeArabicDisplaySegment("ءاﺮﺒﺨﻟا للها ﺪﺒﻋ ﺢﻟﺎﺻ"),
    "صالح عبد الله الخبراء",
  );
});

test("Model A English LTR mobile print: no URL, glued CRN+date, multi-day split, online 2-segment, no-location instructor, and 18 credits", () => {
  const items: PdfTextItem[] = [
    { page: 1, x: 28.5, y: 669.8, width: 55.4, height: 11.2, str: "UOH PROD" },
    { page: 1, x: 258.6, y: 645.0, width: 182.5, height: 11.2, str: "First Semester 2026/2027 Schedule" },
    // LTR Header row (including merged English header chunk test)
    { page: 1, x: 29.2, y: 580.5, width: 15.2, height: 7.5, str: "Title" },
    { page: 1, x: 123.9, y: 580.5, width: 49.2, height: 7.5, str: "Course Details" },
    { page: 1, x: 184.7, y: 580.5, width: 125.5, height: 7.5, str: "Credit Hours   CRN   Meeting Times" },
    // Course 1: MATH 127 010 (3.0) with 2 blocks + glued CRN+date
    { page: 1, x: 29.2, y: 568.5, width: 25.6, height: 7.5, str: "Algebra" },
    { page: 1, x: 123.9, y: 568.5, width: 49.9, height: 7.5, str: "MATH 127 010" },
    { page: 1, x: 184.7, y: 568.5, width: 10.4, height: 7.5, str: "3.0" },
    { page: 1, x: 234.6, y: 568.5, width: 110.8, height: 7.5, str: "10286 08/23/2026 - 01/04/2027" },
    { page: 1, x: 259.8, y: 560.3, width: 38.5, height: 7.5, str: "Wednesday" },
    { page: 1, x: 259.8, y: 552.0, width: 69.8, height: 7.5, str: "10:00 AM - 10:50 AM" },
    { page: 1, x: 259.8, y: 543.8, width: 171.5, height: 7.5, str: "Business Admin-Male, BA - ED College - Male, F-128" },
    { page: 1, x: 259.8, y: 535.5, width: 172.1, height: 7.5, str: "Alharbi, Badr Naif / BADR NAYEF HLAYEL ALHARBY" },
    // Course 2: ENGL 1004 002 (4.0) with multi-day "Sunday, Tuesday" + 2-segment Online location
    { page: 1, x: 29.2, y: 452.3, width: 81.4, height: 7.5, str: "Pre-intermediate English" },
    { page: 1, x: 123.9, y: 452.3, width: 52.0, height: 7.5, str: "ENGL 1004 002" },
    { page: 1, x: 184.7, y: 452.3, width: 10.4, height: 7.5, str: "4.0" },
    { page: 1, x: 234.6, y: 452.3, width: 110.8, height: 7.5, str: "18971 08/23/2026 - 01/04/2027" },
    { page: 1, x: 259.8, y: 444.0, width: 55.2, height: 7.5, str: "Sunday, Tuesday" },
    { page: 1, x: 259.8, y: 435.8, width: 69.5, height: 7.5, str: "03:00 PM - 04:50 PM" },
    { page: 1, x: 259.8, y: 427.5, width: 105.5, height: 7.5, str: "Undeclared, Online - Blackboard" },
    { page: 1, x: 259.8, y: 419.3, width: 203.7, height: 7.5, str: "Abdullah Almayez, Mayez / MAYEZ ABDULLAH ALI ALMAYEZ" },
    // Course 3: ARB 100 13 (2.0) — 2-digit section & NO location line, must still capture instructor
    { page: 1, x: 29.2, y: 218.3, width: 75.5, height: 7.5, str: "Arabic Language Skills" },
    { page: 1, x: 123.9, y: 218.3, width: 39.0, height: 7.5, str: "ARB 100 13" },
    { page: 1, x: 184.7, y: 218.3, width: 10.4, height: 7.5, str: "2.0" },
    { page: 1, x: 234.6, y: 218.3, width: 110.8, height: 7.5, str: "49155 08/23/2026 - 01/04/2027" },
    { page: 1, x: 259.8, y: 210.0, width: 38.5, height: 7.5, str: "Wednesday" },
    { page: 1, x: 259.8, y: 201.8, width: 69.5, height: 7.5, str: "12:00 PM - 01:50 PM" },
    { page: 1, x: 259.8, y: 193.5, width: 280.9, height: 7.5, str: "Elmokhtar, Abdelrahman / ABDELRAHMAN ELMAKKAWI" },
    // Course 4: AINT 115 076 (9.0 synthetic credits so total = 18) with Skia reversed Arabic Presentation Forms
    { page: 1, x: 29.2, y: 168.0, width: 57.7, height: 7.5, str: "Introduction to AI" },
    { page: 1, x: 123.9, y: 168.0, width: 45.5, height: 7.5, str: "AINT 115 076" },
    { page: 1, x: 184.7, y: 168.0, width: 10.4, height: 7.5, str: "9.0" },
    { page: 1, x: 234.6, y: 168.0, width: 110.8, height: 7.5, str: "51028 08/23/2026 - 01/04/2027" },
    { page: 1, x: 259.8, y: 159.8, width: 38.5, height: 7.5, str: "Wednesday" },
    { page: 1, x: 259.8, y: 151.5, width: 69.8, height: 7.5, str: "08:00 AM - 09:50 AM" },
    { page: 1, x: 259.8, y: 143.3, width: 175.9, height: 7.5, str: "Computer Science-Male, Computer Science, BA-F103" },
    { page: 1, x: 259.8, y: 133.5, width: 160.0, height: 7.5, str: "ALKHABRA, SALEH ABDULLAH / ءاﺮﺒﺨﻟا للها ﺪﺒﻋ ﺢﻟﺎﺻ" },
    // English Total Hours summary line + Page 2 visual grid stop marker
    { page: 1, x: 31.5, y: 96.8, width: 190.0, height: 9.0, str: "Total Hours | Registered: 18 | Billing: 18 | CEU: 0" },
    { page: 2, x: 42.0, y: 740.3, width: 349.6, height: 9.0, str: "This is a general view of your term schedule. Download your schedule for a weekly view." },
    { page: 2, x: 123.9, y: 650.0, width: 49.9, height: 7.5, str: "MATH 127 010" },
  ];

  const result = parseUohScheduleItems(items, 2);
  assert.equal(result.source, "PDF_SSB_DETAIL");
  assert.equal(result.metadata.detectedTermLabel, "First Semester 2026/2027");
  assert.equal(result.metadata.reportedTotalCredits, 18);
  assert.equal(result.metadata.computedTotalCredits, 18);
  // Only ARB 100 has no location -> 1 non-blocking ROW_MISSING_LOCATION hint
  assert.equal(result.warnings.length, 1);
  assert.equal(result.warnings[0].code, "ROW_MISSING_LOCATION");
  // 4 courses -> 5 entries because ENGL 1004 splits Sunday + Tuesday
  assert.equal(result.entries.length, 5);

  assert.equal(result.entries[0].courseCode, "MATH 127");
  assert.equal(result.entries[0].section, "010");
  assert.equal(result.entries[0].crn, "10286");
  assert.equal(result.entries[0].campus, "Business Admin-Male");
  assert.equal(result.entries[0].building, "BA - ED College - Male");
  assert.equal(result.entries[0].room, "F-128");
  assert.equal(result.entries[0].isOnline, false);

  assert.equal(result.entries[1].courseCode, "ENGL 1004");
  assert.equal(result.entries[1].dayOfWeek, "SUNDAY");
  assert.equal(result.entries[1].startMinute, 900);
  assert.equal(result.entries[1].endMinute, 1010);
  assert.equal(result.entries[1].campus, "Undeclared");
  assert.equal(result.entries[1].building, "Online - Blackboard");
  assert.equal(result.entries[1].room, null);
  assert.equal(result.entries[1].isOnline, true);

  assert.equal(result.entries[2].courseCode, "ENGL 1004");
  assert.equal(result.entries[2].dayOfWeek, "TUESDAY");
  assert.equal(result.entries[2].crn, "18971");
  assert.equal(result.entries[2].building, "Online - Blackboard");
  assert.equal(result.entries[2].isOnline, true);

  assert.equal(result.entries[3].courseCode, "ARB 100");
  assert.equal(result.entries[3].section, "13");
  assert.equal(result.entries[3].building, null);
  assert.equal(result.entries[3].isOnline, false);
  assert.equal(result.entries[3].needsReview, false);
  assert.deepEqual(result.entries[3].reviewReasons, ["ROW_MISSING_LOCATION"]);
  assert.equal(result.entries[3].instructor, "Elmokhtar, Abdelrahman / ABDELRAHMAN ELMAKKAWI");

  assert.equal(result.entries[4].courseCode, "AINT 115");
  assert.equal(result.entries[4].room, "BA-F103");
  assert.equal(result.entries[4].instructor, "ALKHABRA, SALEH ABDULLAH / صالح عبد الله الخبراء");
});

// 14. Flexible buildScheduleIcs options: alarm toggle, reminderMinutes, includeOnline, includeDetails, deterministic UID & SEQUENCE
test("buildScheduleIcs supports enableAlarm=false, reminderMinutes=30, includeOnline=false, and deterministic entry UID", () => {
  const sampleEntries = [
    {
      id: "entry-inperson-01",
      crn: "42460",
      courseCode: "SHAR 220",
      section: "006",
      courseName: "Hadith Derivation",
      sessionType: "LECTURE",
      dayOfWeek: "WEDNESDAY" as const,
      startMinute: 660,
      endMinute: 770,
      building: "Shariah Male",
      room: "247",
      isOnline: false,
      instructor: "Dr. Abdullah",
      updatedAt: "2026-12-07T08:00:00.000Z",
    },
    {
      id: "entry-online-02",
      crn: "18971",
      courseCode: "ENGL 1004",
      section: "002",
      courseName: "Pre-intermediate English",
      sessionType: "LECTURE",
      dayOfWeek: "SUNDAY" as const,
      startMinute: 900,
      endMinute: 1010,
      building: "Shariah Male",
      room: "230",
      isOnline: true,
      instructor: "Dr. Mayez",
      updatedAt: "2026-12-07T08:00:00.000Z",
    },
  ];

  // a) enableAlarm: false -> valid .ics WITHOUT BEGIN:VALARM
  const noAlarm = buildScheduleIcs({
    termCode: "1448-1",
    termStartDate: "2026-08-23",
    termEndDate: "2026-12-17",
    entries: sampleEntries,
    enableAlarm: false,
    includeOnline: true,
    includeDetails: false,
  });
  assert.ok(noAlarm.includes("BEGIN:VCALENDAR"));
  assert.ok(noAlarm.includes("END:VCALENDAR"));
  assert.ok(!noAlarm.includes("BEGIN:VALARM"));
  assert.ok(!noAlarm.includes("END:VALARM"));
  // includeDetails=false omits DESCRIPTION on VEVENT
  assert.ok(!noAlarm.includes("DESCRIPTION:"));
  // Online class gets [Online] prefix in SUMMARY when included
  assert.ok(noAlarm.includes("SUMMARY:[Online] ENGL 1004 — Pre-intermediate English"));

  // b) enableAlarm: true, reminderMinutes: 30 -> TRIGGER:-PT30M + deterministic UID + SEQUENCE
  const with30m = buildScheduleIcs({
    termCode: "1448-1",
    termStartDate: "2026-08-23",
    termEndDate: "2026-12-17",
    entries: sampleEntries,
    enableAlarm: true,
    reminderMinutes: 30,
    includeOnline: true,
    includeDetails: true,
  });
  assert.ok(with30m.includes("BEGIN:VALARM"));
  assert.ok(with30m.includes("TRIGGER:-PT30M"));
  assert.ok(with30m.includes("UID:uoh-dorm-entry-entry-inperson-01@uoh-dorm.local"));
  assert.ok(with30m.includes("UID:uoh-dorm-entry-entry-online-02@uoh-dorm.local"));
  assert.ok(with30m.includes("SEQUENCE:"));
  assert.ok(with30m.includes("DESCRIPTION:CRN: 42460"));

  // c) includeOnline: false -> excludes entry with isOnline: true
  const inPersonOnly = buildScheduleIcsWithStats({
    termCode: "1448-1",
    termStartDate: "2026-08-23",
    termEndDate: "2026-12-17",
    entries: sampleEntries,
    enableAlarm: true,
    reminderMinutes: 15,
    includeOnline: false,
  });
  assert.equal(inPersonOnly.exportedCount, 1);
  assert.equal(inPersonOnly.excludedOnlineCount, 1);
  assert.ok(inPersonOnly.ics.includes("UID:uoh-dorm-entry-entry-inperson-01@uoh-dorm.local"));
  assert.ok(!inPersonOnly.ics.includes("UID:uoh-dorm-entry-entry-online-02@uoh-dorm.local"));
});

console.log(`\nAll ${passed} tests passed!`);
