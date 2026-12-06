import * as Schema from "effect/Schema";
import * as BrowserHost from "effect/ui/html/BrowserHost";
import * as Html from "effect/ui/html/Html";
import { FileDrop as KitFileDrop } from "effect/ui/kit";
import * as UiSchema from "effect/ui/UiSchema";
import type * as View from "effect/ui/View";
import { describe, expect, it, vi } from "vitest";
import { page, userEvent } from "vitest/browser";

import { assertFocusRingAtBothDensities } from "../../fuse/test/assert-focus-ring.ts";
import { assertNoAxeViolations } from "../../fuse/test/axe.ts";
import "../dist/styles.css";
import "../dist/themes.css";
import { Field } from "../src/field";
import { FileUpload } from "../src/file-upload";
import { Form } from "../src/form";
import { drag, dropFolder, paste, png, stubPicker, txt } from "./file-upload-picks";
import { mountEffect } from "./mount";

// Expectations come from React Fuse's file-upload.browser.test.tsx: a type=button Trigger named by
// its text and the Field's label that opens the picker without submitting the form, picks, drops
// and pastes split by `accept` before the count rule, a Description and the Field's description on
// the Trigger, a highlighted Dropzone while a drag is over it, a click on its surface opening the
// picker, folders, posting with a native form, `required`, and nothing taken while disabled.

const UploadMessage = UiSchema.TaggedEnum({
  Picked: { names: Schema.Array(Schema.String) },
  Rejected: { reason: Schema.String, names: Schema.Array(Schema.String) },
  Submitted: {},
});

const UploadProps = Schema.Struct({
  disabled: Schema.Boolean,
  invalid: Schema.Boolean,
  multiple: Schema.Boolean,
});

/**
 * A FileUpload for images inside a Field with a label, a description and an error, in a form named
 * "Claim", which lists what each pick or drop delivered.
 */
const Upload = Html.component({
  name: "UploadFixture",
  props: UploadProps,
  model: Schema.Struct({ log: Schema.Array(Schema.String), submits: Schema.Finite }),
  message: UploadMessage,
}).make({
  init: () => ({ log: [], submits: 0 }),
  update: {
    Picked: ($, { names }) => $.evolve({ log: (log) => [...log, `picked ${names.join(",")}`] }),
    Rejected: ($, { reason, names }) => $.evolve({ log: (log) => [...log, `${reason} ${names.join(",")}`] }),
    Submitted: ($) => $.evolve({ submits: (count) => count + 1 }),
  },
  view: (h, model) =>
    h.form
      .attr("aria-label", "Claim")
      .on("submit", () => UploadMessage.Submitted(), { preventDefault: true })
      .children(
        Field(h, {
          props: {
            invalid: h.props.invalid ? true : undefined,
            disabled: h.props.disabled ? true : undefined,
            described: true,
          },
          view: (field) =>
            FileUpload(h, {
              props: { accept: ["image/*"], multiple: h.props.multiple, disabled: field.disabled },
              onEmit: {
                Picked: ({ files }) => UploadMessage.Picked({ names: files.map((file) => file.name) }),
                Rejected: ({ reason, files }) =>
                  UploadMessage.Rejected({ reason, names: files.map((file) => file.name) }),
                RejectedEntries: ({ reason, names }) => UploadMessage.Rejected({ reason, names }),
              },
              view: (upload) =>
                field
                  .root(h.div)
                  .children(
                    field.label(h.label).children("Meter photo"),
                    upload
                      .root(h.div)
                      .children(
                        upload
                          .dropzone(h.div)
                          .children(
                            upload.trigger(field.control(h.button)).children("Choose file"),
                            upload.description(h.p).children("Images only")
                          )
                      ),
                    field.description(h.p).children("A clear photo of the meter."),
                    field.error(h.div)?.children("Add a photo.")
                  ),
            }),
        }),
        h.output.attr("aria-label", "Log").children(`${model.log.join(" | ")} #${String(model.submits)}`)
      ),
});

const DEFAULTS = { disabled: false, invalid: false, multiple: true };

const mount = (props: Partial<typeof DEFAULTS> = {}) =>
  mountEffect((container, key) => BrowserHost.mount(Upload, { ...DEFAULTS, ...props }, container, { key }));

const trigger = () => page.getByRole("button", { name: "Meter photo", exact: true });
const log = () => page.getByRole("status", { name: "Log" });

function slot(host: Element, name: string): HTMLElement {
  const element = host.querySelector(`[data-slot="${name}"]`);
  if (!(element instanceof HTMLElement)) throw new Error(`expected the ${name} part`);
  return element;
}

