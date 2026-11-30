import 'dotenv/config';
import { randomUUID } from 'node:crypto';
import { PrismaPg } from '@prisma/adapter-pg';
import { PrismaClient } from '../src/generated/prisma/client.js';

const testDatabaseUrl = process.env.TEST_DATABASE_URL;
const isDedicatedTestDatabase = (() => {
  if (!testDatabaseUrl) return false;

  try {
    return new URL(testDatabaseUrl).pathname.toLowerCase().includes('test');
  } catch {
    return false;
  }
})();

describe.skipIf(!isDedicatedTestDatabase)('database constraints', () => {
  const prisma = new PrismaClient({
    adapter: new PrismaPg({ connectionString: testDatabaseUrl! }),
  });

  const roleCode = `constraint_test_${randomUUID()}`;

  afterAll(async () => {
    await prisma.role.deleteMany({ where: { code: roleCode } });
    await prisma.$disconnect();
  });

  it('rejects duplicate unique values', async () => {
    await prisma.role.create({ data: { code: roleCode, name: 'Constraint Test' } });

    await expect(
      prisma.role.create({ data: { code: roleCode, name: 'Duplicate Constraint Test' } }),
    ).rejects.toMatchObject({ code: 'P2002' });
  });

  it('rejects invalid foreign keys', async () => {
    await expect(
      prisma.adminUserRole.create({
        data: { adminUserId: randomUUID(), roleId: randomUUID() },
      }),
    ).rejects.toMatchObject({ code: 'P2003' });
  });
});
