import assert from "node:assert/strict";
import { computeUniqueTotalCredits, formatMinuteTo24h } from "../lib/schedule/time";
import { normalizeCourseCode } from "../lib/schedule/validation";
import {
  parseArabic12hRange,
  parseUohScheduleItems,
  type PdfTextItem,
} from "../lib/schedule/pdf-parser";
import { buildScheduleIcs } from "../lib/schedule/ics";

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

console.log(`\nAll ${passed} tests passed!`);
