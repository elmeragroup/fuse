import { describe, expect, it, onTestFinished, vi } from "vitest";
import { page, userEvent } from "vitest/browser";

import "../../../dist/styles.css";
import { assertFocusRingOnKeyboardAbsentOnMouse } from "../../../test/assert-focus-ring";
import { SUPPORTED_LOCALES, withLocale } from "../../../test/locale-matrix";
import { expectTargetBoxes } from "../../../test/target-size";
import { renderThemed, roleNamed } from "../../../test/themed-browser-render";
import { Sheet } from "./index";
import type { SheetRootProps } from "./sheet";

const CLOSE_COPY = {
  "nb-NO": "Lukk",
  "sv-SE": "Stäng",
  "en-US": "Close",
  "fi-FI": "Sulje",
} as const;

function BasicSheet({
  onOpenChange,
  side,
  ...contentProps
}: {
  onOpenChange?: SheetRootProps["onOpenChange"];
  side?: "top" | "right" | "bottom" | "left";
  showCloseButton?: boolean;
  closeLabel?: string;
  size?: "sm" | "md" | "10xl";
}) {
  return (
    <Sheet.Root side={side} onOpenChange={onOpenChange}>
      <Sheet.Trigger>Open details</Sheet.Trigger>
      <Sheet.Content {...contentProps}>
        <Sheet.Header>
          <Sheet.Title>Meter details</Sheet.Title>
          <Sheet.Description>Readings for this address.</Sheet.Description>
        </Sheet.Header>
        <Sheet.Body>Usage history.</Sheet.Body>
        <Sheet.Footer>
          <Sheet.Close>Done</Sheet.Close>
        </Sheet.Footer>
      </Sheet.Content>
    </Sheet.Root>
  );
}

/**
 * Finishes the panel's slide-in at once. A click on a control inside a panel still traveling from its
 * starting translate is aimed at a box the panel has already left, so the enter transition is run
 * to its end rather than waited out.
 */
async function settleOpen(dialog: HTMLElement): Promise<void> {
  await expect.poll(() => dialog.hasAttribute("data-starting-style")).toBe(false);
  for (const animation of dialog.getAnimations()) animation.finish();
}

function SnappedSheet({ side, snap = 0.5 }: { side: "top" | "bottom"; snap?: number }) {
  return (
    <Sheet.Root side={side} snapPoints={[snap, 1]} defaultSnapPoint={snap}>
      <Sheet.Trigger>Open details</Sheet.Trigger>
      <Sheet.Content>
        <Sheet.Header>
          <Sheet.Title>Meter details</Sheet.Title>
          <button>Edit</button>
        </Sheet.Header>
        <Sheet.Body>
          <div style={{ height: "70vh" }}>Usage history.</div>
          <button>History</button>
        </Sheet.Body>
        <Sheet.Footer>
          <button>Done</button>
        </Sheet.Footer>
      </Sheet.Content>
    </Sheet.Root>
  );
}

async function openSheet(): Promise<HTMLElement> {
  await userEvent.click(page.getByRole("button", { name: "Open details", exact: true }).element());
  await expect.element(page.getByRole("dialog")).toBeVisible();
  const dialog = page.getByRole("dialog").element();
  if (!(dialog instanceof HTMLElement)) {
    throw new Error("expected the popup");
  }
  await settleOpen(dialog);
  return dialog;
}

