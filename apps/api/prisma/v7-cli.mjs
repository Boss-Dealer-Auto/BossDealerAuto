import { readdirSync, existsSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { spawnSync } from 'node:child_process';

const store = resolve(import.meta.dirname, '../../../node_modules/.pnpm');
const versions = readdirSync(store).filter(name => name.startsWith('prisma@7.10.1_'));
const cli = versions.map(name => join(store, name, 'node_modules/prisma/build/index.js')).find(existsSync);
if (!cli) {
  console.error('Prisma 7.10.1 CLI is not installed. Restore the project dependencies before running migrations.');
  process.exit(1);
}
const result = spawnSync(process.execPath, [cli, ...process.argv.slice(2)], { stdio: 'inherit', cwd: resolve(import.meta.dirname, '..'), env: process.env });
process.exit(result.status ?? 1);
