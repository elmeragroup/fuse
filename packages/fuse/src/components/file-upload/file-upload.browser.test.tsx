import { useState } from "react";
import type { ReactElement, ReactNode } from "react";

import { createPortal } from "react-dom";
import { describe, expect, it, onTestFinished, vi } from "vitest";
import { page, userEvent } from "vitest/browser";

import { hasFocus } from "@elmeragroup/fuse-core/dom/active-element";
import { isHTMLElement } from "@elmeragroup/fuse-core/dom/dom-node";
import type { FileRejection } from "@elmeragroup/fuse-core/dom/file-upload/split-files";

import "../../../dist/styles.css";
import "../../../dist/themes.css";
import { nextFrames } from "../../../test/animation-frames";
import { expectInvalidRing, ringLayers, settleTransitions } from "../../../test/assert-invalid-ring";
import { CaughtError, caughtError } from "../../../test/caught-error";
import {
  described,
  fileInput,
  fileTransfer,
  paste,
  pdf,
  pick,
  png,
  stubPicker,
  txt,
} from "../../../test/file-picks";
import { formNamed, renderThemed, roleNamed } from "../../../test/themed-browser-render";
import { switchWindowAndBack } from "../../../test/window-focus";
import { Button } from "../button/button";
import { Field } from "../field/index";
import { Form } from "../form/form";
import { SkeletonReveal } from "../skeleton/skeleton-reveal";
import type { FileUploadRootProps } from "./file-upload";
import { useFileUpload } from "./file-upload-context";
import { FileUpload } from "./index";

describe("FileUpload.Root and FileUpload.Trigger", () => {
  it("opens the picker once per Trigger click, from a type=button that survives type={undefined}", async () => {
    const { host } = renderThemed(
      <FileUpload.Root>
        <FileUpload.Trigger type={undefined}>Add files</FileUpload.Trigger>
      </FileUpload.Root>
    );
    const click = stubPicker(host);
    await userEvent.click(roleNamed("button", "Add files"));
    expect(click).toHaveBeenCalledTimes(1);
    expect(roleNamed("button", "Add files").getAttribute("type")).toBe("button");
  });

  it.each([
    ["a native button", <button key="native" />],
    ["a Fuse Button", <Button key="fuse" size="sm" />],
  ])("opens the picker without submitting the form when it renders %s", async (_name, render) => {
    const onSubmit = vi.fn((event: SubmitEvent) => event.preventDefault());
    const { host } = renderThemed(
      <form aria-label="Upload form">
        <FileUpload.Root>
          <FileUpload.Trigger render={render}>Add files</FileUpload.Trigger>
        </FileUpload.Root>
      </form>
    );
    formNamed("Upload form").addEventListener("submit", onSubmit);
    const click = stubPicker(host);
    await userEvent.click(roleNamed("button", "Add files"));
    expect(click).toHaveBeenCalledTimes(1);
    expect(onSubmit).not.toHaveBeenCalled();
  });

  it("writes accept, multiple, capture and webkitdirectory on the hidden input, and no name", () => {
    const { host } = renderThemed(
      <FileUpload.Root accept="image/*,.pdf" multiple directory capture="environment">
        <FileUpload.Trigger>Add files</FileUpload.Trigger>
      </FileUpload.Root>
    );
    const input = fileInput(host);
    expect(input.hidden).toBe(true);
    expect(input.tabIndex).toBe(-1);
    expect(input.accept).toBe("image/*,.pdf");
    expect(input.multiple).toBe(true);
    expect(input.getAttribute("capture")).toBe("environment");
    expect(input.webkitdirectory).toBe(true);
    expect(input.hasAttribute("name")).toBe(false);
  });

  it("splits a pick into onSelect and onReject by accept", () => {
    const onSelect = vi.fn<(files: File[]) => void>();
    const onReject = vi.fn<(rejections: FileRejection[]) => void>();
    const { host } = renderThemed(
      <FileUpload.Root accept="image/*, .pdf" multiple onSelect={onSelect} onReject={onReject}>
        <FileUpload.Trigger>Add files</FileUpload.Trigger>
      </FileUpload.Root>
    );
    pick(fileInput(host), [png("a.png"), txt("notes.txt"), pdf("b.pdf")]);
    expect(onSelect.mock.calls.map(([files]) => files.map((file) => file.name))).toEqual([
      ["a.png", "b.pdf"],
    ]);
    expect(onReject.mock.calls.map(([rejections]) => rejections.map(described))).toEqual([
      [["type", "notes.txt"]],
    ]);
  });

  it("resets the input after a pick, so picking the same file again selects it again", () => {
    const onSelect = vi.fn<(files: File[]) => void>();
    const { host } = renderThemed(
      <FileUpload.Root onSelect={onSelect}>
        <FileUpload.Trigger>Add files</FileUpload.Trigger>
      </FileUpload.Root>
    );
    const input = fileInput(host);
    const file = png("a.png");
    pick(input, [file]);
    expect(input.value).toBe("");
    pick(input, [file]);
    expect(onSelect).toHaveBeenCalledTimes(2);
    expect(onSelect.mock.calls[1]?.[0][0]).toBe(file);
  });

  it("disables the Trigger, opens nothing and ignores a paste while Root is disabled", async () => {
    const onSelect = vi.fn<(files: File[]) => void>();
    const { host } = renderThemed(
      <FileUpload.Root disabled onSelect={onSelect}>
        <FileUpload.Trigger>Add files</FileUpload.Trigger>
        <button type="button">Inside</button>
      </FileUpload.Root>
    );
    const click = stubPicker(host);
    await expect.element(page.getByRole("button", { name: "Add files", exact: true })).toBeDisabled();
    await userEvent.click(roleNamed("button", "Add files"), { force: true });
    expect(click).not.toHaveBeenCalled();

    roleNamed("button", "Inside").focus();
    const event = paste(document.body, [png("a.png")]);
    expect(event.defaultPrevented).toBe(false);
    expect(onSelect).not.toHaveBeenCalled();
  });

  it("disables a Trigger through its own disabled while Root stays enabled", async () => {
    renderThemed(
      <FileUpload.Root>
        <FileUpload.Trigger disabled>Add files</FileUpload.Trigger>
        <FileUpload.Trigger>Add more</FileUpload.Trigger>
      </FileUpload.Root>
    );
    await expect.element(page.getByRole("button", { name: "Add files", exact: true })).toBeDisabled();
    await expect.element(page.getByRole("button", { name: "Add more", exact: true })).toBeEnabled();
  });
});