describe("Sheet", () => {
  it("opens from the trigger, is named by its Title, and reports open state", async () => {
    const onOpenChange = vi.fn();
    renderThemed(withLocale("en-US", <BasicSheet onOpenChange={onOpenChange} />));

    const dialog = await openSheet();
    expect(onOpenChange).toHaveBeenCalledTimes(1);
    expect(onOpenChange.mock.calls[0]?.[0]).toBe(true);
    expect(page.getByRole("dialog", { name: "Meter details" }).element()).toBe(dialog);
    expect(dialog.getAttribute("data-slot")).toBe("sheet-content");
    expect(dialog.getAttribute("data-side")).toBe("right");

    const description = page.getByText("Readings for this address.", { exact: true }).element();
    expect(dialog.getAttribute("aria-describedby")).toBe(description.id);
  });

  it("keeps the dialog's name, description and role when a wrapper forwards them as undefined", async () => {
    renderThemed(
      withLocale(
        "en-US",
        <Sheet.Root>
          <Sheet.Trigger>Open details</Sheet.Trigger>
          <Sheet.Content aria-labelledby={undefined} aria-describedby={undefined} role={undefined}>
            <Sheet.Title>Meter details</Sheet.Title>
            <Sheet.Description>Readings for this address.</Sheet.Description>
          </Sheet.Content>
        </Sheet.Root>
      )
    );
    await userEvent.click(page.getByRole("button", { name: "Open details", exact: true }));
    const dialog = page.getByRole("dialog", { name: "Meter details", exact: true });
    await expect.element(dialog).toBeVisible();
    await expect.element(dialog).toHaveAccessibleDescription("Readings for this address.");
  });

  it("maps Root side onto the popup data-side for every edge", async () => {
    for (const side of ["top", "right", "bottom", "left"] as const) {
      const { unmount } = renderThemed(withLocale("en-US", <BasicSheet side={side} />));
      const dialog = await openSheet();
      expect(dialog.getAttribute("data-side"), side).toBe(side);
      unmount();
    }
  });

  it.each(["bottom", "top"] as const)(
    "rests a %s sheet at its snap point, with the share of the viewport it names showing",
    async (side) => {
      // Base UI's Drawer docs: a snap point between 0 and 1 is that fraction of the viewport's
      // height, and `1` is fully open. The panel is taller than half the viewport, so at `0.5`
      // exactly half the viewport's height of it shows, at its own edge.
      const half = window.innerHeight / 2;
      renderThemed(withLocale("en-US", <SnappedSheet side={side} />));
      const dialog = await openSheet();
      expect(dialog.getBoundingClientRect().height).toBeGreaterThan(half + 50);
      await expect
        .poll(() => {
          for (const animation of dialog.getAnimations()) animation.finish();
          const box = dialog.getBoundingClientRect();
          return Math.round(side === "bottom" ? window.innerHeight - box.top : box.bottom);
        })
        .toBe(Math.round(half));
    }
  );

  it.each([
    ["top", 0.5],
    ["bottom", 0.5],
    ["top", 0.25],
    ["bottom", 0.25],
  ] as const)(
    "keeps a %s sheet's focused actions in view through Tab at snap point %s",
    async (side, snap) => {
      if (snap === 0.25) {
        const { innerWidth, innerHeight } = window;
        onTestFinished(() => page.viewport(innerWidth, innerHeight));
        await page.viewport(390, 568);
      }
      // At a partial snap point part of the panel sits past the viewport's edge. The built-in close
      // button must stay where the eye and the pointer reach it: inside the viewport, the top hit at
      // its own center, and reachable in Tab order.
      renderThemed(withLocale("en-US", <SnappedSheet side={side} snap={snap} />));
      const dialog = await openSheet();
      const close = page.getByRole("button", { name: "Close", exact: true }).element();
      if (!(close instanceof HTMLElement)) throw new Error("Expected the corner close button");
      await expect
        .poll(() => {
          for (const animation of dialog.getAnimations()) animation.finish();
          const box = dialog.getBoundingClientRect();
          return side === "top" ? box.top < 0 : box.bottom > window.innerHeight;
        })
        .toBe(true);
      const box = close.getBoundingClientRect();
      expect(box.top).toBeGreaterThanOrEqual(0);
      expect(box.bottom).toBeLessThanOrEqual(window.innerHeight);
      expect(box.left).toBeGreaterThanOrEqual(0);
      expect(box.right).toBeLessThanOrEqual(window.innerWidth);
      const hit = document.elementFromPoint(box.left + box.width / 2, box.top + box.height / 2);
      expect(hit?.closest("button")).toBe(close);
      dialog.focus();
      // The body overflows its share of the panel, so it is a stop of its own after the header. At
      // 0.25 the header, the body's least height and the footer overflow the visible panel too, so
      // the column scrolling them is the first stop (#1567).
      const regions = snap === 0.25 ? ["column", "Edit", "body"] : ["Edit", "body"];
      for (const name of [...regions, "History", "Done", "Close"]) {
        await userEvent.keyboard("{Tab}");
        if (name === "column" || name === "body") {
          const slot = name === "column" ? "sheet-content-inner" : "sheet-body";
          expect(document.activeElement, name).toBe(dialog.querySelector(`[data-slot="${slot}"]`));
          continue;
        }
        const action = page.getByRole("button", { name, exact: true }).element();
        expect(document.activeElement).toBe(action);
        const bounds = action.getBoundingClientRect();
        expect(bounds.top, name).toBeGreaterThanOrEqual(0);
        expect(bounds.bottom, name).toBeLessThanOrEqual(window.innerHeight);
        const center = document.elementFromPoint(
          bounds.left + bounds.width / 2,
          bounds.top + bounds.height / 2
        );
        expect(center?.closest("button"), name).toBe(action);
      }
    }
  );

  it("closes on Escape and returns focus to the trigger", async () => {
    renderThemed(withLocale("en-US", <BasicSheet />));
    await openSheet();

    await userEvent.keyboard("{Escape}");
    await expect.element(page.getByRole("dialog")).not.toBeInTheDocument();
    await expect.element(page.getByRole("button", { name: "Open details", exact: true })).toHaveFocus();
  });

  it("traps focus inside the popup and wraps in both directions", async () => {
    renderThemed(
      withLocale(
        "en-US",
        <>
          <button type="button">Behind</button>
          <BasicSheet />
        </>
      )
    );
    const behind = page.getByRole("button", { name: "Behind", exact: true }).element();
    const dialog = await openSheet();
    await vi.waitFor(() => {
      expect(dialog.contains(document.activeElement)).toBe(true);
    });

    const tabbables = [...dialog.querySelectorAll<HTMLElement>("button")];
    expect(tabbables.length).toBeGreaterThan(1);
    const first = tabbables[0];
    const last = tabbables.at(-1);
    if (first === undefined || last === undefined) {
      throw new Error("expected tabbable controls");
    }

    last.focus();
    await vi.waitFor(() => {
      expect(document.activeElement).toBe(last);
    });
    await userEvent.keyboard("{Tab}");
    await vi.waitFor(() => {
      expect(dialog.contains(document.activeElement)).toBe(true);
      expect(document.activeElement).toBe(first);
    });

    await userEvent.keyboard("{Shift>}{Tab}{/Shift}");
    await vi.waitFor(() => {
      expect(document.activeElement).toBe(last);
    });
    expect(behind.contains(document.activeElement)).toBe(false);
  });

  it("closes from the corner button, drops it when showCloseButton is false, and closes from an explicit Sheet.Close", async () => {
    const { rerender } = renderThemed(withLocale("en-US", <BasicSheet />));
    await openSheet();
    const corner = page.getByRole("button", { name: "Close", exact: true }).element();
    expect(corner.getAttribute("data-slot")).toBe("sheet-close");
    expect(corner.querySelector("svg")).not.toBeNull();
    expect(corner.getAttribute("aria-label")).toBe("Close");
    expectTargetBoxes([corner], "corner close");
    await userEvent.click(corner);
    await expect.element(page.getByRole("dialog")).not.toBeInTheDocument();

    rerender(withLocale("en-US", <BasicSheet showCloseButton={false} />));
    await openSheet();
    expect(page.getByRole("button", { name: "Close", exact: true }).query()).toBeNull();
    await userEvent.click(roleNamed("button", "Done"));
    await expect.element(page.getByRole("dialog")).not.toBeInTheDocument();
  });

  it("renders the corner close button in every locale and lets closeLabel win", async () => {
    for (const locale of SUPPORTED_LOCALES) {
      const { unmount } = renderThemed(withLocale(locale, <BasicSheet />));
      await openSheet();
      expect(
        page.getByRole("button", { name: CLOSE_COPY[locale], exact: true }).element(),
        locale
      ).toBeTruthy();
      unmount();
    }

    const { unmount } = renderThemed(withLocale("nb-NO", <BasicSheet closeLabel="Avslutt" />));
    await openSheet();
    expect(page.getByRole("button", { name: "Avslutt", exact: true }).element()).toBeTruthy();
    expect(page.getByRole("button", { name: "Lukk", exact: true }).query()).toBeNull();
    unmount();
  });

  it("portals into the enclosing ThemeScope instead of the document body", async () => {
    const { host } = renderThemed(withLocale("en-US", <BasicSheet />));
    const scope = host.querySelector("[data-theme-brand]");
    const dialog = await openSheet();
    expect(scope).not.toBeNull();
    expect(scope?.contains(dialog)).toBe(true);
    expect([...document.body.children].includes(dialog)).toBe(false);
  });

  it("gives the trigger the shared keyboard focus ring", async () => {
    renderThemed(
      withLocale(
        "en-US",
        <>
          <button type="button">Before</button>
          <BasicSheet />
        </>
      )
    );
    const previous = page.getByRole("button", { name: "Before", exact: true }).element();
    const trigger = page.getByRole("button", { name: "Open details", exact: true }).element();
    if (!(previous instanceof HTMLElement) || !(trigger instanceof HTMLElement)) {
      throw new Error("expected buttons");
    }
    await assertFocusRingOnKeyboardAbsentOnMouse(previous, trigger);
  });
});
