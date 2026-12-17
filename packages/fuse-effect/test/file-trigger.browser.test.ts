import * as Schema from "effect/Schema";
import * as BrowserHost from "effect/ui/html/BrowserHost";
import * as Html from "effect/ui/html/Html";
import * as UiSchema from "effect/ui/UiSchema";
import { describe, expect, it, vi } from "vitest";
import { page, userEvent } from "vitest/browser";

import { Camera as CameraGlyph } from "@elmeragroup/fuse-core/icons/phosphor/camera";
import { Folder as FolderGlyph } from "@elmeragroup/fuse-core/icons/phosphor/folder";
import { Paperclip as PaperclipGlyph } from "@elmeragroup/fuse-core/icons/phosphor/paperclip";
import { DENSITIES } from "@elmeragroup/fuse-core/theme/density";

import { assertFocusRingAtBothDensities } from "../../fuse/test/assert-focus-ring.ts";
import { assertNoAxeViolations } from "../../fuse/test/axe.ts";
import "../dist/styles.css";
import "../dist/themes.css";
import { Button } from "../src/button";
import { FileTrigger } from "../src/file-trigger";
import { Paperclip } from "../src/icons";
import { png, stubPicker, txt } from "./file-upload-picks";
import { mountEffect } from "./mount";

// Expectations come from React Fuse's file-trigger.browser.test.tsx: a button named by its label
// that opens the picker on click, Enter and Space without submitting its form, picks split by
// `accept`, a disabled button that opens nothing, the button's slot, a decorative leading icon that
// `withIcon` removes and that `capture` and `directory` change, the picker's `capture` and folder
// mode, `accept` checked before the count, no paste, the leading-icon Button's spacing, and the
// shared focus ring.

const TriggerMessage = UiSchema.TaggedEnum({
  Picked: { names: Schema.Array(Schema.String) },
  Rejected: { reason: Schema.String, names: Schema.Array(Schema.String) },
  Submitted: {},
});

const TriggerProps = Schema.Struct({
  disabled: Schema.Boolean,
  multiple: Schema.Boolean,
  withIcon: Schema.Boolean,
  wrap: Schema.Boolean,
  size: Schema.Literals(["xs", "sm", "default", "lg"]),
  directory: Schema.Boolean,
  capture: Schema.optional(Schema.Literals(["user", "environment"])),
});

/** A FileTrigger for images, beside a plain Button with a leading icon, in a form named "Upload form". */
const Trigger = Html.component({
  name: "TriggerFixture",
  props: TriggerProps,
  model: Schema.Struct({ log: Schema.Array(Schema.String), submits: Schema.Finite }),
  message: TriggerMessage,
}).make({
  init: () => ({ log: [], submits: 0 }),
  update: {
    Picked: ($, { names }) => $.evolve({ log: (log) => [...log, `picked ${names.join(",")}`] }),
    Rejected: ($, { reason, names }) => $.evolve({ log: (log) => [...log, `${reason} ${names.join(",")}`] }),
    Submitted: ($) => $.evolve({ submits: (count) => count + 1 }),
  },
  view: (h, model) =>
    h.form
      .attr("aria-label", "Upload form")
      .on("submit", () => TriggerMessage.Submitted(), { preventDefault: true })
      .children(
        FileTrigger(h, {
          props: {
            accept: ["image/*"],
            multiple: h.props.multiple,
            disabled: h.props.disabled,
            directory: h.props.directory,
            capture: h.props.capture,
          },
          onEmit: {
            Picked: ({ files }) => TriggerMessage.Picked({ names: files.map((file) => file.name) }),
            Rejected: ({ reason, files }) =>
              TriggerMessage.Rejected({ reason, names: files.map((file) => file.name) }),
          },
          size: h.props.size,
          withIcon: h.props.withIcon,
          wrap: h.props.wrap,
          view: ({ trigger }) => trigger(h.button).children("Attach files"),
        }),
        Button(h, { size: h.props.size }).children(
          Paperclip(h, { element: h.svg.attrs({ "data-icon": "inline-start", "aria-hidden": "true" }) }),
          "Plain"
        ),
        h.output.attr("aria-label", "Log").children(`${model.log.join(" | ")} #${String(model.submits)}`)
      ),
});

const DEFAULTS: typeof TriggerProps.Type = {
  disabled: false,
  multiple: true,
  withIcon: true,
  wrap: false,
  size: "sm",
  directory: false,
};

const mount = (props: Partial<typeof DEFAULTS> = {}) =>
  mountEffect((container, key) => BrowserHost.mount(Trigger, { ...DEFAULTS, ...props }, container, { key }));

const attach = () => page.getByRole("button", { name: "Attach files", exact: true });
const log = () => page.getByRole("status", { name: "Log" });