describe("FileUpload.Description", () => {
  it("describes the Trigger, after the consumer's own aria-describedby", async () => {
    renderThemed(
      <FileUpload.Root>
        <p id="own-hint">Images only.</p>
        <FileUpload.Trigger aria-describedby="own-hint">Add files</FileUpload.Trigger>
        <FileUpload.Description>Up to 3 files.</FileUpload.Description>
      </FileUpload.Root>
    );
    await expect
      .element(page.getByRole("button", { name: "Add files", exact: true }))
      .toHaveAccessibleDescription("Images only. Up to 3 files.");
  });

  it("describes the Trigger with the id a render element gives the Description", async () => {
    renderThemed(
      <FileUpload.Root>
        <FileUpload.Trigger>Add files</FileUpload.Trigger>
        <FileUpload.Description render={<p id="upload-hint" />}>Up to 3 files.</FileUpload.Description>
      </FileUpload.Root>
    );
    const trigger = page.getByRole("button", { name: "Add files", exact: true });
    await expect.element(trigger).toHaveAccessibleDescription("Up to 3 files.");
    expect(trigger.element().getAttribute("aria-describedby")).toBe("upload-hint");
  });

  it("follows state in a Description whose parent reads useFileUpload and passes an inline render", async () => {
    function Hint(): ReactElement {
      const { state } = useFileUpload();
      return (
        <FileUpload.Description render={<p />}>
          {state.dragging ? "Release files" : "Drop files"}
        </FileUpload.Description>
      );
    }
    const { host } = renderThemed(
      <FileUpload.Root>
        <FileUpload.Dropzone>
          <FileUpload.Trigger>Add files</FileUpload.Trigger>
          <Hint />
        </FileUpload.Dropzone>
      </FileUpload.Root>
    );
    const trigger = page.getByRole("button", { name: "Add files", exact: true });
    await expect.element(trigger).toHaveAccessibleDescription("Drop files");
    drag(parts(host).zone, "dragenter", fileTransfer([png("a.png")]));
    await expect.element(trigger).toHaveAccessibleDescription("Release files");
  });

  it("keeps an id listed until the last Description with that id unmounts", async () => {
    const tree = (both: boolean) => (
      <FileUpload.Root>
        <FileUpload.Trigger>Add files</FileUpload.Trigger>
        <FileUpload.Description id="limits">Up to 3 files.</FileUpload.Description>
        {both ? <FileUpload.Description id="limits">Up to 3 files.</FileUpload.Description> : null}
      </FileUpload.Root>
    );
    const { rerender } = renderThemed(tree(true));
    const trigger = page.getByRole("button", { name: "Add files", exact: true });
    await expect.poll(() => trigger.element().getAttribute("aria-describedby")).toBe("limits");
    rerender(tree(false));
    await nextFrames(2);
    expect(trigger.element().getAttribute("aria-describedby")).toBe("limits");
    await expect.element(trigger).toHaveAccessibleDescription("Up to 3 files.");
  });
});

describe("paste", () => {
  it("selects a pasted file while the Trigger has focus, from a paste that targets the body", async () => {
    const onSelect = vi.fn<(files: File[]) => void>();
    renderThemed(
      <FileUpload.Root onSelect={onSelect}>
        <FileUpload.Trigger>Add files</FileUpload.Trigger>
      </FileUpload.Root>
    );
    roleNamed("button", "Add files").focus();
    const event = paste(document.body, [png("screenshot.png")]);
    expect(event.defaultPrevented).toBe(true);
    await vi.waitFor(() => {
      expect(onSelect.mock.calls.map(([files]) => files.map((file) => file.name))).toEqual([
        ["screenshot.png"],
      ]);
    });
  });

  it("keeps taking pastes after a new render element replaces the Root's DOM node", async () => {
    const onSelect = vi.fn<(files: File[]) => void>();
    const tree = (render: ReactElement) => (
      <FileUpload.Root render={render} onSelect={onSelect}>
        <FileUpload.Trigger>Add files</FileUpload.Trigger>
      </FileUpload.Root>
    );
    const { rerender } = renderThemed(tree(<div />));
    rerender(tree(<section />));
    roleNamed("button", "Add files").focus();
    expect(paste(document.body, [png("a.png")]).defaultPrevented).toBe(true);
    await vi.waitFor(() => expect(onSelect).toHaveBeenCalledTimes(1));
  });

  it("gives a paste to the nearest Root only, when Roots nest", async () => {
    const outer = vi.fn<(files: File[]) => void>();
    const inner = vi.fn<(files: File[]) => void>();
    renderThemed(
      <FileUpload.Root onSelect={outer}>
        <FileUpload.Trigger>Add to the folder</FileUpload.Trigger>
        <FileUpload.Root onSelect={inner}>
          <FileUpload.Trigger>Add to the item</FileUpload.Trigger>
        </FileUpload.Root>
      </FileUpload.Root>
    );
    roleNamed("button", "Add to the item").focus();
    paste(document.body, [png("a.png")]);
    await vi.waitFor(() => expect(inner).toHaveBeenCalledTimes(1));
    expect(outer).not.toHaveBeenCalled();

    roleNamed("button", "Add to the folder").focus();
    paste(document.body, [png("b.png")]);
    await vi.waitFor(() => expect(outer).toHaveBeenCalledTimes(1));
    expect(inner).toHaveBeenCalledTimes(1);
  });

  it("selects a pasted file while a range input inside Root has focus, as a Slider thumb's does", async () => {
    const onSelect = vi.fn<(files: File[]) => void>();
    renderThemed(
      <FileUpload.Root onSelect={onSelect}>
        <input type="range" aria-label="Quality" />
      </FileUpload.Root>
    );
    roleNamed("slider", "Quality").focus();
    expect(paste(document.body, [png("a.png")]).defaultPrevented).toBe(true);
    await vi.waitFor(() => {
      expect(onSelect.mock.calls.map(([files]) => files.map((file) => file.name))).toEqual([["a.png"]]);
    });
  });

  it("leaves a paste alone with focus outside Root, though Root holds a form the document names `host`, or in a text input inside Root", async () => {
    const onSelect = vi.fn<(files: File[]) => void>();
    renderThemed(
      <>
        <button type="button">Outside</button>
        <FileUpload.Root onSelect={onSelect}>
          <FileUpload.Trigger>Add files</FileUpload.Trigger>
          <input aria-label="Caption" />
          <form name="host" />
        </FileUpload.Root>
      </>
    );
    // The premise: the document's named-property getter answers `host` with the form.
    expect(document).toHaveProperty("host", document.forms.namedItem("host"));

    roleNamed("button", "Outside").focus();
    const outside = paste(document.body, [png("a.png")]);
    roleNamed("textbox", "Caption").focus();
    const inField = paste(roleNamed("textbox", "Caption"), [png("b.png")]);
    expect(outside.defaultPrevented).toBe(false);
    expect(inField.defaultPrevented).toBe(false);

    // Root hands pasted files to onSelect in paste order, so a delivery queued for either paste
    // above would arrive before this one from the Trigger.
    roleNamed("button", "Add files").focus();
    paste(document.body, [png("c.png")]);
    await vi.waitFor(() => {
      expect(onSelect.mock.calls.map(([files]) => files.map((file) => file.name))).toEqual([["c.png"]]);
    });
  });
});