describe("FileUpload", () => {
  it("is a type=button Trigger that opens the picker on click, Enter and Space without submitting the form, and passes axe", async () => {
    const { host } = mount();
    const picker = stubPicker();
    await expect.element(trigger()).toHaveAttribute("type", "button");
    await userEvent.click(trigger());
    await vi.waitFor(() => expect(picker.opened).toHaveLength(1));
    await userEvent.keyboard("{Enter}");
    await userEvent.keyboard(" ");
    await vi.waitFor(() => expect(picker.opened).toHaveLength(3));
    expect(picker.opened[0]?.accept).toBe("image/*");
    expect(picker.opened[0]?.multiple).toBe(true);
    await expect.element(log()).toHaveTextContent("#0");
    await assertNoAxeViolations(host);
  });

  it("names the Trigger from the Field's label, and describes it by its own Description and then the Field's description", async () => {
    const { host } = mount();
    await expect.element(trigger()).toHaveAccessibleName("Meter photo");
    const describedBy = trigger().element().getAttribute("aria-describedby")?.split(" ") ?? [];
    // React Fuse lists the Field's description first. The kit's Field adds its ids after the ids
    // already on the element, which is where the Description's are.
    expect(describedBy.map((id) => document.getElementById(id)?.textContent)).toEqual([
      "Images only",
      "A clear photo of the meter.",
    ]);
    expect(slot(host, "file-upload-description").id).not.toBe("");
  });

  it("splits a pick into Picked and Rejected by accept", async () => {
    mount();
    const picker = stubPicker();
    await userEvent.click(trigger());
    await vi.waitFor(() => expect(picker.opened).toHaveLength(1));
    picker.choose([png("a.png"), txt("notes.txt"), png("b.png")]);
    await expect.element(log()).toHaveTextContent("picked a.png,b.png | invalid-type notes.txt #0");
  });

  it("checks accept before the count on a single-file upload, so only files of the right type count", async () => {
    mount({ multiple: false });
    const picker = stubPicker();
    await userEvent.click(trigger());
    await vi.waitFor(() => expect(picker.opened).toHaveLength(1));
    expect(picker.opened[0]?.multiple).toBe(false);
    picker.choose([png("a.png"), txt("notes.txt")]);
    await expect.element(log()).toHaveTextContent("picked a.png | invalid-type notes.txt #0");
    await userEvent.click(trigger());
    await vi.waitFor(() => expect(picker.opened).toHaveLength(2));
    picker.choose([png("b.png"), txt("c.txt"), png("d.png")]);
    await expect
      .element(log())
      .toHaveTextContent(
        "picked a.png | invalid-type notes.txt | invalid-type c.txt | too-many-files b.png,d.png #0"
      );
  });

  it("highlights the Dropzone while a file drag is over the root, clears it when the drag leaves, and splits a drop", async () => {
    const { host } = mount();
    const dropzone = slot(host, "file-upload-dropzone");
    const root = slot(host, "file-upload");
    expect(dropzone.hasAttribute("data-drop-target")).toBe(false);
    const dataTransfer = drag(dropzone, undefined);
    await vi.waitFor(() => {
      expect(dropzone.hasAttribute("data-drop-target")).toBe(true);
      expect(root.hasAttribute("data-dragging")).toBe(true);
    });
    // The drag leaves the element it entered, with nothing entered after it.
    dropzone.dispatchEvent(new DragEvent("dragleave", { bubbles: true, dataTransfer }));
    await vi.waitFor(() => expect(dropzone.hasAttribute("data-drop-target")).toBe(false));

    drag(dropzone, [png("c.png"), txt("d.txt")]);
    await expect.element(log()).toHaveTextContent("picked c.png | invalid-type d.txt #0");
    expect(dropzone.hasAttribute("data-drop-target")).toBe(false);
  });

  it("disables the Trigger, opens nothing and takes no drop while its Field is disabled", async () => {
    const { host } = mount({ disabled: true });
    const picker = stubPicker();
    await expect.element(trigger()).toBeDisabled();
    await userEvent.click(trigger(), { force: true });
    drag(slot(host, "file-upload-dropzone"), [png("a.png")]);
    expect(picker.opened).toEqual([]);
    expect(slot(host, "file-upload-dropzone").hasAttribute("data-disabled")).toBe(true);
    await expect.element(log()).toHaveTextContent("#0");
    expect(log().element().textContent).toBe(" #0");
  });

  it("marks the Trigger aria-invalid in an invalid Field", async () => {
    mount({ invalid: true });
    await expect.element(trigger()).toHaveAttribute("aria-invalid", "true");
  });

  it("paints the shared ring on keyboard focus-visible and not on mouse, at both densities", async () => {
    const { host } = mount();
    const before = document.createElement("button");
    before.textContent = "Before";
    host.prepend(before);
    const button = trigger().element();
    if (!(button instanceof HTMLElement)) throw new Error("expected the trigger button");
    await assertFocusRingAtBothDensities(before, button);
  });
});

