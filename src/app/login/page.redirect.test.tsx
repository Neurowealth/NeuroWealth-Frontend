import "@/test-utils/jsdom-setup";

import assert from "node:assert/strict";
import test from "node:test";
import React, { act, createElement } from "react";
import { cleanup, fireEvent, render } from "@testing-library/react";
import { AppRouterContext } from "next/dist/shared/lib/app-router-context.shared-runtime";
import { SearchParamsContext } from "next/dist/shared/lib/hooks-client-context.shared-runtime";
import { AuthProvider } from "@/contexts";
import { SESSION_STORAGE_KEY } from "@/lib/auth-constants";
import { resetRateLimitStore } from "@/lib/rate-limit";
import LoginPage from "./page";

Object.assign(globalThis, { React });
(globalThis as typeof globalThis & { IS_REACT_ACT_ENVIRONMENT?: boolean })
  .IS_REACT_ACT_ENVIRONMENT = true;

test.beforeEach(() => {
  localStorage.removeItem(SESSION_STORAGE_KEY);
  resetRateLimitStore();
});

test.afterEach(() => {
  cleanup();
  localStorage.removeItem(SESSION_STORAGE_KEY);
  resetRateLimitStore();
});

test("LoginPage — redirects once to the requested destination on sign-in with no pending redirect timer (#1497)", async () => {
  const replaceCalls: string[] = [];
  const router = {
    push: () => {},
    replace: (href: string) => {
      replaceCalls.push(href);
    },
    refresh: () => {},
    prefetch: () => {},
    back: () => {},
    forward: () => {},
  };

  const searchParams = new URLSearchParams(
    "from=%2Fdashboard%2Fportfolio%3Ftab%3Dactivity",
  );

  const view = render(
    createElement(
      AppRouterContext.Provider,
      { value: router },
      createElement(
        SearchParamsContext.Provider,
        { value: searchParams },
        createElement(AuthProvider, null, createElement(LoginPage)),
      ),
    ),
  );

  fireEvent.click(
    view.getByRole("button", { name: /fill demo credentials/i }),
  );

  const form = view.container.querySelector("form");
  assert.ok(form, "login form should be rendered");
  fireEvent.submit(form);

  const deadline = Date.now() + 3000;
  while (replaceCalls.length === 0 && Date.now() < deadline) {
    await act(async () => {
      await new Promise((resolve) => setTimeout(resolve, 50));
    });
  }

  assert.deepEqual(replaceCalls, ["/dashboard/portfolio?tab=activity"]);

  // Simulate navigating away from /login and verify no delayed second redirect fires.
  view.unmount();

  await new Promise((resolve) => setTimeout(resolve, 1000));
  assert.deepEqual(replaceCalls, ["/dashboard/portfolio?tab=activity"]);
});
