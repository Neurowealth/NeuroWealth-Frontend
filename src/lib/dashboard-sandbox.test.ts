/**
 * Tests for dashboard-sandbox.ts
 *
 * Guards the production gate that protects every internal
 * `/dashboard/sandbox/*` route — including `sandbox/ui-demo`, which previously
 * had no gate of its own.
 */

import { describe, it, afterEach } from "node:test";
import assert from "node:assert";

import { isDashboardSandboxEnabled } from "./dashboard-sandbox";

const ORIGINAL_NODE_ENV = process.env.NODE_ENV;
const ORIGINAL_FLAG = process.env.NEXT_PUBLIC_ENABLE_DASHBOARD_SANDBOX;

function setEnv(
  name: "NODE_ENV" | "NEXT_PUBLIC_ENABLE_DASHBOARD_SANDBOX",
  value?: string,
) {
  // `NODE_ENV` is declared readonly in the ambient Node types; tests need to
  // mutate it, so go through a mutable view (same approach as
  // `sandbox-scenario.test.ts`).
  const env = process.env as Record<string, string | undefined>;

  if (value === undefined) {
    delete env[name];
    return;
  }
  env[name] = value;
}

describe("isDashboardSandboxEnabled", () => {
  afterEach(() => {
    setEnv("NODE_ENV", ORIGINAL_NODE_ENV);
    setEnv("NEXT_PUBLIC_ENABLE_DASHBOARD_SANDBOX", ORIGINAL_FLAG);
  });

  it("allows the sandbox outside production", () => {
    setEnv("NODE_ENV", "development");
    setEnv("NEXT_PUBLIC_ENABLE_DASHBOARD_SANDBOX", undefined);

    assert.equal(isDashboardSandboxEnabled(), true);
  });

  it("allows the sandbox in test builds", () => {
    setEnv("NODE_ENV", "test");
    setEnv("NEXT_PUBLIC_ENABLE_DASHBOARD_SANDBOX", undefined);

    assert.equal(isDashboardSandboxEnabled(), true);
  });

  it("blocks the sandbox in production when the opt-in flag is unset", () => {
    setEnv("NODE_ENV", "production");
    setEnv("NEXT_PUBLIC_ENABLE_DASHBOARD_SANDBOX", undefined);

    assert.equal(isDashboardSandboxEnabled(), false);
  });

  it("blocks the sandbox in production when the opt-in flag is not exactly 'true'", () => {
    setEnv("NODE_ENV", "production");

    for (const value of ["", "false", "1", "TRUE", "yes"]) {
      setEnv("NEXT_PUBLIC_ENABLE_DASHBOARD_SANDBOX", value);
      assert.equal(
        isDashboardSandboxEnabled(),
        false,
        `expected "${value}" to be treated as disabled`,
      );
    }
  });

  it("allows the sandbox in production when explicitly opted in", () => {
    setEnv("NODE_ENV", "production");
    setEnv("NEXT_PUBLIC_ENABLE_DASHBOARD_SANDBOX", "true");

    assert.equal(isDashboardSandboxEnabled(), true);
  });

  it("re-reads the environment on every call", () => {
    setEnv("NODE_ENV", "production");
    setEnv("NEXT_PUBLIC_ENABLE_DASHBOARD_SANDBOX", undefined);

    assert.equal(isDashboardSandboxEnabled(), false);

    setEnv("NEXT_PUBLIC_ENABLE_DASHBOARD_SANDBOX", "true");
    assert.equal(isDashboardSandboxEnabled(), true);
  });
});