const PostedMessage = UiSchema.TaggedEnum({
  Picked: { files: Schema.Array(Schema.File) },
  Rejected: { reason: Schema.String, names: Schema.Array(Schema.String) },
  Removed: { name: Schema.String },
  ToggledLock: {},
  Submitted: {},
});

const PostedProps = Schema.Struct({
  disabled: Schema.Boolean,
  required: Schema.Boolean,
  multiple: Schema.Boolean,
  directory: Schema.Boolean,
  capture: Schema.optional(Schema.Literals(["user", "environment"])),
});

/** A file's path inside a picked or dropped folder, or its name outside one. */
const pathOf = (file: File) => (file.webkitRelativePath === "" ? file.name : file.webkitRelativePath);

/**
 * A FileUpload for images in a form named "Upload form", which posts the files it holds under
 * "attachments" and adds each pick to them, as React Fuse's PostedUpload does. Its Dropzone holds an
 * unrelated button, and its root a range input and a text input, for the paste and click rules.
 */
const Posted = Html.component({
  name: "PostedUploadFixture",
  props: PostedProps,
  model: Schema.Struct({
    files: Schema.Array(Schema.File),
    log: Schema.Array(Schema.String),
    submits: Schema.Finite,
    locked: Schema.Boolean,
  }),
  message: PostedMessage,
}).make({
  init: () => ({ files: [], log: [], submits: 0, locked: false }),
  update: {
    Picked: ($, { files }) =>
      $.evolve({
        files: (held) => [...held, ...files],
        log: (log) => [...log, `picked ${files.map(pathOf).join(",")}`],
      }),
    Rejected: ($, { reason, names }) => $.evolve({ log: (log) => [...log, `${reason} ${names.join(",")}`] }),
    Removed: ($, { name }) => $.evolve({ files: (held) => held.filter((file) => file.name !== name) }),
    ToggledLock: ($) => $.evolve({ locked: (locked) => !locked }),
    Submitted: ($) => $.evolve({ submits: (count) => count + 1 }),
  },
  view: (h, model) =>
    h.div.children(
      h.button.attr("type", "button").children("Outside"),
      h.button.attr("type", "button").on("click", PostedMessage.ToggledLock()).children("Lock"),
      h.form
        .attr("aria-label", "Upload form")
        .on("submit", () => PostedMessage.Submitted(), { preventDefault: true })
        .children(
          FileUpload(h, {
            props: {
              accept: ["image/*"],
              multiple: h.props.multiple,
              disabled: h.props.disabled || model.locked,
              directory: h.props.directory,
              capture: h.props.capture,
              required: h.props.required,
              name: "attachments",
              files: model.files,
            },
            onEmit: {
              Picked: ({ files }) => PostedMessage.Picked({ files }),
              Rejected: ({ reason, files }) => PostedMessage.Rejected({ reason, names: files.map(pathOf) }),
              RejectedEntries: ({ reason, names }) => PostedMessage.Rejected({ reason, names }),
            },
            view: (upload) =>
              upload
                .root(h.div)
                .children(
                  upload
                    .dropzone(h.div)
                    .children(
                      upload.trigger(h.button).children("Add files"),
                      h.button.attr("type", "button").children("Help")
                    ),
                  h.input.attrs({ type: "range", "aria-label": "Quality" }),
                  h.input.attrs({ "aria-label": "Caption" }),
                  upload.input(h.input)
                ),
          }),
          ...model.files.map((file) =>
            h.button
              .attr("type", "button")
              .on("click", PostedMessage.Removed({ name: file.name }))
              .children(`Remove ${file.name}`)
          ),
          h.button.attr("type", "submit").children("Send"),
          h.output.attr("aria-label", "Log").children(`${model.log.join(" | ")} #${String(model.submits)}`)
        )
    ),
});

const POSTED = { disabled: false, required: false, multiple: true, directory: false };

const mountPosted = (props: Partial<typeof PostedProps.Type> = {}) =>
  mountEffect((container, key) => BrowserHost.mount(Posted, { ...POSTED, ...props }, container, { key }));

const button = (name: string) => page.getByRole("button", { name, exact: true });

function element(locator: ReturnType<typeof button>): HTMLElement {
  const found = locator.element();
  if (!(found instanceof HTMLElement)) throw new Error("expected an HTML element");
  return found;
}

/** The names of the files `Upload form` posts under `attachments`. */
function posted(): ReadonlyArray<string> {
  const form = document.querySelector('form[aria-label="Upload form"]');
  if (!(form instanceof HTMLFormElement)) throw new Error("expected the form");
  return new FormData(form)
    .getAll("attachments")
    .map((entry) => (entry instanceof File ? entry.name : entry));
}

