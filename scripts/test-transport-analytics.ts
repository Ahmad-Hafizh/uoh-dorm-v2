import assert from "node:assert/strict";
import ExcelJS from "exceljs";
import {
  AFTER_LAST_WAVE_KEY,
  ALT_RETURN_WAVES,
  DEFAULT_BUS_CAPACITIES,
  DEFAULT_OUTBOUND_CUTOFF_MINUTE,
  DEFAULT_OUTBOUND_TRIPS,
  DEFAULT_RETURN_WAVES,
  aggregateStudentDayEntries,
  applyStudentBusCheckin,
  computeEarlyReleaseSpilloverWave,
  estimateBusAllocation,
  filterEffectiveInPersonEntriesForBus,
  getRiyadhDateRange,
  isOnlineScheduleEntry,
  matchesBuildingFilter,
  parseBusCapacitiesCsv,
  parseRiyadhDateToDayOfWeek,
  parseWavesCsv,
  resolveBuildingZone,
  resolveOutboundSlot,
  resolveOutboundTrip,
  resolveReturnBucket,
} from "../lib/schedule/analytics-validation";
import { parseTime24hToMinute } from "../lib/schedule/time";
import {
  buildAutoSuggestedTrips,
  getDaysWithCustomTrips,
  resolveTripsForDay,
} from "../lib/schedule/transport-auto-suggest";
import {
  buildMultiSheetExcelBuffer,
  sanitizeExcelCell,
  sanitizeExcelValue,
} from "../lib/excel";

let passed = 0;

async function test(name: string, fn: () => void | Promise<void>) {
  try {
    await fn();
    passed++;
    console.log(`  PASS  ${name}`);
  } catch (err) {
    console.error(`  FAIL  ${name}`);
    throw err;
  }
}

