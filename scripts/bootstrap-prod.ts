import "dotenv/config";
import crypto from "node:crypto";
import { z } from "zod";
import prisma from "../lib/prisma";
import { auth } from "../lib/auth";

const envSchema = z.object({
  BOOTSTRAP_ADMIN_EMAIL: z
    .string({ error: "BOOTSTRAP_ADMIN_EMAIL is required" })
    .trim()
    .toLowerCase()
    .pipe(z.email("BOOTSTRAP_ADMIN_EMAIL must be a valid email address")),
  BOOTSTRAP_ADMIN_PASSWORD: z
    .string({ error: "BOOTSTRAP_ADMIN_PASSWORD is required" })
    .min(12, "BOOTSTRAP_ADMIN_PASSWORD must be at least 12 characters")
    .max(128, "BOOTSTRAP_ADMIN_PASSWORD must be at most 128 characters"),
  BOOTSTRAP_ADMIN_NAME: z
    .string({ error: "BOOTSTRAP_ADMIN_NAME is required" })
    .trim()
    .min(1, "BOOTSTRAP_ADMIN_NAME is required")
    .max(120, "BOOTSTRAP_ADMIN_NAME must be at most 120 characters"),
  BOOTSTRAP_ADMIN_NAME_AR: z.string().trim().max(120).optional(),
});

async function printMasterCounts() {
  const [documentTypes, complaintCategories, programs, academicTerms, users] =
    await Promise.all([
      prisma.documentType.count(),
      prisma.complaintCategory.count(),
      prisma.program.count(),
      prisma.academicTerm.count(),
      prisma.user.count(),
    ]);

  console.log("\nMaster data summary:");
  console.log(`  - DocumentType:      ${documentTypes}`);
  console.log(`  - ComplaintCategory: ${complaintCategories}`);
  console.log(`  - Program:           ${programs}`);
  console.log(`  - AcademicTerm:      ${academicTerms}`);
  console.log(`  - User:              ${users}`);
}

async function main() {
  const parsed = envSchema.safeParse({
    BOOTSTRAP_ADMIN_EMAIL: process.env.BOOTSTRAP_ADMIN_EMAIL,
    BOOTSTRAP_ADMIN_PASSWORD: process.env.BOOTSTRAP_ADMIN_PASSWORD,
    BOOTSTRAP_ADMIN_NAME: process.env.BOOTSTRAP_ADMIN_NAME,
    BOOTSTRAP_ADMIN_NAME_AR: process.env.BOOTSTRAP_ADMIN_NAME_AR,
  });

  if (!parsed.success) {
    console.error("Invalid bootstrap environment variables:");
    for (const issue of parsed.error.issues) {
      console.error(`  - ${issue.path.join(".") || "env"}: ${issue.message}`);
    }
    process.exitCode = 1;
    return;
  }

  const {
    BOOTSTRAP_ADMIN_EMAIL: email,
    BOOTSTRAP_ADMIN_PASSWORD: password,
    BOOTSTRAP_ADMIN_NAME: name,
    BOOTSTRAP_ADMIN_NAME_AR: nameAr,
  } = parsed.data;

  const existing = await prisma.user.findFirst({
    where: { email: { equals: email, mode: "insensitive" } },
    select: { id: true, email: true, role: true, mustChangePassword: true },
  });

  if (existing) {
    console.log(
      `Admin bootstrap skipped: user already exists (id=${existing.id}, email=${existing.email}, role=${existing.role}). Password was NOT modified.`,
    );
    await printMasterCounts();
    return;
  }

  const ctx = await auth.$context;
  const newId = (model: "user" | "account") =>
    ctx.generateId({ model }) || crypto.randomUUID();
  const userId = newId("user");
  const passwordHash = await ctx.password.hash(password);

  await prisma.user.create({
    data: {
      id: userId,
      email,
      name,
      emailVerified: true,
      role: "ADMIN",
      mustChangePassword: true,
      accounts: {
        create: {
          id: newId("account"),
          accountId: userId,
          providerId: "credential",
          password: passwordHash,
        },
      },
    },
  });

  console.log(
    `Admin account created successfully (id=${userId}, email=${email}, role=ADMIN, mustChangePassword=true).`,
  );
  if (nameAr) {
    console.log(
      "Note: User model has a single `name` field; BOOTSTRAP_ADMIN_NAME was stored as the account name.",
    );
  }
  await printMasterCounts();
}

main()
  .catch((err) => {
    console.error("Admin bootstrap failed:", err instanceof Error ? err.message : String(err));
    process.exitCode = 1;
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
