import 'dotenv/config';
import { PrismaPg } from '@prisma/adapter-pg';
import { PrismaClient } from '../src/generated/prisma/client.ts';
import { hashPassword } from '../src/admin/admin.service.ts';

const connectionString = process.env.DIRECT_URL ?? process.env.DATABASE_URL;
const argument = (flag: string) => {
  const index = process.argv.indexOf(flag);
  return index < 0 ? undefined : process.argv[index + 1];
};
const email = (argument('--email') ?? process.env.ADMIN_BOOTSTRAP_EMAIL)?.trim().toLowerCase();
const fullName = (argument('--name') ?? process.env.ADMIN_BOOTSTRAP_NAME)?.trim();
if (!connectionString || !email || !fullName || fullName.length > 180 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
  throw new Error('Provide a database connection, --email and --name.');
}

async function promptPassword(): Promise<string> {
  if (!process.stdin.isTTY || !process.stdin.setRawMode) {
    throw new Error('Interactive terminal required. Run this command directly in Command Prompt or PowerShell.');
  }
  process.stdout.write('Choose a new admin password (12-128 characters; input hidden): ');
  return new Promise((resolve, reject) => {
    let value = '';
    const finish = (error?: Error) => {
      process.stdin.off('data', onData);
      process.stdin.setRawMode(false);
      process.stdin.pause();
      process.stdout.write('\n');
      if (error) reject(error); else resolve(value);
    };
    const onData = (chunk: Buffer) => {
      for (const char of chunk.toString('utf8')) {
        if (char === '\u0003') { finish(new Error('Bootstrap cancelled')); return; }
        if (char === '\r' || char === '\n') { finish(); return; }
        if (char === '\u007f' || char === '\b') value = value.slice(0, -1);
        else if (char >= ' ' && value.length < 128) value += char;
      }
    };
    process.stdin.setRawMode(true);
    process.stdin.resume();
    process.stdin.on('data', onData);
  });
}

const prisma = new PrismaClient({ adapter: new PrismaPg({ connectionString }) });
try {
  const existing = await prisma.adminUser.count({ where: { roles: { some: { role: { code: 'super_admin' } } } } });
  if (existing) throw new Error('A Super Admin already exists; bootstrap is disabled.');
  const role = await prisma.role.findUnique({ where: { code: 'super_admin' } });
  if (!role) throw new Error('Seed roles before bootstrapping an admin.');
  const password = process.env.ADMIN_BOOTSTRAP_PASSWORD ?? await promptPassword();
  if (password.length < 12 || password.length > 128) throw new Error('Password must be 12-128 characters. No account was created.');
  const passwordHash = await hashPassword(password);
  const user = await prisma.adminUser.create({ data: { email, fullName, passwordHash, roles: { create: { roleId: role.id } } }, select: { id: true, email: true } });
  console.log(`Created first Super Admin: ${user.email} (${user.id})`);
} finally {
  await prisma.$disconnect();
}
