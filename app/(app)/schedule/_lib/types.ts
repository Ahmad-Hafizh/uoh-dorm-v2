import type { ScheduleDayOfWeek, ScheduleOverlap } from "@/lib/schedule/time";
import type {
  CampusOverrideTypeValue,
  ScheduleExceptionTypeValue,
  ScheduleSessionTypeValue,
  ScheduleSourceValue,
} from "@/lib/schedule/validation";
import type { ParseSchedulePdfResult } from "@/lib/schedule/pdf-parser";

export interface AcademicTermDto {
  id: string;
  code: string;
  nameEn: string;
  nameAr: string;
  isActive: boolean;
  startDate: string | null;
  endDate: string | null;
  scheduleCount?: number;
  createdAt: string;
  updatedAt: string;
}

export interface ScheduleSourceFileDto {
  id: string;
  originalFilename: string;
  contentType: string;
  size: number;
  kind: string;
  createdAt: string;
}

export interface ScheduleEntryExceptionDto {
  id: string;
  entryId: string;
  date: string;
  type: ScheduleExceptionTypeValue;
  reason: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface CampusDayOverrideDto {
  id: string;
  termId: string;
  date: string;
  type: CampusOverrideTypeValue;
  building: string | null;
  titleEn: string;
  titleAr: string;
  notes: string | null;
  createdById: string | null;
  createdByName: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface ScheduleEntryDto {
  id: string;
  scheduleId: string;
  crn: string | null;
  courseCode: string | null;
  section: string | null;
  courseName: string;
  creditHours: number | null;
  sessionType: ScheduleSessionTypeValue;
  dayOfWeek: ScheduleDayOfWeek;
  startMinute: number;
  endMinute: number;
  startTime: string;
  endTime: string;
  campus: string | null;
  building: string | null;
  room: string | null;
  isOnline: boolean;
  instructor: string | null;
  color: string | null;
  exceptions: ScheduleEntryExceptionDto[];
  createdAt: string;
  updatedAt: string;
}

export interface StudentScheduleDto {
  id: string;
  studentId: string;
  termId: string;
  needsTransport: boolean;
  source: ScheduleSourceValue;
  sourceFileId: string | null;
  sourceFile: ScheduleSourceFileDto | null;
  totalCredits: number | null;
  notes: string | null;
  term: AcademicTermDto;
  entries: ScheduleEntryDto[];
  createdAt: string;
  updatedAt: string;
}

export interface AcademicTermsListResponse {
  terms: AcademicTermDto[];
  activeTerm: AcademicTermDto | null;
}

export interface MyScheduleResponse {
  activeTerm: AcademicTermDto | null;
  term: AcademicTermDto | null;
  schedule: StudentScheduleDto | null;
  overlaps: ScheduleOverlap[];
  campusOverrides: CampusDayOverrideDto[];
}

export type ParseSchedulePdfResponse = ParseSchedulePdfResult;

export interface EditableScheduleRow {
  tempId: string;
  crn: string;
  courseCode: string;
  section: string;
  courseName: string;
  creditHours: string;
  sessionType: ScheduleSessionTypeValue;
  dayOfWeek: ScheduleDayOfWeek | "";
  startTime: string;
  endTime: string;
  campus: string;
  building: string;
  room: string;
  isOnline: boolean;
  instructor: string;
  color: string;
  missingLocationHint?: boolean;
}

export interface ManualEntryFormValues {
  courseName: string;
  courseCode: string;
  crn: string;
  section: string;
  creditHours: string;
  sessionType: ScheduleSessionTypeValue;
  dayOfWeek: ScheduleDayOfWeek;
  startTime: string;
  endTime: string;
  building: string;
  room: string;
  campus: string;
  isOnline: boolean;
  instructor: string;
  color: string;
  missingLocationHint?: boolean;
}
