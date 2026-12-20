// ListDetail in Chromium and WebKit.
//
// First paint and hydration. Unit under test: ListDetail.Root from server HTML to the hydrated
// layout. Oracles: the documented server state, the split layout whose pane CSS hides in a root
// narrower than Tailwind's `@4xl` container size, 56rem; and React's hydration contract, no
// recoverable error, after which a narrow root shows its open detail in a dialog instead.
//
// The split pane as a keyboard stop (#1567). The pane takes focus from script with `tabIndex` -1,
// which leaves it out of the Tab order in both engines. Unit under test: `ListDetail.Detail` in the
// split layout. Oracles: the browser's own Tab order and its Page Down, which scrolls the focused
// box; axe-core's `scrollable-region-focusable`; `Table.Root`'s documented rule that overflow alone
// decides the stop; and the shared focus ring.
//
// Linux WebKit can render no frame for seconds while the page's timers run, after a viewport change
// or before the page has focus. The stop and the scroll change only as frames run, so each wait
// counts frames through `pollFrames`, not milliseconds.
import type { ReactNode } from "react";

import { hydrateRoot } from "react-dom/client";
import { renderToString } from "react-dom/server";
import { afterEach, describe, expect, it } from "vitest";
import { page, userEvent } from "vitest/browser";

import "../../../dist/styles.css";
import "../../../dist/themes.css";
import { nextFrames, pollFrames } from "../../../test/animation-frames";
import { expectFocusRing } from "../../../test/assert-focus-ring";
import { assertNoAxeViolations } from "../../../test/axe";
import { saveFailure } from "../../../test/failure-capture";
import { withLocale } from "../../../test/locale-matrix";
import { renderThemed, roleNamed } from "../../../test/themed-browser-render";
import { ListDetail } from "./index";

const cleanups: Array<() => void> = [];

afterEach(async ({ task }) => {
  await saveFailure(task);
  for (const cleanup of cleanups.splice(0)) cleanup();
});

/** A root `width` pixels wide whose detail is open, as an app restoring a selection renders it. */
function Fixture({ width }: { readonly width: number }) {
  return withLocale(
    "en-US",
    <div style={{ width, height: 300, display: "flex", fontSize: 16 }}>
      <ListDetail.Root open onOpenChange={() => undefined} className="flex-1">
        <ListDetail.List>Orders</ListDetail.List>
        <ListDetail.Detail>
          <ListDetail.Title>Henrik Aasen</ListDetail.Title>
        </ListDetail.Detail>
      </ListDetail.Root>
    </div>
  );
}

/** Places the server HTML for a root `width` wide, before any script runs on it. */
function serverRender(width: number): HTMLDivElement {
  const host = document.createElement("div");
  host.innerHTML = renderToString(<Fixture width={width} />);
  document.body.append(host);
  cleanups.push(() => {
    host.remove();
  });
  return host;
}

function hydrate(host: HTMLDivElement, width: number): unknown[] {
  const errors: unknown[] = [];
  const root = hydrateRoot(host, <Fixture width={width} />, {
    onRecoverableError: (error) => {
      errors.push(error);
    },
  });
  cleanups.unshift(() => {
    root.unmount();
  });
  return errors;
}

function pane(host: HTMLElement): HTMLElement {
  const element = host.querySelector("aside");
  if (!(element instanceof HTMLElement)) {
    throw new Error("expected the server-rendered pane");
  }
  return element;
}

describe("ListDetail hydration", () => {
  it("paints the server's pane only from the breakpoint", () => {
    expect(getComputedStyle(pane(serverRender(56 * 16))).display).toBe("flex");
    expect(getComputedStyle(pane(serverRender(56 * 16 - 1))).display).toBe("none");
  });

  it("hydrates a narrow root without a mismatch, then opens its detail in a dialog", async () => {
    const width = 56 * 16 - 1;
    const host = serverRender(width);
    const errors = hydrate(host, width);

    await expect.element(page.getByRole("dialog", { name: "Henrik Aasen" })).toBeVisible();
    expect(host.querySelector("aside")).toBeNull();
    expect(errors).toEqual([]);
  });

  it("hydrates a wide root without a mismatch and keeps the pane", async () => {
    const width = 56 * 16;
    const host = serverRender(width);
    const errors = hydrate(host, width);

    await expect.element(page.getByRole("complementary", { name: "Henrik Aasen" })).toBeVisible();
    expect(page.getByRole("dialog").elements()).toHaveLength(0);
    expect(errors).toEqual([]);
  });
});

/** A split root 320px tall whose open detail holds `notes` paragraphs. */
function Notes({ notes }: { notes: number }): ReactNode {
  return withLocale(
    "en-US",
    <div data-testid="frame" style={{ width: 1100, height: 320, display: "flex", fontSize: 16 }}>
      <ListDetail.Root open onOpenChange={() => undefined} className="flex-1">
        <ListDetail.List>
          <button type="button">Order 4012</button>
        </ListDetail.List>
        <ListDetail.Detail>
          <ListDetail.Title>Henrik Aasen</ListDetail.Title>
          {Array.from({ length: notes }, (_, index) => (
            <p key={index}>Note {index + 1}: the customer called about the meter reading.</p>
          ))}
        </ListDetail.Detail>
      </ListDetail.Root>
    </div>
  );
}

function detailPane(): HTMLElement {
  const detail = document.querySelector<HTMLElement>("[data-slot=list-detail-detail]");
  if (detail === null) throw new Error("Expected the pane");
  return detail;
}

/** Presses Tab from the list's item and returns the element that took focus. */
async function tabFromItem(): Promise<Element | null> {
  roleNamed("button", "Order 4012").focus();
  await userEvent.keyboard("{Tab}");
  return document.activeElement;
}

describe("ListDetail pane keyboard stop", () => {
  it("takes Tab and scrolls by Page Down while its detail overflows, with the focus ring", async () => {
    renderThemed(<Notes notes={14} />);
    const detail = detailPane();
    await pollFrames(() => detail.getAttribute("tabindex"), "0");
    await assertNoAxeViolations(page.getByTestId("frame").element());

    expect(await tabFromItem()).toBe(detail);
    expectFocusRing(detail, "the pane reached by Tab");
    expect(detail.scrollTop).toBe(0);
    await userEvent.keyboard("{PageDown}");
    await pollFrames(() => detail.scrollTop > 0, true);
  });

  it("stays out of the Tab order while its detail fits, and keeps focus from script", async () => {
    const { rerender } = renderThemed(<Notes notes={1} />);
    const detail = detailPane();
    await nextFrames(2);
    expect(detail.scrollHeight).toBeLessThanOrEqual(detail.clientHeight);
    expect(detail.getAttribute("tabindex")).toBe("-1");
    expect(await tabFromItem()).not.toBe(detail);
    detail.focus();
    expect(document.activeElement).toBe(detail);

    rerender(<Notes notes={14} />);
    await pollFrames(() => detail.getAttribute("tabindex"), "0");
    rerender(<Notes notes={1} />);
    await pollFrames(() => detail.getAttribute("tabindex"), "-1");
  });
});
