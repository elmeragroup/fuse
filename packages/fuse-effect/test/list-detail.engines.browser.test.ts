// ListDetail's split pane as a keyboard stop in Chromium and WebKit (#1567). The pane takes focus
// from script with `tabindex="-1"`, which leaves it out of the Tab order in both engines. Unit under
// test: the `detail` part in the split layout. Oracles, from React Fuse's
// list-detail.engines.browser.test.tsx: the browser's own Tab order and its Page Down, which
// scrolls the focused box; axe-core's `scrollable-region-focusable`; `Table.Root`'s documented rule
// that overflow alone decides the stop; and the shared focus ring.
//
// Linux WebKit can render no frame for seconds while the page's timers run, after a viewport change
// or before the page has focus. The stop and the scroll change only as
// frames run, so each wait counts frames through `pollFrames`, not milliseconds.
import * as Schema from "effect/Schema";
import * as BrowserHost from "effect/ui/html/BrowserHost";
import * as Html from "effect/ui/html/Html";
import * as UiSchema from "effect/ui/UiSchema";
import { describe, expect, it } from "vitest";
import { page, userEvent } from "vitest/browser";

import { nextFrames, pollFrames } from "../../fuse/test/animation-frames.ts";
import { expectFocusRing } from "../../fuse/test/assert-focus-ring.ts";
import { assertNoAxeViolations } from "../../fuse/test/axe.ts";
import { fkasPrivate, stampTheme } from "../../fuse/test/theme-fixtures.ts";
import "../dist/styles.css";
import "../dist/themes.css";
import { ListDetail } from "../src/list-detail";
import { mountEffect } from "./mount";

const NotesMessage = UiSchema.TaggedEnum({
  Requested: { open: Schema.Boolean },
  Resized: {},
  Counted: {},
});

/**
 * A split root 320px tall whose open detail holds `notes` paragraphs. Resize switches between 1 and
 * 14 notes, and Count re-renders the root without changing the detail.
 */
const Notes = Html.component({
  name: "Notes",
  props: Schema.Struct({ notes: Schema.Finite }),
  model: Schema.Struct({ open: Schema.Boolean, notes: Schema.Finite, counts: Schema.Finite }),
  message: NotesMessage,
}).make({
  init: ({ props }) => ({ open: true, notes: props.notes, counts: 0 }),
  update: {
    Requested: ($, { open }) => $.evolve({ open: () => open }),
    Resized: ($) => $.evolve({ notes: (notes) => (notes === 1 ? 14 : 1) }),
    Counted: ($) => $.evolve({ counts: (counts) => counts + 1 }),
  },
  view: (h, model) =>
    h.div
      .attr("data-testid", "frame")
      .attr("style", "width: 1100px; height: 320px; display: flex; font-size: 16px")
      .children(
        ListDetail(h, {
          props: { open: model.open },
          onEmit: {
            RequestedOpen: () => NotesMessage.Requested({ open: true }),
            RequestedClose: () => NotesMessage.Requested({ open: false }),
          },
          view: (parts) =>
            parts.root(h.div.class("flex-1")).children(
              parts.list(h.div).children(
                h.button.attr("type", "button").children("Order 4012"),
                h.button.attr("type", "button").on("click", NotesMessage.Resized()).children("Resize"),
                h.button
                  .attr("type", "button")
                  .on("click", NotesMessage.Counted())
                  .children(`Count ${String(model.counts)}`)
              ),
              parts.detail({}, (detail) => [
                detail.title(h.h2).children("Henrik Aasen"),
                ...Array.from({ length: model.notes }, (_, index) =>
                  h.p.children(`Note ${String(index + 1)}: the customer called about the meter reading.`)
                ),
              ])
            ),
        })
      ),
});

function pane(): HTMLElement {
  const detail = document.querySelector<HTMLElement>("[data-slot=list-detail-detail]");
  if (detail === null) throw new Error("Expected the pane");
  return detail;
}

/** Presses Tab from the list's last button, the Count button, and returns the element that took focus. */
async function tabFromList(): Promise<Element | null> {
  const last = page.getByRole("button", { name: /^Count/ }).element();
  if (!(last instanceof HTMLElement)) throw new Error("Expected the Count button");
  last.focus();
  await userEvent.keyboard("{Tab}");
  return document.activeElement;
}

const mount = (notes: number) => {
  const { host } = mountEffect((container, key) => BrowserHost.mount(Notes, { notes }, container, { key }));
  stampTheme(host, fkasPrivate);
};

describe("ListDetail pane keyboard stop", () => {
  it("takes Tab and scrolls by Page Down while its detail overflows, with the focus ring", async () => {
    mount(14);
    const detail = pane();
    await pollFrames(() => detail.getAttribute("tabindex"), "0");
    await assertNoAxeViolations(page.getByTestId("frame").element());

    // A render that leaves the detail as it was keeps the stop the pane's mount wrote.
    await userEvent.click(page.getByRole("button", { name: "Count 0" }));
    await expect.element(page.getByRole("button", { name: "Count 1" })).toBeInTheDocument();
    await nextFrames(2);
    expect(detail.getAttribute("tabindex")).toBe("0");

    expect(await tabFromList()).toBe(detail);
    expectFocusRing(detail, "the pane reached by Tab");
    expect(detail.scrollTop).toBe(0);
    await userEvent.keyboard("{PageDown}");
    await pollFrames(() => detail.scrollTop > 0, true);
  });

  it("stays out of the Tab order while its detail fits, and keeps focus from script", async () => {
    mount(1);
    const detail = pane();
    await nextFrames(2);
    expect(detail.scrollHeight).toBeLessThanOrEqual(detail.clientHeight);
    expect(detail.getAttribute("tabindex")).toBe("-1");
    expect(await tabFromList()).not.toBe(detail);
    detail.focus();
    expect(document.activeElement).toBe(detail);

    const resize = page.getByRole("button", { name: "Resize" });
    await userEvent.click(resize);
    await pollFrames(() => detail.getAttribute("tabindex"), "0");
    await userEvent.click(resize);
    await pollFrames(() => detail.getAttribute("tabindex"), "-1");
  });
});
