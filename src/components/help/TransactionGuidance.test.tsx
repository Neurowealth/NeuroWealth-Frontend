import assert from "node:assert/strict";
import { afterEach, describe, it } from "node:test";
import { cleanup, fireEvent, render } from "@testing-library/react";
import React from "react";
import { I18nProvider } from "@/contexts/I18nContext";
import { setupDomGlobals } from "@/test-setup";
import TransactionGuidance from "./TransactionGuidance";

setupDomGlobals();
Object.assign(globalThis, { React });

function renderGuidance(onContactSupport?: () => void) {
  return render(
    <I18nProvider>
      <TransactionGuidance onContactSupport={onContactSupport} />
    </I18nProvider>,
  );
}

describe("TransactionGuidance", () => {
  afterEach(cleanup);

  it("opens the selected issue, changes details when another issue is selected, and returns to the prompt", () => {
    const view = renderGuidance();
    const prompt = { name: "Select an Issue" };
    assert.ok(view.getByRole("heading", prompt));
    assert.equal(view.queryByRole("button", { name: "Symptoms" }), null);

    fireEvent.click(view.getByRole("heading", { name: "Transaction Stuck Pending" }));
    assert.equal(view.queryByRole("heading", prompt), null);
    assert.ok(view.getByText("MEDIUM PRIORITY"));

    fireEvent.click(view.getByRole("heading", { name: "Insufficient Balance Error" }));
    assert.ok(view.getByText("HIGH PRIORITY"));
    assert.equal(view.queryByText("MEDIUM PRIORITY"), null);

    fireEvent.click(view.getByRole("button", { name: "Back to All Issues" }));
    assert.ok(view.getByRole("heading", prompt));
    assert.equal(view.queryByRole("button", { name: "Back to All Issues" }), null);
  });

  it("opens one troubleshooting section at a time and collapses the active section", () => {
    const view = renderGuidance();
    fireEvent.click(view.getByRole("heading", { name: "Transaction Stuck Pending" }));

    const sections = [
      { name: "Symptoms", item: "No confirmation after multiple refreshes" },
      { name: "Solutions", item: "Check the transaction status on a block explorer like Stellar.expert" },
      { name: "Prevention", item: "Always check network status before making transactions" },
    ];
    const button = (name: string) => view.getByRole("button", { name });

    for (const section of sections) {
      assert.equal(button(section.name).getAttribute("aria-expanded"), "false");
      assert.equal(view.queryByText(section.item), null);
    }
    for (const active of sections) {
      fireEvent.click(button(active.name));
      for (const section of sections) {
        const expanded = section === active;
        assert.equal(button(section.name).getAttribute("aria-expanded"), String(expanded));
        assert.equal(view.queryByText(section.item) !== null, expanded);
      }
    }

    fireEvent.click(button("Prevention"));
    assert.equal(button("Prevention").getAttribute("aria-expanded"), "false");
    assert.equal(view.queryByText(sections[2].item), null);
  });

  it("calls the provided contact-support action from the issue details", (t) => {
    const onContactSupport = t.mock.fn();
    const view = renderGuidance(onContactSupport);
    fireEvent.click(view.getByRole("heading", { name: "Transaction Stuck Pending" }));
    fireEvent.click(view.getByRole("button", { name: "Contact Support" }));
    assert.equal(onContactSupport.mock.callCount(), 1);
  });
});
