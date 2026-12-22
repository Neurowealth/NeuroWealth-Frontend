import assert from "node:assert/strict";
import { afterEach, test } from "node:test";
import React from "react";
import "@/test-utils/jsdom-setup";
import { cleanup, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { I18nProvider } from "@/contexts/I18nContext";
import { dictionaries } from "@/lib/i18n/messages";
import FAQSection from "./FAQSection";

Object.assign(globalThis, { React });

const t = dictionaries.en.help.faq;

function renderFAQ() {
  render(
    <I18nProvider>
      <FAQSection />
    </I18nProvider>,
  );
}

afterEach(() => cleanup());

test("combines category and case-insensitive answer search, then restores results", async () => {
  const user = userEvent.setup();
  renderFAQ();

  const question = /is my wallet secure/i;
  const search = screen.getByRole("textbox", { name: t.searchAria });
  const category = screen.getByRole("combobox", { name: t.filterAria });

  await user.type(search, "INDUSTRY-STANDARD ENCRYPTION");
  assert.ok(screen.getByRole("button", { name: question }));
  assert.ok(screen.getByText(`${t.found} 1 ${t.faqSingular}`));

  await user.selectOptions(category, "transactions");
  assert.equal(screen.queryByRole("button", { name: question }), null);
  assert.ok(screen.getByText(t.noResults));

  await user.clear(search);
  assert.ok(screen.getByRole("button", { name: /what are gas fees/i }));
  assert.equal(screen.queryByRole("button", { name: question }), null);
  assert.equal(screen.queryByText(t.noResults), null);
});

test("expands answers independently and collapses an answer with the keyboard", async () => {
  const user = userEvent.setup();
  renderFAQ();

  const wallet = screen.getByRole("button", { name: /is my wallet secure/i });
  const password = screen.getByRole("button", { name: /forget my password/i });
  const answerId = wallet.getAttribute("aria-controls");
  assert.ok(answerId);
  const answer = document.getElementById(answerId);
  assert.ok(answer);
  assert.equal(wallet.getAttribute("aria-expanded"), "false");
  assert.equal(answer.getAttribute("aria-hidden"), "true");

  wallet.focus();
  await user.keyboard("{Enter}");
  assert.equal(wallet.getAttribute("aria-expanded"), "true");
  assert.equal(answer.getAttribute("aria-hidden"), "false");

  await user.click(password);
  assert.equal(password.getAttribute("aria-expanded"), "true");
  assert.equal(wallet.getAttribute("aria-expanded"), "true");

  wallet.focus();
  await user.keyboard(" ");
  assert.equal(wallet.getAttribute("aria-expanded"), "false");
  assert.equal(answer.getAttribute("aria-hidden"), "true");
  assert.equal(password.getAttribute("aria-expanded"), "true");
});
