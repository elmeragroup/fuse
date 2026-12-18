// The sheet's keyboard stops in Chromium and WebKit (#1567). WebKit leaves a scrolling box without
// a `tabindex` out of the Tab order, so the stop differs by engine. Units under test: `Sheet.Body`
// in an open right sheet, and the panel's column in a bottom sheet at a small snap point. Oracles: the browser's own Tab order and its Page Down, which scrolls the
// focused box; axe-core's `scrollable-region-focusable`; `Table.Root`'s documented rule that
// overflow alone decides the stop, a control inside included; and the shared self ring in the
// `--ring` role, drawn inset as the sheet panel draws it.
//
// Linux WebKit can render no frame for seconds while the page's timers run, after a viewport change
// or before the page has focus. The stop, the scroll and the panel's starting style change only as
// frames run, so each wait counts frames through `pollFrames`, not milliseconds.
import type { ReactNode } from "react";

import { describe, expect, it, onTestFinished } from "vitest";
import { page, userEvent } from "vitest/browser";

import "../../../dist/styles.css";
import "../../../dist/themes.css";
import { nextFrames, pollFrames } from "../../../test/animation-frames";
import { ringLayers, settleTransitions } from "../../../test/assert-invalid-ring";
import { assertNoAxeViolations } from "../../../test/axe";
import { withLocale } from "../../../test/locale-matrix";
import { cssVarColor, renderThemed, roleNamed } from "../../../test/themed-browser-render";
import { Sheet } from "./index";

/**
 * An open right sheet with an Edit button in its header and `paragraphs` paragraphs in its body,
 * then a Sign button there when `control` is set. With `forwardsTabIndex`, the body gets
 * `tabIndex={undefined}`, as a wrapper that forwards an unset prop passes it.
 */
function LongSheet({
  paragraphs,
  control = false,
  forwardsTabIndex = false,
}: {
  paragraphs: number;
  control?: boolean;
  forwardsTabIndex?: boolean;
}): ReactNode {
  return withLocale(
    "en-US",
    <Sheet.Root side="right" defaultOpen>
      <Sheet.Content>
        <Sheet.Header>
          <Sheet.Title>Meter details</Sheet.Title>
          <button type="button">Edit</button>
        </Sheet.Header>
        <Sheet.Body {...(forwardsTabIndex && { tabIndex: undefined })}>
          {Array.from({ length: paragraphs }, (_, index) => (
            <p key={index}>Clause {index + 1} applies for the full term of the agreement.</p>
          ))}
          {control ? <button type="button">Sign</button> : null}
        </Sheet.Body>
        <Sheet.Footer>
          <Sheet.Close>Done</Sheet.Close>
        </Sheet.Footer>
      </Sheet.Content>
    </Sheet.Root>
  );
}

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
  roleNamed("button", "Edit").focus();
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

describe("Sheet.Body keyboard stop", () => {
  it.each([
    { control: false, forwardsTabIndex: false, holds: "text" },
    { control: true, forwardsTabIndex: false, holds: "text and a control" },
    { control: false, forwardsTabIndex: true, holds: "text, given tabIndex={undefined}," },
  ])(
    "takes Tab and scrolls by Page Down while its $holds overflows, with the inset ring",
    async ({ control, forwardsTabIndex }) => {
      await phoneAtLargeText();
      renderThemed(<LongSheet paragraphs={22} control={control} forwardsTabIndex={forwardsTabIndex} />);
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
      const { rerender } = renderThemed(<LongSheet paragraphs={2} control={control} />);
      const body = await openBody();
      await nextFrames(2);
      expect(body.scrollHeight).toBeLessThanOrEqual(body.clientHeight);
      expect(body.hasAttribute("tabindex")).toBe(false);
      expect(await tabFromEdit()).not.toBe(body);

      rerender(<LongSheet paragraphs={40} control={control} />);
      await pollFrames(() => body.getAttribute("tabindex"), "0");
      rerender(<LongSheet paragraphs={2} control={control} />);
      await pollFrames(() => body.hasAttribute("tabindex"), false);
    }
  );
});

/**
 * An open bottom sheet resting at `snap`, with a title and description in its header, two
 * paragraphs in its body and a Done button in its footer.
 */
function SnappedSheet({ snap }: { snap: number }): ReactNode {
  return withLocale(
    "en-US",
    <Sheet.Root side="bottom" snapPoints={[snap, 1]} defaultSnapPoint={snap} defaultOpen>
      <Sheet.Content>
        <Sheet.Header>
          <Sheet.Title>Meter details</Sheet.Title>
          <Sheet.Description>
            Readings for this address over the full term of the agreement.
          </Sheet.Description>
        </Sheet.Header>
        <Sheet.Body>
          <p>Clause 1 applies for the full term of the agreement.</p>
          <p>Clause 2 applies for the full term of the agreement.</p>
        </Sheet.Body>
        <Sheet.Footer>
          <Sheet.Close>Done</Sheet.Close>
        </Sheet.Footer>
      </Sheet.Content>
    </Sheet.Root>
  );
}

describe("Sheet column keyboard stop", () => {
  it("takes Tab and scrolls by Page Down while the column overflows a small snap point, with the inset ring", async () => {
    const { innerWidth, innerHeight } = window;
    onTestFinished(() => page.viewport(innerWidth, innerHeight));
    await page.viewport(390, 568);
    renderThemed(<SnappedSheet snap={0.25} />);
    const column = (await openBody()).parentElement;
    if (column === null) throw new Error("Expected the column");
    expect(column.dataset.slot).toBe("sheet-content-inner");
    await nextFrames(2);
    expect(column.scrollHeight).toBeGreaterThan(column.clientHeight);
    await pollFrames(() => column.getAttribute("tabindex"), "0");
    await assertNoAxeViolations(column.closest("[role=dialog]") ?? column);

    column.closest<HTMLElement>("[role=dialog]")?.focus();
    await userEvent.keyboard("{Tab}");
    expect(document.activeElement).toBe(column);
    expect(column.matches(":focus-visible")).toBe(true);
    settleTransitions(column);
    expect(ringLayers(column)).toEqual([
      { spread: "2px", color: cssVarColor(column, "--ring"), inset: true },
    ]);
    expect(column.scrollTop).toBe(0);
    await userEvent.keyboard("{PageDown}");
    await pollFrames(() => column.scrollTop > 0, true);
  });

  it("adds no stop while the column fits the open panel", async () => {
    renderThemed(<SnappedSheet snap={1} />);
    const column = (await openBody()).parentElement;
    if (column === null) throw new Error("Expected the column");
    await nextFrames(2);
    expect(column.scrollHeight).toBeLessThanOrEqual(column.clientHeight);
    expect(column.hasAttribute("tabindex")).toBe(false);
    column.closest<HTMLElement>("[role=dialog]")?.focus();
    await userEvent.keyboard("{Tab}");
    expect(document.activeElement).not.toBe(column);
  });
});