describe("FileUpload pickers", () => {
  it("opens the picker with accept, multiple and capture, and a folder picker with directory", async () => {
    mountPosted({ multiple: false, capture: "environment" });
    const picker = stubPicker();
    await userEvent.click(button("Add files"));
    await vi.waitFor(() => expect(picker.opened).toHaveLength(1));
    expect(picker.opened[0]?.accept).toBe("image/*");
    expect(picker.opened[0]?.multiple).toBe(false);
    expect(picker.opened[0]?.getAttribute("capture")).toBe("environment");
    expect(picker.opened[0]?.hasAttribute("webkitdirectory")).toBe(false);
  });

  it("picks a folder with directory, judging each file inside it by accept", async () => {
    mountPosted({ directory: true });
    const picker = stubPicker();
    await userEvent.click(button("Add files"));
    await vi.waitFor(() => expect(picker.opened).toHaveLength(1));
    expect(picker.opened[0]?.hasAttribute("webkitdirectory")).toBe(true);
    expect(picker.opened[0]?.multiple).toBe(true);
    picker.choose([png("meter.png"), txt("notes.txt")]);
    await expect.element(log()).toHaveTextContent("picked meter.png | invalid-type notes.txt #0");
  });
});

describe("FileUpload paste", () => {
  it("takes a pasted file while the Trigger has focus, from a paste that targets the body", async () => {
    mountPosted();
    element(button("Add files")).focus();
    expect(paste(document.body, [png("screenshot.png")]).defaultPrevented).toBe(true);
    await expect.element(log()).toHaveTextContent("picked screenshot.png #0");
  });

  it("takes a pasted file while a range input inside the root has focus, as a Slider thumb's does", async () => {
    mountPosted();
    element(page.getByRole("slider", { name: "Quality" })).focus();
    expect(paste(document.body, [png("a.png")]).defaultPrevented).toBe(true);
    await expect.element(log()).toHaveTextContent("picked a.png #0");
  });

  it("leaves a paste alone with focus outside the root or in a text input inside it", async () => {
    mountPosted();
    element(button("Outside")).focus();
    const outside = paste(document.body, [png("a.png")]);
    const caption = element(page.getByRole("textbox", { name: "Caption" }));
    caption.focus();
    const inField = paste(caption, [png("b.png")]);
    expect(outside.defaultPrevented).toBe(false);
    expect(inField.defaultPrevented).toBe(false);
    // Pastes are taken in order, so a delivery for either paste above would arrive before this one.
    element(button("Add files")).focus();
    paste(document.body, [png("c.png")]);
    await expect.element(log()).toHaveTextContent("picked c.png #0");
    expect(log().element().textContent).toBe("picked c.png #0");
  });

  it("ignores a paste once the root turns disabled after it mounted", async () => {
    mountPosted();
    const quality = element(page.getByRole("slider", { name: "Quality" }));
    quality.focus();
    paste(document.body, [png("a.png")]);
    await expect.element(log()).toHaveTextContent("picked a.png #0");
    await userEvent.click(button("Lock"));
    await expect.element(button("Add files")).toBeDisabled();
    quality.focus();
    expect(paste(document.body, [png("b.png")]).defaultPrevented).toBe(false);
  });

  it("ignores a paste while the root is disabled", () => {
    mountPosted({ disabled: true });
    // The Trigger is disabled and takes no focus, so the range input holds it inside the root. The
    // upload cancels a paste it takes before it reads the files, so an uncanceled paste was ignored.
    element(page.getByRole("slider", { name: "Quality" })).focus();
    expect(paste(document.body, [png("a.png")]).defaultPrevented).toBe(false);
  });
});

const NestedMessage = UiSchema.TaggedEnum({
  Picked: { at: Schema.String, names: Schema.Array(Schema.String) },
});

/** Two FileUploads, one inside the other's root, each logging what it takes. */
const Nested = Html.component({
  name: "NestedUploadFixture",
  model: Schema.Struct({ log: Schema.Array(Schema.String) }),
  message: NestedMessage,
}).make({
  init: () => ({ log: [] }),
  update: { Picked: ($, { at, names }) => $.evolve({ log: (log) => [...log, `${at} ${names.join(",")}`] }) },
  view: (h, model) => {
    const upload = (at: string, label: string, inner: ReadonlyArray<View.Child<typeof NestedMessage.Type>>) =>
      FileUpload(h, {
        key: at,
        props: { multiple: true },
        onEmit: {
          Picked: ({ files }) => NestedMessage.Picked({ at, names: files.map((file) => file.name) }),
          Rejected: () => undefined,
          RejectedEntries: () => undefined,
        },
        view: (parts) => parts.root(h.div).children(parts.trigger(h.button).children(label), ...inner),
      });
    return h.div.children(
      upload("outer", "Add to the folder", [upload("inner", "Add to the item", [])]),
      h.output.attr("aria-label", "Log").children(model.log.join(" | "))
    );
  },
});

