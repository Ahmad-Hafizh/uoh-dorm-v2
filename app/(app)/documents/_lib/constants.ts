/** Legacy fallback list of request types (19-service hub uses /api/document-types + service-registry). */
export const ALL_TYPES = [
  "return_ticket",
  "one_way_ticket",
  "ticket_reimbursement",
  "arrival_allowance",
  "graduation_allowance",
  "stipend_disbursement",
  "student_aid",
  "iqomah_renewal",
  "exit_reentry_visa",
  "final_exit_visa",
  "visitor_id_renewal",
  "semester_deferral",
  "semester_withdrawal",
  "external_university_transfer",
  "internal_major_transfer",
  "car_purchase_letter",
  "update_passport",
  "letter_of_enrollment",
  "other",
];

export const STATUSES = [
  "pending",
  "in_progress",
  "approved",
  "rejected",
  "completed",
  "cancelled",
];
