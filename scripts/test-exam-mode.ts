import assert from "node:assert/strict";
import { buildExamsIcsWithStats } from "../lib/schedule/ics";
import {
  formatCourseCodeDisplay,
  getDatesWithCustomExamTrips,
  normalizeCourseCode,
  resolveExamTripsForDate,
} from "../lib/schedule/exam-validation";
import {
  computeExamDateDemandPure,
  resolveStudentExamsPure,
  type ExamMasterLike,
  type ExamStudentInput,
} from "../lib/schedule/exam-engine";
import {
  buildExamMasterTemplateWorkbook,
  classifyExamImportPreview,
  parseExamMasterUpload,
} from "../lib/server/exam-import";
import { resolveStudentBoardVisibility } from "../lib/schedule/transport-config-validation";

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

const TEST_ZONES = [
  {
    id: "zone-shariah",
    code: "SHARIAH_ADAB",
    nameEn: "Shariah, Arts & Language Institute",
    nameAr: "الشريعة والآداب ومعهد اللغة",
    buildingAliases: ["Shariah", "SHAR-M", "Arts", "الشريعة"],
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
] as const;

async function main() {
  console.log("Running Final Exam Mode (Tahap 5A) unit tests...\n");

  // 1. normalizeCourseCode & formatCourseCodeDisplay
  await test("normalizeCourseCode normalizes 'SHAR 203', 'shar-203', 'SHAR203' identically to 'SHAR203'", () => {
    assert.equal(normalizeCourseCode("SHAR 203"), "SHAR203");
    assert.equal(normalizeCourseCode("shar-203"), "SHAR203");
    assert.equal(normalizeCourseCode("SHAR203"), "SHAR203");
    assert.equal(normalizeCourseCode("  shar_203  "), "SHAR203");
    assert.equal(formatCourseCodeDisplay("shar203"), "SHAR 203");
    assert.equal(formatCourseCodeDisplay("law-245"), "LAW 245");
  });

  // 2. Hybrid resolution + real-world Ta'arudh conflict detection (LAW 245 + SHAR 203)
  await test("resolveStudentExamsPure detects LAW 245 + SHAR 203 Ta'arudh conflict and resolves to 0 conflicts after USE_TAARUDH_MASTER", () => {
    const masterEntries: ExamMasterLike[] = [
      {
        id: "m-law245-reg",
        normalizedCourseCode: "LAW245",
        courseCode: "LAW 245",
        courseNameEn: "Principles of Commercial Law",
        courseNameAr: "مبادئ القانون التجاري",
        faculty: "Shariah & Law",
        slotType: "REGULAR",
        examDate: "2027-01-04",
        startMinute: 780, // 13:00
        endMinute: 900, // 15:00
        isOnline: false,
        building: "Shariah Male",
        room: "247",
        zoneId: "zone-shariah",
        notes: null,
      },
      {
        id: "m-shar203-reg",
        normalizedCourseCode: "SHAR203",
        courseCode: "SHAR 203",
        courseNameEn: "Fiqh of Worship (3)",
        courseNameAr: "فقه العبادات (3)",
        faculty: "Shariah & Law",
        slotType: "REGULAR",
        examDate: "2027-01-04",
        startMinute: 780, // 13:00 (CONFLICTS with LAW 245!)
        endMinute: 900, // 15:00
        isOnline: false,
        building: "Shariah Male",
        room: "146",
        zoneId: "zone-shariah",
        notes: null,
      },
      {
        id: "m-shar203-taarudh",
        normalizedCourseCode: "SHAR203",
        courseCode: "SHAR 203",
        courseNameEn: "Fiqh of Worship (3)",
        courseNameAr: "فقه العبادات (3)",
        faculty: "Shariah & Law",
        slotType: "TAARUDH",
        examDate: "2026-12-16",
        startMinute: 600, // 10:00
        endMinute: 720, // 12:00
        isOnline: false,
        building: "Shariah Male",
        room: "110",
        zoneId: "zone-shariah",
        notes: "Ta'arudh Week",
      },
    ];

    const scheduleEntries = [
      { courseCode: "LAW-245", courseName: "Commercial Law", building: "Shariah Male", campus: "Shariah", isOnline: false },
      { courseCode: "shar 203", courseName: "Fiqh of Worship (3)", building: "Shariah Male", campus: "Shariah", isOnline: false },
      { courseCode: "SHAR 203", courseName: "Fiqh of Worship (3)", building: "Shariah Male", campus: "Shariah", isOnline: false }, // duplicate session
      { courseCode: "ARB 100", courseName: "Arabic Skills", building: null, campus: null, isOnline: false }, // unscheduled in master
    ];

    // Before override: LAW 245 & SHAR 203 collide on 2027-01-04 13:00-15:00
    const before = resolveStudentExamsPure({
      scheduleEntries,
      masterEntries,
      overrides: [],
      zones: TEST_ZONES,
    });

    assert.equal(before.stats.totalCourses, 3); // deduplicated SHAR 203
    assert.equal(before.stats.unscheduledCount, 1); // ARB 100
    assert.equal(before.stats.conflictCount, 2);

    const lawBefore = before.exams.find((e) => e.normalizedCourseCode === "LAW245")!;
    const sharBefore = before.exams.find((e) => e.normalizedCourseCode === "SHAR203")!;
    assert.equal(lawBefore.hasConflict, true);
    assert.deepEqual(lawBefore.conflictingCourseCodes, ["SHAR 203"]);
    assert.equal(sharBefore.hasConflict, true);
    assert.deepEqual(sharBefore.conflictingCourseCodes, ["LAW 245"]);
    assert.ok(sharBefore.taarudhOption);
    assert.equal(sharBefore.taarudhOption!.examDate, "2026-12-16");
    assert.equal(sharBefore.taarudhOption!.startTime, "10:00");

    // After override: student picks USE_TAARUDH_MASTER for SHAR 203 + NO_EXAM for ARB 100
    const after = resolveStudentExamsPure({
      scheduleEntries,
      masterEntries,
      overrides: [
        {
          id: "ov-1",
          normalizedCourseCode: "SHAR203",
          courseCode: "SHAR 203",
          courseName: "Fiqh of Worship (3)",
          mode: "USE_TAARUDH_MASTER",
          masterEntryId: "m-shar203-taarudh",
          examDate: null,
          startMinute: null,
          endMinute: null,
          isOnline: false,
          building: null,
          room: null,
          notes: null,
        },
        {
          id: "ov-2",
          normalizedCourseCode: "ARB100",
          courseCode: "ARB 100",
          courseName: "Arabic Skills",
          mode: "NO_EXAM",
          masterEntryId: null,
          examDate: null,
          startMinute: null,
          endMinute: null,
          isOnline: false,
          building: null,
          room: null,
          notes: "Project evaluation only",
        },
      ],
      zones: TEST_ZONES,
    });

    assert.equal(after.stats.conflictCount, 0);
    assert.equal(after.stats.taarudhUsedCount, 1);
    assert.equal(after.stats.noExamCount, 1);
    assert.equal(after.stats.unscheduledCount, 0);

    const sharAfter = after.exams.find((e) => e.normalizedCourseCode === "SHAR203")!;
    assert.equal(sharAfter.source, "USE_TAARUDH_MASTER");
    assert.equal(sharAfter.slotType, "TAARUDH");
    assert.equal(sharAfter.examDate, "2026-12-16");
    assert.equal(sharAfter.hasConflict, false);
  });

  // 3. 4-Slot Exam Bus Demand Rules (S1 only, S2 only, S1+S2 staying on campus, Online = 0 seats)
  await test("computeExamDateDemandPure enforces 4-slot rules: S1 only, S2 only, S1+S2 stay (08:00 & 15:00 only), and Online = 0 seats", () => {
    const targetDate = "2027-01-04";

    const masterForDay: ExamMasterLike[] = [
      {
        id: "m-s1",
        normalizedCourseCode: "SHAR101",
        courseCode: "SHAR 101",
        courseNameEn: "Holy Quran",
        courseNameAr: "القرآن الكريم",
        faculty: "Shariah",
        slotType: "REGULAR",
        examDate: targetDate,
        startMinute: 540, // 09:00 (Session 1)
        endMinute: 660, // 11:00
        isOnline: false,
        building: "Shariah Male",
        room: "110",
        zoneId: "zone-shariah",
        notes: null,
      },
      {
        id: "m-s2",
        normalizedCourseCode: "MATH127",
        courseCode: "MATH 127",
        courseNameEn: "Algebra",
        courseNameAr: "الجبر",
        faculty: "Science",
        slotType: "REGULAR",
        examDate: targetDate,
        startMinute: 780, // 13:00 (Session 2)
        endMinute: 900, // 15:00
        isOnline: false,
        building: "Computer Science",
        room: "F128",
        zoneId: null, // auto-resolves to MADINAH_JAMIYYAH fallback
        notes: null,
      },
      {
        id: "m-online",
        normalizedCourseCode: "IC111",
        courseCode: "IC 111",
        courseNameEn: "Islamic Culture",
        courseNameAr: "الثقافة الإسلامية",
        faculty: "General Preparation",
        slotType: "REGULAR",
        examDate: targetDate,
        startMinute: 540, // 09:00
        endMinute: 660, // 11:00
        isOnline: true,
        building: "عن بعد - Blackboard",
        room: null,
        zoneId: null,
        notes: null,
      },
    ];

    const makeStudent = (
      id: string,
      codes: string[],
      extra: Partial<ExamStudentInput> = {},
    ): ExamStudentInput => {
      const res = resolveStudentExamsPure({
        scheduleEntries: codes.map((c) => ({
          courseCode: c,
          courseName: c,
          building: null,
          campus: null,
        })),
        masterEntries: masterForDay,
        overrides: [],
        zones: TEST_ZONES,
      });
      return {
        studentId: id,
        universityId: `2024${id}`,
        name: `Student ${id}`,
        arabicName: null,
        roomNumber: "101",
        residenceStatus: "INSIDE_SAKAN",
        phone: null,
        needsTransport: true,
        hasSubmittedSchedule: true,
        resolvedExams: res.exams,
        ...extra,
      };
    };

    // A) Session 1 only -> 08:00 & 11:00
    const s1Only = computeExamDateDemandPure({
      date: targetDate,
      students: [makeStudent("A", ["SHAR 101"])],
      zones: TEST_ZONES,
      busCapacities: [55, 45, 30],
    });
    assert.equal(s1Only.outboundBuckets[0].riderCount, 1); // 08:00
    assert.equal(s1Only.outboundBuckets[1].riderCount, 0); // 11:40
    assert.equal(s1Only.returnBuckets[0].riderCount, 1); // 11:00
    assert.equal(s1Only.returnBuckets[1].riderCount, 0); // 15:00
    assert.equal(s1Only.summary.twoExamsStayCount, 0);

    // B) Session 2 only -> 11:40 & 15:00
    const s2Only = computeExamDateDemandPure({
      date: targetDate,
      students: [makeStudent("B", ["MATH 127"])],
      zones: TEST_ZONES,
      busCapacities: [55, 45, 30],
    });
    assert.equal(s2Only.outboundBuckets[0].riderCount, 0); // 08:00
    assert.equal(s2Only.outboundBuckets[1].riderCount, 1); // 11:40
    assert.equal(s2Only.returnBuckets[0].riderCount, 0); // 11:00
    assert.equal(s2Only.returnBuckets[1].riderCount, 1); // 15:00

    // C) Both Session 1 & Session 2 in-person -> 08:00 (Shariah) & 15:00 (Madinah) ONLY; 11:00=0, 11:40=0!
    const bothStay = computeExamDateDemandPure({
      date: targetDate,
      students: [makeStudent("C", ["SHAR 101", "MATH 127"])],
      zones: TEST_ZONES,
      busCapacities: [55, 45, 30],
    });
    assert.equal(bothStay.outboundBuckets[0].riderCount, 1); // 08:00
    assert.equal(bothStay.outboundBuckets[0].zoneBreakdown[0].zoneCode, "SHARIAH_ADAB");
    assert.equal(bothStay.outboundBuckets[1].riderCount, 0); // 11:40 MUST BE 0
    assert.equal(bothStay.returnBuckets[0].riderCount, 0); // 11:00 MUST BE 0
    assert.equal(bothStay.returnBuckets[1].riderCount, 1); // 15:00
    assert.equal(bothStay.returnBuckets[1].zoneBreakdown[0].zoneCode, "MADINAH_JAMIYYAH");
    assert.equal(bothStay.summary.twoExamsStayCount, 1);
    assert.equal(bothStay.twoExamsStayStudents[0].stayingBetweenSessions, true);

    // D) Online exam only + Approved Permission + NOT_RIDING check-in -> 0 seats across ALL 4 slots!
    const zeroDemand = computeExamDateDemandPure({
      date: targetDate,
      students: [
        makeStudent("D", ["IC 111"]),
        makeStudent("E", ["SHAR 101"], {
          approvedPermission: {
            id: "perm-1",
            permissionType: "WEEKEND_TRAVEL",
            status: "APPROVED",
            destination: "Riyadh",
            startDate: "2027-01-03",
            endDate: "2027-01-05",
          },
        }),
        makeStudent("F", ["MATH 127"], {
          busCheckin: {
            id: "chk-1",
            status: "NOT_RIDING",
            returnWaveMinute: null,
            reason: "Friend's car",
          },
        }),
      ],
      zones: TEST_ZONES,
      busCapacities: [55, 45, 30],
    });
    assert.equal(zeroDemand.outboundBuckets[0].riderCount, 0);
    assert.equal(zeroDemand.outboundBuckets[1].riderCount, 0);
    assert.equal(zeroDemand.returnBuckets[0].riderCount, 0);
    assert.equal(zeroDemand.returnBuckets[1].riderCount, 0);
    assert.equal(zeroDemand.summary.onlineOnlyCount, 1);
    assert.equal(zeroDemand.summary.excludedPermissionsCount, 1);
    assert.equal(zeroDemand.summary.optedOutCheckinsCount, 1);
  });

  // 4. resolveExamTripsForDate
  await test("resolveExamTripsForDate overrides only the targeted exam date and direction while falling back to Default Exam", () => {
    const trips = [
      { id: "ex-def-out-1", mode: "EXAM" as const, direction: "OUTBOUND" as const, specificDate: null, departureMinute: 480, isActive: true },
      { id: "ex-def-out-2", mode: "EXAM" as const, direction: "OUTBOUND" as const, specificDate: null, departureMinute: 700, isActive: true },
      { id: "ex-def-ret-1", mode: "EXAM" as const, direction: "RETURN" as const, specificDate: null, departureMinute: 660, isActive: true },
      { id: "ex-def-ret-2", mode: "EXAM" as const, direction: "RETURN" as const, specificDate: null, departureMinute: 900, isActive: true },
      // Specific date override ONLY for 2027-01-04 RETURN (single 11:00 return wave)
      { id: "ex-0104-ret-1", mode: "EXAM" as const, direction: "RETURN" as const, specificDate: "2027-01-04", departureMinute: 660, isActive: true },
      // Regular trip must be ignored
      { id: "reg-ret-1", mode: "REGULAR" as const, direction: "RETURN" as const, specificDate: null, departureMinute: 720, isActive: true },
    ];

    const jan4Ret = resolveExamTripsForDate(trips, "2027-01-04", "RETURN");
    assert.equal(jan4Ret.isDateOverride, true);
    assert.deepEqual(jan4Ret.trips.map((t) => t.id), ["ex-0104-ret-1"]);

    const jan4Out = resolveExamTripsForDate(trips, "2027-01-04", "OUTBOUND");
    assert.equal(jan4Out.isDateOverride, false);
    assert.deepEqual(jan4Out.trips.map((t) => t.id), ["ex-def-out-1", "ex-def-out-2"]);

    const jan5Ret = resolveExamTripsForDate(trips, "2027-01-05", "RETURN");
    assert.equal(jan5Ret.isDateOverride, false);
    assert.deepEqual(jan5Ret.trips.map((t) => t.id), ["ex-def-ret-1", "ex-def-ret-2"]);

    assert.deepEqual(getDatesWithCustomExamTrips(trips), ["2027-01-04"]);
    assert.deepEqual(getDatesWithCustomExamTrips(trips, "OUTBOUND"), []);
    assert.deepEqual(getDatesWithCustomExamTrips(trips, "RETURN"), ["2027-01-04"]);
  });

  // 5. parseExamMasterUpload (.xlsx template round-trip + .csv error handling)
  await test("buildExamMasterTemplateWorkbook & parseExamMasterUpload round-trip valid .xlsx and reject invalid CSV rows without crashing", async () => {
    // Round-trip generated .xlsx template
    const xlsxBuf = await buildExamMasterTemplateWorkbook("en");
    const parsedXlsx = await parseExamMasterUpload(xlsxBuf, "uoh-exam-master-template.xlsx", TEST_ZONES);
    assert.equal(parsedXlsx.errors.length, 0);
    assert.equal(parsedXlsx.validRows.length, 3);
    assert.equal(parsedXlsx.summary.regularCount, 2);
    assert.equal(parsedXlsx.summary.taarudhCount, 1);
    assert.equal(parsedXlsx.summary.onlineCount, 1);
    assert.equal(parsedXlsx.validRows[0].normalizedCourseCode, "SHAR203");
    assert.equal(parsedXlsx.validRows[0].zoneId, "zone-shariah");

    // Mixed valid & invalid CSV (flexible dates/times + duplicates + unknown zone + bad times)
    const csvContent = [
      "Course Code,Course Name En,Faculty,Slot Type,Exam Date,Start Time,End Time,Is Online,Building,Room,Zone Code,Notes",
      "shar-203,Fiqh 3,Shariah & Law,REGULAR,04/01/2027,1300,15:00,FALSE,Shariah Male,247,SHARIAH_ADAB,Valid DD/MM/YYYY + compact time",
      "SHAR 203,Duplicate Slot,Shariah & Law,REGULAR,2027-01-04,13:00,15:00,FALSE,Shariah Male,247,SHARIAH_ADAB,Should fail duplicate",
      "BAD 101,Bad Date,Science,REGULAR,2027-02-31,09:00,11:00,FALSE,Science,101,,Invalid calendar date",
      "BAD 102,Bad Time Order,Science,REGULAR,2027-01-05,15:00,13:00,FALSE,Science,102,,End before start",
      "BAD 103,Bad Zone,Science,REGULAR,2027-01-05,09:00,11:00,FALSE,Science,103,UNKNOWN_ZONE,Unknown zone",
      "IC111,Islamic Culture,General Prep,REGULAR,2027-01-02,900,11:00,TRUE,Blackboard,,,Online exam",
    ].join("\n");

    const parsedCsv = await parseExamMasterUpload(
      new TextEncoder().encode(csvContent),
      "exams.csv",
      TEST_ZONES,
    );
    assert.equal(parsedCsv.validRows.length, 2);
    assert.equal(parsedCsv.errors.length, 4);
    assert.equal(parsedCsv.validRows[0].normalizedCourseCode, "SHAR203");
    assert.equal(parsedCsv.validRows[0].examDate, "2027-01-04");
    assert.equal(parsedCsv.validRows[0].startMinute, 780);
    assert.equal(parsedCsv.validRows[1].normalizedCourseCode, "IC111");
    assert.equal(parsedCsv.validRows[1].startMinute, 540);
    assert.equal(parsedCsv.validRows[1].isOnline, true);
  });

  // 6. buildExamsIcsWithStats (single-date Asia/Riyadh VEVENTs, no RRULE, -P1D alarm, includeOnline filter)
  await test("buildExamsIcsWithStats emits single-date Asia/Riyadh VEVENTs without RRULE, supports -P1D alarm and includeOnline filter", () => {
    const sampleExams = [
      {
        courseCode: "SHAR 101",
        normalizedCourseCode: "SHAR101",
        courseName: "Fiqh 1",
        examDate: "2027-01-04",
        startMinute: 510, // 08:30
        endMinute: 630, // 10:30
        building: "Shariah Male",
        room: "247",
        isOnline: false,
        slotType: "REGULAR" as const,
      },
      {
        courseCode: "IC 111",
        normalizedCourseCode: "IC111",
        courseName: "Islamic Culture",
        examDate: "2027-01-02",
        startMinute: 540, // 09:00
        endMinute: 660, // 11:00
        building: "Blackboard",
        room: null,
        isOnline: true,
        slotType: "REGULAR" as const,
      },
    ];

    const withAll = buildExamsIcsWithStats({
      termCode: "1448-1",
      termName: "First Semester 1448",
      exams: sampleExams,
      enableAlarm: true,
      reminderMinutes: 1440,
      includeOnline: true,
    });
    assert.equal(withAll.exportedCount, 2);
    assert.equal(withAll.excludedOnlineCount, 0);
    assert.ok(withAll.ics.includes("TZID=Asia/Riyadh:20270104T083000"));
    assert.ok(withAll.ics.includes("UID:uoh-dorm-exam-1448-1-shar101@uoh-dorm.local"));
    assert.ok(withAll.ics.includes("TRIGGER:-P1D"));
    assert.ok(!withAll.ics.includes("RRULE:"));

    const inPersonOnly = buildExamsIcsWithStats({
      termCode: "1448-1",
      exams: sampleExams,
      enableAlarm: false,
      includeOnline: false,
    });
    assert.equal(inPersonOnly.exportedCount, 1);
    assert.equal(inPersonOnly.excludedOnlineCount, 1);
    assert.ok(!inPersonOnly.ics.includes("VALARM"));
    assert.ok(!inPersonOnly.ics.includes("IC 111"));
  });

  // 7. Smart Import Preview classification (all-new, all-update, mixed 473 new + 1 update)
  await test("classifyExamImportPreview accurately classifies all-new, all-update, and mixed (473 new + 1 update) batches", () => {
    const rows = Array.from({ length: 474 }, (_, idx) => ({
      normalizedCourseCode: `ARTS${100 + idx}`,
      slotType: "REGULAR" as const,
    }));

    // All-new
    const allNew = classifyExamImportPreview(rows, new Set<string>());
    assert.equal(allNew.newCount, 474);
    assert.equal(allNew.updateCount, 0);
    assert.ok(allNew.rows.every((r) => r.action === "CREATE"));

    // All-update
    const allKeys = new Set(rows.map((r) => `${r.normalizedCourseCode}|${r.slotType}`));
    const allUpdate = classifyExamImportPreview(rows, allKeys);
    assert.equal(allUpdate.newCount, 0);
    assert.equal(allUpdate.updateCount, 474);
    assert.ok(allUpdate.rows.every((r) => r.action === "UPDATE"));

    // Mixed: 473 new + 1 existing update
    const mixed = classifyExamImportPreview(rows, new Set(["ARTS100|REGULAR"]));
    assert.equal(mixed.newCount, 473);
    assert.equal(mixed.updateCount, 1);
    assert.equal(mixed.rows[0].action, "UPDATE");
    assert.equal(mixed.rows[1].action, "CREATE");
  });

  // 8. BREAK mode resolution pauses student bus board & check-in without mutating saved flags
  await test("resolveStudentBoardVisibility pauses bus schedule & check-in for students in BREAK mode while preserving saved Admin flags", () => {
    const savedConfig = {
      activeMode: "BREAK" as const,
      showBusScheduleToStudents: true,
      showReturnWavesOnly: true,
      enableBusCheckin: true,
    };

    const studentView = resolveStudentBoardVisibility(savedConfig, true);
    assert.equal(studentView.isBreakMode, true);
    assert.equal(studentView.isExamMode, false);
    assert.equal(studentView.showBusSchedule, false);
    assert.equal(studentView.enableBusCheckin, false);
    // Persisted config flags are untouched
    assert.equal(savedConfig.showBusScheduleToStudents, true);
    assert.equal(savedConfig.enableBusCheckin, true);

    // Switching back to REGULAR immediately restores student visibility from saved flags
    const regularView = resolveStudentBoardVisibility(
      { ...savedConfig, activeMode: "REGULAR" },
      true,
    );
    assert.equal(regularView.isBreakMode, false);
    assert.equal(regularView.showBusSchedule, true);
    assert.equal(regularView.enableBusCheckin, true);
    assert.equal(regularView.showReturnWavesOnly, true);

    // Admin/Staff caller still sees board data for preview/management
    const adminBreakView = resolveStudentBoardVisibility(savedConfig, false);
    assert.equal(adminBreakView.isBreakMode, true);
    assert.equal(adminBreakView.showBusSchedule, true);
    assert.equal(adminBreakView.enableBusCheckin, true);
  });

  console.log(`\nAll ${passed} tests passed!`);
}

void main().catch((err) => {
  console.error(err);
  process.exit(1);
});