it("gives a drop on the inner root to the inner FileUpload only, when FileUploads nest", async () => {
  const { host } = mountEffect((container, key) => BrowserHost.mount(Nested, {}, container, { key }));
  const roots = host.querySelectorAll('[data-slot="file-upload"]');
  const inner = roots[1];
  if (inner === undefined) throw new Error("Expected the inner root");
  drag(inner, [png("a.png")]);
  await expect.element(log()).toHaveTextContent("inner a.png");
  drag(roots[0] ?? host, [png("b.png")]);
  await expect.element(log()).toHaveTextContent("inner a.png | outer b.png");
});

it("gives a paste to the nearest root only, when FileUploads nest", async () => {
  mountEffect((container, key) => BrowserHost.mount(Nested, {}, container, { key }));
  element(button("Add to the item")).focus();
  paste(document.body, [png("a.png")]);
  await expect.element(log()).toHaveTextContent("inner a.png");
  element(button("Add to the folder")).focus();
  paste(document.body, [png("b.png")]);
  await expect.element(log()).toHaveTextContent("inner a.png | outer b.png");
});

/** Where a kit `FileDrop` sits against a FileUpload: inside its root, or around it. */
const KitNesting = Schema.Literals(["kit-inside", "kit-outside"]);

/** A FileUpload and a kit `FileDrop`, one inside the other, each logging the drops it takes. */
const MixedDrops = Html.component({
  name: "MixedDropsFixture",
  props: Schema.Struct({ nesting: KitNesting }),
  model: Schema.Struct({ log: Schema.Array(Schema.String) }),
  message: NestedMessage,
}).make({
  init: () => ({ log: [] }),
  update: { Picked: ($, { at, names }) => $.evolve({ log: (log) => [...log, `${at} ${names.join(",")}`] }) },
  view: (h, model) => {
    const picked = (at: string) => ({
      Picked: ({ files }: { readonly files: ReadonlyArray<File> }) =>
        NestedMessage.Picked({ at, names: files.map((file) => file.name) }),
      Rejected: () => undefined,
    });
    const kit = (inner: ReadonlyArray<View.Child<typeof NestedMessage.Type>>) =>
      KitFileDrop(h, {
        key: "kit",
        props: { multiple: true },
        onEmit: picked("kit"),
        view: (drop) => drop.root(h.div.attr("data-testid", "kit")).children("Kit zone", ...inner),
      });
    const upload = (inner: ReadonlyArray<View.Child<typeof NestedMessage.Type>>) =>
      FileUpload(h, {
        key: "fuse",
        props: { multiple: true },
        onEmit: { ...picked("fuse"), RejectedEntries: () => undefined },
        view: (parts) =>
          parts
            .root(h.div.attr("data-testid", "fuse"))
            .children(parts.trigger(h.button).children("Add"), ...inner),
      });
    return h.div.children(
      h.props.nesting === "kit-inside" ? upload([kit([])]) : kit([upload([])]),
      h.output.attr("aria-label", "Log").children(model.log.join(" | "))
    );
  },
});

const mountMixed = (nesting: typeof KitNesting.Type) =>
  mountEffect((container, key) => BrowserHost.mount(MixedDrops, { nesting }, container, { key }));

/** A FileUpload's root or a kit `FileDrop`'s, as `at` names it, holding an empty element for another app. */
const HostedDrop = Html.component({
  name: "HostedDropFixture",
  props: Schema.Struct({ at: Schema.String, kind: Schema.Literals(["fuse", "kit"]) }),
  model: Schema.Struct({ log: Schema.Array(Schema.String) }),
  message: NestedMessage,
}).make({
  init: () => ({ log: [] }),
  update: { Picked: ($, { names }) => $.evolve({ log: (log) => [...log, names.join(",")] }) },
  view: (h, model) => {
    const at = h.props.at;
    const onEmit = {
      Picked: ({ files }: { readonly files: ReadonlyArray<File> }) =>
        NestedMessage.Picked({ at, names: files.map((file) => file.name) }),
      Rejected: () => undefined,
    };
    const inside = [
      h.div.attr("data-testid", `${at} app`),
      h.output.attr("aria-label", `${at} log`).children(model.log.join(" | ")),
    ];
    return h.props.kind === "fuse"
      ? FileUpload(h, {
          props: { multiple: true },
          onEmit: { ...onEmit, RejectedEntries: () => undefined },
          view: (parts) => parts.root(h.div.attr("data-testid", at)).children(...inside),
        })
      : KitFileDrop(h, {
          props: { multiple: true },
          onEmit,
          view: (drop) => drop.root(h.div.attr("data-testid", at)).children(...inside),
        });
  },
});