async function main() {
console.log("Running transport analytics unit tests...\n");

// 1. Wave bucketing (4-wave default preset, 3-wave preset, AFTER_LAST_WAVE overflow, and EXACT_30M)
await test("Wave bucketing (4 waves 12:00,13:00,14:00,15:00): 11:50->12:00, 12:50->13:00, 13:50->14:00", () => {
  const b1 = resolveReturnBucket(parseTime24hToMinute("11:50"), "WAVE", DEFAULT_RETURN_WAVES);
  assert.equal(b1.label, "12:00");
  assert.equal(b1.minute, 720);

  const b2 = resolveReturnBucket(parseTime24hToMinute("12:50"), "WAVE", DEFAULT_RETURN_WAVES);
  assert.equal(b2.label, "13:00");
  assert.equal(b2.minute, 780);

  const b3 = resolveReturnBucket(parseTime24hToMinute("13:50"), "WAVE", DEFAULT_RETURN_WAVES);
  assert.equal(b3.label, "14:00");
  assert.equal(b3.minute, 840);

  const bExact = resolveReturnBucket(parseTime24hToMinute("15:00"), "WAVE", DEFAULT_RETURN_WAVES);
  assert.equal(bExact.label, "15:00");
  assert.equal(bExact.minute, 900);
});

await test("Wave bucketing (3 waves 12:00,13:00,15:00): 13:50->15:00 and overflow 16:50->AFTER_LAST_WAVE", () => {
  const b3 = resolveReturnBucket(parseTime24hToMinute("13:50"), "WAVE", ALT_RETURN_WAVES);
  assert.equal(b3.label, "15:00");
  assert.equal(b3.minute, 900);

  const overflow = resolveReturnBucket(parseTime24hToMinute("16:50"), "WAVE", DEFAULT_RETURN_WAVES);
  assert.equal(overflow.key, AFTER_LAST_WAVE_KEY);
  assert.equal(overflow.minute, null);
  assert.equal(overflow.label, ">15:00");
});

await test("EXACT_30M return & outbound slot bucketing", () => {
  assert.equal(resolveReturnBucket(parseTime24hToMinute("11:50"), "EXACT_30M", DEFAULT_RETURN_WAVES).label, "12:00");
  assert.equal(resolveReturnBucket(parseTime24hToMinute("12:05"), "EXACT_30M", DEFAULT_RETURN_WAVES).label, "12:30");
  assert.equal(resolveOutboundSlot(parseTime24hToMinute("08:15"), "WAVE").label, "08:15");
  assert.equal(resolveOutboundSlot(parseTime24hToMinute("08:15"), "EXACT_30M").label, "08:00");
});

// 2. Fleet allocation estimator with [55, 45, 30]
await test("estimateBusAllocation([55, 45, 30]) for 0, 40 (OK), 50 (NEAR_FULL), 95 (2 buses), and 140 (OVER_CAPACITY)", () => {
  const fleet = [...DEFAULT_BUS_CAPACITIES];

  const r0 = estimateBusAllocation(0, fleet);
  assert.equal(r0.busesNeeded, 0);
  assert.equal(r0.allocatedCapacity, 0);
  assert.equal(r0.status, "OK");

  const r40 = estimateBusAllocation(40, fleet);
  assert.equal(r40.busesNeeded, 1);
  assert.deepEqual(r40.allocatedBuses, [55]);
  assert.equal(r40.allocatedCapacity, 55);
  assert.equal(r40.remainingSeats, 15);
  assert.equal(r40.status, "OK");

  const r50 = estimateBusAllocation(50, fleet);
  assert.equal(r50.busesNeeded, 1);
  assert.deepEqual(r50.allocatedBuses, [55]);
  assert.equal(r50.loadPercent, 91);
  assert.equal(r50.status, "NEAR_FULL");

  const r95 = estimateBusAllocation(95, fleet);
  assert.equal(r95.busesNeeded, 2);
  assert.deepEqual(r95.allocatedBuses, [55, 45]);
  assert.equal(r95.allocatedCapacity, 100);
  assert.equal(r95.remainingSeats, 5);
  assert.equal(r95.loadPercent, 95);
  assert.equal(r95.status, "NEAR_FULL");

  const r140 = estimateBusAllocation(140, fleet);
  assert.equal(r140.busesNeeded, 3);
  assert.deepEqual(r140.allocatedBuses, [55, 45, 30]);
  assert.equal(r140.allocatedCapacity, 130);
  assert.equal(r140.overflowRiders, 10);
  assert.equal(r140.status, "OVER_CAPACITY");
});

// 3. Long Gap detection (>= 180 minutes) & daily session aggregation
await test("aggregateStudentDayEntries detects Long Gap (>= 180m) accurately and tracks first/last buildings", () => {
  // Gap = 130m (< 180m) -> hasLongGap = false
  const shortGap = aggregateStudentDayEntries([
    { startMinute: 480, endMinute: 590, building: "Shariah Male" }, // 08:00–09:50
    { startMinute: 720, endMinute: 830, building: "Engineering" },  // 12:00–13:50
  ]);
  assert.equal(shortGap.earliestStartMinute, 480);
  assert.equal(shortGap.latestEndMinute, 830);
  assert.equal(shortGap.firstBuilding, "Shariah Male");
  assert.equal(shortGap.lastBuilding, "Engineering");
  assert.equal(shortGap.maxGapMinutes, 130);
  assert.equal(shortGap.gapWindow, "09:50–12:00");
  assert.equal(shortGap.hasLongGap, false);

  // Gap = exactly 180m (10:00–13:00) -> hasLongGap = true
  const exactLongGap = aggregateStudentDayEntries([
    { startMinute: 780, endMinute: 890, building: "Science" },      // 13:00–14:50 (unsorted input)
    { startMinute: 480, endMinute: 600, building: "Shariah Male" }, // 08:00–10:00
  ]);
  assert.equal(exactLongGap.maxGapMinutes, 180);
  assert.equal(exactLongGap.gapWindow, "10:00–13:00");
  assert.equal(exactLongGap.hasLongGap, true);
  assert.equal(exactLongGap.firstBuilding, "Shariah Male");
  assert.equal(exactLongGap.lastBuilding, "Science");

  // Overlapping early sessions do not produce false gaps before a real 190m gap
  const overlapPlusLongGap = aggregateStudentDayEntries([
    { startMinute: 480, endMinute: 600, building: "B1" }, // 08:00–10:00
    { startMinute: 540, endMinute: 620, building: "B2" }, // 09:00–10:20 (overlaps B1)
    { startMinute: 810, endMinute: 900, building: "B3" }, // 13:30–15:00 (gap from 10:20 = 190m)
  ]);
  assert.equal(overlapPlusLongGap.maxGapMinutes, 190);
  assert.equal(overlapPlusLongGap.gapWindow, "10:20–13:30");
  assert.equal(overlapPlusLongGap.hasLongGap, true);
});

// 4. Asia/Riyadh (+03:00) date anchor & range conversion
await test("getRiyadhDateRange converts YYYY-MM-DD into exact Asia/Riyadh (+03:00) bounds and rejects invalid dates", () => {
  const range = getRiyadhDateRange("2026-12-06");
  assert.ok(range !== null);
  assert.equal(range.isoDate, "2026-12-06");
  assert.equal(range.dayOfWeek, "SUNDAY");
  // 2026-12-06T00:00:00.000+03:00 === 2026-12-05T21:00:00.000Z
  assert.equal(range.startUtc.toISOString(), "2026-12-05T21:00:00.000Z");
  // 2026-12-06T23:59:59.999+03:00 === 2026-12-06T20:59:59.999Z
  assert.equal(range.endUtc.toISOString(), "2026-12-06T20:59:59.999Z");
  assert.equal(range.endUtc.getTime() - range.startUtc.getTime(), 24 * 60 * 60 * 1000 - 1);
  // PostgreSQL @db.Date anchor
  assert.equal(range.dateOnlyUtc.toISOString(), "2026-12-06T00:00:00.000Z");

  assert.equal(parseRiyadhDateToDayOfWeek("2026-12-10"), "THURSDAY");
  assert.equal(getRiyadhDateRange("2026-02-31"), null);
  assert.equal(getRiyadhDateRange("not-a-date"), null);
});

// 5. Building filter normalization & Excel formula-injection sanitization
await test("matchesBuildingFilter compares trimmed case-insensitive building names and CSV parsers validate inputs", () => {
  assert.equal(matchesBuildingFilter("  Shariah   Male ", "shariah male"), true);
  assert.equal(matchesBuildingFilter("SHAR-M", "shar-m"), true);
  assert.equal(matchesBuildingFilter("SHAR-M", "Shariah Male"), false);
  assert.equal(matchesBuildingFilter(null, null), true);
  assert.equal(matchesBuildingFilter(null, "SHAR-M"), false);

  assert.deepEqual(parseWavesCsv("15:00, 12:00, 13:00"), [720, 780, 900]);
  assert.deepEqual(parseBusCapacitiesCsv("55, 45, 30"), [55, 45, 30]);
});

await test("sanitizeExcelCell & sanitizeExcelValue preserve finite numbers and neutralize formula strings", () => {
  assert.equal(sanitizeExcelCell("=CMD|' /C calc'!A0"), "'=CMD|' /C calc'!A0");
  assert.equal(sanitizeExcelCell("+SUM(A1:A2)"), "'+SUM(A1:A2)");
  assert.equal(sanitizeExcelCell("-2+3"), "'-2+3");
  assert.equal(sanitizeExcelCell("@SUM(1,2)"), "'@SUM(1,2)");
  assert.equal(sanitizeExcelCell("\tMalicious"), "'\tMalicious");
  assert.equal(sanitizeExcelCell("\rMalicious"), "'\rMalicious");
  assert.equal(sanitizeExcelCell("Shariah Male"), "Shariah Male");

  // Native numeric preservation vs formula-injection sanitization
  assert.strictEqual(sanitizeExcelValue(0), 0);
  assert.strictEqual(sanitizeExcelValue(42), 42);
  assert.strictEqual(sanitizeExcelValue(0.02), 0.02);
  assert.strictEqual(sanitizeExcelValue(Number.NaN), "");
  assert.strictEqual(sanitizeExcelValue("=SUM(A1)"), "'=SUM(A1)");
  assert.strictEqual(sanitizeExcelValue("+966501234567"), "'+966501234567");
  assert.strictEqual(sanitizeExcelValue("202312111"), "202312111");
  assert.strictEqual(sanitizeExcelValue("08:00"), "08:00");
});

await test("buildMultiSheetExcelBuffer writes native numeric cells, 0% numFmt, separator row, borders, RTL, and explicit column widths", async () => {
  const buf = await buildMultiSheetExcelBuffer([
    {
      sheetName: "الملخص والموجات",
      rtl: true,
      columns: [
        { header: "القسم", value: (r) => r.section, minWidth: 20 },
        { header: "الفترة / البند", value: (r) => r.slot, minWidth: 26 },
        { header: "عدد الركاب / القيمة", value: (r) => r.riders, minWidth: 22, numFmt: "#,##0" },
        { header: "نسبة الامتلاء", value: (r) => r.loadPct, minWidth: 13, numFmt: "0%" },
        { header: "الجوال", value: (r) => r.phone, dir: "ltr", minWidth: 16 },
      ],
      rows: [
        { section: "معلومات التقرير", slot: "الطلاب في إجازة معتمدة", riders: 3, loadPct: "", phone: "" },
        { section: "", slot: "", riders: "", loadPct: "", phone: "" },
        { section: "الذهاب", slot: "08:00", riders: 1, loadPct: 0.02, phone: "+966501234567" },
        { section: "موجة العودة", slot: "12:00", riders: 0, loadPct: 0, phone: "=SUM(A1)" },
      ],
    },
  ]);

  const wb = new ExcelJS.Workbook();
  await wb.xlsx.load(Buffer.from(buf) as unknown as ArrayBuffer);
  const ws = wb.worksheets[0];

  assert.equal(ws.views[0]?.rightToLeft, true);

  // Every column 1..5 must have an explicit width >= 12
  for (let colIdx = 1; colIdx <= 5; colIdx++) {
    const w = ws.getColumn(colIdx).width;
    assert.ok(typeof w === "number" && w >= 12, `Column ${colIdx} width expected >= 12, got ${w}`);
  }

  // Row 2 (Metadata): numeric 3 stays native number, blank loadPct stays string ""
  assert.strictEqual(ws.getRow(2).getCell(3).value, 3);
  assert.equal(ws.getRow(2).getCell(3).type, ExcelJS.ValueType.Number);
  assert.ok(ws.getRow(2).getCell(1).border?.bottom?.style === "thin");

  // Row 3 (Visual blank separator): no border applied
  assert.equal(ws.getRow(3).getCell(1).value, "");
  assert.equal(ws.getRow(3).getCell(1).border, undefined);

  // Row 4 (Outbound): numeric 1 and 0.02 with "0%" numFmt; phone "+966..." sanitized as string
  assert.strictEqual(ws.getRow(4).getCell(3).value, 1);
  assert.strictEqual(ws.getRow(4).getCell(4).value, 0.02);
  assert.equal(ws.getRow(4).getCell(4).type, ExcelJS.ValueType.Number);
  assert.equal(ws.getRow(4).getCell(4).numFmt, "0%");
  assert.strictEqual(ws.getRow(4).getCell(5).value, "'+966501234567");
  assert.equal(ws.getRow(4).getCell(5).type, ExcelJS.ValueType.String);

  // Row 5 (Return Wave): numeric 0 stays native number; "=SUM(A1)" sanitized as string
  assert.strictEqual(ws.getRow(5).getCell(3).value, 0);
  assert.equal(ws.getRow(5).getCell(3).type, ExcelJS.ValueType.Number);
  assert.strictEqual(ws.getRow(5).getCell(5).value, "'=SUM(A1)");
  assert.equal(ws.getRow(5).getCell(5).type, ExcelJS.ValueType.String);
});

await test("isOnlineScheduleEntry excludes Online - Blackboard / Arabic remote classes from bus demand", () => {
  assert.equal(
    isOnlineScheduleEntry({ campus: "Undeclared", building: "Online - Blackboard", room: null }),
    true,
  );
  assert.equal(isOnlineScheduleEntry({ building: "عن بعد - بلاك بورد" }), true);
  assert.equal(isOnlineScheduleEntry({ room: "Blackboard" }), true);
  assert.equal(
    isOnlineScheduleEntry({ campus: "Computer Science-Male", building: "Computer Science", room: "F134" }),
    false,
  );
  assert.equal(isOnlineScheduleEntry({ building: "SHAR-M", room: "247" }), false);
  assert.equal(isOnlineScheduleEntry({ campus: null, building: null, room: null }), false);

  // Sunday with only Online ENGL 1004 -> 0 in-person bus entries (student does not need a bus seat)
  const sundayEntries = [
    { startMinute: 900, endMinute: 1010, campus: "Undeclared", building: "Online - Blackboard", room: null },
  ];
  const sundayInPerson = sundayEntries.filter((e) => !isOnlineScheduleEntry(e));
  assert.equal(sundayInPerson.length, 0);

  // Tuesday with in-person CRCL 115 (09:00–11:50) + afternoon Online classes -> latestEnd is 11:50 (12:00 return wave)
  const tuesdayEntries = [
    { startMinute: 540, endMinute: 710, campus: "Computer Science-Male", building: "Computer Science", room: "F134" },
    { startMinute: 780, endMinute: 890, campus: "Undeclared", building: "Online - Blackboard", room: null },
    { startMinute: 900, endMinute: 1010, campus: "Undeclared", building: "Online - Blackboard", room: null },
  ];
  const tuesdayInPerson = tuesdayEntries.filter((e) => !isOnlineScheduleEntry(e));
  assert.equal(tuesdayInPerson.length, 1);
  const tuesdayAgg = aggregateStudentDayEntries(tuesdayInPerson);
  assert.equal(tuesdayAgg.latestEndMinute, 710);
  assert.equal(resolveReturnBucket(tuesdayAgg.latestEndMinute, "WAVE", DEFAULT_RETURN_WAVES).label, "12:00");
});

// 6. Layer 1: explicit ScheduleEntry.isOnline = true preserves building while excluding from bus demand
await test("Layer 1: entry.isOnline = true with building = 'Shariah Male' is excluded from bus while building stays intact", () => {
  const entry = {
    id: "e-shar-240",
    dayOfWeek: "TUESDAY" as const,
    startMinute: 480,
    endMinute: 650,
    campus: "Shariah - Male",
    building: "Shariah Male",
    room: "230",
    isOnline: true,
  };

  assert.equal(isOnlineScheduleEntry(entry), true);
  assert.equal(entry.building, "Shariah Male");
  assert.equal(entry.room, "230");

  const filtered = filterEffectiveInPersonEntriesForBus({
    entries: [entry],
    dayOfWeek: "TUESDAY",
    mode: "WEEKLY",
  });
  assert.equal(filtered.entries.length, 0);
  assert.equal(filtered.excludedOnlineCount, 1);
});

// 7. Layer 2: DATE mode with ScheduleEntryException (CANCELLED & ONLINE) shifts outbound/return bus times
await test("Layer 2: DATE mode with CANCELLED & ONLINE ScheduleEntryException shifts student departure/return times", () => {
  const tuesdayClasses = [
    {
      id: "shar-240",
      dayOfWeek: "TUESDAY" as const,
      startMinute: 480, // 08:00
      endMinute: 650,   // 10:50
      building: "Shariah Male",
      isOnline: false,
    },
    {
      id: "shar-201",
      dayOfWeek: "TUESDAY" as const,
      startMinute: 660, // 11:00
      endMinute: 770,   // 12:50
      building: "Shariah Male",
      isOnline: false,
    },
    {
      id: "shar-305",
      dayOfWeek: "TUESDAY" as const,
      startMinute: 840, // 14:00
      endMinute: 890,   // 14:50
      building: "Shariah Male",
      isOnline: false,
    },
  ];

  // Baseline without exceptions: 08:00 -> 14:50 (15:00 return wave)
  const baseline = filterEffectiveInPersonEntriesForBus({
    entries: tuesdayClasses,
    dayOfWeek: "TUESDAY",
    mode: "DATE",
  });
  const baseAgg = aggregateStudentDayEntries(baseline.entries);
  assert.equal(baseAgg.earliestStartMinute, 480);
  assert.equal(baseAgg.latestEndMinute, 890);

  // SHAR 240 cancelled (08:00–10:50) + SHAR 305 moved ONLINE (14:00–14:50)
  // => student departs at 11:00 (SHAR 201) and returns after 12:50 (13:00 wave)
  const exceptionsMap = new Map([
    ["shar-240", { entryId: "shar-240", type: "CANCELLED" as const }],
    ["shar-305", { entryId: "shar-305", type: "ONLINE" as const }],
  ]);

  const withExceptions = filterEffectiveInPersonEntriesForBus({
    entries: tuesdayClasses,
    dayOfWeek: "TUESDAY",
    mode: "DATE",
    entryExceptionsByEntryId: exceptionsMap,
  });

  assert.equal(withExceptions.entries.length, 1);
  assert.equal(withExceptions.entries[0].id, "shar-201");
  assert.equal(withExceptions.cancelledExceptionCount, 1);
  assert.equal(withExceptions.onlineExceptionCount, 1);

  const shiftedAgg = aggregateStudentDayEntries(withExceptions.entries);
  assert.equal(shiftedAgg.earliestStartMinute, 660); // 11:00
  assert.equal(shiftedAgg.latestEndMinute, 770);     // 12:50
  assert.equal(
    resolveReturnBucket(shiftedAgg.latestEndMinute, "WAVE", DEFAULT_RETURN_WAVES).label,
    "13:00",
  );
});

// 8. Layer 3: DATE mode with CampusDayOverride (whole campus -> 0 buses; per-building -> excludes only that building)
await test("Layer 3: DATE mode CampusDayOverride drops whole-campus demand to 0 buses and scopes per-building overrides accurately", () => {
  const entries = [
    {
      id: "e-shariah",
      dayOfWeek: "WEDNESDAY" as const,
      startMinute: 480,
      endMinute: 590,
      building: "Shariah Male",
      isOnline: false,
    },
    {
      id: "e-eng",
      dayOfWeek: "WEDNESDAY" as const,
      startMinute: 600,
      endMinute: 710,
      building: "Engineering Male",
      isOnline: false,
    },
  ];

  // Whole-campus Ta'liq Dirosah (building: null) -> 0 riders, 0 buses
  const wholeCampus = filterEffectiveInPersonEntriesForBus({
    entries,
    dayOfWeek: "WEDNESDAY",
    mode: "DATE",
    campusOverrides: [{ type: "SUSPENDED", building: null }],
  });
  assert.equal(wholeCampus.entries.length, 0);
  assert.equal(wholeCampus.overriddenByCampusCount, 2);
  assert.equal(estimateBusAllocation(wholeCampus.entries.length, DEFAULT_BUS_CAPACITIES).busesNeeded, 0);

  // Per-building override ("  shariah   male ") -> excludes Shariah Male, keeps Engineering Male
  const perBuilding = filterEffectiveInPersonEntriesForBus({
    entries,
    dayOfWeek: "WEDNESDAY",
    mode: "DATE",
    campusOverrides: [{ type: "ONLINE_ONLY", building: "  shariah   male " }],
  });
  assert.equal(perBuilding.entries.length, 1);
  assert.equal(perBuilding.entries[0].id, "e-eng");
  assert.equal(perBuilding.overriddenByCampusCount, 1);
});

// 9. WEEKLY mode purity: unaffected by ScheduleEntryException or CampusDayOverride
await test("WEEKLY mode remains pure and ignores single-date exceptions and campus day overrides", () => {
  const entries = [
    {
      id: "e-1",
      dayOfWeek: "TUESDAY" as const,
      startMinute: 480,
      endMinute: 650,
      building: "Shariah Male",
      isOnline: false,
    },
    {
      id: "e-2",
      dayOfWeek: "TUESDAY" as const,
      startMinute: 660,
      endMinute: 770,
      building: "Shariah Male",
      isOnline: false,
    },
    {
      id: "e-3-online",
      dayOfWeek: "TUESDAY" as const,
      startMinute: 780,
      endMinute: 890,
      building: "Shariah Male",
      isOnline: true,
    },
  ];

  const weekly = filterEffectiveInPersonEntriesForBus({
    entries,
    dayOfWeek: "TUESDAY",
    mode: "WEEKLY",
    campusOverrides: [{ type: "SUSPENDED", building: null }],
    entryExceptionsByEntryId: new Map([
      ["e-1", { entryId: "e-1", type: "CANCELLED" as const }],
      ["e-2", { entryId: "e-2", type: "ONLINE" as const }],
    ]),
  });

  // Only Layer 1 (e-3-online) is excluded in WEEKLY mode; e-1 and e-2 stay intact
  assert.equal(weekly.entries.length, 2);
  assert.deepEqual(
    weekly.entries.map((e) => e.id),
    ["e-1", "e-2"],
  );
  assert.equal(weekly.overriddenByCampusCount, 0);
  assert.equal(weekly.excludedExceptionCount, 0);
  assert.equal(weekly.excludedOnlineCount, 1);
});

// 10. Fixed 2-trip Outbound bucketing (07:20 & 09:20 with 10:00 cutoff)
await test("resolveOutboundTrip maps 08:00 & 09:00 -> 07:20, and 10:00, 11:00, 13:00 -> 09:20", () => {
  const cases: Array<[string, string]> = [
    ["08:00", "07:20"],
    ["09:00", "07:20"],
    ["10:00", "09:20"],
    ["11:00", "09:20"],
    ["13:00", "09:20"],
  ];

  for (const [startTime, expectedTrip] of cases) {
    const res = resolveOutboundTrip(
      parseTime24hToMinute(startTime),
      DEFAULT_OUTBOUND_TRIPS,
      DEFAULT_OUTBOUND_CUTOFF_MINUTE,
      "WAVE",
    );
    assert.equal(res.label, expectedTrip, `Expected ${startTime} -> ${expectedTrip}, got ${res.label}`);
  }
});

// 11. resolveBuildingZone maps Shariah aliases to SHARIAH_ADAB and all other physical buildings to MADINAH_JAMIYYAH fallback
await test("resolveBuildingZone maps Shariah Male / SHAR-M -> SHARIAH_ADAB and Computer Science / BA - ED College - Male -> MADINAH_JAMIYYAH fallback", () => {
  const zones = [
    {
      id: "zone-shariah",
      code: "SHARIAH_ADAB",
      nameEn: "Shariah, Arts & Language Institute",
      nameAr: "الشريعة والآداب ومعهد اللغة",
      buildingAliases: [
        "SHAR-M",
        "Shariah Male",
        "Shariah - Male",
        "Shariah",
        "Arts",
        "Adab",
        "Language Institute",
        "الشريعة",
        "الآداب",
        "معهد اللغة",
      ],
      isDefaultFallback: false,
      sortOrder: 1,
    },
    {
      id: "zone-madinah",
      code: "MADINAH_JAMIYYAH",
      nameEn: "Madinah Jami'iyyah (Main Campus)",
      nameAr: "المدينة الجامعية",
      buildingAliases: [],
      isDefaultFallback: true,
      sortOrder: 2,
    },
  ];

  assert.equal(resolveBuildingZone("Shariah Male", null, zones)?.code, "SHARIAH_ADAB");
  assert.equal(resolveBuildingZone("SHAR-M", null, zones)?.code, "SHARIAH_ADAB");
  assert.equal(resolveBuildingZone(null, "Shariah - Male", zones)?.code, "SHARIAH_ADAB");
  assert.equal(resolveBuildingZone("Computer Science", "Computer Science-Male", zones)?.code, "MADINAH_JAMIYYAH");
  assert.equal(resolveBuildingZone("BA - ED College - Male", "Business Admin-Male", zones)?.code, "MADINAH_JAMIYYAH");
  assert.equal(resolveBuildingZone("Online - Blackboard", "Undeclared", zones), null);
});

// 12. Passive Early-Release Spillover (3h class 10:00–12:50 triggers spillover into 12:00; 2h class 11:00–12:50 does not)
await test("computeEarlyReleaseSpilloverWave flags 3h class (10:00–12:50 -> 13:00) onto 12:00 wave, not 2h class (11:00–12:50)", () => {
  const returnWaves = [720, 780, 900]; // 12:00, 13:00, 15:00

  // 3-hour class: 10:00–12:50 (170m >= 150m), mapped to 13:00 (780), starts 10:00 < 12:00 -> spillover to 12:00 (720)
  const threeHourAgg = aggregateStudentDayEntries([
    { startMinute: 600, endMinute: 770, building: "Shariah Male", campus: "Shariah - Male" },
  ]);
  const threeHourWave = resolveReturnBucket(threeHourAgg.latestEndMinute, "WAVE", returnWaves);
  assert.equal(threeHourWave.label, "13:00");
  const spillover3h = computeEarlyReleaseSpilloverWave({
    lastEntryStartMinute: threeHourAgg.lastEntryStartMinute,
    lastEntryEndMinute: threeHourAgg.lastEntryEndMinute,
    mappedReturnWaveMinute: threeHourWave.minute,
    returnWaves,
    earlyReleaseMinDuration: 150,
  });
  assert.equal(spillover3h, 720);

  // 2-hour class: 11:00–12:50 (110m < 150m) -> no spillover
  const twoHourAgg = aggregateStudentDayEntries([
    { startMinute: 660, endMinute: 770, building: "Computer Science", campus: "Computer Science-Male" },
  ]);
  const twoHourWave = resolveReturnBucket(twoHourAgg.latestEndMinute, "WAVE", returnWaves);
  assert.equal(twoHourWave.label, "13:00");
  const spillover2h = computeEarlyReleaseSpilloverWave({
    lastEntryStartMinute: twoHourAgg.lastEntryStartMinute,
    lastEntryEndMinute: twoHourAgg.lastEntryEndMinute,
    mappedReturnWaveMinute: twoHourWave.minute,
    returnWaves,
    earlyReleaseMinDuration: 150,
  });
  assert.equal(spillover2h, null);
});

// 13. Active StudentBusCheckin in DATE mode (NOT_RIDING & EARLY_RETURN) vs untouched WEEKLY mode
await test("applyStudentBusCheckin applies NOT_RIDING and EARLY_RETURN in DATE mode while leaving WEEKLY mode unaffected", () => {
  const returnWaves = [720, 780, 900]; // 12:00, 13:00, 15:00
  const defaultBucket = resolveReturnBucket(parseTime24hToMinute("12:50"), "WAVE", returnWaves);
  assert.equal(defaultBucket.label, "13:00");

  // DATE mode + NOT_RIDING -> optedOut = true (excluded from Outbound & Return)
  const dateNotRiding = applyStudentBusCheckin({
    mode: "DATE",
    checkin: { status: "NOT_RIDING", returnWaveMinute: null, reason: "Driving with friend" },
    defaultReturnBucket: defaultBucket,
    bucketMode: "WAVE",
    waves: returnWaves,
  });
  assert.equal(dateNotRiding.optedOut, true);
  assert.equal(dateNotRiding.isEarlyReturnCheckin, false);

  // DATE mode + EARLY_RETURN (12:00) -> stays on Outbound, moves Return to 12:00
  const dateEarlyReturn = applyStudentBusCheckin({
    mode: "DATE",
    checkin: { status: "EARLY_RETURN", returnWaveMinute: 720, reason: "Finished early" },
    defaultReturnBucket: defaultBucket,
    bucketMode: "WAVE",
    waves: returnWaves,
  });
  assert.equal(dateEarlyReturn.optedOut, false);
  assert.equal(dateEarlyReturn.isEarlyReturnCheckin, true);
  assert.equal(dateEarlyReturn.effectiveReturnBucket.minute, 720);
  assert.equal(dateEarlyReturn.effectiveReturnBucket.label, "12:00");

  // WEEKLY mode ignores both NOT_RIDING and EARLY_RETURN
  const weeklyNotRiding = applyStudentBusCheckin({
    mode: "WEEKLY",
    checkin: { status: "NOT_RIDING", returnWaveMinute: null },
    defaultReturnBucket: defaultBucket,
    bucketMode: "WAVE",
    waves: returnWaves,
  });
  assert.equal(weeklyNotRiding.optedOut, false);
  assert.equal(weeklyNotRiding.effectiveReturnBucket.label, "13:00");

  const weeklyEarlyReturn = applyStudentBusCheckin({
    mode: "WEEKLY",
    checkin: { status: "EARLY_RETURN", returnWaveMinute: 720 },
    defaultReturnBucket: defaultBucket,
    bucketMode: "WAVE",
    waves: returnWaves,
  });
  assert.equal(weeklyEarlyReturn.isEarlyReturnCheckin, false);
  assert.equal(weeklyEarlyReturn.effectiveReturnBucket.label, "13:00");
});

// 14. Day-scoped route resolver: fallback to Default vs per-direction override
await test("resolveTripsForDay falls back to Default and overrides only the targeted day & direction", () => {
  const trips = [
    { id: "def-out-1", direction: "OUTBOUND" as const, dayOfWeek: null, departureMinute: 440, isActive: true },
    { id: "def-out-2", direction: "OUTBOUND" as const, dayOfWeek: null, departureMinute: 560, isActive: true },
    { id: "def-ret-1", direction: "RETURN" as const, dayOfWeek: null, departureMinute: 720, isActive: true },
    { id: "def-ret-2", direction: "RETURN" as const, dayOfWeek: null, departureMinute: 780, isActive: true },
    { id: "def-ret-3", direction: "RETURN" as const, dayOfWeek: null, departureMinute: 900, isActive: true },
    // Custom override ONLY for TUESDAY RETURN (2 waves: 12:00 & 15:00)
    { id: "tue-ret-1", direction: "RETURN" as const, dayOfWeek: "TUESDAY" as const, departureMinute: 720, isActive: true },
    { id: "tue-ret-2", direction: "RETURN" as const, dayOfWeek: "TUESDAY" as const, departureMinute: 900, isActive: true },
  ];

  // Sunday Return -> inherits Default (3 trips)
  const sunRet = resolveTripsForDay(trips, "SUNDAY", "RETURN");
  assert.equal(sunRet.isDayOverride, false);
  assert.deepEqual(
    sunRet.trips.map((t) => t.id),
    ["def-ret-1", "def-ret-2", "def-ret-3"],
  );

  // Tuesday Return -> uses custom Tuesday override (2 trips)
  const tueRet = resolveTripsForDay(trips, "TUESDAY", "RETURN");
  assert.equal(tueRet.isDayOverride, true);
  assert.deepEqual(
    tueRet.trips.map((t) => t.id),
    ["tue-ret-1", "tue-ret-2"],
  );

  // Tuesday Outbound -> unaffected, stays on Default
  const tueOut = resolveTripsForDay(trips, "TUESDAY", "OUTBOUND");
  assert.equal(tueOut.isDayOverride, false);
  assert.deepEqual(
    tueOut.trips.map((t) => t.id),
    ["def-out-1", "def-out-2"],
  );

  // Custom days indicator reports only TUESDAY
  assert.deepEqual(getDaysWithCustomTrips(trips), ["TUESDAY"]);
  assert.deepEqual(getDaysWithCustomTrips(trips, "OUTBOUND"), []);
  assert.deepEqual(getDaysWithCustomTrips(trips, "RETURN"), ["TUESDAY"]);
});

// 15. Deterministic Auto-Suggest Engine: busy 2-zone dedicated, quiet 2-zone combined, over-capacity, & zero-demand
await test("buildAutoSuggestedTrips allocates dedicated per-zone, combines quiet multi-zone, and flags over-capacity with unique busIds", () => {
  const buses = [
    { id: "bus-1", name: "Bus 1", capacity: 55, isActive: true, sortOrder: 1 },
    { id: "bus-2", name: "Bus 2", capacity: 45, isActive: true, sortOrder: 2 },
    { id: "bus-3", name: "Bus 3", capacity: 30, isActive: true, sortOrder: 3 },
  ];
  const zones = [
    { id: "zone-shariah", code: "SHARIAH_ADAB", nameEn: "Shariah", nameAr: "الشريعة", isDefaultFallback: false, sortOrder: 1 },
    { id: "zone-madinah", code: "MADINAH_JAMIYYAH", nameEn: "Madinah", nameAr: "المدينة الجامعية", isDefaultFallback: true, sortOrder: 2 },
  ];

  const suggestions = buildAutoSuggestedTrips({
    direction: "RETURN",
    buses,
    zones,
    buckets: [
      // Busy 2-zone: 44 Madinah + 22 Shariah at 12:00 -> Bus 1 (55) Madinah + Bus 3 (30) Shariah
      {
        minute: 720,
        riderCount: 66,
        potentialEarlyReleaseCount: 4,
        zoneBreakdown: [
          { zoneId: "zone-madinah", zoneCode: "MADINAH_JAMIYYAH", nameEn: "Madinah", nameAr: "المدينة الجامعية", riderCount: 44 },
          { zoneId: "zone-shariah", zoneCode: "SHARIAH_ADAB", nameEn: "Shariah", nameAr: "الشريعة", riderCount: 22 },
        ],
      },
      // Over capacity: 150 riders at 13:00 (fleet max = 130)
      {
        minute: 780,
        riderCount: 150,
        zoneBreakdown: [
          { zoneId: "zone-madinah", zoneCode: "MADINAH_JAMIYYAH", nameEn: "Madinah", nameAr: "المدينة الجامعية", riderCount: 100 },
          { zoneId: "zone-shariah", zoneCode: "SHARIAH_ADAB", nameEn: "Shariah", nameAr: "الشريعة", riderCount: 50 },
        ],
      },
      // Zero demand at 14:00
      {
        minute: 840,
        riderCount: 0,
        zoneBreakdown: [],
      },
      // Quiet 2-zone: 12 Madinah + 10 Shariah = 22 at 15:00 -> Bus 3 (30) All Zones (zoneId: null)
      {
        minute: 900,
        riderCount: 22,
        zoneBreakdown: [
          { zoneId: "zone-madinah", zoneCode: "MADINAH_JAMIYYAH", nameEn: "Madinah", nameAr: "المدينة الجامعية", riderCount: 12 },
          { zoneId: "zone-shariah", zoneCode: "SHARIAH_ADAB", nameEn: "Shariah", nameAr: "الشريعة", riderCount: 10 },
        ],
      },
    ],
  });

  assert.equal(suggestions.length, 4);

  // 12:00 Busy 2-zone -> dedicated per zone
  const w1200 = suggestions[0];
  assert.equal(w1200.departureTime, "12:00");
  assert.equal(w1200.rationaleCode, "DEDICATED_BY_ZONE");
  assert.equal(w1200.overCapacity, false);
  assert.equal(w1200.unassignedRiders, 0);
  assert.equal(w1200.assignments.length, 2);
  assert.equal(new Set(w1200.assignments.map((a) => a.busId)).size, 2);
  const madinahAssign = w1200.assignments.find((a) => a.zoneId === "zone-madinah");
  const shariahAssign = w1200.assignments.find((a) => a.zoneId === "zone-shariah");
  assert.equal(madinahAssign?.busId, "bus-1");
  assert.equal(shariahAssign?.busId, "bus-3");

  // 13:00 Over capacity -> all 3 unique buses used, unassignedRiders = 20
  const w1300 = suggestions[1];
  assert.equal(w1300.departureTime, "13:00");
  assert.equal(w1300.rationaleCode, "OVER_CAPACITY");
  assert.equal(w1300.overCapacity, true);
  assert.equal(w1300.unassignedRiders, 20);
  assert.equal(w1300.assignments.length, 3);
  assert.equal(new Set(w1300.assignments.map((a) => a.busId)).size, 3);

  // 14:00 Zero demand
  const w1400 = suggestions[2];
  assert.equal(w1400.rationaleCode, "NO_DEMAND");
  assert.equal(w1400.assignments.length, 0);

  // 15:00 Quiet 2-zone -> single Bus 3 (30) serving All Zones Combined (zoneId: null)
  const w1500 = suggestions[3];
  assert.equal(w1500.departureTime, "15:00");
  assert.equal(w1500.rationaleCode, "COMBINED_EFFICIENT");
  assert.equal(w1500.overCapacity, false);
  assert.equal(w1500.assignments.length, 1);
  assert.equal(w1500.assignments[0].busId, "bus-3");
  assert.equal(w1500.assignments[0].zoneId, null);
});

console.log(`\nAll ${passed} tests passed!`);
}

void main().catch((err) => {
  console.error(err);
  process.exit(1);
});
