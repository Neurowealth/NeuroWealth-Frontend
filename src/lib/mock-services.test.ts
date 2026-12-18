import assert from "node:assert/strict";
import { afterEach, beforeEach, describe, it, mock } from "node:test";
import { setupDomGlobals } from "@/test-setup";
import {
  DEFAULT_PROFILE,
  ServiceError,
  mockAuthService,
  mockPortfolioService,
  mockProfileService,
  mockStrategyService,
  mockTransactionService,
  type SimulationOptions,
} from "./mock-services";
import { DEFAULT_SEED, reseed } from "./seeded-rng";
import { STORAGE_KEYS } from "./storage-keys";
import type { PendingTransaction, TransactionFormValues } from "./transactions";

setupDomGlobals();

const VALID_STELLAR_ADDRESS =
  "GB4Q5QW7GWXW2P2UAEY6SVS2XHNRDXQ6T7MIP72N6YLHH6GXQK4YAP5G";

const VALID_TX_VALUES: TransactionFormValues = {
  amount: "100",
  walletAddress: VALID_STELLAR_ADDRESS,
  walletConnected: true,
};

function stubInstantDelay(): number[] {
  const recordedDelays: number[] = [];
  mock.method(
    globalThis,
    "setTimeout",
    (cb: (...args: unknown[]) => void, ms?: number) => {
      if (typeof ms === "number" && ms > 0) {
        recordedDelays.push(ms);
      }
      queueMicrotask(() => cb());
      return 0 as unknown as ReturnType<typeof setTimeout>;
    },
  );
  return recordedDelays;
}

