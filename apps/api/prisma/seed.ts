import 'dotenv/config';
import { PrismaPg } from '@prisma/adapter-pg';
import { PrismaClient } from '../src/generated/prisma/client.ts';
import { blogCategories, documentTypes, permissions, roles } from './seed-data.ts';

const connectionString = process.env.DIRECT_URL ?? process.env.DATABASE_URL;

if (!connectionString) {
  throw new Error('DIRECT_URL or DATABASE_URL must be set before seeding.');
}

const prisma = new PrismaClient({
  adapter: new PrismaPg({ connectionString }),
});

async function seed() {
  const permissionIds = new Map<string, string>();

  for (const permission of permissions) {
    const record = await prisma.permission.upsert({
      where: { code: permission.code },
      update: { description: permission.description },
      create: permission,
    });

    permissionIds.set(record.code, record.id);
  }

  for (const role of roles) {
    const roleRecord = await prisma.role.upsert({
      where: { code: role.code },
      update: { name: role.name },
      create: { code: role.code, name: role.name },
    });

    await prisma.$transaction([
      prisma.rolePermission.deleteMany({ where: { roleId: roleRecord.id } }),
      prisma.rolePermission.createMany({
        data: role.permissionCodes.map((permissionCode) => ({
          roleId: roleRecord.id,
          permissionId: permissionIds.get(permissionCode)!,
        })),
        skipDuplicates: true,
      }),
    ]);
  }

  for (const documentType of documentTypes) {
    await prisma.documentType.upsert({
      where: { code: documentType.code },
      update: { label: documentType.label },
      create: documentType,
    });
  }

  for (const category of blogCategories) {
    await prisma.blogCategory.upsert({
      where: { slug: category.slug },
      update: { name: category.name },
      create: category,
    });
  }

  console.log(
    `Seeded ${roles.length} roles, ${permissions.length} permissions, ` +
      `${documentTypes.length} document types and ${blogCategories.length} blog categories.`,
  );
}

try {
  await seed();
} catch (error: unknown) {
  console.error(error);
  process.exitCode = 1;
} finally {
  await prisma.$disconnect();
}
