import assert from "node:assert/strict";
import ExcelJS from "exceljs";
import {
  AFTER_LAST_WAVE_KEY,
  ALT_RETURN_WAVES,
  DEFAULT_BUS_CAPACITIES,
  DEFAULT_RETURN_WAVES,
  aggregateStudentDayEntries,
  estimateBusAllocation,
  getRiyadhDateRange,
  isOnlineScheduleEntry,
  matchesBuildingFilter,
  parseBusCapacitiesCsv,
  parseRiyadhDateToDayOfWeek,
  parseWavesCsv,
  resolveOutboundSlot,
  resolveReturnBucket,
} from "../lib/schedule/analytics-validation";
import { parseTime24hToMinute } from "../lib/schedule/time";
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

console.log(`\nAll ${passed} tests passed!`);
}

void main().catch((err) => {
  console.error(err);
  process.exit(1);
});
