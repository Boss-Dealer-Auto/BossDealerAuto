# Boss Dealer Autos

Boss Dealer Autos is a pnpm workspace for a public vehicle dealership website and its supporting
administration API. This repository currently contains the application foundations and developer
tooling only; business features, authentication, and database models will be added separately.

## Technology stack

- **Web:** Next.js, React, TypeScript, Tailwind CSS (shadcn/ui ready)
- **API:** NestJS, TypeScript
- **Data:** PostgreSQL and Prisma (schema not yet initialized)
- **Tooling:** pnpm workspaces, ESLint, Prettier, Vitest, GitHub Actions
- **Planned hosting:** Vercel for the web app and Render for the API

## Repository structure

```text
.
├── .github/workflows/ci.yml  # GitHub Actions checks
├── apps/
│   ├── api/                  # NestJS API
│   └── web/                  # Next.js website
├── packages/
│   └── shared/               # Framework-neutral shared TypeScript
├── prisma/                   # Future Prisma schema and migrations
├── eslint.config.mjs         # Shared lint configuration
├── package.json              # Root scripts and pinned tooling
└── pnpm-workspace.yaml       # Workspace membership
```

## Prerequisites

- Node.js 24 LTS (the version is recorded in `.nvmrc`)
- pnpm 11.25.0

Corepack can install the repository's pinned pnpm version:

```bash
corepack enable
corepack prepare pnpm@11.25.0 --activate
```

## Installation

```bash
git clone https://github.com/Boss-Dealer-Auto/BossDealerAuto.git
cd BossDealerAuto
pnpm install --frozen-lockfile
```

For the first install before a lockfile exists, use `pnpm install`. CI and subsequent reproducible
installs should use the frozen command shown above.

## Environment variables

Copy `.env.example` to `.env` and adjust values for your local environment. The committed example
contains development placeholders only. Never commit real passwords, API keys, or production
connection strings.

The current applications do not need a running database. `DATABASE_URL` is reserved for the future
Prisma setup. The API listens on `PORT` (3001 by default), and the browser app can use
`NEXT_PUBLIC_API_URL` to locate it.

## Development commands

Run commands from the repository root:

| Command             | Purpose                                                                      |
| ------------------- | ---------------------------------------------------------------------------- |
| `pnpm dev`          | Start the Next.js and NestJS development servers together                    |
| `pnpm lint`         | Lint all TypeScript, React, and Node.js source files                         |
| `pnpm format`       | Format supported TypeScript, JavaScript, JSON, CSS, Markdown, and YAML files |
| `pnpm format:check` | Verify formatting without changing files                                     |
| `pnpm typecheck`    | Strictly type-check every TypeScript workspace                               |
| `pnpm test:ci`      | Run the API and shared-package smoke tests once                              |
| `pnpm build`        | Build all buildable workspaces in dependency order                           |

The Next.js scaffold does not yet have a meaningful browser test. The NestJS controller test and
shared-package export test provide genuine smoke coverage; more tests should be added with features.

Individual applications can also be targeted, for example:

```bash
pnpm --filter web dev
pnpm --filter api dev
pnpm --filter api test:e2e
```

## Continuous integration

`.github/workflows/ci.yml` runs on every push to `main` and every pull request targeting `main`. It
uses Node.js 24 and pnpm 11.25.0, restores the pnpm dependency cache, performs a frozen-lockfile
install, and then runs formatting, linting, type checking, tests, and builds. The job has read-only
repository access and requires no production credentials or database.

## Solo developer Git workflow

Direct pushes to `main` are intentionally allowed and automatically trigger CI. Because a push
workflow runs after the commit reaches GitHub, these checks are retrospective: they cannot prevent a
broken commit from reaching `main`. Run `pnpm format:check && pnpm lint && pnpm typecheck && pnpm
test:ci && pnpm build` before pushing when practical. Short-lived feature branches and pull requests
are optional when an isolated review cycle would be useful; neither reviews nor branch protection are
required by this setup.