describe("useFileUpload", () => {
  const sample = png("sample.png");

  function AddSample(): ReactElement {
    const { state, actions } = useFileUpload();
    return (
      <button type="button" onClick={() => actions.add([sample])}>
        {state.disabled ? "Add sample (off)" : "Add sample"}
      </button>
    );
  }

  it("reads the Root's state and adds files through the same split as a pick", async () => {
    const onSelect = vi.fn<(files: File[]) => void>();
    const onReject = vi.fn<(rejections: FileRejection[]) => void>();
    renderThemed(
      <FileUpload.Root accept="text/plain" onSelect={onSelect} onReject={onReject}>
        <AddSample />
      </FileUpload.Root>
    );
    await userEvent.click(roleNamed("button", "Add sample"));
    expect(onSelect).not.toHaveBeenCalled();
    expect(onReject.mock.calls.map(([rejections]) => rejections.map(described))).toEqual([
      [["type", "sample.png"]],
    ]);
  });

  it("reports a disabled Root, whose add does nothing", async () => {
    const onSelect = vi.fn<(files: File[]) => void>();
    renderThemed(
      <FileUpload.Root disabled onSelect={onSelect}>
        <AddSample />
      </FileUpload.Root>
    );
    await userEvent.click(roleNamed("button", "Add sample (off)"));
    expect(onSelect).not.toHaveBeenCalled();
  });

  it("throws outside a Root, naming FileUpload.Root", () => {
    renderThemed(
      <CaughtError>
        <AddSample />
      </CaughtError>
    );
    expect(caughtError().message).toBe("useFileUpload must be used within FileUpload.Root.");
  });
});

/** The Root and Dropzone elements. Neither has a role, and their state lives in data attributes. */
type Parts = { readonly root: HTMLElement; readonly zone: HTMLElement };

function parts(host: HTMLElement): Parts {
  // The Root and Dropzone are plain divs, and data-drop-target is their public state.
  const root = host.querySelector('[data-slot="file-upload"]');
  const zone = host.querySelector('[data-slot="file-upload-dropzone"]');
  if (!isHTMLElement(root) || !isHTMLElement(zone)) {
    throw new Error("expected a FileUpload.Root holding a FileUpload.Dropzone");
  }
  return { root, zone };
}

/** Dispatches a drag event as the browser does during a drag, and returns it to read its outcome. */
function drag(
  target: Element,
  type: "dragenter" | "dragover" | "dragleave" | "drop",
  dataTransfer: DataTransfer
): DragEvent {
  const event = new DragEvent(type, { bubbles: true, cancelable: true, dataTransfer });
  target.dispatchEvent(event);
  return event;
}

function Zone(props: {
  readonly onSelect?: (files: File[]) => void;
  readonly accept?: string;
  readonly multiple?: boolean;
  readonly disabled?: boolean;
  readonly onReject?: (rejections: FileRejection[]) => void;
}): ReactElement {
  return (
    <FileUpload.Root {...props}>
      <FileUpload.Dropzone>
        <FileUpload.Trigger>Add files</FileUpload.Trigger>
        <button type="button">Clear list</button>
      </FileUpload.Dropzone>
    </FileUpload.Root>
  );
}

