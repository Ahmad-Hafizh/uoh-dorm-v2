-- University IDs are stored as digits only; the leading "S" is display-only
-- (see lib/university-id.ts). "s202120" -> "202120".
-- If a student exists both with and without the S, the unique index on
-- user."universityId" makes this fail and the whole migration rolls back:
-- merge or remove the duplicate account first.
UPDATE "user"
SET "universityId" = substring("universityId" from 2)
WHERE "universityId" ~ '^[Ss][0-9]+$';
