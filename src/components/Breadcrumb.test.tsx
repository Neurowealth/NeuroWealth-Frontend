import assert from "node:assert/strict";
import { afterEach, describe, it } from "node:test";
import { act, cleanup, fireEvent, render, within } from "@testing-library/react";
import React from "react";
import { setupDomGlobals } from "@/test-setup";
import Breadcrumb from "./Breadcrumb";

setupDomGlobals();

const items = [
  { label: "Home", href: "/" },
  { label: "Dashboard", href: "/dashboard" },
  { label: "Settings", href: "/dashboard/settings" },
  { label: "Security", href: "/dashboard/settings/security" },
  { label: "Sessions", href: "/dashboard/settings/security/sessions" },
];

const showAll = { name: "Show all breadcrumb items" };

describe("Breadcrumb", () => {
  afterEach(cleanup);

  it("links ancestors and identifies the current page on a short trail", () => {
    const view = render(<Breadcrumb items={items.slice(0, 2)} />);
    const trail = within(view.getByRole("navigation", { name: "Breadcrumb" }));

    assert.equal(trail.getByRole("link", { name: "Home" }).getAttribute("href"), "/");
    assert.equal(trail.queryByRole("link", { name: "Dashboard" }), null);
    assert.equal(trail.getByText("Dashboard").closest("[aria-current]")?.getAttribute("aria-current"), "page");
    assert.equal(trail.queryByRole("button", showAll), null);
  });

  it("keeps the first and last segments on desktop and expands the full trail", () => {
    const view = render(<Breadcrumb items={items} />);
    const trail = within(view.getByRole("navigation", { name: "Breadcrumb" }));

    assert.deepEqual(trail.getAllByRole("link").map((link) => link.textContent), ["Home", "Security"]);
    assert.ok(trail.getByText("Sessions"));

    fireEvent.click(trail.getByRole("button", showAll));

    assert.deepEqual(
      trail.getAllByRole("link").map((link) => link.textContent),
      ["Home", "Dashboard", "Settings", "Security"],
    );
    assert.equal(trail.queryByRole("button", showAll), null);
  });

  it("shows only the last two segments on mobile and responds to viewport changes", (t) => {
    const media = Object.assign(new window.EventTarget(), { matches: true });
    const matchMedia = t.mock.method(window, "matchMedia", () => media);
    const view = render(<Breadcrumb items={items} />);
    const trail = within(view.getByRole("navigation", { name: "Breadcrumb" }));

    assert.deepEqual(matchMedia.mock.calls[0].arguments, ["(max-width: 639px)"]);
    assert.deepEqual(trail.getAllByRole("link").map((link) => link.textContent), ["Security"]);
    assert.ok(trail.getByText("Sessions"));
    assert.ok(trail.getByRole("button", showAll));

    act(() => {
      media.matches = false;
      media.dispatchEvent(Object.assign(new window.Event("change"), { matches: false }));
    });

    assert.deepEqual(trail.getAllByRole("link").map((link) => link.textContent), ["Home", "Security"]);
  });
});