describe("FileUpload.Dropzone", () => {
  it("opens the picker from a click on its empty surface, never from an unrelated control inside it", async () => {
    const { host } = renderThemed(<Zone />);
    // The native picker cannot be observed; its one opener is the hidden input's click().
    const click = stubPicker(host);

    parts(host).zone.click();
    expect(click).toHaveBeenCalledTimes(1);
    await userEvent.click(roleNamed("button", "Clear list"));
    expect(click).toHaveBeenCalledTimes(1);
  });

  it("keeps the highlight while a drag moves onto a child, and clears it when the drag leaves the zone", async () => {
    const { host } = renderThemed(<Zone multiple />);
    const { root, zone } = parts(host);
    const trigger = roleNamed("button", "Add files");
    const transfer = fileTransfer([png("a.png")]);

    drag(zone, "dragenter", transfer);
    await expect.poll(() => zone.hasAttribute("data-drop-target")).toBe(true);
    expect(root.hasAttribute("data-dragging")).toBe(true);

    // WebKit fires dragleave with no relatedTarget, in either order relative to the child's dragenter.
    drag(trigger, "dragenter", transfer);
    drag(zone, "dragleave", transfer);
    drag(trigger, "dragleave", transfer);
    drag(trigger, "dragenter", transfer);
    drag(trigger, "dragleave", transfer);
    await expect.poll(() => zone.hasAttribute("data-drop-target")).toBe(false);

    drag(zone, "dragenter", transfer);
    drag(trigger, "dragenter", transfer);
    drag(trigger, "dragleave", transfer);
    await expect.poll(() => zone.hasAttribute("data-drop-target")).toBe(true);
    drag(zone, "dragleave", transfer);
    await expect.poll(() => zone.hasAttribute("data-drop-target")).toBe(false);
    expect(root.hasAttribute("data-dragging")).toBe(false);
  });

  it("clears the highlight when the drag leaves a hint that became another element during the drag", async () => {
    function Hint(): ReactElement {
      const { state } = useFileUpload();
      return state.dragging ? <strong>Release files</strong> : <span>Drop files</span>;
    }
    const { host } = renderThemed(
      <FileUpload.Root>
        <FileUpload.Dropzone>
          <Hint />
        </FileUpload.Dropzone>
      </FileUpload.Root>
    );
    const { zone } = parts(host);
    const transfer = fileTransfer([png("a.png")]);
    const hint = (text: string) => page.getByText(text, { exact: true });

    // The pointer goes straight out, so the only dragleave fires on the removed element.
    const removed = hint("Drop files").element();
    drag(removed, "dragenter", transfer);
    await expect.element(hint("Release files")).toBeInTheDocument();
    drag(removed, "dragleave", transfer);
    await expect.element(hint("Drop files")).toBeInTheDocument();
    expect(zone.hasAttribute("data-drop-target")).toBe(false);

    // The pointer rests on the new element first, and the removed one gets no dragleave.
    drag(hint("Drop files").element(), "dragenter", transfer);
    await expect.element(hint("Release files")).toBeInTheDocument();
    const shown = hint("Release files").element();
    drag(shown, "dragenter", transfer);
    drag(shown, "dragleave", transfer);
    await expect.element(hint("Drop files")).toBeInTheDocument();
    expect(zone.hasAttribute("data-drop-target")).toBe(false);
  });

  it("splits a drop into onSelect and onReject by accept, handing back the dropped Files", async () => {
    const onSelect = vi.fn<(files: File[]) => void>();
    const onReject = vi.fn<(rejections: FileRejection[]) => void>();
    const { host } = renderThemed(
      <Zone accept="image/png,.pdf" multiple onSelect={onSelect} onReject={onReject} />
    );
    const { zone } = parts(host);
    const a = png("a.png");
    const b = new File(["pdf"], "b.PDF", { type: "application/pdf" });
    const c = new File(["exe"], "c.exe", { type: "application/x-msdownload" });
    const transfer = fileTransfer([a, b, c]);

    drag(zone, "dragenter", transfer);
    const drop = drag(zone, "drop", transfer);
    expect(drop.defaultPrevented).toBe(true);
    await vi.waitFor(() => expect(onSelect).toHaveBeenCalledTimes(1));
    const [selected] = onSelect.mock.calls[0] ?? [];
    expect(selected?.length).toBe(2);
    expect(selected?.[0]).toBe(a);
    expect(selected?.[1]).toBe(b);
    const [rejected] = onReject.mock.calls[0] ?? [];
    expect(rejected?.map((rejection) => rejection.reason)).toEqual(["type"]);
    expect(rejected?.[0] !== undefined && "file" in rejected[0] && rejected[0].file).toBe(c);
    await expect.poll(() => zone.hasAttribute("data-drop-target")).toBe(false);
  });

  it("ignores drags on a disabled Root, whose drop the document still keeps from opening the file", async () => {
    const onSelect = vi.fn<(files: File[]) => void>();
    const { host } = renderThemed(<Zone disabled onSelect={onSelect} />);
    const { zone } = parts(host);
    expect(zone.hasAttribute("data-disabled")).toBe(true);
    const transfer = fileTransfer([png("a.png")]);

    drag(zone, "dragenter", transfer);
    const drop = drag(zone, "drop", transfer);
    expect(drop.defaultPrevented).toBe(true);
    await expect.poll(() => onSelect.mock.calls.length).toBe(0);
    expect(zone.hasAttribute("data-drop-target")).toBe(false);
  });
});

/** A FileUpload in a Field, with its own description and one of the Field's after its control. */
function FieldUpload(props: { readonly invalid?: boolean }): ReactElement {
  return (
    <Field.Root invalid={props.invalid ?? false}>
      <Field.Label>Attachments</Field.Label>
      <p id="own-hint">PDF only.</p>
      <FileUpload.Root>
        <FileUpload.Dropzone>
          <FileUpload.Trigger aria-describedby="own-hint">Browse files</FileUpload.Trigger>
          <FileUpload.Description>Up to 3 files.</FileUpload.Description>
        </FileUpload.Dropzone>
      </FileUpload.Root>
      <Field.Error match>Add at least one file.</Field.Error>
      <Field.Description>Shared with your manager.</Field.Description>
    </Field.Root>
  );
}

/**
 * Places a tree in the document, or in an open shadow root whose host the test owns. The host is
 * made once, so every render of the returned function lands in the same shadow root.
 */
function placeIn(mount: "document" | "shadow root"): (tree: ReactElement) => ReactNode {
  if (mount === "document") {
    return (tree) => tree;
  }
  const host = document.createElement("div");
  document.body.append(host);
  onTestFinished(() => host.remove());
  const shadow = host.attachShadow({ mode: "open" });
  return (tree) => createPortal(tree, shadow);
}

