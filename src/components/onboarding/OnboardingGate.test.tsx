import { afterEach, beforeEach, describe, it } from "node:test";
import assert from "node:assert/strict";
import React from "react";
import "@/test-utils/jsdom-setup";
import { cleanup, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { OnboardingGate } from "./OnboardingGate";
import { I18nProvider } from "@/contexts/I18nContext";
import { isOnboardingCompleted, saveOnboardingState } from "@/lib/onboarding-state";

Object.assign(globalThis, { React });

function renderGate() {
  return render(
    <I18nProvider>
      <OnboardingGate>
        <p>protected content</p>
      </OnboardingGate>
    </I18nProvider>,
  );
}

describe("OnboardingGate", () => {
  beforeEach(() => localStorage.clear());
  afterEach(() => cleanup());

  it("renders children once onboarding is completed", () => {
    saveOnboardingState({ completed: true });
    renderGate();

    assert.ok(screen.getByText("protected content"));
    assert.equal(screen.queryByRole("button", { name: "Skip All" }), null);
  });

  it("shows the flow to first-time users and hides the children", () => {
    renderGate();

    assert.ok(screen.getByRole("button", { name: "Skip All" }));
    assert.equal(screen.queryByText("protected content"), null);
  });

  it("persists completion and shows the children after skipping", async () => {
    const user = userEvent.setup();
    renderGate();

    await user.click(screen.getByRole("button", { name: "Skip All" }));

    assert.ok(screen.getByText("protected content"));
    assert.equal(isOnboardingCompleted(), true);
  });
});
