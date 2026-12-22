import "@/test-utils/jsdom-setup";

import assert from "node:assert/strict";
import { afterEach, describe, it } from "node:test";
import React from "react";
import { cleanup, fireEvent, render } from "@testing-library/react";
import { I18nProvider } from "@/contexts/I18nContext";
import { SessionExpiryWarning } from "./SessionExpiryWarning";

Object.assign(globalThis, { React });

describe("SessionExpiryWarning", () => {
  afterEach(cleanup);

  it("warns within five minutes and provides a reauthentication action", (t) => {
    const onReauthenticate = t.mock.fn();
    const now = 1_000_000;
    const view = render(
      <I18nProvider>
        <SessionExpiryWarning
          now={now}
          expiresAt={now + 4 * 60_000 + 1}
          onReauthenticate={onReauthenticate}
        />
      </I18nProvider>,
    );

    assert.ok(
      view.getByText(
        "Your session expires in about 5 min. Sign in again now to keep your work.",
      ),
    );
    fireEvent.click(view.getByRole("button", { name: "Sign in again" }));
    assert.equal(onReauthenticate.mock.callCount(), 1);
  });

  it("does not warn when expiry is more than five minutes away or has passed", () => {
    const now = 1_000_000;
    const view = render(
      <I18nProvider>
        <SessionExpiryWarning
          now={now}
          expiresAt={now + 5 * 60_000 + 1}
          onReauthenticate={() => {}}
        />
      </I18nProvider>,
    );
    assert.equal(view.queryByRole("alert"), null);

    view.rerender(
      <I18nProvider>
        <SessionExpiryWarning
          now={now}
          expiresAt={now - 1}
          onReauthenticate={() => {}}
        />
      </I18nProvider>,
    );
    assert.equal(view.queryByRole("alert"), null);
  });
});
