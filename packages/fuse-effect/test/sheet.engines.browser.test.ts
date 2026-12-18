// The sheet's keyboard stops in Chromium and WebKit (#1567). WebKit leaves a scrolling box
// without a `tabindex` out of the Tab order, and the kit's focus trap builds its own order, so the
// stop differs by engine. Units under test: the `body` part in an open right sheet, and the
// `content` column in a bottom sheet at a small snap point. Oracles, from
// React Fuse's sheet.engines.browser.test.tsx: the browser's own Tab order and its Page Down, which
// scrolls the focused box; axe-core's `scrollable-region-focusable`; `Table.Root`'s documented rule
// that overflow alone decides the stop, a control inside included; and the shared self ring in the
// `--ring` role, drawn inset as the sheet panel draws it.
//
// Linux WebKit can render no frame for seconds while the page's timers run, after a viewport change
// or before the page has focus. The stop, the scroll and the panel's starting style change only as
// frames run, so each wait counts frames through `pollFrames`, not milliseconds.
import * as Schema from "effect/Schema";
import * as BrowserHost from "effect/ui/html/BrowserHost";
import * as Html from "effect/ui/html/Html";
import * as UiSchema from "effect/ui/UiSchema";
import { describe, expect, it, onTestFinished } from "vitest";
import { page, userEvent } from "vitest/browser";

import { nextFrames, pollFrames } from "../../fuse/test/animation-frames.ts";
import { ringLayers, settleTransitions } from "../../fuse/test/assert-invalid-ring.ts";
import { assertNoAxeViolations } from "../../fuse/test/axe.ts";
import { cssVarColor } from "../../fuse/test/css-var-color.ts";
import { fkasPrivate, stampTheme } from "../../fuse/test/theme-fixtures.ts";
import "../dist/styles.css";
import "../dist/themes.css";
import { Sheet } from "../src/sheet";
import { mountEffect } from "./mount";

const LongMessage = UiSchema.TaggedEnum({
  Requested: { open: Schema.Boolean },
  Grew: { paragraphs: Schema.Finite },
});

/**
 * An open right sheet with an Edit button in its header and `paragraphs` paragraphs in its body,
 * then a Sign button there when `control` is set. A Grow button outside the sheet's trap sets the
 * paragraph count.
 */
const LongSheet = Html.component({
  name: "LongSheet",
  props: Schema.Struct({ paragraphs: Schema.Finite, control: Schema.Boolean }),
  model: Schema.Struct({ open: Schema.Boolean, paragraphs: Schema.Finite }),
  message: LongMessage,
}).make({
  init: ({ props }) => ({ open: true, paragraphs: props.paragraphs }),
  update: {
    Requested: ($, { open }) => $.evolve({ open: () => open }),
    Grew: ($, { paragraphs }) => $.evolve({ paragraphs: () => paragraphs }),
  },
  view: (h, model) =>
    Sheet(h, {
      props: { open: model.open },
      side: "right",
      onEmit: {
        RequestedOpen: () => LongMessage.Requested({ open: true }),
        RequestedClose: () => LongMessage.Requested({ open: false }),
        Settled: () => undefined,
        Snapped: () => undefined,
      },
      view: (parts) =>
        h.div.children(
          parts.panel(
            {},
            parts
              .header(h.div)
              .children(
                parts.title(h.h2).children("Meter details"),
                h.button.attr("type", "button").children("Edit")
              ),
            parts
              .body(h.div)
              .children(
                ...Array.from({ length: model.paragraphs }, (_, index) =>
                  h.p.children(`Clause ${String(index + 1)} applies for the full term of the agreement.`)
                ),
                h.props.control ? h.button.attr("type", "button").children("Sign") : null
              ),
            parts.footer(h.div).children(
              parts.close(h.button).children("Done"),
              h.button
                .attr("type", "button")
                .on("click", LongMessage.Grew({ paragraphs: model.paragraphs === 2 ? 40 : 2 }))
                .children("Resize")
            )
          )
        ),
    }),
});

/** The open panel's body, once the panel has finished sliding in. */
async function openBody(): Promise<HTMLElement> {
  const dialog = page.getByRole("dialog", { name: "Meter details" });
  await expect.element(dialog).toBeVisible();
  const panel = dialog.element();
  await pollFrames(() => panel.hasAttribute("data-starting-style"), false);
  for (const animation of panel.getAnimations()) animation.finish();
  const body = panel.querySelector<HTMLElement>("[data-slot=sheet-body]");
  if (body === null) throw new Error("Expected the body");
  return body;
}

/** Presses Tab from the header's Edit button and returns the element that took focus. */
async function tabFromEdit(): Promise<Element | null> {
  const edit = page.getByRole("button", { name: "Edit" }).element();
  if (!(edit instanceof HTMLElement)) throw new Error("Expected the Edit button");
  edit.focus();
  await userEvent.keyboard("{Tab}");
  return document.activeElement;
}

/** The 375 by 640 viewport at 200% text that the issue reports. */
async function phoneAtLargeText(): Promise<void> {
  const { innerWidth, innerHeight } = window;
  onTestFinished(() => page.viewport(innerWidth, innerHeight));
  await page.viewport(375, 640);
  document.documentElement.style.fontSize = "32px";
  onTestFinished(() => {
    document.documentElement.style.removeProperty("font-size");
  });
}

