import assert from "node:assert/strict";
import test from "node:test";
import React from "react";
import { cleanup, fireEvent, render } from "@testing-library/react";
import { setupDomGlobals } from "@/test-setup";

setupDomGlobals();

import DatePicker from "./DatePicker";

const MONTHS = ["January","February","March","April","May","June","July","August","September","October","November","December"];
const d = (y: number, m: number, day: number) => new Date(y, m, day);

test("DatePicker shows placeholder and opens/closes the dialog", (t) => {
  t.after(cleanup);
  const { getByRole, queryByRole } = render(<DatePicker placeholder="Choose" />);
  const trigger = getByRole("button", { name: "Choose" });
  assert.equal(trigger.getAttribute("aria-expanded"), "false");
  fireEvent.click(trigger);
  getByRole("dialog", { name: "Date picker" });
  assert.equal(trigger.getAttribute("aria-expanded"), "true");
  fireEvent.click(trigger);
  assert.equal(queryByRole("dialog"), null);
});

test("DatePicker is inert when disabled", (t) => {
  t.after(cleanup);
  const { getByRole, queryByRole } = render(<DatePicker disabled />);
  const trigger = getByRole("button", { name: "Select date" }) as HTMLButtonElement;
  assert.equal(trigger.disabled, true);
  fireEvent.click(trigger);
  assert.equal(queryByRole("dialog"), null);
});

test("DatePicker shows the selected value's month and formatted label", (t) => {
  t.after(cleanup);
  const { getByRole, getByText } = render(<DatePicker value={d(2024, 1, 14)} />);
  const trigger = getByRole("button", { name: "Selected date: Feb 14, 2024" });
  getByText("Feb 14, 2024");
  fireEvent.click(trigger);
  getByText("February 2024");
  const day = getByRole("button", { name: "Wednesday, February 14" });
  assert.equal(day.getAttribute("aria-pressed"), "true");
  assert.equal(getByRole("button", { name: "Thursday, February 15" }).getAttribute("aria-pressed"), "false");
});

test("DatePicker renders correct day count (leap February) and month navigation wraps years", (t) => {
  t.after(cleanup);
  const { getByRole, getByText, getAllByRole } = render(<DatePicker value={d(2024, 1, 10)} />);
  fireEvent.click(getByRole("button", { name: /Selected date/ }));
  const dayButtons = () => getAllByRole("grid")[0].querySelectorAll("button");
  assert.equal(dayButtons().length, 29);

  fireEvent.click(getByRole("button", { name: "Previous month" }));
  getByText("January 2024");
  assert.equal(dayButtons().length, 31);
  fireEvent.click(getByRole("button", { name: "Previous month" }));
  getByText("December 2023");
  fireEvent.click(getByRole("button", { name: "Next month" }));
  fireEvent.click(getByRole("button", { name: "Next month" }));
  fireEvent.click(getByRole("button", { name: "Next month" }));
  getByText("February 2024");
});

test("DatePicker selecting a day calls onChange and closes", (t) => {
  t.after(cleanup);
  const calls: (Date | null)[] = [];
  const { getByRole, queryByRole } = render(<DatePicker value={d(2024, 1, 14)} onChange={(v) => calls.push(v)} />);
  fireEvent.click(getByRole("button", { name: /Selected date/ }));
  fireEvent.click(getByRole("button", { name: "Friday, February 23" }));
  assert.equal(calls.length, 1);
  assert.equal(calls[0]?.getTime(), d(2024, 1, 23).getTime());
  assert.equal(queryByRole("dialog"), null);
});