describe("FileUpload in a Field", () => {
  it("names the Trigger by its own text, then Field.Label, and opens the picker from a click on the label", async () => {
    const { host } = renderThemed(<FieldUpload />);
    const trigger = page.getByRole("button", { name: "Browse files Attachments", exact: true });
    await expect.element(trigger).toBeInTheDocument();
    const click = stubPicker(host);
    await userEvent.click(page.getByText("Attachments", { exact: true }));
    expect(click).toHaveBeenCalledTimes(1);
  });

  it("follows the Trigger's own id, and reports a second Trigger in the Field in development", async () => {
    const error = vi.spyOn(console, "error").mockReturnValue(undefined);
    const tree = (second: boolean) => (
      <Field.Root>
        <Field.Label>Attachments</Field.Label>
        <FileUpload.Root>
          <FileUpload.Trigger id="photo-trigger">Browse files</FileUpload.Trigger>
          {second ? <FileUpload.Trigger>Take photo</FileUpload.Trigger> : null}
        </FileUpload.Root>
      </Field.Root>
    );
    const { rerender } = renderThemed(tree(false));
    const trigger = page.getByRole("button", { name: "Browse files Attachments", exact: true });
    await expect.element(trigger).toHaveAttribute("id", "photo-trigger");
    const label = page.getByText("Attachments", { exact: true }).element();
    expect(label instanceof HTMLLabelElement && label.control).toBe(trigger.element());
    expect(error).not.toHaveBeenCalled();

    rerender(tree(true));
    await expect.poll(() => error.mock.calls.length).toBe(1);
    expect(error.mock.calls[0]?.[0]).toBe(
      "FileUpload: render one FileUpload.Trigger inside a Field. The Field's label, description and error belong to one control."
    );
  });

  it("keeps the Trigger's own aria-invalid over the Field's state, inside a Field and outside one", async () => {
    renderThemed(
      <>
        <FileUpload.Root>
          <FileUpload.Trigger aria-invalid>Outside</FileUpload.Trigger>
        </FileUpload.Root>
        <Field.Root invalid>
          <Field.Label>Attachments</Field.Label>
          <FileUpload.Root>
            <FileUpload.Trigger aria-invalid={false}>Inside</FileUpload.Trigger>
          </FileUpload.Root>
        </Field.Root>
      </>
    );
    await expect
      .element(page.getByRole("button", { name: "Outside", exact: true }))
      .toHaveAttribute("aria-invalid", "true");
    await expect
      .element(page.getByRole("button", { name: "Inside Attachments", exact: true }))
      .toHaveAttribute("aria-invalid", "false");
  });

  it("describes the Trigger by its own ids, then the Field's description and error, then FileUpload.Description", async () => {
    renderThemed(<FieldUpload invalid />);
    await expect
      .element(page.getByRole("button", { name: "Browse files Attachments", exact: true }))
      .toHaveAccessibleDescription(
        "PDF only. Add at least one file. Shared with your manager. Up to 3 files."
      );
  });

  it.each([
    ["a Button Trigger in a Dropzone", "button", "dropzone"],
    ["a plain Trigger in a Dropzone", "plain", "dropzone"],
    ["a Button Trigger without a Dropzone", "button", "bare"],
  ] as const)(
    "paints one invalid face, on the Trigger, for %s in an invalid Field",
    async (_name, look, layout) => {
      const tree = (invalid: boolean) => {
        const trigger = (
          <FileUpload.Trigger render={look === "button" ? <Button variant="outline" size="sm" /> : undefined}>
            Browse files
          </FileUpload.Trigger>
        );
        return (
          <Field.Root invalid={invalid}>
            <Field.Label>Attachments</Field.Label>
            <FileUpload.Root>
              {layout === "dropzone" ? <FileUpload.Dropzone>{trigger}</FileUpload.Dropzone> : trigger}
            </FileUpload.Root>
          </Field.Root>
        );
      };
      const { host, rerender } = renderThemed(tree(false));
      const triggerLocator = page.getByRole("button", { name: "Browse files Attachments", exact: true });
      await expect.element(triggerLocator).not.toHaveAttribute("aria-invalid");
      const trigger = roleNamed("button", "Browse files Attachments");
      const zone = host.querySelector('[data-slot="file-upload-dropzone"]');
      // The oracle: the same parts rendered in a valid Field, so the Dropzone's resting face is
      // whatever its recipe paints, never a color written here.
      const face = (element: Element | null) => {
        if (!isHTMLElement(element)) {
          return null;
        }
        settleTransitions(element);
        return { border: getComputedStyle(element).borderTopColor, rings: ringLayers(element) };
      };
      const validZone = face(zone);

      rerender(tree(true));
      await expect.element(triggerLocator).toHaveAttribute("aria-invalid", "true");
      expectInvalidRing("Trigger", trigger);
      expect(face(zone), "Dropzone face").toEqual(validZone);
    }
  );

  it.each([
    [
      "Field.Root disabled",
      (children: ReactElement) => (
        <Field.Root disabled>
          <Field.Label>Attachments</Field.Label>
          {children}
        </Field.Root>
      ),
    ],
    ["a disabled Field.Set", (children: ReactElement) => <Field.Set disabled>{children}</Field.Set>],
  ])("disables the FileUpload inside %s", async (_name, wrap) => {
    const onSelect = vi.fn<(files: File[]) => void>();
    function State(): ReactElement {
      return <output>{useFileUpload().state.disabled ? "disabled" : "enabled"}</output>;
    }
    const { host } = renderThemed(
      wrap(
        <FileUpload.Root onSelect={onSelect}>
          <FileUpload.Dropzone>
            <FileUpload.Trigger>Browse files</FileUpload.Trigger>
            <button type="button">Inside</button>
          </FileUpload.Dropzone>
          <State />
        </FileUpload.Root>
      )
    );
    const click = stubPicker(host);
    const trigger = page.getByRole("button", { name: /^Browse files/u });
    await expect.element(trigger).toBeDisabled();
    await userEvent.click(trigger, { force: true });
    parts(host).zone.click();
    expect(click).not.toHaveBeenCalled();
    expect(parts(host).zone.hasAttribute("data-disabled")).toBe(true);
    await expect.element(page.getByRole("status")).toHaveTextContent("disabled");

    roleNamed("button", "Inside").focus();
    expect(paste(document.body, [png("a.png")]).defaultPrevented).toBe(false);
    expect(onSelect).not.toHaveBeenCalled();
  });

  it.each(["document", "shadow root"] as const)(
    "validates on the Trigger's blur in onBlur mode, but not on the window blur the OS picker causes, in a %s",
    async (mount) => {
      const place = placeIn(mount);
      // A custom `validate`, because Base UI shows `valueMissing` only once the value has changed.
      const tree = (step: string) =>
        place(
          <>
            <Field.Root
              name="evidence"
              validationMode="onBlur"
              validate={(value) =>
                Array.isArray(value) && value.length === 0 ? "Add at least one file." : null
              }>
              <Field.Label>Evidence</Field.Label>
              <FileUpload.Root files={[]}>
                <FileUpload.Trigger>Add files</FileUpload.Trigger>
              </FileUpload.Root>
              <Field.Error />
            </Field.Root>
            <button type="button">Next</button>
            <p>{step}</p>
          </>
        );
      const { rerender } = renderThemed(tree("Picking"));
      const trigger = page.getByRole("button", { name: "Add files Evidence", exact: true });
      const button = trigger.element();
      // Read from each element's own root: a document read names only a shadow root's host.
      button.focus();
      expect(hasFocus(button)).toBe(true);

      // Opening the OS picker switches the window away and back. `rerender` renders through
      // `flushSync`, which first commits every update the blur scheduled, so once "Picked" shows,
      // a validation the blur committed would show too.
      switchWindowAndBack(button);
      rerender(tree("Picked"));
      expect(page.getByText("Picked", { exact: true }).element()).toBeVisible();
      expect(button).not.toHaveAttribute("aria-invalid");

      await userEvent.tab();
      await expect.poll(() => hasFocus(roleNamed("button", "Next"))).toBe(true);
      await expect.element(trigger).toHaveAttribute("aria-invalid", "true");
      await expect.element(trigger).toHaveAccessibleDescription("Add at least one file.");
    }
  );

  it("clears a nameless Field's custom error on an optional Root once its files change to ones validate accepts", async () => {
    // Neither posting nor required: the Field alone needs the validity input to judge the files.
    function OptionalUpload(): ReactElement {
      const [files, setFiles] = useState<readonly File[]>([]);
      return (
        <FileUpload.Root files={files} onSelect={(picked) => setFiles((current) => [...current, ...picked])}>
          <FileUpload.Trigger>Add files</FileUpload.Trigger>
        </FileUpload.Root>
      );
    }
    const { host } = renderThemed(
      <>
        <Field.Root
          validationMode="onBlur"
          validate={(value) =>
            Array.isArray(value) && value.length === 0 ? "Add at least one file." : null
          }>
          <Field.Label>Evidence</Field.Label>
          <OptionalUpload />
          <Field.Error />
        </Field.Root>
        <button type="button">Next</button>
      </>
    );
    const trigger = page.getByRole("button", { name: "Add files Evidence", exact: true });
    trigger.element().focus();
    await userEvent.tab();
    await expect.element(trigger).toHaveAttribute("aria-invalid", "true");
    await expect.element(trigger).toHaveAccessibleDescription("Add at least one file.");

    pick(fileInput(host), [png("a.png")]);
    await expect.element(trigger).not.toHaveAttribute("aria-invalid");
    await expect.element(page.getByText("Add at least one file.", { exact: true })).not.toBeInTheDocument();
  });

  it.each([
    ["unmounts", { mounted: false, disabled: false }],
    ["turns disabled and stays focusable", { mounted: true, disabled: true }],
  ])("releases the Field's focus when its focused Trigger %s", async (_case, after) => {
    const tree = (trigger: { readonly mounted: boolean; readonly disabled: boolean }) => (
      <Field.Root name="evidence">
        <Field.Label>Evidence</Field.Label>
        <FileUpload.Root files={[]}>
          {trigger.mounted ? (
            <FileUpload.Trigger disabled={trigger.disabled} render={<Button focusableWhenDisabled />}>
              Add files
            </FileUpload.Trigger>
          ) : null}
        </FileUpload.Root>
      </Field.Root>
    );
    const { host, rerender } = renderThemed(tree({ mounted: true, disabled: false }));
    const field = host.querySelector('[data-slot="field"]');
    roleNamed("button", "Add files Evidence").focus();
    await expect.poll(() => field?.hasAttribute("data-focused")).toBe(true);

    rerender(tree(after));
    expect(field).not.toHaveAttribute("data-focused");
  });

  it("leaves a Trigger outside any Field unlabelled by a Field, valid and without an id", () => {
    renderThemed(
      <>
        <Field.Root invalid>
          <Field.Label>Other field</Field.Label>
          <input aria-label="Other input" />
        </Field.Root>
        <Zone />
      </>
    );
    const trigger = roleNamed("button", "Add files");
    expect(trigger.hasAttribute("id")).toBe(false);
    expect(trigger.hasAttribute("aria-labelledby")).toBe(false);
    expect(trigger.hasAttribute("aria-invalid")).toBe(false);
  });

  it("writes no id and reports no second Trigger for two Triggers in a SkeletonReveal outside any Field", async () => {
    const error = vi.spyOn(console, "error").mockReturnValue(undefined);
    try {
      renderThemed(
        <SkeletonReveal loading={false}>
          <FileUpload.Root>
            <FileUpload.Trigger>Browse files</FileUpload.Trigger>
            <FileUpload.Trigger>Take photo</FileUpload.Trigger>
          </FileUpload.Root>
        </SkeletonReveal>
      );
      for (const name of ["Browse files", "Take photo"]) {
        const trigger = page.getByRole("button", { name, exact: true });
        await expect.element(trigger).toBeInTheDocument();
        expect(trigger.element().hasAttribute("id"), name).toBe(false);
      }
      expect(error).not.toHaveBeenCalled();
    } finally {
      error.mockRestore();
    }
  });
});

