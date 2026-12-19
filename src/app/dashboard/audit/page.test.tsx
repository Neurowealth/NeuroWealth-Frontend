import "@/test-utils/jsdom-setup";

import assert from "node:assert/strict";
import test from "node:test";
import React, { createElement } from "react";
import { cleanup, render, waitFor } from "@testing-library/react";
import { AppRouterContext } from "next/dist/shared/lib/app-router-context.shared-runtime";
// Isolate AuthProvider in unit test without loading WalletProvider's browser-only dependencies.
// eslint-disable-next-line no-restricted-imports
import { AuthProvider } from "@/contexts/AuthContext";
import { I18nProvider } from "@/contexts/I18nContext";
import { SESSION_STORAGE_KEY } from "@/lib/auth-constants";
import { dictionaries } from "@/lib/i18n/messages";
import { adaptMockAuthUser } from "@/lib/user";

if (typeof window !== "undefined" && typeof window.fetch !== "function") {
  Object.defineProperty(window, "fetch", {
    value: globalThis.fetch,
    writable: true,
    configurable: true,
  });
}

Object.assign(globalThis, { React });

const router = {
  push: () => {},
  replace: () => {},
  refresh: () => {},
  prefetch: () => {},
  back: () => {},
  forward: () => {},
};

test.beforeEach(() => {
  const user = adaptMockAuthUser({
    id: "usr_audit_test",
    email: "audit@example.com",
    name: "Audit Tester",
    createdAt: new Date().toISOString(),
  });
  localStorage.setItem(
    SESSION_STORAGE_KEY,
    JSON.stringify({
      user,
      token: "audit-test-token",
      expiresAt: Date.now() + 60_000,
    }),
  );
});

test.afterEach(() => {
  cleanup();
  localStorage.removeItem(SESSION_STORAGE_KEY);
});

test("AuditPage relies on DashboardShell chrome without rendering a duplicate Navbar (#1491)", async () => {
  const { default: AuditPage } = await import("./page");
  const { getByRole, queryByRole } = render(
    createElement(
      AppRouterContext.Provider,
      { value: router },
      createElement(
        AuthProvider,
        null,
        createElement(I18nProvider, null, createElement(AuditPage)),
      ),
    ),
  );

  // Navbar renders <nav aria-label="Main navigation">; DashboardShell provides the top header instead.
  assert.equal(queryByRole("navigation", { name: "Main navigation" }), null);

  await waitFor(
    () => {
      assert.ok(getByRole("heading", { level: 1, name: dictionaries.en.audit.title }));
    },
    { timeout: 3000 },
  );
});
