import assert from "node:assert/strict";
import test from "node:test";
import React from "react";
import { cleanup, fireEvent, render } from "@testing-library/react";
import { setupDomGlobals } from "@/test-setup";

setupDomGlobals();

import DateRangePicker, { type DateRange } from "./DateRangePicker";

const now = new Date();
const monthName = (y: number, m: number) =>
  new Date(y, m, 1).toLocaleDateString("en-US", { month: "long", year: "numeric" });
const dayLabel = (y: number, m: number, day: number) =>
  new Date(y, m, day).toLocaleDateString("en-US", { weekday: "long", month: "long", day: "numeric" });
const Y = now.getFullYear();
const M = now.getMonth();

function leftDay(container: HTMLElement, day: number) {
  // first calendar (left month) buttons, in order
  const grid = container.ownerDocument.querySelectorAll('[role="dialog"] button[aria-pressed]');
  return Array.from(grid).find((b) => b.getAttribute("aria-label") === dayLabel(Y, M, day)) as HTMLButtonElement;
}

test("DateRangePicker shows placeholder, toggles dialog, and shows two months", (t) => {
  t.after(cleanup);
  const { getByRole, queryByRole, getByText } = render(<DateRangePicker placeholder="Range" />);
  const trigger = getByRole("button", { name: "Range" });
  assert.equal(trigger.getAttribute("aria-expanded"), "false");
  fireEvent.click(trigger);
  getByRole("dialog", { name: "Date range picker" });
  getByText(monthName(Y, M));
  getByText(monthName(M === 11 ? Y + 1 : Y, (M + 1) % 12));
  fireEvent.click(trigger);
  assert.equal(queryByRole("dialog"), null);
});

test("DateRangePicker is inert when disabled", (t) => {
  t.after(cleanup);
  const { getByRole, queryByRole } = render(<DateRangePicker disabled />);
  fireEvent.click(getByRole("button", { name: "Select date range" }));
  assert.equal(queryByRole("dialog"), null);
});

test("DateRangePicker first click sets start only (no onChange, stays open, shows ellipsis label)", (t) => {
  t.after(cleanup);
  const calls: DateRange[] = [];
  const { getByRole, container } = render(<DateRangePicker onChange={(r) => calls.push(r)} />);
  fireEvent.click(getByRole("button", { name: "Select date range" }));
  fireEvent.click(leftDay(container, 10));
  assert.equal(calls.length, 0);
  getByRole("dialog");
  const label = getByRole("button", { name: /–\s…$/ });
  assert.match(label.getAttribute("aria-label") ?? "", /^[A-Z][a-z]{2} 10, \d{4} – …$/);
});

test("DateRangePicker second click completes the range, fires onChange, and closes", (t) => {
  t.after(cleanup);
  const calls: DateRange[] = [];
  const { getByRole, queryByRole, container } = render(<DateRangePicker onChange={(r) => calls.push(r)} />);
  fireEvent.click(getByRole("button", { name: "Select date range" }));
  fireEvent.click(leftDay(container, 10));
  fireEvent.click(leftDay(container, 20));
  assert.equal(calls.length, 1);
  assert.equal(calls[0].start?.getTime(), new Date(Y, M, 10).getTime());
  assert.equal(calls[0].end?.getTime(), new Date(Y, M, 20).getTime());
  assert.equal(queryByRole("dialog"), null);
  assert.match(getByRole("button", { name: /10, \d{4} – .* 20, \d{4}/ }).getAttribute("aria-label") ?? "", /–/);
});

test("DateRangePicker swaps start/end when the second click is earlier", (t) => {
  t.after(cleanup);
  const calls: DateRange[] = [];
  const { getByRole, container } = render(<DateRangePicker onChange={(r) => calls.push(r)} />);
  fireEvent.click(getByRole("button", { name: "Select date range" }));
  fireEvent.click(leftDay(container, 20));
  fireEvent.click(leftDay(container, 5));
  assert.equal(calls[0].start?.getDate(), 5);
  assert.equal(calls[0].end?.getDate(), 20);
});

test("DateRangePicker clicking after a completed range starts a new selection", (t) => {
  t.after(cleanup);
  const calls: DateRange[] = [];
  const value: DateRange = { start: new Date(Y, M, 3), end: new Date(Y, M, 8) };
  const { getByRole, container } = render(<DateRangePicker value={value} onChange={(r) => calls.push(r)} />);
  fireEvent.click(getByRole("button", { name: /3, \d{4}/ }));
  fireEvent.click(leftDay(container, 12));
  assert.equal(calls.length, 0);
  getByRole("dialog");
  assert.match(getByRole("button", { name: /12, \d{4} – …$/ }).getAttribute("aria-label") ?? "", /12/);
});

test("DateRangePicker marks start and end as pressed", (t) => {
  t.after(cleanup);
  const value: DateRange = { start: new Date(Y, M, 3), end: new Date(Y, M, 8) };
  const { getByRole, container } = render(<DateRangePicker value={value} />);
  fireEvent.click(getByRole("button", { name: /3, \d{4}/ }));
  assert.equal(leftDay(container, 3).getAttribute("aria-pressed"), "true");
  assert.equal(leftDay(container, 8).getAttribute("aria-pressed"), "true");
  assert.equal(leftDay(container, 5).getAttribute("aria-pressed"), "false");
});

test("DateRangePicker navigation moves both months and wraps the year", (t) => {
  t.after(cleanup);
  const { getByRole, getByText } = render(<DateRangePicker />);
  fireEvent.click(getByRole("button", { name: "Select date range" }));
  for (let i = 0; i < 12; i++) fireEvent.click(getByRole("button", { name: "Next month" }));
  getByText(monthName(Y + 1, M));
  for (let i = 0; i < 12; i++) fireEvent.click(getByRole("button", { name: "Previous month" }));
  getByText(monthName(Y, M));
});

test("DateRangePicker Clear emits an empty range and resets the label", (t) => {
  t.after(cleanup);
  const calls: DateRange[] = [];
  const value: DateRange = { start: new Date(Y, M, 3), end: new Date(Y, M, 8) };
  const { getByRole } = render(<DateRangePicker value={value} onChange={(r) => calls.push(r)} />);
  fireEvent.click(getByRole("button", { name: /3, \d{4}/ }));
  fireEvent.click(getByRole("button", { name: "Clear" }));
  assert.deepEqual(calls, [{ start: null, end: null }]);
  getByRole("button", { name: "Select date range" });
});

test("DateRangePicker closes on outside mousedown", (t) => {
  t.after(cleanup);
  const { getByRole, queryByRole } = render(<DateRangePicker />);
  fireEvent.click(getByRole("button", { name: "Select date range" }));
  fireEvent.mouseDown(document.body);
  assert.equal(queryByRole("dialog"), null);
});
