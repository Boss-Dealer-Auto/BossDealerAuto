import 'dotenv/config';
import { randomUUID } from 'node:crypto';
import { PrismaPg } from '@prisma/adapter-pg';
import { PrismaClient } from '../src/generated/prisma/client.js';

const url = process.env.DIRECT_URL;

if (!url) {
  throw new Error('DIRECT_URL is not configured');
}

const adapter = new PrismaPg({ connectionString: url });
const prisma = new PrismaClient({ adapter });

function hasPrismaCode(error: unknown, code: string): boolean {
  return (
    typeof error === 'object' &&
    error !== null &&
    'code' in error &&
    error.code === code
  );
}

function testPhone(token: string, prefix = 'db-test'): string {
  const compactToken = token.replaceAll('-', '').slice(0, 20);
  return `${prefix}-${compactToken}`;
}

function testReference(token: string, prefix: string): string {
  const compactToken = token.replaceAll('-', '').slice(0, 20);
  return `${prefix}-${compactToken}`;
}

async function expectDuplicateVehicleRejection(vehicleData: {
  slug: string;
  make: string;
  model: string;
  year: number;
  price: string;
}) {
  try {
    await prisma.vehicle.create({ data: vehicleData });
  } catch (error: unknown) {
    if (hasPrismaCode(error, 'P2002')) {
      return;
    }

    throw error;
  }

  throw new Error('Duplicate slug was accepted');
}

async function expectPrismaRejection(
  operation: () => Promise<unknown>,
  code: string,
  failureMessage: string,
) {
  try {
    await operation();
  } catch (error: unknown) {
    if (hasPrismaCode(error, code)) {
      return;
    }

    throw error;
  }

  throw new Error(failureMessage);
}

async function testVehicleRelationships() {
  const token = randomUUID();
  let vehicleId: string | undefined;
  let leadId: string | undefined;
  let imageId: string | undefined;

  try {
    const vehicle = await prisma.vehicle.create({
      data: {
        slug: `db-test-relations-${token}`,
        make: 'Honda',
        model: 'Accord',
        year: 2021,
        price: '18500000.00',
        images: {
          create: {
            url: `https://example.test/vehicles/${token}.jpg`,
            cloudinaryPublicId: `db-tests/vehicles/${token}`,
            sortOrder: 0,
          },
        },
      },
      include: { images: true },
    });

    vehicleId = vehicle.id;
    imageId = vehicle.images[0]?.id;

    if (!imageId || vehicle.images[0]?.vehicleId !== vehicle.id) {
      throw new Error('Vehicle image does not reference the correct vehicle');
    }

    console.log('PASS: Vehicle image references the correct vehicle');

    const lead = await prisma.lead.create({
      data: {
        vehicleId: vehicle.id,
        fullName: 'Database Relationship Test',
        phone: testPhone(token),
      },
      include: { vehicle: true },
    });

    leadId = lead.id;

    if (lead.vehicle?.id !== vehicle.id) {
      throw new Error('Lead relationship did not resolve to the correct vehicle');
    }

    console.log('PASS: Lead relationship resolves to the correct vehicle');

    await expectPrismaRejection(
      () =>
        prisma.lead.create({
          data: {
            vehicleId: randomUUID(),
            fullName: 'Invalid Foreign Key Test',
            phone: testPhone(token, 'db-test-invalid'),
          },
        }),
      'P2003',
      'Lead accepted a nonexistent vehicle foreign key',
    );

    console.log('PASS: Nonexistent vehicle foreign key rejected');

    await prisma.vehicle.delete({ where: { id: vehicle.id } });
    vehicleId = undefined;

    const [remainingImage, remainingLead] = await Promise.all([
      prisma.vehicleImage.findUnique({ where: { id: imageId } }),
      prisma.lead.findUnique({ where: { id: lead.id } }),
    ]);

    if (remainingImage !== null) {
      throw new Error('Vehicle image was not deleted by cascade');
    }

    if (!remainingLead || remainingLead.vehicleId !== null) {
      throw new Error('Lead was deleted or its vehicleId was not set to null');
    }

    console.log('PASS: Vehicle images are deleted by cascade');
    console.log('PASS: Lead remains with vehicleId set to null');
  } finally {
    if (vehicleId) {
      await prisma.vehicle.deleteMany({ where: { id: vehicleId } });
    }

    if (leadId) {
      await prisma.lead.deleteMany({ where: { id: leadId } });
    }

    if (imageId) {
      await prisma.vehicleImage.deleteMany({ where: { id: imageId } });
    }
  }
}

async function testImportHistoryRelationship() {
  const token = randomUUID();
  let importRequestId: string | undefined;

  try {
    const importRequest = await prisma.importRequest.create({
      data: {
        reference: testReference(token, 'IMP-TEST'),
        customerName: 'Import Relationship Test',
        phone: testPhone(token),
        preferredMake: 'Lexus',
      },
    });

    importRequestId = importRequest.id;

    const history = await prisma.importStatusHistory.create({
      data: {
        importRequestId: importRequest.id,
        toStatus: 'UNDER_REVIEW',
        note: 'Database relationship test',
      },
      include: { importRequest: true },
    });

    if (history.importRequest.id !== importRequest.id) {
      throw new Error('Import status history references the wrong request');
    }

    console.log('PASS: Import status history references the correct request');
  } finally {
    if (importRequestId) {
      await prisma.importStatusHistory.deleteMany({ where: { importRequestId } });
      await prisma.importRequest.deleteMany({ where: { id: importRequestId } });
    }
  }
}

