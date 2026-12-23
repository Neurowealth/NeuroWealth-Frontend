import assert from "node:assert/strict";
import test from "node:test";
import React, { createElement } from "react";
import { cleanup, render } from "@testing-library/react";
import { setupDomGlobals } from "@/test-setup";
import { I18nProvider } from "@/contexts/I18nContext";
import { ThemeProvider } from "@/contexts/ThemeProvider";
import { ToastProvider } from "@/components/notifications/ToastProvider";
import { dictionaries } from "@/lib/i18n/messages";
import { STORAGE_KEYS } from "@/lib/storage-keys";
import SettingsPage from "./page";

setupDomGlobals();
Object.assign(globalThis, { React });

function renderSettingsPage() {
  return render(
    createElement(
      I18nProvider,
      null,
      createElement(
        ThemeProvider,
        null,
        createElement(ToastProvider, null, createElement(SettingsPage)),
      ),
    ),
  );
}

for (const locale of ["en", "fr"] as const) {
  test(`settings page uses valid, unique section heading IDs and localized accessible names (${locale})`, () => {
    localStorage.setItem(STORAGE_KEYS.LOCALE, locale);

    try {
      const { getByRole } = renderSettingsPage();
      const t = dictionaries[locale].settings.index;

      const sections = Array.from(document.querySelectorAll("section[aria-labelledby]"));
      const ids = sections.map((section) => section.getAttribute("aria-labelledby") ?? "");

      assert.equal(sections.length, 7);
      for (const id of ids) {
        assert.ok(id.length > 0, "aria-labelledby must be non-empty");
        assert.ok(!/\s/.test(id), `heading id "${id}" must not contain whitespace`);
        assert.ok(document.getElementById(id), `heading #${id} must exist`);
      }
      assert.equal(new Set(ids).size, ids.length, "section heading IDs must be unique");

      const expectedTitles = [
        t.appearance.title,
        t.profile.title,
        t.wallet.title,
        t.notifications.title,
        t.security.title,
        t.region.title,
        t.onboardingTitle,
      ];

      for (const title of expectedTitles) {
        const region = getByRole("region", { name: title });
        assert.ok(region, `expected region with accessible name "${title}"`);
      }
    } finally {
      cleanup();
      localStorage.removeItem(STORAGE_KEYS.LOCALE);
    }
  });
}
