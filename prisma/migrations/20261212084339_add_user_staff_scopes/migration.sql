-- AlterTable
ALTER TABLE "user" ADD COLUMN     "staffPreset" TEXT,
ADD COLUMN     "staffScopes" TEXT[] DEFAULT ARRAY[]::TEXT[],
ADD COLUMN     "staffTitle" TEXT;

-- Backfill existing STAFF accounts with MUSYRIF_SAKAN preset
UPDATE "user"
SET
  "staffScopes" = ARRAY[
    'travel:manage',
    'students:read_basic',
    'students:manage',
    'students:export',
    'complaints:read',
    'complaints:manage',
    'permissions:read',
    'permissions:approve',
    'transport:read',
    'transport:manage',
    'forms:read',
    'forms:manage',
    'announcements:manage',
    'calendar:manage',
    'settings:dorm_manage'
  ]::TEXT[],
  "staffPreset" = 'MUSYRIF_SAKAN'
WHERE "role" = 'STAFF'
  AND cardinality("staffScopes") = 0;
