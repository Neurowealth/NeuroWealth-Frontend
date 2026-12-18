/**
 * Characterization tests for useTransactionFlow, written ahead of extracting
 * it from TransactionFlow.tsx (#334). This hook owns the orchestration layer
 * that was previously tangled directly into the 595-line component: theme/
 * kind/preview <-> route sync, sandbox-scenario simulation, and the
 * quote -> confirm -> submit -> pending -> receipt state machine (including
 * error-recovery retries). These tests pin down that state machine so the
 * extraction (and any future change to it) can be verified against a
 * regression baseline instead of by manual QA alone.
 */
import assert from "node:assert/strict";
import test from "node:test";

import React from "react";
import { renderHook, act } from "@/test-utils/render-hook";
import { I18nProvider } from "@/contexts/I18nContext";
import { useTransactionFlow, type RouteSearchParams, type FlowRouter } from "./useTransactionFlow";
import { dictionaries } from "@/lib/i18n/messages";
import { STORAGE_KEYS } from "@/lib/storage-keys";
import type { PendingTransaction, TransactionQuote } from "@/lib/transactions";

function renderFlowHook(callback: () => ReturnType<typeof useTransactionFlow>) {
  return renderHook(callback, {
    wrapper: ({ children }) => React.createElement(I18nProvider, null, children),
  });
}

const tDomain = dictionaries.en.transactions.domain;

const originalFetch = globalThis.fetch;

test.afterEach(() => {
  globalThis.fetch = originalFetch;
  localStorage.removeItem(STORAGE_KEYS.STRATEGY_PREFERENCE);
  localStorage.removeItem(STORAGE_KEYS.ONBOARDING_USER_STRATEGY);
});

function makeSearchParams(params: Record<string, string> = {}): RouteSearchParams {
  const url = new URLSearchParams(params);
  return {
    get: (key: string) => url.get(key),
    toString: () => url.toString(),
  };
}

function makeRouter(): FlowRouter & { replaceCalls: Array<{ href: string; options?: { scroll?: boolean } }> } {
  const replaceCalls: Array<{ href: string; options?: { scroll?: boolean } }> = [];
  return {
    replaceCalls,
    replace: (href, options) => {
      replaceCalls.push({ href, options });
    },
  };
}

const quote = {
  kind: "deposit",
  amount: 100,
  fee: 1,
  totalDebit: 101,
  netAmount: 100,
  strategyLabel: "Balanced",
  estimatedSettlement: "Instant",
  reference: "NW-DEP-TEST",
  walletAddress: "",
  walletLabel: "Funding wallet",
} satisfies TransactionQuote;

function mockSuccessQuote() {
  globalThis.fetch = async () =>
    new Response(
      JSON.stringify({ success: true, data: { quote } }),
      { status: 200, headers: { "Content-Type": "application/json" } },
    );
}

function mockSuccessSubmit() {
  const pending = {
    kind: quote.kind,
    reference: quote.reference,
    nextStatus: "success",
    completionDelayMs: 1600,
    statusLabel: "Pending on Stellar",
    message: "Submitting deposit",
    failureReason: null,
    quote,
  } satisfies PendingTransaction;
  globalThis.fetch = async () =>
    new Response(
      JSON.stringify({ success: true, data: { pending } }),
      { status: 200, headers: { "Content-Type": "application/json" } },
    );
}

function mockErrorResponse(details: Record<string, string | string[]>) {
  globalThis.fetch = async () =>
    new Response(
      JSON.stringify({
        success: false,
        error: { code: "VALIDATION_FAILED", message: "Invalid payload", details },
      }),
      { status: 400, headers: { "Content-Type": "application/json" } },
    );
}

test("useTransactionFlow — derives theme/kind/preview from search params on mount", () => {
  const { result } = renderFlowHook(() =>
    useTransactionFlow({
      searchParams: makeSearchParams({ theme: "dark", kind: "withdrawal" }),
      router: makeRouter(),
      isSandboxMode: false,
      scenario: "success",
      tDomain,
    }),
  );

  assert.equal(result.current.theme, "dark");
  assert.equal(result.current.kind, "withdrawal");
  assert.equal(result.current.preview, "interactive");
  assert.equal(result.current.stage, "form");
});

