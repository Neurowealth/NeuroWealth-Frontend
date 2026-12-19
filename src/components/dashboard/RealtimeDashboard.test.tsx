import "@/test-utils/jsdom-setup";
import assert from "node:assert/strict";
import test from "node:test";
import React, { act } from "react";
import { cleanup, fireEvent, render, within } from "@testing-library/react";
import { AppRouterContext } from "next/dist/shared/lib/app-router-context.shared-runtime";
import { SearchParamsContext } from "next/dist/shared/lib/hooks-client-context.shared-runtime";
import { I18nProvider } from "@/contexts/I18nContext";
import { SandboxProvider } from "@/contexts/SandboxContext";
import { ToastProvider } from "@/components/notifications/ToastProvider";
import { RealtimeDashboard } from "./RealtimeDashboard";

Object.assign(globalThis, { React, IS_REACT_ACT_ENVIRONMENT: true });
test.afterEach(cleanup);

test("RealtimeDashboard starts, logs and announces events, pauses, and clears the stream", (t) => {
  t.mock.method(globalThis, "fetch", () => new Promise<Response>(() => {}));
  t.mock.timers.enable({ apis: ["setTimeout"] });
  const router = {
    back() {},
    forward() {},
    refresh() {},
    push() {},
    replace() {},
    prefetch() {},
  };
  const view = render(
    <AppRouterContext.Provider value={router}>
      <SearchParamsContext.Provider value={new URLSearchParams()}>
        <I18nProvider>
          <SandboxProvider>
            <ToastProvider><RealtimeDashboard /></ToastProvider>
          </SandboxProvider>
        </I18nProvider>
      </SearchParamsContext.Provider>
    </AppRouterContext.Provider>,
  );

  const stream = within(view.getByRole("region", { name: /simulated event stream/i }));
  const start = stream.getByRole("button", { name: /start stream/i });
  const stop = stream.getByRole("button", { name: /stop stream/i });
  assert.ok(stream.getByLabelText(/stream status: idle/i));
  assert.ok(stream.getByText(/no events yet/i));
  assert.equal(start.hasAttribute("disabled"), false);
  assert.equal(stop.hasAttribute("disabled"), true);

  fireEvent.click(start);
  assert.ok(stream.getByLabelText(/stream status: live/i));
  assert.equal(start.hasAttribute("disabled"), true);
  assert.equal(stop.hasAttribute("disabled"), false);

  act(() => t.mock.timers.tick(9_000));
  const log = within(stream.getByRole("list", { name: /event log/i }));
  assert.ok(log.getAllByRole("listitem").length >= 1);
  const readDeltas = () =>
    ["Δ Balance", "Δ Yield", "Δ APY"].map(
      (label) => stream.getByText(label).nextElementSibling?.textContent,
    );
  assert.ok(readDeltas().some((value) => value !== "—"));
  const eventTitle = log.getAllByRole("listitem")[0].querySelector("p")?.textContent;
  assert.ok(eventTitle);
  assert.ok(view.getAllByText(eventTitle, { exact: true }).length >= 2);

  fireEvent.click(stop);
  assert.ok(stream.getByLabelText(/stream status: paused/i));
  const stoppedCount = log.getAllByRole("listitem").length;
  act(() => t.mock.timers.tick(9_000));
  assert.equal(log.getAllByRole("listitem").length, stoppedCount);

  fireEvent.click(stream.getByRole("button", { name: /reset stream/i }));
  assert.ok(stream.getByLabelText(/stream status: idle/i));
  assert.ok(stream.getByText(/no events yet/i));
  assert.equal(stream.queryByRole("list", { name: /event log/i }), null);
  assert.deepEqual(readDeltas(), ["—", "—", "—"]);
});