test("DatePicker disables days outside minDate/maxDate and ignores clicks on them", (t) => {
  t.after(cleanup);
  const calls: (Date | null)[] = [];
  const { getByRole } = render(
    <DatePicker value={d(2024, 1, 14)} minDate={d(2024, 1, 10)} maxDate={d(2024, 1, 20)} onChange={(v) => calls.push(v)} />,
  );
  fireEvent.click(getByRole("button", { name: /Selected date/ }));
  const before = getByRole("button", { name: "Friday, February 9" }) as HTMLButtonElement;
  const after = getByRole("button", { name: "Wednesday, February 21" }) as HTMLButtonElement;
  const edgeMin = getByRole("button", { name: "Saturday, February 10" }) as HTMLButtonElement;
  const edgeMax = getByRole("button", { name: "Tuesday, February 20" }) as HTMLButtonElement;
  assert.equal(before.disabled, true);
  assert.equal(after.disabled, true);
  assert.equal(edgeMin.disabled, false);
  assert.equal(edgeMax.disabled, false);
  fireEvent.click(before);
  assert.equal(calls.length, 0);
});

test("DatePicker Clear emits null and closes", (t) => {
  t.after(cleanup);
  const calls: (Date | null)[] = [];
  const { getByRole, queryByRole } = render(<DatePicker value={d(2024, 1, 14)} onChange={(v) => calls.push(v)} />);
  fireEvent.click(getByRole("button", { name: /Selected date/ }));
  fireEvent.click(getByRole("button", { name: "Clear" }));
  assert.deepEqual(calls, [null]);
  assert.equal(queryByRole("dialog"), null);
});

test("DatePicker Today selects today and marks it aria-current", (t) => {
  t.after(cleanup);
  const calls: (Date | null)[] = [];
  const { getByRole, container } = render(<DatePicker onChange={(v) => calls.push(v)} />);
  fireEvent.click(getByRole("button", { name: "Select date" }));
  assert.equal(container.querySelectorAll('[aria-current="date"]').length, 1);
  fireEvent.click(getByRole("button", { name: "Today" }));
  const now = new Date();
  assert.equal(calls.length, 1);
  assert.equal(calls[0]?.toDateString(), now.toDateString());
  assert.ok(MONTHS.length === 12);
});

test("DatePicker keyboard: Enter/Space on trigger opens, arrows focus days, Enter selects, Escape closes", (t) => {
  t.after(cleanup);
  const calls: (Date | null)[] = [];
  const { getByRole, queryByRole } = render(<DatePicker value={d(2024, 1, 14)} onChange={(v) => calls.push(v)} />);
  const trigger = getByRole("button", { name: /Selected date/ });

  fireEvent.keyDown(trigger, { key: "Enter" });
  getByRole("dialog");
  fireEvent.keyDown(trigger, { key: "Escape" });
  assert.equal(queryByRole("dialog"), null);

  fireEvent.keyDown(trigger, { key: " " });
  getByRole("dialog");

  // focusedIdx starts null -> cur 0; ArrowRight => idx 1 (Feb 2), ArrowDown => idx 8 (Feb 9)
  fireEvent.keyDown(trigger, { key: "ArrowRight" });
  fireEvent.keyDown(trigger, { key: "ArrowDown" });
  assert.equal(getByRole("button", { name: "Friday, February 9" }).getAttribute("tabindex"), "0");
  fireEvent.keyDown(trigger, { key: "ArrowLeft" });
  assert.equal(getByRole("button", { name: "Thursday, February 8" }).getAttribute("tabindex"), "0");
  fireEvent.keyDown(trigger, { key: "ArrowUp" });
  assert.equal(getByRole("button", { name: "Thursday, February 1" }).getAttribute("tabindex"), "0");
  fireEvent.keyDown(trigger, { key: "Enter" });
  assert.equal(calls[0]?.getTime(), d(2024, 1, 1).getTime());
  assert.equal(queryByRole("dialog"), null);
});

test("DatePicker closes on outside mousedown", (t) => {
  t.after(cleanup);
  const { getByRole, queryByRole } = render(<DatePicker />);
  fireEvent.click(getByRole("button", { name: "Select date" }));
  fireEvent.mouseDown(document.body);
  assert.equal(queryByRole("dialog"), null);
});