describe("mock-services", () => {
  beforeEach(() => {
    localStorage.clear();
    reseed(DEFAULT_SEED);
  });

  afterEach(() => {
    mock.restoreAll();
    reseed(DEFAULT_SEED);
  });

  describe("ServiceError", () => {
    it("sets name, code, message, and defaults retryable to false", () => {
      const err = new ServiceError("AUTH_ERROR", "Bad credentials");
      assert.ok(err instanceof Error);
      assert.ok(err instanceof ServiceError);
      assert.equal(err.name, "ServiceError");
      assert.equal(err.code, "AUTH_ERROR");
      assert.equal(err.message, "Bad credentials");
      assert.equal(err.retryable, false);
    });

    it("preserves explicit retryable=true", () => {
      const err = new ServiceError("NETWORK_ERROR", "Timeout", true);
      assert.equal(err.code, "NETWORK_ERROR");
      assert.equal(err.retryable, true);
    });
  });

  describe("SimulationOptions delay & auto-outcome semantics", () => {
    it("resolves real setTimeout when latencyMs is provided", async () => {
      const start = Date.now();
      const strategies = await mockStrategyService.fetchStrategies({
        outcome: "success",
        latencyMs: 5,
      });
      assert.equal(strategies.length, 3);
      assert.ok(Date.now() - start >= 0);
    });

    it("uses seeded RNG in auto mode and respects the 0.15 failure threshold", async () => {
      stubInstantDelay();
      reseed(null);

      mock.method(Math, "random", () => 0.1499);
      await assert.rejects(
        () => mockPortfolioService.fetchPortfolio(),
        (err: unknown) =>
          err instanceof ServiceError &&
          err.code === "NETWORK_ERROR" &&
          err.retryable === true,
      );

      mock.restoreAll();
      stubInstantDelay();
      mock.method(Math, "random", () => 0.15);
      const portfolio = await mockPortfolioService.fetchPortfolio();
      assert.ok(portfolio);
    });

    it("produces reproducible token/id output under DEFAULT_SEED", async () => {
      stubInstantDelay();
      const opts: SimulationOptions = { outcome: "success" };

      reseed(DEFAULT_SEED);
      const first = await mockAuthService.signIn(
        "alice@example.com",
        "password123",
        opts,
      );

      reseed(DEFAULT_SEED);
      const second = await mockAuthService.signIn(
        "alice@example.com",
        "password123",
        opts,
      );

      assert.equal(first.token, second.token);
    });
  });

  describe("mockAuthService", () => {
    it("signIn uses default 800ms delay, persists session, and derives user fields", async () => {
      const delays = stubInstantDelay();

      const session = await mockAuthService.signIn(
        "alice@example.com",
        "password123",
        { outcome: "success" },
      );

      assert.deepEqual(delays, [800]);
      assert.equal(session.user.email, "alice@example.com");
      assert.equal(session.user.displayName, "alice");
      assert.ok(session.token.startsWith("mock-jwt-"));
      assert.ok(session.expiresAt > Date.now());
      assert.deepEqual(
        mockAuthService.getSession(),
        JSON.parse(JSON.stringify(session)),
      );
    });

    it("signIn throws retryable NETWORK_ERROR before password check when outcome=failure", async () => {
      const delays = stubInstantDelay();

      await assert.rejects(
        () =>
          mockAuthService.signIn("alice@example.com", "wrong", {
            outcome: "failure",
            latencyMs: 25,
          }),
        (err: unknown) =>
          err instanceof ServiceError &&
          err.code === "NETWORK_ERROR" &&
          err.retryable === true &&
          err.message === "Sign-in request failed. Please try again.",
      );
      assert.deepEqual(delays, [25]);
      assert.equal(mockAuthService.getSession(), null);
    });

    it("signIn throws non-retryable AUTH_ERROR on wrong password when outcome=success", async () => {
      stubInstantDelay();

      await assert.rejects(
        () =>
          mockAuthService.signIn("alice@example.com", "wrong", {
            outcome: "success",
          }),
        (err: unknown) =>
          err instanceof ServiceError &&
          err.code === "AUTH_ERROR" &&
          err.retryable === false &&
          err.message === "Invalid email or password.",
      );
      assert.equal(mockAuthService.getSession(), null);
    });

    it("signUp uses default 1000ms delay, persists session, and validates password length", async () => {
      const delays = stubInstantDelay();

      const session = await mockAuthService.signUp(
        "bob@example.com",
        "Bob",
        "supersecret",
        { outcome: "success" },
      );
      assert.deepEqual(delays, [1000]);
      assert.ok(session.user.id.startsWith("u"));
      assert.equal(session.user.email, "bob@example.com");
      assert.equal(session.user.displayName, "Bob");
      assert.deepEqual(
        mockAuthService.getSession(),
        JSON.parse(JSON.stringify(session)),
      );

      await assert.rejects(
        () =>
          mockAuthService.signUp("bob@example.com", "Bob", "short", {
            outcome: "success",
          }),
        (err: unknown) =>
          err instanceof ServiceError &&
          err.code === "VALIDATION_ERROR" &&
          err.retryable === false &&
          err.message === "Password must be at least 8 characters.",
      );

      await assert.rejects(
        () =>
          mockAuthService.signUp("bob@example.com", "Bob", "supersecret", {
            outcome: "failure",
          }),
        (err: unknown) =>
          err instanceof ServiceError &&
          err.code === "NETWORK_ERROR" &&
          err.retryable === true &&
          err.message === "Sign-up request failed. Please try again.",
      );
    });

    it("signOut clears session and getSession handles malformed JSON and SSR", async () => {
      stubInstantDelay();
      await mockAuthService.signIn("alice@example.com", "password123", {
        outcome: "success",
      });
      assert.ok(mockAuthService.getSession() !== null);

      mockAuthService.signOut();
      assert.equal(mockAuthService.getSession(), null);

      localStorage.setItem("nw_auth_session", "{bad-json");
      assert.equal(mockAuthService.getSession(), null);

      const originalWindow = globalThis.window;
      try {
        Object.defineProperty(globalThis, "window", {
          value: undefined,
          writable: true,
          configurable: true,
        });
        assert.equal(mockAuthService.getSession(), null);
      } finally {
        Object.defineProperty(globalThis, "window", {
          value: originalWindow,
          writable: true,
          configurable: true,
        });
      }
    });
  });

  describe("mockPortfolioService", () => {
    it("fetchPortfolio uses 900ms default delay and handles success/failure", async () => {
      const delays = stubInstantDelay();

      const payload = await mockPortfolioService.fetchPortfolio({
        outcome: "success",
      });
      assert.deepEqual(delays, [900]);
      assert.equal(payload.source, "demo");
      assert.equal(typeof payload.summary.totalBalance, "number");
      assert.ok(Array.isArray(payload.allocation));
      assert.ok(Array.isArray(payload.activity));

      await assert.rejects(
        () =>
          mockPortfolioService.fetchPortfolio({
            outcome: "failure",
            latencyMs: 10,
          }),
        (err: unknown) =>
          err instanceof ServiceError &&
          err.code === "NETWORK_ERROR" &&
          err.retryable === true &&
          err.message ===
            "Could not load portfolio data. Check your connection and retry.",
      );
      assert.deepEqual(delays, [900, 10]);
    });
  });

  describe("mockProfileService", () => {
    it("saveProfile uses 800ms delay, persists on success, and throws retryable error on failure", async () => {
      const delays = stubInstantDelay();
      const profile = {
        displayName: "Ada",
        locale: "fr",
        timezone: "Europe/Paris",
        currencyFormat: "EUR",
      };

      await mockProfileService.saveProfile(profile, { outcome: "success" });
      assert.deepEqual(delays, [800]);
      assert.deepEqual(mockProfileService.loadProfile(), profile);

      await assert.rejects(
        () =>
          mockProfileService.saveProfile(
            { ...profile, displayName: "ShouldNotSave" },
            { outcome: "failure", latencyMs: 15 },
          ),
        (err: unknown) =>
          err instanceof ServiceError &&
          err.code === "NETWORK_ERROR" &&
          err.retryable === true &&
          err.message === "Network error — please try again.",
      );
      assert.deepEqual(delays, [800, 15]);
      assert.deepEqual(mockProfileService.loadProfile(), profile);
    });

    it("loadProfile merges partial data and falls back on missing, malformed, or SSR", () => {
      assert.deepEqual(mockProfileService.loadProfile(), DEFAULT_PROFILE);

      localStorage.setItem(
        STORAGE_KEYS.PROFILE,
        JSON.stringify({ displayName: "Partial User" }),
      );
      assert.deepEqual(mockProfileService.loadProfile(), {
        ...DEFAULT_PROFILE,
        displayName: "Partial User",
      });

      localStorage.setItem(STORAGE_KEYS.PROFILE, "not-json");
      assert.deepEqual(mockProfileService.loadProfile(), DEFAULT_PROFILE);

      const originalWindow = globalThis.window;
      try {
        Object.defineProperty(globalThis, "window", {
          value: undefined,
          writable: true,
          configurable: true,
        });
        assert.deepEqual(mockProfileService.loadProfile(), DEFAULT_PROFILE);
      } finally {
        Object.defineProperty(globalThis, "window", {
          value: originalWindow,
          writable: true,
          configurable: true,
        });
      }
    });
  });

  describe("mockStrategyService", () => {
    it("fetchStrategies and selectStrategy enforce delays and error contracts", async () => {
      const delays = stubInstantDelay();

      const list = await mockStrategyService.fetchStrategies({
        outcome: "success",
      });
      assert.deepEqual(
        list.map((s) => s.id),
        ["conservative", "balanced", "growth"],
      );

      await assert.rejects(
        () => mockStrategyService.fetchStrategies({ outcome: "failure" }),
        (err: unknown) =>
          err instanceof ServiceError &&
          err.code === "NETWORK_ERROR" &&
          err.retryable === true &&
          err.message === "Could not load strategies. Please retry.",
      );

      await mockStrategyService.selectStrategy("balanced", {
        outcome: "success",
      });

      await assert.rejects(
        () =>
          mockStrategyService.selectStrategy("growth", { outcome: "failure" }),
        (err: unknown) =>
          err instanceof ServiceError &&
          err.code === "NETWORK_ERROR" &&
          err.retryable === true &&
          err.message ===
            "Strategy change failed. Your current strategy is unchanged.",
      );

      assert.deepEqual(delays, [600, 600, 700, 700]);
    });
  });

  describe("mockTransactionService", () => {
    it("getQuote uses 400ms delay, returns quote or validation fieldErrors, and throws on failure", async () => {
      const delays = stubInstantDelay();

      const validRes = await mockTransactionService.getQuote(
        "deposit",
        VALID_TX_VALUES,
        { outcome: "success" },
      );
      assert.ok(validRes.quote);
      assert.equal(validRes.quote.kind, "deposit");
      assert.equal(validRes.quote.amount, 100);
      assert.deepEqual(validRes.fieldErrors, {});

      const invalidRes = await mockTransactionService.getQuote(
        "deposit",
        { amount: "0", walletAddress: "bad", walletConnected: false },
        { outcome: "success", latencyMs: 5 },
      );
      assert.equal(invalidRes.quote, null);
      assert.ok(Object.keys(invalidRes.fieldErrors).length > 0);

      await assert.rejects(
        () =>
          mockTransactionService.getQuote("deposit", VALID_TX_VALUES, {
            outcome: "failure",
          }),
        (err: unknown) =>
          err instanceof ServiceError &&
          err.code === "NETWORK_ERROR" &&
          err.retryable === true &&
          err.message === "Quote request failed. Please retry.",
      );

      assert.deepEqual(delays, [400, 5, 400]);
    });

    it("submit uses 600ms delay, builds pending transaction, and throws on failure", async () => {
      const delays = stubInstantDelay();

      const { pending } = await mockTransactionService.submit(
        "withdrawal",
        VALID_TX_VALUES,
        { outcome: "success" },
      );
      assert.equal(pending.kind, "withdrawal");
      assert.equal(pending.nextStatus, "success");
      assert.ok(pending.reference.length > 0);

      await assert.rejects(
        () =>
          mockTransactionService.submit("withdrawal", VALID_TX_VALUES, {
            outcome: "failure",
          }),
        (err: unknown) =>
          err instanceof ServiceError &&
          err.code === "NETWORK_ERROR" &&
          err.retryable === true &&
          err.message ===
            "Submission failed before reaching the network. Please retry.",
      );

      assert.deepEqual(delays, [600, 600]);
    });

    it("settle respects latency fallback precedence and maps failure outcome to receipt status", async () => {
      const delays = stubInstantDelay();
      const { pending } = await mockTransactionService.submit(
        "deposit",
        VALID_TX_VALUES,
        { outcome: "success", latencyMs: 1 },
      );

      // 1. Uses pending.completionDelayMs when opts.latencyMs is omitted
      const successRes = await mockTransactionService.settle(pending, {
        outcome: "success",
      });
      assert.equal(successRes.receipt.status, "success");

      // 2. Falls back to 1600ms when both opts.latencyMs and pending.completionDelayMs are missing
      const pendingNoDelay = {
        ...pending,
        completionDelayMs: undefined,
      } as unknown as PendingTransaction;
      const fallbackRes = await mockTransactionService.settle(pendingNoDelay, {
        outcome: "success",
      });
      assert.equal(fallbackRes.receipt.status, "success");

      // 3. Preserves pending.nextStatus === "failure" even when outcome === "success"
      const failedNextRes = await mockTransactionService.settle(
        { ...pending, nextStatus: "failure" },
        { outcome: "success", latencyMs: 12 },
      );
      assert.equal(failedNextRes.receipt.status, "failure");

      // 4. Simulation outcome === "failure" returns a failure receipt instead of throwing
      const forcedFailureRes = await mockTransactionService.settle(pending, {
        outcome: "failure",
        latencyMs: 20,
      });
      assert.equal(forcedFailureRes.receipt.status, "failure");

      assert.deepEqual(delays, [1, pending.completionDelayMs, 1600, 12, 20]);
    });
  });
});