test("useTransactionFlow — changing kind syncs the route with the new kind", () => {
  const router = makeRouter();
  const { result } = renderFlowHook(() =>
    useTransactionFlow({
      searchParams: makeSearchParams({ theme: "light", kind: "deposit" }),
      router,
      isSandboxMode: false,
      scenario: "success",
      tDomain,
    }),
  );

  act(() => {
    result.current.handleKindChange("withdrawal");
  });

  assert.equal(result.current.kind, "withdrawal");
  assert.equal(router.replaceCalls.length, 1);
  assert.match(router.replaceCalls[0].href, /kind=withdrawal/);
  assert.equal(router.replaceCalls[0].options?.scroll, false);
});

test("useTransactionFlow — submitting a valid review moves to the confirm stage with a quote", async () => {
  mockSuccessQuote();

  const { result } = renderFlowHook(() =>
    useTransactionFlow({
      searchParams: makeSearchParams({ theme: "light", kind: "deposit" }),
      router: makeRouter(),
      isSandboxMode: false,
      scenario: "success",
      tDomain,
    }),
  );

  act(() => {
    result.current.updateField("amount", "100");
  });

  await act(async () => {
    await result.current.submitReview?.();
  });

  assert.equal(result.current.stage, "confirm");
  assert.equal(result.current.quote?.reference, "NW-DEP-TEST");
});

test("useTransactionFlow — an invalid amount fails validation before any request is sent", async () => {
  let fetchCalled = false;
  globalThis.fetch = async () => {
    fetchCalled = true;
    throw new Error("fetch should not be called for a client-side validation failure");
  };

  const { result } = renderFlowHook(() =>
    useTransactionFlow({
      searchParams: makeSearchParams({ theme: "light", kind: "deposit" }),
      router: makeRouter(),
      isSandboxMode: false,
      scenario: "success",
      tDomain,
    }),
  );

  act(() => {
    result.current.updateField("amount", "");
  });

  await act(async () => {
    await result.current.submitReview?.();
  });

  assert.equal(fetchCalled, false);
  assert.equal(result.current.stage, "form");
  assert.ok(result.current.fieldErrors.amount);
});

test("useTransactionFlow — a failed quote request moves to the error stage with recovery info", async () => {
  mockErrorResponse({ amount: ["Amount exceeds available balance"] });

  const { result } = renderFlowHook(() =>
    useTransactionFlow({
      searchParams: makeSearchParams({ theme: "light", kind: "deposit" }),
      router: makeRouter(),
      isSandboxMode: false,
      scenario: "success",
      tDomain,
    }),
  );

  act(() => {
    result.current.updateField("amount", "100");
  });

  await act(async () => {
    await result.current.submitReview?.();
  });

  assert.equal(result.current.stage, "error");
  assert.ok(result.current.recovery, "recovery UI info is populated on failure");
  assert.equal(result.current.fieldErrors.amount, "Amount exceeds available balance");
});

test("useTransactionFlow — confirming a quote moves to pending, then to success once the completion timer fires", async (t) => {
  mockSuccessQuote();

  const { result } = renderFlowHook(() =>
    useTransactionFlow({
      searchParams: makeSearchParams({ theme: "light", kind: "deposit" }),
      router: makeRouter(),
      isSandboxMode: false,
      scenario: "success",
      tDomain,
    }),
  );

  act(() => {
    result.current.updateField("amount", "100");
  });
  await act(async () => {
    await result.current.submitReview?.();
  });
  assert.equal(result.current.stage, "confirm");

  mockSuccessSubmit();
  const timers = t.mock.timers;
  timers.enable({ apis: ["setTimeout"] });

  await act(async () => {
    await result.current.handleConfirm?.();
  });
  assert.equal(result.current.stage, "pending");
  assert.equal(result.current.pending?.reference, "NW-DEP-TEST");

  act(() => {
    timers.tick(1600);
  });

  assert.equal(result.current.stage, "success");
  assert.equal(result.current.receipt?.reference, "NW-DEP-TEST");
});