/** What `data` carries under `name`, each file as `[name, size]`. */
function entries(data: FormData, name: string): ReadonlyArray<readonly [string, number] | string> {
  return data
    .getAll(name)
    .map((entry) => (entry instanceof File ? ([entry.name, entry.size] as const) : entry));
}

/** What `new FormData(form)` carries under `name`, each file as `[name, size]`. */
function posted(form: string, name: string): ReadonlyArray<readonly [string, number] | string> {
  return entries(new FormData(formNamed(form)), name);
}

/** A form whose FileUpload adds each pick to the files it posts, with a Remove button per file. */
function PostedUpload(props: {
  readonly initial?: readonly File[];
  readonly onSelect?: (files: File[]) => void;
}) {
  const [files, setFiles] = useState<readonly File[]>(props.initial ?? []);
  return (
    <form aria-label="Upload form">
      <FileUpload.Root
        name="attachments"
        files={files}
        accept="image/*,.pdf"
        multiple
        onSelect={(picked) => {
          props.onSelect?.(picked);
          setFiles((current) => [...current, ...picked]);
        }}>
        <FileUpload.Trigger>Add files</FileUpload.Trigger>
      </FileUpload.Root>
      {files.map((file) => (
        <button
          key={file.name}
          type="button"
          onClick={() => setFiles((current) => current.filter((kept) => kept !== file))}>
          Remove {file.name}
        </button>
      ))}
    </form>
  );
}