/** Mounts a `kind` drop target as "outer", and an `innerKind` one as "inner" in its own app inside it. */
const mountAcrossApps = (kind: "fuse" | "kit", innerKind: "fuse" | "kit") => {
  const { host } = mountEffect((container, key) =>
    BrowserHost.mount(HostedDrop, { at: "outer", kind }, container, { key })
  );
  const slot = host.querySelector('[data-testid="outer app"]');
  if (slot === null) throw new Error("Expected the outer app's slot");
  const inner = mountEffect(
    (container, key) => BrowserHost.mount(HostedDrop, { at: "inner", kind: innerKind }, container, { key }),
    slot
  );
  const target = (at: "outer" | "inner") => {
    const found = (at === "outer" ? host : inner.host).querySelector(`[data-testid="${at}"]`);
    if (found === null) throw new Error(`Expected the ${at} drop target`);
    return found;
  };
  return { target, log: (at: "outer" | "inner") => page.getByRole("status", { name: `${at} log` }) };
};

/** Fires a drop of `files`, or of plain text without them, at `target`, and returns the event. */
function dropAt(target: EventTarget, files: ReadonlyArray<File> | null): DragEvent {
  const dataTransfer = new DataTransfer();
  if (files === null) dataTransfer.setData("text/plain", "meter reading");
  for (const file of files ?? []) dataTransfer.items.add(file);
  const event = new DragEvent("drop", { bubbles: true, cancelable: true, composed: true, dataTransfer });
  target.dispatchEvent(event);
  return event;
}

describe("FileUpload drops", () => {
  it("gives a drop to the kit FileDrop inside the root alone, and one on the root to the upload alone", async () => {
    const { host } = mountMixed("kit-inside");
    drag(host.querySelector('[data-testid="kit"]') ?? host, [png("a.png")]);
    await expect.element(log()).toHaveTextContent("kit a.png");
    drag(host.querySelector('[data-testid="fuse"]') ?? host, [png("b.png")]);
    await expect.element(log()).toHaveTextContent("kit a.png | fuse b.png");
  });

  it("gives a drop on a root inside a kit FileDrop to the upload alone", async () => {
    const { host } = mountMixed("kit-outside");
    drag(host.querySelector('[data-testid="fuse"]') ?? host, [png("a.png")]);
    await expect.element(log()).toHaveTextContent("fuse a.png");
    drag(host.querySelector('[data-testid="kit"]') ?? host, [png("b.png")]);
    await expect.element(log()).toHaveTextContent("fuse a.png | kit b.png");
  });

  it.each(["kit", "fuse"] as const)(
    "gives a drop on a %s drop target in an app inside the root to that target alone",
    async (innerKind) => {
      const { target, log: logOf } = mountAcrossApps("fuse", innerKind);
      drag(target("inner"), [png("a.png")]);
      await expect.element(logOf("inner")).toHaveTextContent("a.png");
      // Drops are taken in order, so a delivery of the first drop to the root would arrive first.
      drag(target("outer"), [png("b.png")]);
      await expect.element(logOf("outer")).toHaveTextContent("b.png");
      expect(logOf("outer").element().textContent).toBe("b.png");
      expect(logOf("inner").element().textContent).toBe("a.png");
    }
  );

  it("keeps a file dropped outside every root from opening in the tab while any root is mounted", async () => {
    expect(dropAt(document.body, [png("a.png")]).defaultPrevented).toBe(false);
    const first = mountPosted();
    const second = mountPosted();
    await expect.element(button("Add files").first()).toBeInTheDocument();
    expect(dropAt(document.body, [png("a.png")]).defaultPrevented).toBe(true);
    // A drag of text is not a file drop, so it passes.
    expect(dropAt(document.body, null).defaultPrevented).toBe(false);
    await first.stop();
    expect(dropAt(document.body, [png("a.png")]).defaultPrevented).toBe(true);
    await second.stop();
    expect(dropAt(document.body, [png("a.png")]).defaultPrevented).toBe(false);
  });
});