test("useTransactionFlow — recovery 'edit' returns to the form stage and clears the failure", async () => {
  mockErrorResponse({ amount: ["Amount exceeds available balance"] });

  const { result } = renderFlowHook(() =>
    useTransactionFlow({
      searchParams: makeSearchParams({ theme: "light", kind: "deposit" }),
      router: makeRouter(),
      isSandboxMode: false,
      scenario: "success",
      tDomain,
    }),
  );

  act(() => {
    result.current.updateField("amount", "100");
  });
  await act(async () => {
    await result.current.submitReview?.();
  });
  assert.equal(result.current.stage, "error");

  act(() => {
    result.current.handleRecoveryAction("edit");
  });

  assert.equal(result.current.stage, "form");
  assert.equal(result.current.recovery, null);
});

test("useTransactionFlow — recovery 'retry' after a failed review re-submits the review", async () => {
  mockErrorResponse({ amount: ["Amount exceeds available balance"] });

  const { result } = renderFlowHook(() =>
    useTransactionFlow({
      searchParams: makeSearchParams({ theme: "light", kind: "deposit" }),
      router: makeRouter(),
      isSandboxMode: false,
      scenario: "success",
      tDomain,
    }),
  );

  act(() => {
    result.current.updateField("amount", "100");
  });
  await act(async () => {
    await result.current.submitReview?.();
  });
  assert.equal(result.current.stage, "error");

  mockSuccessQuote();
  await act(async () => {
    result.current.handleRecoveryAction("retry");
    // retry fires an async submitReview internally; flush microtasks
    await Promise.resolve();
    await Promise.resolve();
  });

  assert.equal(result.current.stage, "confirm");
});

test("useTransactionFlow — a non-interactive preview short-circuits to its snapshot stage without any request", () => {
  let fetchCalled = false;
  globalThis.fetch = async () => {
    fetchCalled = true;
    throw new Error("preview snapshots must not hit the network");
  };

  const { result } = renderFlowHook(() =>
    useTransactionFlow({
      searchParams: makeSearchParams({ theme: "light", kind: "deposit", preview: "confirm" }),
      router: makeRouter(),
      isSandboxMode: false,
      scenario: "success",
      tDomain,
    }),
  );

  assert.equal(fetchCalled, false);
  assert.equal(result.current.preview, "confirm");
  assert.equal(result.current.stage, "confirm");
  assert.ok(result.current.quote, "confirm preview snapshot includes a quote");
});

test("useTransactionFlow — recovery 'support' navigates to a mailto link containing the support address and error reference", async () => {
  // Intercept window.location.href assignments — jsdom rejects mailto: navigation,
  // so we proxy window to capture the value without triggering a real navigation.
  const locationHrefs: string[] = [];
  const realWindow = globalThis.window;
  const mockWindow = new Proxy(realWindow, {
    get(target, prop) {
      if (prop === "location") {
        return new Proxy(target.location, {
          set(_t, p, value) {
            if (p === "href") { locationHrefs.push(value as string); return true; }
            return Reflect.set(_t, p, value);
          },
        });
      }
      return Reflect.get(target, prop);
    },
  });
  Object.defineProperty(globalThis, "window", { value: mockWindow, writable: true, configurable: true });

  try {
    mockErrorResponse({ amount: ["Amount exceeds available balance"] });

    const { result } = renderFlowHook(() =>
      useTransactionFlow({
        searchParams: makeSearchParams({ theme: "light", kind: "deposit" }),
        router: makeRouter(),
        isSandboxMode: false,
        scenario: "success",
        tDomain,
      }),
    );

    act(() => { result.current.updateField("amount", "100"); });
    await act(async () => { await result.current.submitReview?.(); });
    assert.equal(result.current.stage, "error");

    act(() => { result.current.handleRecoveryAction("support"); });

    assert.equal(locationHrefs.length, 1, "window.location.href was set exactly once");
    const href = locationHrefs[0];
    assert.match(href, /^mailto:/, "link must use the mailto: scheme");
    assert.match(href, /neurowealth\.com/, "link must address the support inbox");
    assert.match(href, /subject=/, "link must include an encoded subject");
    assert.match(href, /Transaction%20issue/, "subject must identify the issue type");
    assert.match(href, /body=/, "link must include an encoded body");
    assert.match(href, /deposit/, "body must include the transaction kind");
  } finally {
    Object.defineProperty(globalThis, "window", { value: realWindow, writable: true, configurable: true });
  }
});

