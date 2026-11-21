-- Students created with an initial password must change it at first sign-in.
-- Existing accounts are not forced (default false).
ALTER TABLE "user" ADD COLUMN "mustChangePassword" BOOLEAN NOT NULL DEFAULT false;
