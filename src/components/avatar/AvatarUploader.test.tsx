import assert from "node:assert/strict";
import { afterEach, describe, it, type TestContext } from "node:test";
import { act, cleanup, fireEvent, render } from "@testing-library/react";
import React from "react";
import { setupDomGlobals } from "@/test-setup";
import AvatarUploader from "./AvatarUploader";

setupDomGlobals();
Object.assign(globalThis, { React });

describe("AvatarUploader", () => {
  afterEach(cleanup);

  it("returns to the initial prompt when an upload is cancelled", () => {
    const view = render(<AvatarUploader />);
    const avatar = { name: "No avatar" };
    assert.ok(view.getByText("Your avatar"));
    assert.ok(view.getByText("Click avatar to upload"));

    fireEvent.click(view.getByRole("button", avatar));
    assert.ok(view.getByText("Choose or drop an image"));
    assert.equal(view.queryByRole("button", avatar), null);

    fireEvent.click(view.getByRole("button", { name: "Cancel" }));
    assert.ok(view.getByRole("button", avatar));
    assert.equal(view.queryByText("Choose or drop an image"), null);
  });

  it("returns from cropping to file selection without saving", (t) => {
    const onSave = t.mock.fn();
    const view = render(<AvatarUploader name="Ada Lovelace" onSave={onSave} />);

    uploadImage(t, view);
    assert.ok(view.getByText("Adjust the crop area"));
    assert.ok(view.getByAltText("Crop preview"));

    fireEvent.click(view.getByRole("button", { name: "Cancel" }));
    assert.ok(view.getByText("Choose or drop an image"));
    assert.equal(view.queryByAltText("Crop preview"), null);
    assert.equal(onSave.mock.callCount(), 0);
  });

  it("saves the cropped image, previews it, and clears it when Change is clicked", (t) => {
    const croppedImage = "data:image/jpeg;base64,Y3JvcA==";
    const drawImage = t.mock.fn();
    t.mock.method(window.HTMLCanvasElement.prototype, "getContext", () => ({ drawImage }));
    t.mock.method(window.HTMLCanvasElement.prototype, "toDataURL", () => croppedImage);
    const onSave = t.mock.fn<(source: string) => void>();
    const view = render(<AvatarUploader name="Ada Lovelace" onSave={onSave} />);

    uploadImage(t, view);
    const apply = view.getByRole("button", { name: "Apply crop" });
    assert.ok(apply instanceof window.HTMLButtonElement);
    assert.equal(apply.disabled, true);
    fireEvent.load(view.getByAltText("Crop preview"));
    assert.equal(apply.disabled, false);
    fireEvent.click(apply);

    assert.equal(onSave.mock.callCount(), 1);
    assert.deepEqual(onSave.mock.calls[0].arguments, [croppedImage]);
    assert.equal(drawImage.mock.callCount(), 1);
    assert.ok(view.getByText("Avatar saved"));
    assert.equal(view.getByAltText("Ada Lovelace").getAttribute("src"), croppedImage);

    fireEvent.click(view.getByRole("button", { name: "Change" }));
    assert.ok(view.getByRole("button", { name: "Ada Lovelace" }));
    assert.equal(view.queryByAltText("Ada Lovelace"), null);
  });
});

function uploadImage(t: TestContext, view: ReturnType<typeof render>) {
  t.mock.timers.enable({ apis: ["setTimeout"] });
  fireEvent.click(view.getByRole("button", { name: "Ada Lovelace" }));
  const input = view.container.querySelector('input[type="file"]');
  assert.ok(input);
  const file = new File(["test image"], "avatar.png", { type: "image/png" });
  fireEvent.change(input, { target: { files: [file] } });
  act(() => {
    // The mock upload advances by at least 4% per tick.
    for (let tick = 0; tick < 25; tick++) t.mock.timers.tick(120);
  });
}