test("useTransactionFlow — submitReview and handleConfirm are no-ops while a non-interactive preview is active", async () => {
  let fetchCalled = false;
  globalThis.fetch = async () => {
    fetchCalled = true;
    throw new Error("non-interactive preview must not hit the network");
  };

  const { result } = renderFlowHook(() =>
    useTransactionFlow({
      searchParams: makeSearchParams({ theme: "light", kind: "deposit", preview: "success" }),
      router: makeRouter(),
      isSandboxMode: false,
      scenario: "success",
      tDomain,
    }),
  );

  const stageBefore = result.current.stage;

  await act(async () => {
    await result.current.submitReview?.();
    await result.current.handleConfirm?.();
  });

  assert.equal(fetchCalled, false);
  assert.equal(result.current.stage, stageBefore);
});

test("useTransactionFlow — sandbox mode 'loading' scenario sets submitting state and message, clearing after 3s", (t) => {
  const timers = t.mock.timers;
  timers.enable({ apis: ["setTimeout"] });

  const { result } = renderFlowHook(() =>
    useTransactionFlow({
      searchParams: makeSearchParams({ theme: "light", kind: "deposit" }),
      router: makeRouter(),
      isSandboxMode: true,
      scenario: "loading",
      tDomain,
    }),
  );

  assert.equal(result.current.isSubmitting, true);
  assert.equal(result.current.requestMessage, "Loading transaction data...");

  act(() => {
    timers.tick(3000);
  });

  assert.equal(result.current.isSubmitting, false);
  assert.equal(result.current.requestMessage, null);
});

test("useTransactionFlow — sandbox mode 'timeout' scenario sets submitting state and message, updating after 5s", (t) => {
  const timers = t.mock.timers;
  timers.enable({ apis: ["setTimeout"] });

  const { result } = renderFlowHook(() =>
    useTransactionFlow({
      searchParams: makeSearchParams({ theme: "light", kind: "deposit" }),
      router: makeRouter(),
      isSandboxMode: true,
      scenario: "timeout",
      tDomain,
    }),
  );

  assert.equal(result.current.isSubmitting, true);
  assert.equal(result.current.requestMessage, "Request timed out. Please try again.");

  act(() => {
    timers.tick(5000);
  });

  assert.equal(result.current.isSubmitting, false);
  assert.equal(
    result.current.requestMessage,
    "Connection timeout. Please check your network and retry.",
  );
});

test("useTransactionFlow — sandbox mode 'partial-failure' scenario sets stage to form and sets warning message", () => {
  const { result } = renderFlowHook(() =>
    useTransactionFlow({
      searchParams: makeSearchParams({ theme: "light", kind: "deposit" }),
      router: makeRouter(),
      isSandboxMode: true,
      scenario: "partial-failure",
      tDomain,
    }),
  );

  assert.equal(result.current.stage, "form");
  assert.equal(
    result.current.requestMessage,
    "Partial service degradation. Some features may be unavailable.",
  );
});