describe("FileUpload Dropzone", () => {
  it("opens the picker from a click on its empty surface, never from an unrelated control inside it", async () => {
    const { host } = mountPosted();
    const picker = stubPicker();
    await userEvent.click(slot(host, "file-upload-dropzone"), { position: { x: 4, y: 4 } });
    await vi.waitFor(() => expect(picker.opened).toHaveLength(1));
    // The picker opens within the click that presses the trigger, so a click that opened one would
    // have opened it by the time the click resolves.
    await userEvent.click(button("Help"));
    expect(picker.opened).toHaveLength(1);
  });

  it("checks accept before the count for a drop on a single-file upload", async () => {
    const { host } = mountPosted({ multiple: false });
    drag(slot(host, "file-upload-dropzone"), [png("a.png"), txt("notes.txt")]);
    await expect.element(log()).toHaveTextContent("picked a.png | invalid-type notes.txt #0");
  });

  it("rejects a dropped folder while directory is off", async () => {
    const { host } = mountPosted();
    dropFolder(slot(host, "file-upload-dropzone"), { name: "photos", children: [png("meter.png")] });
    await expect.element(log()).toHaveTextContent("directory photos #0");
  });

  it("expands a dropped folder at any depth with directory, each file keeping its path", async () => {
    const { host } = mountPosted({ directory: true });
    dropFolder(slot(host, "file-upload-dropzone"), {
      name: "photos",
      children: [png("meter.png"), txt("notes.txt"), { name: "2024", children: [png("a.png")] }],
    });
    await expect
      .element(log())
      .toHaveTextContent("picked photos/meter.png,photos/2024/a.png | invalid-type photos/notes.txt #0");
  });

  it("does not start reading a dropped subfolder after its upload unmounts", async () => {
    const { host, stop } = mountPosted({ directory: true });
    let finishRead: (() => void) | undefined;
    let subfolderReads = 0;
    dropFolder(slot(host, "file-upload-dropzone"), {
      name: "photos",
      children: [{ name: "archive", children: [png("meter.png")], deferRead: () => subfolderReads++ }],
      deferRead: (deliver) => {
        finishRead = deliver;
      },
    });
    await expect.poll(() => finishRead !== undefined).toBe(true);
    await stop();
    if (finishRead === undefined) throw new Error("Expected the parent folder's read callback");
    finishRead();
    await Promise.resolve();
    expect(subfolderReads).toBe(0);
  });

  it("takes a later drop while an earlier dropped folder is still being read", async () => {
    const { host } = mountPosted({ directory: true });
    // The folder's first batch waits for the test; every later one is handed out at once.
    let finishRead: (() => void) | undefined;
    dropFolder(slot(host, "file-upload-dropzone"), {
      name: "photos",
      children: [png("meter.png")],
      deferRead: (deliver) => {
        if (finishRead === undefined) finishRead = deliver;
        else deliver();
      },
    });
    await expect.poll(() => finishRead !== undefined).toBe(true);
    drag(slot(host, "file-upload-dropzone"), [png("loose.png")]);
    await expect.element(log()).toHaveTextContent("picked loose.png #0");
    finishRead?.();
    await expect.element(log()).toHaveTextContent("picked loose.png | picked photos/meter.png #0");
  });
});

/** Two revisions of one image: the same name, type, size and time, with different bytes. */
const REVISION_TIME = Date.UTC(2026, 0, 1);
const revision = (bytes: "v1" | "v2") =>
  new File([bytes], "meter.png", { type: "image/png", lastModified: REVISION_TIME });

const RevisedMessage = UiSchema.TaggedEnum({ Revised: {} });

/** A FileUpload in a form named "Revision form" that posts one file, and a button that revises it. */
const Revised = Html.component({
  name: "RevisedUploadFixture",
  model: Schema.Struct({ files: Schema.Array(Schema.File) }),
  message: RevisedMessage,
}).make({
  init: () => ({ files: [revision("v1")] }),
  update: { Revised: ($) => $.evolve({ files: () => [revision("v2")] }) },
  view: (h, model) =>
    h.form.attr("aria-label", "Revision form").children(
      FileUpload(h, {
        props: { name: "attachments", files: model.files },
        onEmit: { Picked: () => undefined, Rejected: () => undefined, RejectedEntries: () => undefined },
        view: (upload) =>
          upload.root(h.div).children(upload.trigger(h.button).children("Add files"), upload.input(h.input)),
      }),
      h.button.attr("type", "button").on("click", RevisedMessage.Revised()).children("Revise")
    ),
});

/** The text of each file "Revision form" posts. */
async function postedRevision(): Promise<ReadonlyArray<string>> {
  const form = document.querySelector('form[aria-label="Revision form"]');
  if (!(form instanceof HTMLFormElement)) throw new Error("expected the form");
  return Promise.all(
    new FormData(form)
      .getAll("attachments")
      .map((entry) => (entry instanceof File ? entry.text() : Promise.resolve(entry)))
  );
}