describe("FileTrigger", () => {
  it("is a button named by its label that opens the picker on click, Enter and Space, without submitting a form, and passes axe", async () => {
    const { host } = mount();
    const picker = stubPicker();
    await expect.element(attach()).toHaveAttribute("type", "button");
    await userEvent.click(attach());
    await vi.waitFor(() => expect(picker.opened).toHaveLength(1));
    await userEvent.keyboard("{Enter}");
    await userEvent.keyboard(" ");
    await vi.waitFor(() => expect(picker.opened).toHaveLength(3));
    expect(picker.opened[0]?.accept).toBe("image/*");
    await expect.element(log()).toHaveTextContent("#0");
    await assertNoAxeViolations(host);
  });

  it("splits a pick into Picked and Rejected by accept", async () => {
    mount();
    const picker = stubPicker();
    await userEvent.click(attach());
    await vi.waitFor(() => expect(picker.opened).toHaveLength(1));
    picker.choose([png("a.png"), txt("notes.txt")]);
    await expect.element(log()).toHaveTextContent("picked a.png | invalid-type notes.txt #0");
  });

  it("checks accept before the count on a single-file trigger, so only files of the right type count", async () => {
    mount({ multiple: false });
    const picker = stubPicker();
    await userEvent.click(attach());
    await vi.waitFor(() => expect(picker.opened).toHaveLength(1));
    picker.choose([png("a.png"), txt("notes.txt"), png("b.png")]);
    await expect.element(log()).toHaveTextContent("invalid-type notes.txt | too-many-files a.png,b.png #0");
    await userEvent.click(attach());
    await vi.waitFor(() => expect(picker.opened).toHaveLength(2));
    picker.choose([png("c.png"), txt("d.txt")]);
    await expect
      .element(log())
      .toHaveTextContent(
        "invalid-type notes.txt | too-many-files a.png,b.png | picked c.png | invalid-type d.txt #0"
      );
  });

  it("opens the picker with capture, and a folder picker with directory", async () => {
    mount({ capture: "user" });
    const picker = stubPicker();
    await userEvent.click(attach());
    await vi.waitFor(() => expect(picker.opened).toHaveLength(1));
    expect(picker.opened[0]?.getAttribute("capture")).toBe("user");
    expect(picker.opened[0]?.hasAttribute("webkitdirectory")).toBe(false);
    mount({ directory: true });
    await userEvent.click(page.getByRole("button", { name: "Attach files", exact: true }).nth(1));
    await vi.waitFor(() => expect(picker.opened).toHaveLength(2));
    expect(picker.opened[1]?.hasAttribute("webkitdirectory")).toBe(true);
  });

  it("draws a camera with capture and a folder with directory in place of the paperclip", () => {
    // Oracle: the icons' own path data in core.
    const firstPath = (host: Element) =>
      host.querySelector('[data-slot="file-trigger"] svg path')?.getAttribute("d");
    expect(firstPath(mount().host)).toBe(PaperclipGlyph.bold[0]);
    expect(firstPath(mount({ capture: "environment" }).host)).toBe(CameraGlyph.bold[0]);
    expect(firstPath(mount({ directory: true }).host)).toBe(FolderGlyph.bold[0]);
  });

  it("disables the button and opens no picker while disabled", async () => {
    mount({ disabled: true });
    const picker = stubPicker();
    await expect.element(attach()).toBeDisabled();
    await userEvent.click(attach(), { force: true });
    expect(picker.opened).toEqual([]);
  });

  it("draws a Button with its own data-slot and no element around it, with a decorative icon that withIcon removes", async () => {
    const { host } = mount();
    const button = attach().element();
    expect(button.getAttribute("data-slot")).toBe("file-trigger");
    expect(button.parentElement?.tagName).toBe("FORM");
    expect(button.querySelector("svg")?.getAttribute("aria-hidden")).toBe("true");
    await expect.element(attach()).toHaveAccessibleName("Attach files");
    const { host: plain } = mount({ withIcon: false });
    expect(plain.querySelector('[data-slot="file-trigger"] svg')).toBeNull();
    expect(host.querySelector('[data-slot="file-trigger"] svg path')).not.toBeNull();
  });

  // Oracle: the `wrap` JSDoc, which gives the trigger `wrap` on `Button`, so the trigger writes its
  // `data-wrap`.
  it("passes wrap to its Button", async () => {
    mount({ wrap: true });
    await expect.element(attach()).toHaveAttribute("data-wrap", "true");
  });

  it.each(["xs", "sm", "default", "lg"] as const)(
    "spaces its icon and pads its icon side as a leading-icon Button at size %s, at both densities",
    async (size) => {
      mount({ size });
      await expect.element(attach()).toBeVisible();
      /** The box metrics a leading icon sets on a label Button. */
      const iconBox = (name: string) => {
        const style = getComputedStyle(page.getByRole("button", { name, exact: true }).element());
        return { gap: style.columnGap, start: style.paddingLeft, end: style.paddingRight };
      };
      for (const density of DENSITIES) {
        document.documentElement.setAttribute("data-density", density);
        // Unit under test: FileTrigger's button. Oracle: a Button with a marked leading icon.
        const expected = iconBox("Plain");
        // The oracle has the marker, so its icon side is tighter than its label side.
        expect(Number.parseFloat(expected.start), density).toBeLessThan(Number.parseFloat(expected.end));
        expect(iconBox("Attach files"), density).toEqual(expected);
      }
      document.documentElement.removeAttribute("data-density");
    }
  );

  it("paints the shared ring on keyboard focus-visible and not on mouse, at both densities", async () => {
    const { host } = mount();
    const before = document.createElement("button");
    before.textContent = "Before";
    host.prepend(before);
    const button = attach().element();
    if (!(button instanceof HTMLElement)) throw new Error("expected the trigger button");
    await assertFocusRingAtBothDensities(before, button);
  });
});
