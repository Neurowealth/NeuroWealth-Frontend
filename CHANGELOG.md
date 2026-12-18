# Changelog

All notable changes to NeuroWealth Frontend are documented here.

Format follows [Keep a Changelog](https://keepachangelog.com/en/1.1.0/).
Versions are tagged in GitHub Releases and linked from this file.

---

## [Unreleased]

### Added
- Added dark mode support and theme styling consistency across components (#985, #1062)
- Added localization integration (`useI18n`) across GlobalSearch, NotificationPreferences, and onboarding steps (#942, #994)
- Added comprehensive unit and regression test suites for preferences, command palette dialog, onboarding steps, strategy selector aborted-fetch races, and settings async-state error handling (#901, #975, #986)
- Provider service layer, storage adapters, and onboarding hook refactor (#335, #337, #338, #339; #597)
- Global search and validation system with race-safety / no-results coverage (#520, #515, #365, #366)
- Shared form-field accessibility wiring and chart `aria-label` / `prefers-reduced-motion` support (#498, #594)
- Auth middleware, consolidated Tailwind token sources, and env-example hardening (#511, #510)
- Bundle analyzer support and major dashboard surface work (#497, #496)
- Comprehensive i18n test coverage and dashboard string migration (#584, #587)
- Test coverage for pagination, z-index scale, form field validation, and settings hooks (#667, #668, #670, #671)
- Role/notifications/diagnostics list migration (#701, #696, #698, #699; #762)
- Privacy settings page, cookie consent settings, and SandboxBadge component (#724, #752)
- Preview endpoint caching (#716; #753)
- Initial release hygiene: `CHANGELOG.md` and its process, optional lint-staged setup, POST body/JSON validation, and safe-area CTA/navigation padding (#164, #165, #166, #168)
- Regression coverage for preview cache headers, privacy and cookie-consent settings, role adaptation, notification preferences, release-checklist flows, transaction forms, debounce behavior, and wallet/UI accessibility (#833, #834, #836, #837, #844, #846, #847)
- Strategy history, projected impact, recurring deposits, and multi-wallet RFC (#1410)
- APY alerts, chart export, rebalance preview, and tax-year export (#1411)
- Test coverage for previously untested hooks and components (#1409, #1341, #1302)
- WASM/TS spec validation script and repository security policy (#1457, #1414)
- `?`-triggered keyboard shortcuts cheat-sheet overlay documenting the command palette bindings (#1454)


### Changed
- Refactored wallet connection handling, accessibility, and UI states to align with shared design tokens (#1060)
- Improved ImageCrop keyboard interaction, resize, and move semantics with regression test coverage (#979)
- Made FAQSection and TransactionGuidance category mapping robust by coupling keys instead of relying on array indices (#974)
- Updated onboarding skip action so that per-step skip advances to next step instead of abruptly completing onboarding (#991)
- Consolidated `/signin` into `/login` as the canonical auth route (#381, #508)
- Performance pass: memoized Auth/Sandbox provider values, lazy-loaded GlobalSearch, shared formatters (#588, #589, #586)
- Unified seed strategy across mock services and chart data (#661)
- Aligned signup validation with shared helpers; standardized API validation errors to 400 (#658, #571)
- Unified route metadata and isolated dev-error routes from breadcrumbs (#659, #662)
- Settings theming cleanup and service-layer ID store strategy consistency (#693, #694, #695, #697; #759, #762)
- Client providers, navbar, transaction-flow, and auth-context refactor (#332, #333, #334, #336; #679)
- CI now uses the shared `validate:config` command, documents and runs Playwright in the intended order, and removes duplicate E2E execution (#763, #764, #845, #891)
- Replaced stale documentation and demo-seed guidance, removed `yarn` from runtime dependencies, and reconciled environment, security, and issue-template references (#826, #827, #839, #893, #894)
- StrategyList, TransactionList, and strategy confirmation flows now use shared badges, theme-aware text, and the shared modal stacking/focus patterns (#828, #829, #843)
- Standardized API error presentation and failure logging across portfolio, settings, and transaction flows; malformed cookie-consent state is rejected safely (#834, #840)
- Added shared cross-tab storage synchronization and stale-response protection for settings and async state (#846, #847)
- Upgraded Next.js and `eslint-config-next` to 14.2.35 to address the middleware authentication bypass advisory (#896)
- Added a light-mode surface to the command palette while preserving the dark-mode presentation (#885)
- Formatters now follow the saved display locale and currency (#1298)
- DataTable JSON request validation and behavior improvements (#1339)
- Design token documentation kept in sync with `globals.css` with a drift test (#1328)


### Fixed
- Timestamps from `formatTimestamp()` / `formatSyncLabel()` now include the year; French transaction `domain` copy is translated (with a test that fails on untranslated values); an unset `NEXT_PUBLIC_DEMO_SEED` is documented as using `DEFAULT_SEED` (#1279, #1280, #1281)
- Fixed raw `console.warn` logging in `parseTransactionKind` to use centralized PII-scrubbing logger (#999)
- Fixed production and staging deploy workflows by setting `NEXT_PUBLIC_STELLAR_NETWORK` and `NEXT_PUBLIC_STELLAR_HORIZON_URL` during build (#1000)
- Replaced hand-rolled modal implementation with shared Modal component in security settings (#993)
- Fixed modal detection effect dependency cycles and improved light mode contrast across components (#1062)
- Fixed `parseAmount` hex and scientific notation validation guard dead-code issue (#944)
- Fixed Emergency Support button action by properly binding click handler (#978)
- Synchronized multi-tab storage events and fixed listener leaks in `useNotificationPreferences` (#974, #1057)
- Bounded transaction form inputs, rate-limited preview routes, and hardened client IP extraction for rate limits (#945, #976)
- Resolved NotificationCenter popover accessibility by adding dialog role, focus trap, and Escape key dismissal (#987)
- Guard `useStorageSync` callback against editing state to prevent overwriting active user edits during background sync (#899)
- Remove dead `setAuditService` export and clean up unused audit service bindings (#898)
- Accessibility hardening: modal/drawer focus traps, keyboard-operable controls, navbar touch targets, Switch focus-visible ring (#595, #660, #585, #663)
- Deposit/withdraw `aria-invalid` / `aria-describedby`, notification keyboard semantics, portfolio breakpoint alignment (#594, #523, #564)
- Fetch recovery UX, logger/PII hardening, and API timeout documentation (#389, #390, #357–#360)
- Storage key / sandbox scenario sharing and frontend persistence cleanup (#341–#344, #513)
- CI typecheck/test/lint gate stability (including Next 14 `.eslintrc.json` for `next lint`) (#592, #593)
- Error boundary focus target collision and wallet state a11y (#615, #617; #746, #747)
- Security and E2E issues (#622, #625; #680)
- Transaction stages a11y (#616; #681)
- Switch focus-visible ring (#663)
- Round 3 audit fixes (#684, #687; #757)
- Settings/storage error logging (#755)
- Round-3/round-4 audit follow-ups for dead code, preview caching, diagnostics focus, filter memoization, auth helpers, and responsive layout checks (#832, #833, #835, #837, #844, #845)
- Dialog and tab accessibility: diagnostics tabs, privacy modal focus/Escape handling, keyboard-operable onboarding cards, and focus traps for diagnostics and confirmation dialogs (#803, #804, #802, #812, #843, #844, #846, #895)
- Strategy and notification state reliability: pagination reset, cross-tab preference sync, stale async-response handling, theme preference application, notification toggle names, and duplicate error-page landmark IDs (#771, #772, #773, #774, #775, #777, #778, #846, #847, #848)
- API mutation protection now requires a matching Origin, rate-limits transaction writes, and derives strategy rate-limit keys only from trusted client IP headers (#691, #700, #702, #703, #708, #841, #842, #896)
- Command palette focus is trapped and uses the shared `z-modal` tier (#881, #882, #896)
- Wallet connection DOM mutation, observer scope, amount parsing, and selectable-card accessibility gaps (#877, #878, #879, #880, #895)
- Replaced StrategyList's hand-rolled status colors with shared Badge variants and corrected the misleading PreferenceToggle test comment (#883, #884)
- Light-mode theming for Pagination/FilterChips and datetime components, with DatePicker/DateRangePicker/TimePicker tests (#1413, #1412)
- CSP allowlist, stale issue references, and onboarding i18n corrections (#1412)
- Demo scenario validation consistency in portfolio and transactions; mock history status contradictions resolved (#1357, #1355)
- Keyboard skip-link target restored in demo routes (#1356)
- Landing section links resolved from the dashboard; HeroActions connected to global wallet state (#1354, #1352)
- Tailwind v4 configuration loading (#1353)
- Body scroll lock preserved across nested overlays; wallet modal customization persists across openings (#1351, #1350)
- Skeletons use CSS-module classes instead of bare global names (#1349)
- Connect Wallet disabled outside WalletProvider with an explicit reason (#1348)
- Missing charts barrel export added and docs import paths verified (#1347)
- Defined success badge colors used consistently (#1346)
- Accessibility: status badge labels, duplicate step live region, and pagination fixes (#1344)
- Active strategy label propagated into quotes and contexts (#1342)
- Transaction recovery, wallet feedback, and production diagnostics (#1338)
- Input hint/error linked via `aria-describedby` and `useId` (#1331)
- Realtime stream clock seeding, locale-change preview refresh, and min-deposit validation (#1330)
- Logger message PII scrubbing, `matchMedia` guard, cookie storage guard, and sandbox state validation (#1329)
- Diagnostics panel gated on opt-in build flag and admin role with env/log redaction (#1327)
- Audit load failure now renders an error state with retry (#1326)
- i18n storage failure path (#1325)
- Timestamp year, French transaction copy, and seed documentation (#1304)
- Keyboard menu navigation, segmented control semantics, and dialog/route tests (#1300)
- Mock data, debounce, and rate-limit bugs (#1299)
- Cross-tab storage clear sync on auth (#1297)
- Concurrent notification updates (#1296)


### Removed
- Removed unused `matchesPattern` validator (#973)
- Removed dead exports `bcp47ToAppLocale` and `appLocaleToBcp47Default` from `locale-options.ts` (#974)
- Cleaned up obsolete audit helpers and dead code across settings and transactions (#945, #1062)
- Orphaned service layer module (#727; #749)
- Unused CVD chart-color exports (#725; #751)
- Dead `next/script` import and stale DB/WALLET_ENCRYPTION_KEY secrets (#717; #672, #765)
- Dead service-layer adapters, fake session-sync tests, unused chart exports, duplicate E2E execution, and other audit-identified helpers (#717, #718, #720, #721, #795, #799, #800, #835, #837, #845, #891)
- Stale duplicate QA documentation and the dead `src/useDateFilterMock.ts` helper (#826, #839, #848)

### Security
- Continued dependency and audit hygiene tracked under `docs/security/` (see npm audit policy reviews)
- Auth security docs and demo-seed audit fixes (#666, #672)
- Audit issues remediation (#539, #581, #582, #583; #669, #664)
- Audit docs and demo issues (#666)
- API authentication, Origin/CSRF validation, transaction rate limiting, trusted proxy IP handling, and password-change failure logging (#691, #700, #702, #703, #708, #840, #841, #842)
- Restricted the diagnostics debug bypass, redacted error/stack fields, and hardened mock-auth throttling (#791, #792, #837)
- Hardened wallet connection DOM handling and refreshed the September npm audit policy snapshot (#875, #877, #878, #890, #894, #896)

### Documented
- Corrected inaccurate folder structure diagram in `README.md` (#1008, #1063)
- Updated `docs/deployment.md` pre-release checklist to verify `NEXT_PUBLIC_STELLAR_NETWORK` (#1001)
- Reconciled duplicate cookie-consent checklists into single canonical document (#984)
- Updated preview endpoint documentation and test matrices (#975)
- Folder structure documentation in `README.md` covering all top-level `src/` directories (closes #428)
- Release notes process confirmed as manual Keep a Changelog (closes #427)
- Authenticated dashboard shell verified: protected route, responsive layout (sidebar + top header / mobile bottom nav), skeleton loading states, and error boundary all in place (closes #429)
- Error pages verified: 401, 403, 404, and 500 pages implemented with recovery actions; dev-only mock triggers available at `/dashboard/dev-errors` (closes #449)
- CI and Playwright contribution steps, provider tree, route folders, security reporting, and public environment variables were reconciled (#708, #709, #710, #711, #763, #764, #839, #845, #893)
- Chart accessibility recommendations were verified and marked resolved (#888, #892)
- Pull request and npm audit policy documentation were refreshed for the current repository state (#890, #894, #896)
- Security policy for vulnerability reporting (#1414)
- WASM and TypeScript spec comparison script documented (#1457)


### Process
- Release notes remain manual Keep a Changelog entries under the single, date-free `[Unreleased]` section.
- Given recurring staleness across audit cycles, release automation (such as Changesets or Release Please) is strongly recommended for upcoming releases to automate changelog maintenance from merged PRs.
- This refresh records merged work through PR #1457 (previously documented through #1281).
- Each PR that ships user-visible changes should add an entry here; maintainers fold `[Unreleased]` into a versioned section on release.