test("useTransactionFlow — sandbox mode 'empty' scenario resets form, quote, pending, receipt, and sets empty message", () => {
  const { result } = renderFlowHook(() =>
    useTransactionFlow({
      searchParams: makeSearchParams({ theme: "light", kind: "deposit" }),
      router: makeRouter(),
      isSandboxMode: true,
      scenario: "empty",
      tDomain,
    }),
  );

  assert.equal(result.current.stage, "form");
  assert.equal(result.current.quote, null);
  assert.equal(result.current.pending, null);
  assert.equal(result.current.receipt, null);
  assert.equal(result.current.requestMessage, "No transaction data available.");
});

test("useTransactionFlow — propagates stored strategy preference into context, preview quotes, and API requests", async () => {
  localStorage.setItem(STORAGE_KEYS.STRATEGY_PREFERENCE, "conservative");

  const previewHook = renderFlowHook(() =>
    useTransactionFlow({
      searchParams: makeSearchParams({ theme: "light", kind: "deposit", preview: "success" }),
      router: makeRouter(),
      isSandboxMode: false,
      scenario: "success",
      tDomain,
    }),
  );

  assert.equal(previewHook.result.current.context.strategyLabel, "Conservative");
  assert.equal(previewHook.result.current.quote?.strategyLabel, "Conservative");
  assert.equal(previewHook.result.current.pending?.quote.strategyLabel, "Conservative");
  assert.equal(previewHook.result.current.receipt?.quote.strategyLabel, "Conservative");

  const sentBodies: Array<Record<string, unknown>> = [];
  globalThis.fetch = async (_input, init) => {
    const parsed = JSON.parse(String(init?.body ?? "{}")) as Record<string, unknown>;
    sentBodies.push(parsed);
    const activeQuote: TransactionQuote = {
      ...quote,
      strategyLabel: String(parsed.strategyLabel ?? "Balanced"),
    };
    if (parsed.intent === "submit") {
      return new Response(
        JSON.stringify({
          success: true,
          data: {
            pending: {
              kind: activeQuote.kind,
              reference: activeQuote.reference,
              nextStatus: "success",
              completionDelayMs: 1600,
              statusLabel: "Pending on Stellar",
              message: "Submitting deposit",
              failureReason: null,
              quote: activeQuote,
            },
          },
        }),
        { status: 200, headers: { "Content-Type": "application/json" } },
      );
    }
    return new Response(
      JSON.stringify({ success: true, data: { quote: activeQuote } }),
      { status: 200, headers: { "Content-Type": "application/json" } },
    );
  };

  localStorage.removeItem(STORAGE_KEYS.STRATEGY_PREFERENCE);
  localStorage.setItem(STORAGE_KEYS.ONBOARDING_USER_STRATEGY, "growth");

  const liveHook = renderFlowHook(() =>
    useTransactionFlow({
      searchParams: makeSearchParams({ theme: "light", kind: "deposit" }),
      router: makeRouter(),
      isSandboxMode: false,
      scenario: "success",
      tDomain,
    }),
  );

  assert.equal(liveHook.result.current.context.strategyLabel, "Growth");

  act(() => {
    liveHook.result.current.updateField("amount", "100");
  });

  await act(async () => {
    await liveHook.result.current.submitReview?.();
  });
  assert.equal(liveHook.result.current.quote?.strategyLabel, "Growth");
  assert.equal(sentBodies[0]?.strategyLabel, "Growth");

  await act(async () => {
    await liveHook.result.current.handleConfirm?.();
  });
  assert.equal(liveHook.result.current.pending?.quote.strategyLabel, "Growth");
  assert.equal(sentBodies[1]?.strategyLabel, "Growth");
});

