import { afterEach, describe, it } from "node:test";
import assert from "node:assert/strict";
import React from "react";
import "@/test-utils/jsdom-setup";
import { cleanup, render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import SupportForm from "./SupportForm";
import { I18nProvider } from "@/contexts/I18nContext";
import { dictionaries } from "@/lib/i18n/messages";

Object.assign(globalThis, { React });

const t = dictionaries.en.help.support;

function renderForm() {
  return render(
    <I18nProvider>
      <SupportForm />
    </I18nProvider>,
  );
}

function field(id: string): HTMLInputElement {
  const element = document.getElementById(id);
  assert.ok(element, `missing #${id}`);
  return element as HTMLInputElement;
}

async function fillValid(user: ReturnType<typeof userEvent.setup>) {
  await user.type(field("support-name"), "Ada Lovelace");
  await user.type(field("support-email"), "ada@example.com");
  await user.type(field("support-subject"), "Deposit question");
  await user.type(field("support-message"), "My deposit has not arrived yet.");
}

describe("SupportForm", () => {
  afterEach(() => cleanup());

  it("reports the required fields on an empty submit", async () => {
    const user = userEvent.setup();
    renderForm();

    await user.click(screen.getByRole("button", { name: t.submit }));

    assert.ok(screen.getAllByText(t.nameRequired).length > 0);
    assert.ok(screen.getAllByText(t.emailRequired).length > 0);
    assert.ok(screen.getAllByText(t.messageRequired).length > 0);
  });

  it("shows a reference id after a valid submit and can start over", async () => {
    const user = userEvent.setup();
    renderForm();
    await fillValid(user);

    await user.click(screen.getByRole("button", { name: t.submit }));
    await waitFor(() => assert.ok(screen.getByText(t.successTitle)), { timeout: 3000 });
    assert.ok(screen.getByText(/^NW-/));

    await user.click(screen.getByRole("button", { name: t.submitAnother }));
    assert.equal(field("support-name").value, "");
  });

  it("blocks submission when the transaction lookup fails", async () => {
    const user = userEvent.setup();
    renderForm();
    await fillValid(user);
    await user.type(field("support-transaction-id"), "TX-404");

    await waitFor(() => assert.ok(screen.getAllByText(t.transactionLookupFailed).length > 0), {
      timeout: 3000,
    });
    await user.click(screen.getByRole("button", { name: t.submit }));

    assert.equal(screen.queryByText(t.successTitle), null);
  });
});
