-- Students log in with their university ID through Better Auth's username plugin
-- (its `username` field is mapped to user."universityId").
-- The ID moves from student."universityId" to user."universityId"; email becomes optional.

-- AlterTable
ALTER TABLE "user" ADD COLUMN "universityId" TEXT,
ALTER COLUMN "email" DROP NOT NULL;

-- Copy existing university IDs onto the login account (the plugin stores usernames lowercased).
UPDATE "user" AS u
SET "universityId" = lower(s."universityId")
FROM "student" AS s
WHERE s."userId" = u."id";

-- CreateIndex
CREATE UNIQUE INDEX "user_universityId_key" ON "user"("universityId");

-- DropIndex
DROP INDEX "student_universityId_key";

-- AlterTable
ALTER TABLE "student" DROP COLUMN "universityId";