async function testAdditionalUniqueConstraints() {
  const token = randomUUID();
  const sellReference = testReference(token, 'SELL-TEST');
  const roleCode = `db_test_role_${token}`;

  try {
    await prisma.sellRequest.create({
      data: {
        reference: sellReference,
        sellerName: 'Unique Constraint Test',
        sellerPhone: testPhone(token),
        make: 'Toyota',
        model: 'Corolla',
        year: 2019,
        isRegisteredOwner: true,
      },
    });

    await expectPrismaRejection(
      () =>
        prisma.sellRequest.create({
          data: {
            reference: sellReference,
            sellerName: 'Duplicate Reference Test',
            sellerPhone: testPhone(token, 'db-test-duplicate'),
            make: 'Toyota',
            model: 'Corolla',
            year: 2019,
            isRegisteredOwner: true,
          },
        }),
      'P2002',
      'Duplicate sell-request reference was accepted',
    );

    console.log('PASS: Duplicate sell-request reference rejected');

    await prisma.role.create({
      data: { code: roleCode, name: 'Database Unique Test' },
    });

    await expectPrismaRejection(
      () =>
        prisma.role.create({
          data: { code: roleCode, name: 'Duplicate Database Unique Test' },
        }),
      'P2002',
      'Duplicate role code was accepted',
    );

    console.log('PASS: Duplicate role code rejected');
  } finally {
    await prisma.sellRequest.deleteMany({ where: { reference: sellReference } });
    await prisma.role.deleteMany({ where: { code: roleCode } });
  }
}

async function main() {
  console.log('Starting Boss Dealer database tests...\n');

  // TEST 1: Seed data
  const [roleCount, permissionCount, documentCount, categoryCount] = await Promise.all([
    prisma.role.count(),
    prisma.permission.count(),
    prisma.documentType.count(),
    prisma.blogCategory.count(),
  ]);

  console.log('Seed data:', {
    roles: roleCount,
    permissions: permissionCount,
    documents: documentCount,
    categories: categoryCount,
  });

  if (
    roleCount !== 3 ||
    permissionCount !== 14 ||
    documentCount !== 10 ||
    categoryCount !== 7
  ) {
    throw new Error('Seed data counts do not match');
  }

  console.log('PASS: Seed data counts');

  // TEST 2: Role-permission relationships
  const seededRoles = await prisma.role.findMany({
    include: {
      permissions: {
        include: { permission: true },
      },
    },
  });

  for (const role of seededRoles) {
    console.log(`Role ${role.code}: ${role.permissions.length} permissions`);
  }

  if (seededRoles.some((role) => role.permissions.length === 0)) {
    throw new Error('A role has no permissions');
  }

  const contentAdmin = seededRoles.find((role) => role.code === 'content_admin');
  const contentAdminPermissions =
    contentAdmin?.permissions.map(({ permission }) => permission.code).sort() ?? [];

  if (
    contentAdminPermissions.length !== 2 ||
    contentAdminPermissions[0] !== 'blog.manage' ||
    contentAdminPermissions[1] !== 'blog.read'
  ) {
    throw new Error('Content Admin has permissions outside blog management');
  }

  console.log('PASS: Role-permission relationships');
  console.log('PASS: Content Admin cannot access sales records');

  // TEST 3: Unique constraint
  const uniqueSlug = `db-test-unique-${randomUUID()}`;
  const vehicleData = {
    slug: uniqueSlug,
    make: 'Toyota',
    model: 'Camry',
    year: 2020,
    price: '15000000.00',
  };

  const createdVehicle = await prisma.vehicle.create({ data: vehicleData });

  try {
    await expectDuplicateVehicleRejection(vehicleData);
  } finally {
    await prisma.vehicle.delete({ where: { id: createdVehicle.id } });
  }

  const remainingAfterCleanup = await prisma.vehicle.count({
    where: { slug: uniqueSlug },
  });

  if (remainingAfterCleanup !== 0) {
    throw new Error('Unique-constraint test cleanup failed');
  }

  console.log('PASS: Duplicate slug rejected');

  // TEST 4: Transaction rollback
  const rollbackSlug = `db-test-rollback-${randomUUID()}`;
  const rollbackMarker = new Error('ROLLBACK_TEST');

  try {
    await prisma.$transaction(async (tx) => {
      await tx.vehicle.create({
        data: { ...vehicleData, slug: rollbackSlug },
      });

      throw rollbackMarker;
    });
  } catch (error: unknown) {
    if (error !== rollbackMarker) {
      throw error;
    }
  }

  const remainingAfterRollback = await prisma.vehicle.count({
    where: { slug: rollbackSlug },
  });

  if (remainingAfterRollback !== 0) {
    throw new Error('Transaction rollback failed');
  }

  console.log('PASS: Transaction rollback');

  // TEST 5: Foreign-key relationships and additional unique constraints
  await testVehicleRelationships();
  await testImportHistoryRelationship();
  await testAdditionalUniqueConstraints();

  console.log('\nAll database tests passed!');
}

main()
  .catch((error: unknown) => {
    console.error('Database tests failed:', error);
    process.exitCode = 1;
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