describe("posting with a native form", () => {
  it("posts the controlled files under name, and a second pick adds to the post rather than wiping it", async () => {
    const { host } = renderThemed(<PostedUpload />);
    const input = fileInput(host);
    pick(input, [png("a.png")]);
    await expect.poll(() => posted("Upload form", "attachments")).toEqual([["a.png", 3]]);

    pick(input, [pdf("b.pdf")]);
    await expect
      .poll(() => posted("Upload form", "attachments"))
      .toEqual([
        ["a.png", 3],
        ["b.pdf", 3],
      ]);
  });

  it("follows the parent's files, so removing a file removes it from the post", async () => {
    renderThemed(<PostedUpload initial={[png("a.png"), pdf("b.pdf")]} />);
    await expect
      .poll(() => posted("Upload form", "attachments"))
      .toEqual([
        ["a.png", 3],
        ["b.pdf", 3],
      ]);

    await userEvent.click(roleNamed("button", "Remove a.png"));
    await expect.poll(() => posted("Upload form", "attachments")).toEqual([["b.pdf", 3]]);
  });

  it("keeps the posted files when a pick is rejected and the parent's files stay as they are", async () => {
    const onSelect = vi.fn<(files: File[]) => void>();
    const { host } = renderThemed(<PostedUpload initial={[png("a.png")]} onSelect={onSelect} />);
    await expect.poll(() => posted("Upload form", "attachments")).toEqual([["a.png", 3]]);

    pick(fileInput(host), [txt("notes.txt")]);
    expect(onSelect).not.toHaveBeenCalled();
    expect(posted("Upload form", "attachments")).toEqual([["a.png", 3]]);
  });

  it("posts the controlled files again after a native form reset, without calling onSelect", async () => {
    const onSelect = vi.fn<(files: File[]) => void>();
    renderThemed(<PostedUpload initial={[png("a.png")]} onSelect={onSelect} />);
    await expect.poll(() => posted("Upload form", "attachments")).toEqual([["a.png", 3]]);

    formNamed("Upload form").reset();
    await vi.waitFor(() => {
      expect(posted("Upload form", "attachments")).toEqual([["a.png", 3]]);
    });
    expect(onSelect).not.toHaveBeenCalled();
  });

  it("sends the controlled files to a form action, and posts them again after the action resets the form", async () => {
    const send = vi.fn<(data: FormData) => Promise<void>>(() => Promise.resolve());
    function Order(): ReactElement {
      const [files] = useState<readonly File[]>([png("a.png")]);
      return (
        <form aria-label="Upload form" action={send}>
          <FileUpload.Root name="attachments" files={files}>
            <FileUpload.Trigger>Add files</FileUpload.Trigger>
          </FileUpload.Root>
          <input name="note" aria-label="Note" />
          <button type="submit">Send</button>
        </form>
      );
    }
    renderThemed(<Order />);
    const note = page.getByRole("textbox", { name: "Note", exact: true });
    await userEvent.fill(note, "Receipts");
    await userEvent.click(roleNamed("button", "Send"));
    await expect.poll(() => send.mock.calls.length).toBe(1);
    const sent = send.mock.calls[0]?.[0];
    expect(sent === undefined ? undefined : entries(sent, "attachments")).toEqual([["a.png", 3]]);

    // React resets the form after the action: the native note empties, the files stay posted.
    await expect.element(note).toHaveValue("");
    await vi.waitFor(() => {
      expect(posted("Upload form", "attachments")).toEqual([["a.png", 3]]);
    });
  });

  it("posts the files once name and files first appear on a mounted Root", async () => {
    const trigger = <FileUpload.Trigger>Add files</FileUpload.Trigger>;
    // The same element type in the same place, so React updates the mounted Root.
    const tree = (posting: boolean) => (
      <form aria-label="Upload form">
        {posting ? (
          <FileUpload.Root name="attachments" files={[png("a.png")]}>
            {trigger}
          </FileUpload.Root>
        ) : (
          <FileUpload.Root>{trigger}</FileUpload.Root>
        )}
      </form>
    );
    const { rerender } = renderThemed(tree(false));
    await expect.element(page.getByRole("button", { name: "Add files", exact: true })).toBeInTheDocument();
    expect(posted("Upload form", "attachments")).toEqual([]);

    rerender(tree(true));
    await expect.poll(() => posted("Upload form", "attachments")).toEqual([["a.png", 3]]);
  });

  it("keeps posting the files after a new render element replaces the Root's DOM node", async () => {
    const files = [png("a.png")];
    const tree = (render: ReactElement) => (
      <form aria-label="Upload form">
        <FileUpload.Root render={render} name="attachments" files={files}>
          <FileUpload.Trigger>Add files</FileUpload.Trigger>
        </FileUpload.Root>
      </form>
    );
    const { rerender } = renderThemed(tree(<div />));
    await expect.poll(() => posted("Upload form", "attachments")).toEqual([["a.png", 3]]);

    rerender(tree(<section />));
    await expect.poll(() => formNamed("Upload form").querySelector("section")).not.toBeNull();
    expect(posted("Upload form", "attachments")).toEqual([["a.png", 3]]);
  });

  it("posts under the enclosing Field's name over its own, as Base UI controls do", async () => {
    renderThemed(
      <form aria-label="Upload form">
        <Field.Root name="evidence">
          <Field.Label>Evidence</Field.Label>
          <FileUpload.Root name="attachments" files={[png("a.png")]}>
            <FileUpload.Trigger>Add files</FileUpload.Trigger>
          </FileUpload.Root>
        </Field.Root>
      </form>
    );
    await expect.poll(() => posted("Upload form", "evidence")).toEqual([["a.png", 3]]);
    expect(posted("Upload form", "attachments")).toEqual([]);
  });

  it("runs onSelect for a real pick of the file it posts, after a rejected pick in between", async () => {
    const onSelect = vi.fn<(files: File[]) => void>();
    function Meter(): ReactElement {
      const [files, setFiles] = useState<readonly File[]>([]);
      const [error, setError] = useState<string | null>(null);
      return (
        <form aria-label="Upload form">
          <FileUpload.Root
            name="meter"
            files={files}
            accept="image/*"
            onSelect={(picked) => {
              onSelect(picked);
              setFiles(picked);
              setError(null);
            }}
            onReject={() => setError("Choose an image.")}>
            <FileUpload.Trigger>Choose photo</FileUpload.Trigger>
          </FileUpload.Root>
          <p>{error ?? "No problems"}</p>
        </form>
      );
    }
    const { host } = renderThemed(<Meter />);
    // A path, not a File, so Playwright selects through Chromium's file chooser path
    // (`DOM.setFileInputFiles`), which fires no `change` when the input already holds that file.
    const picker = page.elementLocator(fileInput(host));
    await userEvent.upload(picker, "test/fixtures/file-upload/meter.png");
    await expect.poll(() => posted("Upload form", "meter")).toEqual([["meter.png", 5]]);
    await userEvent.upload(picker, "test/fixtures/file-upload/notes.txt");
    await expect.element(page.getByText("Choose an image.", { exact: true })).toBeInTheDocument();

    await userEvent.upload(picker, "test/fixtures/file-upload/meter.png");
    await expect.element(page.getByText("No problems", { exact: true })).toBeInTheDocument();
    expect(onSelect.mock.calls.map(([files]) => files.map((file) => file.name))).toEqual([
      ["meter.png"],
      ["meter.png"],
    ]);
    expect(posted("Upload form", "meter")).toEqual([["meter.png", 5]]);
  });

  it("posts nothing without files, even under a Field's name, and nothing while disabled", async () => {
    renderThemed(
      <form aria-label="Upload form">
        <Field.Root name="evidence">
          <Field.Label>Evidence</Field.Label>
          <FileUpload.Root>
            <FileUpload.Trigger>Add files</FileUpload.Trigger>
          </FileUpload.Root>
        </Field.Root>
        <FileUpload.Root name="attachments" files={[png("a.png")]} disabled>
          <FileUpload.Trigger>Add more</FileUpload.Trigger>
        </FileUpload.Root>
      </form>
    );
    await expect.element(page.getByRole("button", { name: "Add more", exact: true })).toBeDisabled();
    expect(posted("Upload form", "evidence")).toEqual([]);
    expect(posted("Upload form", "attachments")).toEqual([]);
  });
});