describe("Sheet body keyboard stop", () => {
  it.each([
    { control: false, holds: "text" },
    { control: true, holds: "text and a control" },
  ])(
    "takes Tab and scrolls by Page Down while its $holds overflows, with the inset ring",
    async ({ control }) => {
      await phoneAtLargeText();
      const { host } = mountEffect((container, key) =>
        BrowserHost.mount(LongSheet, { paragraphs: 22, control }, container, { key })
      );
      stampTheme(host, fkasPrivate);
      const body = await openBody();
      await pollFrames(() => body.getAttribute("tabindex"), "0");
      await assertNoAxeViolations(body.closest("[role=dialog]") ?? body);

      expect(await tabFromEdit()).toBe(body);
      expect(body.matches(":focus-visible")).toBe(true);
      settleTransitions(body);
      expect(ringLayers(body)).toEqual([{ spread: "2px", color: cssVarColor(body, "--ring"), inset: true }]);
      expect(body.scrollTop).toBe(0);
      await userEvent.keyboard("{PageDown}");
      await pollFrames(() => body.scrollTop > 0, true);
    }
  );

  it.each([
    { control: false, holds: "text" },
    { control: true, holds: "text and a control" },
  ])(
    "adds no stop while its $holds fits, and adds and drops it as the text grows and shrinks",
    async ({ control }) => {
      mountEffect((container, key) =>
        BrowserHost.mount(LongSheet, { paragraphs: 2, control }, container, { key })
      );
      const body = await openBody();
      await nextFrames(2);
      expect(body.scrollHeight).toBeLessThanOrEqual(body.clientHeight);
      expect(body.hasAttribute("tabindex")).toBe(false);
      expect(await tabFromEdit()).not.toBe(body);

      const resize = page.getByRole("button", { name: "Resize" });
      await userEvent.click(resize);
      await pollFrames(() => body.getAttribute("tabindex"), "0");
      await userEvent.click(resize);
      await pollFrames(() => body.hasAttribute("tabindex"), false);
    }
  );
});

/**
 * An open bottom sheet resting at `snap`, with a title and description in its header, two
 * paragraphs in its body and a Done button in its footer.
 */
const SnappedSheet = Html.component({
  name: "SnappedSheet",
  props: Schema.Struct({ snap: Schema.Finite }),
  model: Schema.Struct({ open: Schema.Boolean }),
  message: LongMessage,
}).make({
  init: () => ({ open: true }),
  update: {
    Requested: ($, { open }) => $.evolve({ open: () => open }),
    Grew: ($) => $.model,
  },
  view: (h, model) =>
    Sheet(h, {
      props: { open: model.open, snapPoints: [h.props.snap, 1], snapPoint: h.props.snap },
      side: "bottom",
      onEmit: {
        RequestedOpen: () => LongMessage.Requested({ open: true }),
        RequestedClose: () => LongMessage.Requested({ open: false }),
        Settled: () => undefined,
        Snapped: () => undefined,
      },
      view: (parts) =>
        h.div.children(
          parts.panel(
            {},
            parts
              .header(h.div)
              .children(
                parts.title(h.h2).children("Meter details"),
                parts
                  .description(h.p)
                  .children("Readings for this address over the full term of the agreement.")
              ),
            parts
              .body(h.div)
              .children(
                h.p.children("Clause 1 applies for the full term of the agreement."),
                h.p.children("Clause 2 applies for the full term of the agreement.")
              ),
            parts.footer(h.div).children(parts.close(h.button).children("Done"))
          )
        ),
    }),
});

/** The open bottom sheet's column at `snap`, once the panel has finished sliding in. */
async function openColumn(snap: number): Promise<HTMLElement> {
  const { host } = mountEffect((container, key) =>
    BrowserHost.mount(SnappedSheet, { snap }, container, { key })
  );
  stampTheme(host, fkasPrivate);
  const column = (await openBody()).parentElement;
  if (column === null) throw new Error("Expected the column");
  expect(column.dataset.slot).toBe("sheet-content-inner");
  await nextFrames(2);
  return column;
}

describe("Sheet column keyboard stop", () => {
  it("takes Tab and scrolls by Page Down while the column overflows a small snap point, with the inset ring", async () => {
    const { innerWidth, innerHeight } = window;
    onTestFinished(() => page.viewport(innerWidth, innerHeight));
    await page.viewport(390, 568);
    const column = await openColumn(0.25);
    expect(column.scrollHeight).toBeGreaterThan(column.clientHeight);
    await pollFrames(() => column.getAttribute("tabindex"), "0");
    await assertNoAxeViolations(column.closest("[role=dialog]") ?? column);

    const done = page.getByRole("button", { name: "Done" }).element();
    if (!(done instanceof HTMLElement)) throw new Error("Expected the Done button");
    done.focus();
    await userEvent.keyboard("{Shift>}{Tab}{Tab}{/Shift}");
    expect(document.activeElement).toBe(column);
    expect(column.matches(":focus-visible")).toBe(true);
    settleTransitions(column);
    expect(ringLayers(column)).toEqual([
      { spread: "2px", color: cssVarColor(column, "--ring"), inset: true },
    ]);
    column.scrollTop = 0;
    await userEvent.keyboard("{PageDown}");
    await pollFrames(() => column.scrollTop > 0, true);
  });

  it("adds no stop while the column fits the open panel", async () => {
    const column = await openColumn(1);
    expect(column.scrollHeight).toBeLessThanOrEqual(column.clientHeight);
    expect(column.hasAttribute("tabindex")).toBe(false);
  });
});
