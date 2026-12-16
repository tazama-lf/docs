<!-- SPDX-License-Identifier: Apache-2.0 -->
# Repository baseline templates

This folder holds the canonical baseline files used to seed a new `tazama-lf`
repository. They are referenced by the
[New Repository Setup Guide](../Guides/new-repository-setup-guide.md) and are the
single source of truth for what a healthy Tazama TypeScript repository looks like.

## How to use

1. Copy the files from `common/` into every new TypeScript repository.
2. If the repository is a **service** (produces a Docker image / deployable
   workload), also copy the files from `service/`.
3. If the repository is a **library** (published to GitHub Packages), also copy
   the file(s) from `library/`.
4. Replace every `<placeholder>` (for example `<repo>`, `<port>`,
   `<description>`, `<registry>`, `<tag>`) with the real values for the
   repository.
5. Commit the baseline with a DCO sign-off (`git commit -s`) while `dev` is still
   writable - that is, **before** branch protection is applied.

> The `.husky/` hook files are stored here as plain text. After copying, make
> sure they are executable and that `npm install` has run (the `prepare` script
> installs Husky).

## Known audit advisories

A fresh baseline reports moderate `npm audit` advisories in the Jest dev
tooling chain (`glob` / `minimatch`). `npm audit fix` cannot resolve them, and
the production tree is unaffected: `npm audit --omit=dev` is clean.

## What is NOT in this folder

The following are delivered automatically by the `tazama-lf/workflows`
repository via `sync-workflows.yml` and must **not** be seeded by hand:

- everything under `.github/workflows/`
- `.codacy.yml` (copied to the repository root by the sync workflow)

## Contents

### `common/` - every TypeScript repository

| File | Purpose |
| --- | --- |
| `.github/CODEOWNERS` | Routes reviews to the code-owner teams |
| `.github/PULL_REQUEST_TEMPLATE.md` | Standard PR checklist |
| `.github/dependabot.yml` | Weekly npm updates targeting `dev`, ignoring `@tazama-lf/*` |
| `LICENSE` | Apache-2.0 licence text |
| `README.md` | Repository readme skeleton |
| `package.json` | Scripts and baseline dev tooling (skeleton) |
| `src/index.ts` | Placeholder entry point so `npm run build` succeeds before application code lands; replace it with the real entry point |
| `tsconfig.json` | TypeScript compiler configuration |
| `jest.config.ts` | Jest test configuration |
| `eslint.config.mjs` | ESLint (flat config) ruleset |
| `.prettierrc.json` | Prettier formatting rules |
| `.prettierignore` | Paths excluded from Prettier |
| `.editorconfig` | Editor defaults (LF, 2-space indent) |
| `commitlint.config.js` | Conventional Commits enforcement |
| `.husky/pre-commit` | Runs `lint-staged` |
| `.husky/commit-msg` | Runs `commitlint` |
| `.husky/pre-push` | Runs the test suite |
| `.npmrc` | Points `@tazama-lf` at GitHub Packages |
| `.gitignore` | Standard Node/TypeScript ignores |
| `.markdownlint.json` | Markdown lint configuration |

### `service/` - service (deployable) repositories only

| File | Purpose |
| --- | --- |
| `Dockerfile` | Multi-stage build on a distroless runtime |
| `.dockerignore` | Build-context exclusions |
| `docker-compose.yaml` | Local run definition |
| `.env.template` | Environment variable reference |
| `deployment.yaml` | Kubernetes Deployment manifest |
| `service.yaml` | Kubernetes Service manifest |

### `library/` - published library repositories only

| File | Purpose |
| --- | --- |
| `.npmignore` | Files excluded from the published package |
