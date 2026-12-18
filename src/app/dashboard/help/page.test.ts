import assert from "node:assert/strict";
import test from "node:test";
import React, { createElement } from "react";
import { render, cleanup, fireEvent } from "@testing-library/react";
import { setupDomGlobals } from "@/test-setup";
import { I18nProvider } from "@/contexts/I18nContext";
import { dictionaries } from "@/lib/i18n/messages";
import { STORAGE_KEYS } from "@/lib/storage-keys";
import HelpPage from "./page";

setupDomGlobals();
// tsx compiles the page's JSX with the classic runtime, which expects a global React.
Object.assign(globalThis, { React });

/**
 * Regression test for issue #934: the Transaction Help tab's "Contact Support"
 * button used to navigate to a nonexistent /help#support route. It must now
 * switch the Help Center to its Contact Support tab in place.
 */
test("help page — Contact Support in Transaction Help opens the contact tab", () => {
  const guidance = dictionaries.en.help.guidance;
  const { getByRole, getByText } = render(
    createElement(I18nProvider, null, createElement(HelpPage)),
  );

  fireEvent.click(getByRole("tab", { name: "Transaction Help" }));
  fireEvent.click(getByText(guidance.issues[0].title));
  fireEvent.click(getByRole("button", { name: guidance.contactSupport }));

  const contactTab = getByRole("tab", { name: "Contact Support" });
  assert.equal(contactTab.getAttribute("aria-selected"), "true");

  const contactPanel = document.getElementById("help-panel-contact");
  const transactionsPanel = document.getElementById("help-panel-transactions");
  assert.equal(contactPanel?.hidden, false);
  assert.equal(transactionsPanel?.hidden, true);

  cleanup();
});

/**
 * Regression test for issue #1493: rewritten and added Help FAQ entries must
 * come from the shared locale dictionaries so the French Help page displays
 * localized questions and answers instead of English overrides.
 */
test("help page — French locale displays translated supported-tokens and yield-strategies FAQs (#1493)", () => {
  const frItems = dictionaries.fr.help.faq.items;
  const enItems = dictionaries.en.help.faq.items;
  const frSupported = frItems.find((item) => item.id === "supported-tokens");
  const frStrategies = frItems.find((item) => item.id === "yield-strategies");
  const enSupported = enItems.find((item) => item.id === "supported-tokens");
  const enStrategies = enItems.find((item) => item.id === "yield-strategies");

  assert.ok(frSupported, "fr dictionary must include supported-tokens FAQ");
  assert.ok(frStrategies, "fr dictionary must include yield-strategies FAQ");
  assert.ok(enSupported, "en dictionary must include supported-tokens FAQ");
  assert.ok(enStrategies, "en dictionary must include yield-strategies FAQ");

  localStorage.setItem(STORAGE_KEYS.LOCALE, "fr");

  try {
    const { getByText, queryByText } = render(
      createElement(I18nProvider, null, createElement(HelpPage)),
    );

    const supportedQuestion = getByText(frSupported.q);
    const strategiesQuestion = getByText(frStrategies.q);
    fireEvent.click(supportedQuestion);
    fireEvent.click(strategiesQuestion);

    assert.equal(
      document.getElementById("faq-answer-supported-tokens")?.getAttribute("aria-hidden"),
      "false",
    );
    assert.equal(
      document.getElementById("faq-answer-yield-strategies")?.getAttribute("aria-hidden"),
      "false",
    );
    assert.ok(getByText(frSupported.a));
    assert.ok(getByText(frStrategies.a));

    assert.equal(queryByText(enSupported.q), null);
    assert.equal(queryByText(enStrategies.q), null);
  } finally {
    cleanup();
    localStorage.removeItem(STORAGE_KEYS.LOCALE);
  }
});
