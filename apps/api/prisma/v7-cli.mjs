import { fileURLToPath } from 'node:url';
import { resolve } from 'node:path';
import { spawnSync } from 'node:child_process';

let cli;
try {
  cli = fileURLToPath(import.meta.resolve('prisma/build/index.js'));
} catch {
  console.error(
    'Prisma 7.10.1 CLI is not installed. Restore the project dependencies before running Prisma commands.',
  );
  process.exit(1);
}

const result = spawnSync(process.execPath, [cli, ...process.argv.slice(2)], {
  stdio: 'inherit',
  cwd: resolve(import.meta.dirname, '..'),
  env: process.env,
});
process.exit(result.status ?? 1);
