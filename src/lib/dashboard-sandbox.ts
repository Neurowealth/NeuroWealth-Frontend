/**
 * Single source of truth for the internal `/dashboard/sandbox/*` production gate.
 *
 * Every other dev-only surface in the app is gated in one place:
 *   - `/demo/*`                      → `src/app/demo/layout.tsx`
 *   - `/dashboard/dev-errors/*`      → `src/app/dashboard/dev-errors/layout.tsx`
 *
 * `/dashboard/sandbox/*` previously carried the check only on
 * `sandbox/page.tsx`, which does not cover child routes such as
 * `sandbox/ui-demo`. This helper lets the sandbox layout gate the whole
 * subtree — including routes added later — from one place, instead of each
 * page re-implementing the same two env lookups.
 */

export const SANDBOX_GATE_ENV_VAR = "NEXT_PUBLIC_ENABLE_DASHBOARD_SANDBOX";

/**
 * Returns `true` when the dashboard sandbox (and its child routes) may render.
 *
 * Allowed when:
 *   - the build is not a production build (`NODE_ENV !== "production"`), or
 *   - the explicit opt-in flag `NEXT_PUBLIC_ENABLE_DASHBOARD_SANDBOX === "true"`.
 *
 * Read at call time (not module scope) so it can be overridden per-render and
 * covered by unit tests.
 */
export function isDashboardSandboxEnabled(): boolean {
  return (
    process.env.NODE_ENV !== "production" ||
    process.env.NEXT_PUBLIC_ENABLE_DASHBOARD_SANDBOX === "true"
  );
}
