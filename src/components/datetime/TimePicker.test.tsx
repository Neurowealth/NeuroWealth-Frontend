import "@/test-utils/jsdom-setup";
import assert from "node:assert/strict";
import test from "node:test";
import React from "react";
import { cleanup, fireEvent, render } from "@testing-library/react";
window.HTMLElement.prototype.scrollIntoView ??= () => {};

import TimePicker, { type TimeValue } from "./TimePicker";

test("TimePicker shows placeholder, opens a listbox, and closes on Escape", (t) => {
  t.after(cleanup);
  const { getByRole, queryByRole, getByText } = render(<TimePicker placeholder="Pick time" />);
  const trigger = getByRole("button", { name: "Pick time" });
  getByText("Pick time");
  assert.equal(trigger.getAttribute("aria-expanded"), "false");
  assert.equal(queryByRole("dialog"), null);

  fireEvent.click(trigger);
  assert.equal(trigger.getAttribute("aria-expanded"), "true");
  getByRole("dialog", { name: "Time picker" });

  fireEvent.keyDown(trigger, { key: "Escape" });
  assert.equal(queryByRole("dialog"), null);
});

test("TimePicker ArrowDown on trigger opens it", (t) => {
  t.after(cleanup);
  const { getByRole } = render(<TimePicker />);
  fireEvent.keyDown(getByRole("button", { name: "Select time" }), { key: "ArrowDown" });
  getByRole("dialog");
});

test("TimePicker does not open when disabled", (t) => {
  t.after(cleanup);
  const { getByRole, queryByRole } = render(<TimePicker disabled />);
  const trigger = getByRole("button", { name: "Select time" }) as HTMLButtonElement;
  assert.equal(trigger.disabled, true);
  fireEvent.click(trigger);
  assert.equal(queryByRole("dialog"), null);
});

test("TimePicker builds slots from step and formats 12h/24h", (t) => {
  t.after(cleanup);
  const r12 = render(<TimePicker step={15} />);
  fireEvent.click(r12.getByRole("button", { name: "Select time" }));
  assert.equal(r12.getAllByRole("option").length, 96);
  r12.getByRole("option", { name: "12:00 AM" });
  r12.getByRole("option", { name: "1:15 PM" });
  cleanup();

  const r10 = render(<TimePicker step={10} use24h />);
  fireEvent.click(r10.getByRole("button", { name: "Select time" }));
  assert.equal(r10.getAllByRole("option").length, 144);
  r10.getByRole("option", { name: "13:10" });
  cleanup();

  const r5 = render(<TimePicker step={5} />);
  fireEvent.click(r5.getByRole("button", { name: "Select time" }));
  assert.equal(r5.getAllByRole("option").length, 288);
});

test("TimePicker clicking an option calls onChange and closes", (t) => {
  t.after(cleanup);
  const calls: (TimeValue | null)[] = [];
  const { getByRole, queryByRole } = render(<TimePicker onChange={(v) => calls.push(v)} />);
  fireEvent.click(getByRole("button", { name: "Select time" }));
  fireEvent.click(getByRole("option", { name: "3:30 PM" }));
  assert.deepEqual(calls, [{ hours: 15, minutes: 30 }]);
  assert.equal(queryByRole("dialog"), null);
});

test("TimePicker filter narrows options and shows empty state", (t) => {
  t.after(cleanup);
  const { getByRole, getAllByRole, queryAllByRole, getByText } = render(<TimePicker use24h />);
  fireEvent.click(getByRole("button", { name: "Select time" }));
  const filter = getByRole("combobox", { name: "Filter times" });

  fireEvent.change(filter, { target: { value: "13:" } });
  assert.deepEqual(getAllByRole("option").map((o) => o.textContent), ["13:00", "13:15", "13:30", "13:45"]);

  fireEvent.change(filter, { target: { value: "zzz" } });
  assert.equal(queryAllByRole("option").length, 0);
  getByText("No results");
});

test("TimePicker keyboard: arrows move active option and Enter selects", (t) => {
  t.after(cleanup);
  const calls: (TimeValue | null)[] = [];
  const { getByRole, getAllByRole } = render(<TimePicker use24h onChange={(v) => calls.push(v)} />);
  fireEvent.click(getByRole("button", { name: "Select time" }));
  const filter = getByRole("combobox", { name: "Filter times" });

  const options = getAllByRole("option");
  assert.equal(filter.getAttribute("aria-activedescendant"), options[0].id);
  fireEvent.keyDown(filter, { key: "ArrowDown" });
  fireEvent.keyDown(filter, { key: "ArrowDown" });
  assert.equal(filter.getAttribute("aria-activedescendant"), options[2].id);
  fireEvent.keyDown(filter, { key: "ArrowUp" });
  assert.equal(filter.getAttribute("aria-activedescendant"), options[1].id);
  fireEvent.keyDown(filter, { key: "Enter" });
  assert.deepEqual(calls, [{ hours: 0, minutes: 15 }]);
});

test("TimePicker keyboard: ArrowUp clamps at first and Escape closes", (t) => {
  t.after(cleanup);
  const { getByRole, getAllByRole, queryByRole } = render(<TimePicker />);
  fireEvent.click(getByRole("button", { name: "Select time" }));
  const filter = getByRole("combobox", { name: "Filter times" });
  fireEvent.keyDown(filter, { key: "ArrowUp" });
  assert.equal(filter.getAttribute("aria-activedescendant"), getAllByRole("option")[0].id);
  fireEvent.keyDown(filter, { key: "Escape" });
  assert.equal(queryByRole("dialog"), null);
});

test("TimePicker with a value shows formatted label, marks selection, and Clear emits null", (t) => {
  t.after(cleanup);
  const calls: (TimeValue | null)[] = [];
  const { getByRole, getByText, queryByRole } = render(
    <TimePicker value={{ hours: 9, minutes: 45 }} onChange={(v) => calls.push(v)} />,
  );
  const trigger = getByRole("button", { name: "Selected time: 9:45 AM" });
  getByText("9:45 AM");

  fireEvent.click(trigger);
  const selected = getByRole("option", { name: "9:45 AM" });
  assert.equal(selected.getAttribute("aria-selected"), "true");
  assert.equal(getByRole("combobox", { name: "Filter times" }).getAttribute("aria-activedescendant"), selected.id);

  fireEvent.click(getByRole("button", { name: "Clear" }));
  assert.deepEqual(calls, [null]);
  assert.equal(queryByRole("dialog"), null);
});

test("TimePicker hides Clear when no value and closes on outside mousedown", (t) => {
  t.after(cleanup);
  const { getByRole, queryByRole } = render(<TimePicker />);
  fireEvent.click(getByRole("button", { name: "Select time" }));
  assert.equal(queryByRole("button", { name: "Clear" }), null);
  fireEvent.mouseDown(document.body);
  assert.equal(queryByRole("dialog"), null);
});
