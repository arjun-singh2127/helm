import { PrismaClient } from '@prisma/client';

// Reuse a single client across hot reloads / test files.
const globalForPrisma = globalThis;

export const prisma =
  globalForPrisma.__pmPrisma ?? new PrismaClient();

if (process.env.NODE_ENV !== 'production') {
  globalForPrisma.__pmPrisma = prisma;
}
