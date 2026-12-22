import assert from "node:assert/strict";
import { afterEach, describe, it } from "node:test";
import { cleanup, fireEvent, render, within } from "@testing-library/react";
import React from "react";
import { I18nProvider } from "@/contexts/I18nContext";
import type { Notification } from "@/lib/mock-notifications";
import { STORAGE_KEYS } from "@/lib/storage-keys";
import { setupDomGlobals } from "@/test-setup";
import { NotificationCenter } from "./NotificationCenter";

setupDomGlobals();
Object.assign(globalThis, { React });

function notification(index: number): Notification {
  return {
    id: String(index),
    title: `Alert ${index}`,
    message: `Details for alert ${index}`,
    timestamp: "2026-01-15T12:00:00Z",
    status: "info",
    isRead: false,
  };
}

function renderCenter(items: Notification[]) {
  localStorage.setItem(STORAGE_KEYS.NOTIFICATIONS_LIST, JSON.stringify(items));
  const view = render(
    <I18nProvider>
      <NotificationCenter />
    </I18nProvider>,
  );
  return within(view.getByRole("region", { name: "Notifications" }));
}

describe("NotificationCenter", () => {
  afterEach(() => {
    cleanup();
    localStorage.clear();
  });

  it("shows the empty state without list actions or an unread count", () => {
    const center = renderCenter([]);
    assert.ok(center.getByText("No notifications yet."));
    assert.equal(center.queryByRole("list"), null);
    assert.equal(center.queryByLabelText(/unread/), null);
    assert.equal(center.queryByRole("button", { name: "Mark all as read" }), null);
    assert.equal(center.queryByRole("button", { name: "Load More" }), null);
  });

  it("loads another page and keeps it when returning from preferences", () => {
    const center = renderCenter(Array.from({ length: 7 }, (_, index) => notification(index + 1)));
    assert.equal(center.getAllByRole("listitem").length, 5);
    assert.equal(center.queryByText("Alert 6"), null);
    assert.equal(center.getByLabelText("7 unread").textContent, "7");

    fireEvent.click(center.getByRole("button", { name: "Load More" }));
    assert.equal(center.getAllByRole("listitem").length, 7);
    assert.ok(center.getByText("Alert 7"));
    assert.equal(center.queryByRole("button", { name: "Load More" }), null);

    fireEvent.click(center.getByRole("button", { name: "Open notification preferences" }));
    assert.ok(center.getByRole("heading", { name: "Preferences" }));
    assert.ok(center.getByRole("checkbox", { name: "Transactions" }));
    assert.equal(center.queryByRole("list", { name: "Notification list" }), null);
    assert.equal(center.queryByLabelText(/unread/), null);
    assert.equal(center.queryByRole("button", { name: "Mark all as read" }), null);

    fireEvent.click(center.getByRole("button", { name: "Back to notification list" }));
    assert.ok(center.getByRole("heading", { name: "Notifications" }));
    assert.equal(center.getAllByRole("listitem").length, 7);
    assert.ok(center.getByLabelText("7 unread"));
  });

  it("updates the unread count when marking one notification or the whole list as read", () => {
    const center = renderCenter([notification(1), notification(2)]);
    assert.ok(center.getByLabelText("2 unread"));

    fireEvent.click(center.getByRole("button", { name: /Alert 1/ }));
    assert.ok(center.getByLabelText("1 unread"));
    assert.equal(center.queryByRole("button", { name: /Alert 1/ }), null);

    fireEvent.click(center.getByRole("button", { name: "Mark all as read" }));
    assert.equal(center.queryByLabelText(/unread/), null);
    assert.equal(center.queryByRole("button", { name: /Alert 2/ }), null);
    assert.equal(center.getAllByRole("listitem").length, 2);
  });
});
