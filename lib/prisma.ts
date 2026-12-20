import { PrismaClient } from "@/prisma/generated/prisma/client";
import { PrismaPg } from "@prisma/adapter-pg";

const globalForPrisma = global as unknown as {
  prisma?: PrismaClient;
  prismaCtor?: typeof PrismaClient;
};

function createPrismaClient() {
  const parsedMax = Number(process.env.PG_POOL_MAX ?? 5);
  const max = Number.isFinite(parsedMax) && parsedMax > 0 ? Math.floor(parsedMax) : 5;
  const adapter = new PrismaPg({
    connectionString: process.env.DATABASE_URL!,
    max,
    idleTimeoutMillis: 20_000,
    connectionTimeoutMillis: 5_000,
  });
  return new PrismaClient({
    adapter,
  });
}

function getPrismaClient(): PrismaClient {
  // Reuse the singleton across HMR reloads while invalidating it automatically
  // whenever `prisma generate` produces a new PrismaClient class in dev.
  if (globalForPrisma.prisma && globalForPrisma.prismaCtor === PrismaClient) {
    return globalForPrisma.prisma;
  }
  if (globalForPrisma.prisma) {
    void globalForPrisma.prisma.$disconnect().catch(() => {});
  }
  const client = createPrismaClient();
  if (process.env.NODE_ENV !== "production") {
    globalForPrisma.prisma = client;
    globalForPrisma.prismaCtor = PrismaClient;
  }
  return client;
}

const prisma = getPrismaClient();

export default prisma;