describe("FileUpload posting with a native form", () => {
  it("posts the files under name, and a second pick adds to the post rather than wiping it", async () => {
    mountPosted();
    const picker = stubPicker();
    await expect.poll(posted).toEqual([""]);
    await userEvent.click(button("Add files"));
    await vi.waitFor(() => expect(picker.opened).toHaveLength(1));
    picker.choose([png("a.png")]);
    await expect.poll(posted).toEqual(["a.png"]);
    await userEvent.click(button("Add files"));
    await vi.waitFor(() => expect(picker.opened).toHaveLength(2));
    picker.choose([png("b.png")]);
    await expect.poll(posted).toEqual(["a.png", "b.png"]);
  });

  it("follows the files it is given, so removing a file removes it from the post, and posts them again after a reset", async () => {
    mountPosted();
    element(button("Add files")).focus();
    paste(document.body, [png("a.png"), png("b.png")]);
    await expect.poll(posted).toEqual(["a.png", "b.png"]);
    await userEvent.click(button("Remove a.png"));
    await expect.poll(posted).toEqual(["b.png"]);
    const form = document.querySelector('form[aria-label="Upload form"]');
    if (!(form instanceof HTMLFormElement)) throw new Error("expected the form");
    form.reset();
    await vi.waitFor(() => expect(posted()).toEqual(["b.png"]));
  });

  it("posts a revised file's bytes when only its bytes changed", async () => {
    mountEffect((container, key) => BrowserHost.mount(Revised, {}, container, { key }));
    await expect.poll(postedRevision).toEqual(["v1"]);
    await userEvent.click(button("Revise"));
    await expect.poll(postedRevision).toEqual(["v2"]);
  });

  it("posts nothing while disabled", async () => {
    const { host } = mountPosted({ disabled: true });
    await vi.waitFor(() =>
      expect(host.querySelector('input[type="file"][name="attachments"]')).not.toBeNull()
    );
    expect(posted()).toEqual([]);
  });

  it("stops a native submit with no files at the Trigger, which takes focus, and submits once a file is added", async () => {
    mountPosted({ required: true });
    await userEvent.click(button("Send"));
    await expect.element(button("Add files")).toHaveFocus();
    await expect.element(log()).toHaveTextContent("#0");
    paste(document.body, [png("a.png")]);
    await expect.poll(posted).toEqual(["a.png"]);
    await userEvent.click(button("Send"));
    await expect.element(log()).toHaveTextContent("picked a.png #1");
  });

  it("lets a native submit through while the required upload is disabled", async () => {
    mountPosted({ required: true, disabled: true });
    await userEvent.click(button("Send"));
    await expect.element(log()).toHaveTextContent("#1");
  });
});

const FormMessage = UiSchema.TaggedEnum({ Picked: { count: Schema.Finite }, Submitted: {} });

/**
 * A FileUpload in a Field of the kit's Form, which leaves validation to `update`: the field turns
 * invalid when a submit finds no files, as React Fuse's Field does with `required`.
 */
const InForm = Html.component({
  name: "FormUploadFixture",
  model: Schema.Struct({ count: Schema.Finite, tried: Schema.Boolean }),
  message: FormMessage,
}).make({
  init: () => ({ count: 0, tried: false }),
  update: {
    Picked: ($, { count }) => $.evolve({ count: (held) => held + count }),
    Submitted: ($) => $.evolve({ tried: () => true }),
  },
  view: (h, model) => {
    const invalid = model.tried && model.count === 0;
    return Form(h, {
      onEmit: { Submitted: () => FormMessage.Submitted() },
      view: (form) =>
        form.root(h.form.attr("aria-label", "Evidence form")).children(
          Field(h, {
            props: { invalid: invalid ? true : undefined },
            view: (field) =>
              FileUpload(h, {
                props: { required: true, files: [] },
                onEmit: {
                  Picked: ({ files }) => FormMessage.Picked({ count: files.length }),
                  Rejected: () => undefined,
                  RejectedEntries: () => undefined,
                },
                view: (upload) =>
                  field
                    .root(h.div)
                    .children(
                      field.label(h.label).children("Evidence"),
                      upload
                        .root(h.div)
                        .children(
                          upload.trigger(field.control(h.button)).children("Add files"),
                          upload.input(h.input)
                        ),
                      field.error(h.div)?.children(invalid ? "Add at least one file." : "")
                    ),
              }),
          }),
          h.button.attr("type", "submit").children("Send")
        ),
    });
  },
});

it("leaves validation in the kit's Form to update, which then focuses the invalid Trigger and clears it once a file is added", async () => {
  mountEffect((container, key) => BrowserHost.mount(InForm, {}, container, { key }));
  const evidence = page.getByRole("button", { name: "Evidence", exact: true });
  await userEvent.click(button("Send"));
  await expect.element(evidence).toHaveFocus();
  await expect.element(evidence).toHaveAttribute("aria-invalid", "true");
  await expect.element(evidence).toHaveAccessibleDescription("Add at least one file.");
  paste(document.body, [png("a.png")]);
  await expect.element(evidence).not.toHaveAttribute("aria-invalid");
});
