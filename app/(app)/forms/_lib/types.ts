import type { AnswerValue, FormField } from "@/lib/forms/fields";
import type { ScheduleState } from "@/lib/forms/schedule";

export interface AdminFormDto {
  id: string;
  title: string;
  description: string;
  draft: boolean;
  publishedAt: string | null;
  opensAt: string | null;
  closesAt: string | null;
  useLocation: boolean;
  latitude: number | null;
  longitude: number | null;
  radius: number;
  onePerDevice: boolean;
  maxResponses: number | null;
  autoAnnounce: boolean;
  announceCategory: "GENERAL" | "URGENT" | "TRANSPORT" | "IMMIGRATION" | "EVENT";
  allowEditResponse: boolean;
  fields: FormField[];
  submissionCount: number;
  createdAt: string;
  updatedAt: string;
}

export interface StudentFormDto {
  id: string;
  title: string;
  description: string;
  draft: boolean;
  opensAt: string | null;
  closesAt: string | null;
  schedule: ScheduleState;
  useLocation: boolean;
  radius: number;
  fieldCount: number;
  submissionCount: number;
  maxResponses: number | null;
  isFull: boolean;
  allowEditResponse: boolean;
  mySubmitted: boolean;
  mySubmittedAt: string | null;
  myUniversityId: string | null;
  createdAt: string;
}

export interface SubmissionDto {
  id: string;
  formId: string;
  studentId: string | null;
  universityId: string;
  rawUniversityId: string;
  studentName: string;
  studentArabicName: string | null;
  studentPhone: string | null;
  studentNationality: string | null;
  studentResidence: string | null;
  studentRoom: string | null;
  studentProgram: string | null;
  answers: Record<string, AnswerValue>;
  latitude: number | null;
  longitude: number | null;
  accuracy: number | null;
  isManual: boolean;
  addedBy: string | null;
  submittedAt: string;
}

export interface NonResponderDto {
  id: string;
  universityId: string;
  nameEn: string;
  nameAr: string | null;
  phone: string | null;
  residenceStatus: string;
  roomNumber: string | null;
}
