import assert from "node:assert/strict";
import { afterEach, test } from "node:test";
import React from "react";
import "@/test-utils/jsdom-setup";
import {
  act,
  cleanup,
  fireEvent,
  render,
  renderHook,
  screen,
  within,
} from "@testing-library/react";
import { BaseChart, ChartTooltip, usePrefersReducedMotion } from "./BaseChart";

Object.assign(globalThis, { React });

afterEach(() => cleanup());

test("labels and sizes the chart and offers exports only when named", () => {
  const { rerender } = render(
    <BaseChart aria-label="Portfolio balance" height={240} className="balance-chart">
      <div />
    </BaseChart>,
  );
  const chart = screen.getByRole("img", { name: "Portfolio balance" });
  assert.equal(chart.style.height, "240px");
  assert.ok(chart.classList.contains("balance-chart"));
  assert.equal(screen.queryByRole("button", { name: /download/i }), null);

  rerender(
    <BaseChart aria-label="Portfolio balance" downloadName="portfolio">
      <div />
    </BaseChart>,
  );
  const exportableChart = screen.getByRole("img", { name: "Portfolio balance" });
  assert.equal(within(exportableChart).queryByRole("button", { name: /download/i }), null);
  assert.ok(screen.getByRole("button", { name: "Download PNG" }));
  assert.ok(screen.getByRole("button", { name: "Download SVG" }));
});

test("downloads a named SVG after the chart surface exists", (t) => {
  const click = t.mock.method(window.HTMLAnchorElement.prototype, "click", function (this: HTMLAnchorElement) {
    assert.equal(this.download, "portfolio.svg");
  });
  const svgUrl = t.mock.method(URL, "createObjectURL", () => "blob:portfolio");
  const previous = Object.getOwnPropertyDescriptor(globalThis, "XMLSerializer");
  Object.defineProperty(globalThis, "XMLSerializer", { configurable: true, value: window.XMLSerializer });
  t.after(() => {
    if (previous) Object.defineProperty(globalThis, "XMLSerializer", previous);
    else Reflect.deleteProperty(globalThis, "XMLSerializer");
  });

  render(
    <BaseChart aria-label="Portfolio balance" downloadName="portfolio">
      <div />
    </BaseChart>,
  );
  const button = screen.getByRole("button", { name: "Download SVG" });
  fireEvent.click(button);
  assert.equal(click.mock.callCount(), 0);

  // jsdom cannot measure a Recharts layout, so supply the drawn surface.
  const svg = document.createElementNS("http://www.w3.org/2000/svg", "svg");
  svg.classList.add("recharts-surface");
  screen.getByRole("img", { name: "Portfolio balance" }).append(svg);
  fireEvent.click(button);
  assert.equal(click.mock.callCount(), 1);
  assert.equal(svgUrl.mock.callCount(), 1);
});

test("only shows active tooltip data and applies the formatter when supplied", () => {
  const payload = [{ value: 42, dataKey: "balance", name: "Balance" }];
  const { rerender } = render(<ChartTooltip payload={payload} />);
  assert.equal(screen.queryByText(/Balance/), null);

  rerender(<ChartTooltip active payload={[]} label="Tuesday" />);
  assert.equal(screen.queryByText("Tuesday"), null);

  rerender(<ChartTooltip active payload={payload} label="Tuesday" />);
  assert.ok(screen.getByText("Tuesday"));
  assert.ok(screen.getByText("Balance: 42"));

  rerender(
    <ChartTooltip active payload={payload} formatter={(value, key) => [`$${value}`, `Net ${key}`]} />,
  );
  assert.ok(screen.getByText("Net balance: $42"));
});

test("tracks reduced-motion preference changes and unsubscribes on unmount", (t) => {
  const mediaQuery = Object.assign(new window.EventTarget(), { matches: true });
  t.mock.method(window, "matchMedia", () => mediaQuery);
  const removeListener = t.mock.method(mediaQuery, "removeEventListener");

  const { result, unmount } = renderHook(usePrefersReducedMotion);
  assert.equal(result.current, true);

  act(() => {
    mediaQuery.matches = false;
    mediaQuery.dispatchEvent(new Event("change"));
  });
  assert.equal(result.current, false);

  unmount();
  assert.equal(removeListener.mock.callCount(), 1);
  assert.equal(removeListener.mock.calls[0].arguments[0], "change");
});