/**
 * A required FileUpload whose parent adds each pick to `files`, starting from `initial`; `undefined`
 * renders the Root with no `files` at all.
 */
function RequiredUpload(props: {
  readonly initial: readonly File[] | undefined;
  readonly disabled?: boolean;
}): ReactElement {
  const [files, setFiles] = useState(props.initial);
  const controlled: Pick<FileUploadRootProps, "files"> = {};
  if (files !== undefined) {
    controlled.files = files;
  }
  return (
    <FileUpload.Root
      required
      disabled={props.disabled ?? false}
      {...controlled}
      onSelect={(picked) => setFiles((current) => [...(current ?? []), ...picked])}>
      <FileUpload.Trigger>Add files</FileUpload.Trigger>
    </FileUpload.Root>
  );
}

describe("required", () => {
  it.each([
    ["an empty files list", []],
    ["no files prop", undefined],
  ])(
    "stops a Base UI Form submit with %s, shows valueMissing on the focused Trigger, and submits once a pick is added",
    async (_case, initial: readonly File[] | undefined) => {
      const submitted: unknown[] = [];
      const { host } = renderThemed(
        <Form aria-label="Upload form" onFormSubmit={(values) => submitted.push(values)}>
          <Field.Root name="evidence">
            <Field.Label>Evidence</Field.Label>
            <RequiredUpload initial={initial} />
            <Field.Error match="valueMissing">Add at least one file.</Field.Error>
          </Field.Root>
          <button type="submit">Send</button>
        </Form>
      );
      const trigger = page.getByRole("button", { name: "Add files Evidence", exact: true });

      await userEvent.click(roleNamed("button", "Send"));
      await expect.element(trigger).toHaveFocus();
      await expect.element(trigger).toHaveAttribute("aria-invalid", "true");
      await expect.element(trigger).toHaveAccessibleDescription("Add at least one file.");
      expect(submitted).toEqual([]);

      const file = png("a.png");
      pick(fileInput(host), [file]);
      await expect.element(trigger).not.toHaveAttribute("aria-invalid");
      await expect.element(page.getByText("Add at least one file.", { exact: true })).not.toBeInTheDocument();
      await userEvent.click(roleNamed("button", "Send"));
      await expect.poll(() => submitted).toEqual([{ evidence: [file] }]);
    }
  );

  it("stops a native submit with no files at the Trigger, which takes focus, and submits once a pick is added", async () => {
    const onSubmit = vi.fn<(event: SubmitEvent) => void>((event) => event.preventDefault());
    const { host } = renderThemed(
      <form aria-label="Upload form" onSubmit={(event) => onSubmit(event.nativeEvent)}>
        <RequiredUpload initial={[]} />
        <button type="submit">Send</button>
      </form>
    );

    await userEvent.click(roleNamed("button", "Send"));
    // A `hidden` required input cannot take focus, so the browser blocks the submit and focuses
    // nothing; the Trigger taking focus shows the browser reached the validity input.
    await expect.element(roleNamed("button", "Add files")).toHaveFocus();
    expect(onSubmit).not.toHaveBeenCalled();

    pick(fileInput(host), [png("a.png")]);
    await expect.poll(() => formNamed("Upload form").checkValidity()).toBe(true);
    await userEvent.click(roleNamed("button", "Send"));
    expect(onSubmit).toHaveBeenCalledTimes(1);
  });

  it.each([
    ["natively disabled", <button key="native" />],
    ["disabled and focusable", <Button key="focusable" focusableWhenDisabled />],
  ])(
    "hands an invalid native submit's focus past a %s Trigger to the first enabled one",
    async (_case, render) => {
      renderThemed(
        <form aria-label="Upload form" onSubmit={(event) => event.preventDefault()}>
          <FileUpload.Root required files={[]}>
            <FileUpload.Trigger disabled render={render}>
              Browse
            </FileUpload.Trigger>
            <FileUpload.Trigger>Add files</FileUpload.Trigger>
          </FileUpload.Root>
          <button type="submit">Send</button>
        </form>
      );

      await userEvent.click(roleNamed("button", "Send"));
      await expect.element(roleNamed("button", "Add files")).toHaveFocus();
    }
  );

  it("lets a native submit through once the required Root is disabled", async () => {
    const onSubmit = vi.fn<(event: SubmitEvent) => void>((event) => event.preventDefault());
    const tree = (disabled: boolean) => (
      <form aria-label="Upload form" onSubmit={(event) => onSubmit(event.nativeEvent)}>
        <RequiredUpload initial={[]} disabled={disabled} />
        <button type="submit">Send</button>
      </form>
    );
    const { rerender } = renderThemed(tree(false));
    await userEvent.click(roleNamed("button", "Send"));
    expect(onSubmit).not.toHaveBeenCalled();

    rerender(tree(true));
    await expect.element(page.getByRole("button", { name: "Add files", exact: true })).toBeDisabled();
    await userEvent.click(roleNamed("button", "Send"));
    expect(onSubmit).toHaveBeenCalledTimes(1);
  });
});
