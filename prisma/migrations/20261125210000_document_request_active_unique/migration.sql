-- Enforce at most one active (PENDING, APPROVED, IN_PROGRESS) request per student & document type
-- atomically at the database level, closing the concurrent POST /api/documents race condition.
CREATE UNIQUE INDEX IF NOT EXISTS "document_request_active_unique"
  ON "document_request" ("studentId", "documentTypeId")
  WHERE "status" IN ('PENDING', 'APPROVED', 'IN_PROGRESS');
