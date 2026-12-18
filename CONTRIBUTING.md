# Contributing to NeuroWealth Frontend

> Goal: onboard a new contributor in under five minutes.

## Requirements

| Tool | Version |
|------|---------|
| Node.js | **≥ 22** (matches `engines` in `package.json`) |
| Yarn | **1.22.x** — use Corepack (`corepack enable`) or install directly |

Do not commit `package-lock.json` or `npm-shrinkwrap.json`. `yarn.lock` is the canonical lockfile.

## Getting started

```bash
yarn install   # installs deps and activates Husky git hooks (pre-commit lint, pre-push typecheck)
yarn dev       # start local dev server at http://localhost:3000
```

Copy `.env.example` to `.env.local` and fill in any values you need.
The app runs in demo/mock mode with no backend required by default.

## Commands

| Command | What it does |
|---------|-------------|
| `yarn dev` | Start dev server |
| `yarn build` | Production build |
| `yarn typecheck` | TypeScript — no emit |
| `yarn lint` | ESLint via `next lint` (CI gate) |
| `yarn test` | Node test runner — `src/**/*.test.ts` |
| `yarn validate:config` | Validate JSON config files (package.json, tsconfig.json) |
| `yarn test:e2e` | Run Playwright end-to-end tests (CI gate) |
| `yarn validate:env` | Validate env vars using hand-rolled checks (no Zod — Zod is used only for API request-body validation) |
| `yarn analyze` | Bundle analysis (writes interactive HTML reports to `.next/analyze/`) |
| `yarn check:bundle` | Check `.next/` client JS chunks against gzipped bundle-size budgets |

## CI gates

Every PR runs `frontend-ci.yml` on GitHub Actions:

1. Config validation (`package.json` and `tsconfig.json`)
2. Dependency security audit (`yarn audit --level high`, advisory)
3. `yarn typecheck`
4. `yarn test`
5. `yarn lint`
6. `yarn build`
7. Bundle size budget check (`yarn check:bundle`)
8. `yarn test:e2e` (Playwright E2E tests)

All steps must pass before merge. If CI is red, fix it before requesting review.

## Branch rules

- Target branch for PRs: **`main`**
- Branch from `main`; keep branches short-lived
- Name pattern: `type/short-description` — e.g. `fix/safe-area-nav`, `feat/onboarding-flow`
- Do not push directly to `main` or `master`

## PR checklist

Before opening a PR, confirm:

- [ ] `yarn typecheck` passes locally
- [ ] `yarn lint` passes locally (or lint-staged ran on your staged files)
- [ ] `yarn test` passes locally
- [ ] `yarn build` succeeds (required if you touched routes, layouts, or env vars)
- [ ] `yarn analyze` reviewed if you added/upgraded a dependency or modified shared layouts/bundles
- [ ] `yarn test:e2e` passes locally
- [ ] New behaviour is verifiable — attach screenshots, a test, or written QA steps
- [ ] No new duplicate abstractions introduced without a one-line comment explaining why
- [ ] `.env.example` updated if you added or renamed an env variable

## Code conventions

**Import paths** — use the `@/` alias, never relative `../../` imports across feature boundaries.

**Auth and wallet hooks** — import only from the `@/contexts` barrel:

```ts
// ✅ correct
import { useAuth, useWallet, AuthProvider, WalletProvider } from "@/contexts";

// ❌ wrong — these are enforced by ESLint no-restricted-imports
import { useAuth } from "@/contexts/AuthContext";
import { WalletProvider } from "@/contexts/WalletProvider";
```

**`data-qa` attributes** — kebab-case, describe the flow and action:
`landing-primary-cta-button`, `wallet-connect-button`, `transaction-submit-button`.

**Design tokens** — add new color/spacing tokens to `src/app/globals.css` (`@theme`),
not to `tailwind.config.ts`.

## Bundle size and performance budgets

CI automatically runs `yarn check:bundle` (`scripts/check-bundle-size.mjs`) right after `yarn build`
to measure gzipped client JS sizes (shared chunks, per-route First Load JS, and total emitted chunks),
publish a table to the GitHub Actions job summary, and warn when a budget threshold is exceeded
(pass `--strict` or set `BUNDLE_BUDGET_STRICT=true` to make exceedances fail the build).

Run `yarn analyze` locally and inspect `.next/analyze/` before opening a PR whenever you:

- Add or upgrade a runtime dependency in `package.json`
- Modify root or shared layouts, context providers, or global components
- Add or refactor heavy client modules (charts, wallet adapters, crypto/SDK imports)

## Git hooks (Husky + lint-staged)

`yarn lint` and `yarn typecheck` are CI gates. Husky is already wired up — after `yarn install`,
two local git hooks are active automatically:

- **`pre-commit`** (`.husky/pre-commit`): runs `yarn lint-staged`, linting only your staged JS/TS files for fast commit feedback.
- **`pre-push`** (`.husky/pre-push`): runs `yarn typecheck` (`tsc --noEmit`), catching TypeScript errors locally before pushing to CI.

Skip a hook when needed:

```bash
git commit --no-verify -m "wip: skip pre-commit"
git push --no-verify
```

See the [Dependency note](#dependency-note) below — no extra install required.

<details>
<summary>Verifying the hooks (QA steps)</summary>

1. `yarn install` — the `prepare` script activates Husky automatically.
2. **Pre-commit**: stage a `.ts` or `.tsx` file (`git add src/some-file.ts`) and run `git commit -m "test: lint-staged check"`.
   - Expected: ESLint runs on staged files only. Auto-fixable issues are corrected and re-staged; unfixable violations abort the commit with a clear error.
3. **Pre-push**: run `git push` (or invoke `.husky/pre-push` directly) on a branch with a TypeScript error.
   - Expected: `yarn typecheck` runs and aborts the push if any type errors exist.
4. Confirm CI still passes independently — `yarn lint` and `yarn typecheck` run across the full repo in `frontend-ci.yml`.

</details>

### Dependency note

`husky` and `lint-staged` are in `devDependencies` — no separate install. They
do not run in CI and have zero production bundle impact.

## Issues and backlog

| Resource | Purpose |
|----------|---------|
| [Issue templates](/.github/ISSUE_TEMPLATE/) | Bug, Feature, Frontend task, Design proposal |
| [Backlog](/.github/backlog/) | 50 scoped work items with YAML frontmatter |
| [Audit queue](/.github/audit-issues/) | 30 engineering/platform issues — auth, CI, perf, docs |
| [`.github/ISSUES.md`](/.github/ISSUES.md) | Index and label guide |

When filing a new issue, use the closest template. Add labels that match the
`labels:` frontmatter in backlog and audit files (e.g. `frontend`, `priority-high`).
