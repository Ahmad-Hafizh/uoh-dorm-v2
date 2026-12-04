/**
 * Which profile fields a STUDENT may change on their own profile (PATCH /api/students/me).
 * Staff and admins can edit everything through PATCH /api/students/{id}.
 *
 * The same policy drives the profile page (inputs are disabled) and the server
 * (lib/server/students.ts drops disallowed fields from self updates), so the browser is not the
 * only check. University ID, academic status, admin notes and passport / residency NUMBERS are
 * never self-editable, whatever the policy says (numbers are unique across students, so letting
 * students set them would reveal or squat other students' numbers).
 *
 * Used as the fallback default alongside the persisted policy served by
 * `/api/settings/profile-permissions`. Safe to import on the client.
 */
export interface ProfileEditPolicy {
  allowArabicName: boolean;
  allowEnglishName: boolean;
  allowPhone: boolean;
  allowNationality: boolean;
  allowUniversityId: boolean;
  allowProgramStudy: boolean;
  allowAcademicYear: boolean;
  allowArrivalDate: boolean;
  allowResidenceStatus: boolean;
  allowRoomNumber: boolean;
  allowAddress: boolean;
  /** Passport issue/expiry dates and issuing office (not the number). */
  allowPassportInfo: boolean;
  /** Residency expiry date (not the number). */
  allowIqamahInfo: boolean;
  /** Uploading / replacing document files. */
  allowDocumentsUpload: boolean;
}

export const DEFAULT_PROFILE_EDIT_POLICY: ProfileEditPolicy = {
  allowArabicName: false,
  allowEnglishName: false,
  allowPhone: true,
  allowNationality: false,
  allowUniversityId: false,
  allowProgramStudy: false,
  allowAcademicYear: false,
  allowArrivalDate: false,
  allowResidenceStatus: false,
  allowRoomNumber: false,
  allowAddress: true,
  allowPassportInfo: false,
  allowIqamahInfo: false,
  allowDocumentsUpload: true,
};
