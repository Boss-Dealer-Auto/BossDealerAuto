import { execFileSync } from 'node:child_process';
import { createRequire } from 'node:module';

const require = createRequire(import.meta.url);

execFileSync(
  process.execPath,
  [require.resolve('typescript/bin/tsc'), '-p', 'prisma/tsconfig.seed.json'],
  { stdio: 'inherit' },
);

await import('../dist/seed/prisma/seed.js');
