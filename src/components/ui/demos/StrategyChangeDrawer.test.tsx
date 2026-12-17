import { afterEach, describe, it } from "node:test";
import assert from "node:assert/strict";
import React from "react";
import "@/test-utils/jsdom-setup";
import { cleanup, render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { StrategyChangeDrawer } from "./StrategyChangeDrawer";

Object.assign(globalThis, { React });

const applyButton = () =>
  screen.getByRole("button", { name: "Save strategy change" }) as HTMLButtonElement;

const strategyButton = (name: RegExp) => screen.getByRole("button", { name });

describe("StrategyChangeDrawer", () => {
  afterEach(() => cleanup());

  it("renders nothing when closed", () => {
    render(<StrategyChangeDrawer isOpen={false} onClose={() => {}} />);

    assert.equal(screen.queryByRole("dialog"), null);
  });

  it("marks the current strategy and only enables apply after a change", async () => {
    const user = userEvent.setup();
    render(<StrategyChangeDrawer isOpen onClose={() => {}} />);

    assert.equal(strategyButton(/Balanced/).getAttribute("aria-pressed"), "true");
    assert.equal(applyButton().disabled, true);

    await user.click(strategyButton(/Aggressive/));
    assert.equal(strategyButton(/Aggressive/).getAttribute("aria-pressed"), "true");
    assert.equal(applyButton().disabled, false);

    await user.click(strategyButton(/Balanced/));
    assert.equal(applyButton().disabled, true);
  });

  it("goes through saving and saved, then closes", async () => {
    const user = userEvent.setup();
    let closed = 0;
    render(<StrategyChangeDrawer isOpen onClose={() => (closed += 1)} />);

    await user.click(strategyButton(/Conservative/));
    await user.click(applyButton());
    assert.match(applyButton().textContent ?? "", /Saving/);

    await waitFor(() => assert.match(applyButton().textContent ?? "", /Saved!/), {
      timeout: 2500,
    });
    await waitFor(() => assert.equal(closed, 1), { timeout: 2000 });
  });
});