test("useTransactionFlow — loads wallet trustline balances, updates availableAmount & max on asset selection, and wires sendPayment on deposit confirm (#1432)", async () => {
  const usdcIssuer = "GA5ZSEJYB37JRC5AVCIA5MOP4RHTM335X2KGX3IHOJAPP5RE34K4KZVN";
  const sentPayments: Array<Record<string, unknown>> = [];
  const sentBodies: Array<Record<string, unknown>> = [];

  globalThis.fetch = async (_input, init) => {
    const parsed = JSON.parse(String(init?.body ?? "{}")) as Record<string, unknown>;
    sentBodies.push(parsed);
    const activeQuote: TransactionQuote = {
      ...quote,
      amount: 50,
      asset: { code: "USDC", issuer: usdcIssuer },
    };
    if (parsed.intent === "submit") {
      return new Response(
        JSON.stringify({
          success: true,
          data: {
            pending: {
              kind: activeQuote.kind,
              reference: activeQuote.reference,
              nextStatus: "success",
              completionDelayMs: 1600,
              statusLabel: "Pending on Stellar",
              message: "Submitting deposit",
              failureReason: null,
              quote: activeQuote,
            },
          },
        }),
        { status: 200, headers: { "Content-Type": "application/json" } },
      );
    }
    return new Response(
      JSON.stringify({ success: true, data: { quote: activeQuote } }),
      { status: 200, headers: { "Content-Type": "application/json" } },
    );
  };

  const { result } = renderFlowHook(() =>
    useTransactionFlow({
      searchParams: makeSearchParams({ theme: "light", kind: "deposit" }),
      router: makeRouter(),
      isSandboxMode: false,
      scenario: "success",
      tDomain,
      walletOverride: {
        connected: true,
        balances: [
          { balance: "120.0000000", asset_type: "native" },
          {
            balance: "250.5000000",
            asset_type: "credit_alphanum4",
            asset_code: "USDC",
            asset_issuer: usdcIssuer,
          },
        ],
        sendPayment: async (opts) => {
          sentPayments.push(opts as unknown as Record<string, unknown>);
          return {} as never;
        },
      },
    }),
  );

  assert.equal(result.current.assetOptions.length, 2);
  assert.equal(result.current.context.availableAmount, 120);

  act(() => {
    result.current.updateField("asset", { code: "USDC", issuer: usdcIssuer });
  });

  assert.equal(result.current.context.availableAmount, 250.5);

  act(() => {
    result.current.handleMaxAmount();
  });
  assert.equal(result.current.formValues.amount, "250.50");

  act(() => {
    result.current.updateField("amount", "50");
  });

  await act(async () => {
    await result.current.submitReview?.();
  });
  assert.equal(result.current.stage, "confirm");

  await act(async () => {
    await result.current.handleConfirm?.();
  });
  assert.equal(sentPayments.length, 1);
  assert.deepEqual(sentPayments[0]?.asset, { code: "USDC", issuer: usdcIssuer });
  assert.equal(sentPayments[0]?.amount, "50");
  assert.equal(result.current.stage, "pending");
});

test("useTransactionFlow — handleAddTrustline calls wallet.addTrustline and selects the newly trusted asset (#1432)", async () => {
  const usdcIssuer = "GA5ZSEJYB37JRC5AVCIA5MOP4RHTM335X2KGX3IHOJAPP5RE34K4KZVN";
  const addedAssets: Array<{ code: string; issuer: string }> = [];

  const { result } = renderFlowHook(() =>
    useTransactionFlow({
      searchParams: makeSearchParams({ theme: "light", kind: "deposit" }),
      router: makeRouter(),
      isSandboxMode: false,
      scenario: "success",
      tDomain,
      walletOverride: {
        connected: true,
        balances: [{ balance: "100.0000000", asset_type: "native" }],
        addTrustline: async (asset) => {
          addedAssets.push(asset);
          return {} as never;
        },
      },
    }),
  );

  assert.equal(result.current.canAddTrustline, true);

  await act(async () => {
    await result.current.handleAddTrustline({ code: "usdc", issuer: usdcIssuer });
  });

  assert.deepEqual(addedAssets, [{ code: "USDC", issuer: usdcIssuer }]);
  assert.deepEqual(result.current.formValues.asset, {
    code: "USDC",
    issuer: usdcIssuer,
  });
});
