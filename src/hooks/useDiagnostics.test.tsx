import { afterEach, describe, it } from "node:test";
import assert from "node:assert/strict";
import "@/test-utils/jsdom-setup";
import { act, cleanup, renderHook } from "@testing-library/react";
import { useDiagnostics } from "./useDiagnostics";
import { logger } from "@/lib/logger";
import { analytics } from "@/lib/analytics";

describe("useDiagnostics", () => {
  afterEach(() => cleanup());

  it("collects logs newest first with PII redacted, and clears them", () => {
    const { result } = renderHook(() => useDiagnostics());

    act(() => {
      logger.error("first");
      logger.error("contact jane@example.com");
    });

    assert.equal(result.current.logs.length, 2);
    assert.equal(result.current.logs[1].message, "first");
    assert.ok(!result.current.logs[0].message.includes("jane@example.com"));

    act(() => result.current.clearLogs());
    assert.deepEqual(result.current.logs, []);
  });

  it("collects analytics events, keeps the last 50, and clears them", () => {
    const { result } = renderHook(() => useDiagnostics());

    act(() => {
      for (let i = 0; i < 55; i += 1) analytics.track(`event_${i}`);
    });

    assert.equal(result.current.events.length, 50);
    assert.equal(result.current.events[0].name, "event_54");

    act(() => result.current.clearEvents());
    assert.deepEqual(result.current.events, []);
  });

  it("never exposes the real environment", () => {
    const { result } = renderHook(() => useDiagnostics());

    assert.deepEqual(result.current.env, {
      nodeEnv: "[redacted]",
      userAgent: "[redacted]",
    });
  });
});
