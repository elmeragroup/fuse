import { describe, expect, it, vi } from "vitest";
import { page, userEvent } from "vitest/browser";

import { assertNoAxeViolations } from "../../../packages/fuse/test/axe";
import { SUPPORTED_LOCALES } from "../../../packages/fuse/test/locale-matrix";
import { roleNamed } from "../../../packages/fuse/test/themed-browser-render";
import "../src/standalone.css";
import { stampDocumentPerTest } from "./document-stamp";
import { mountDialog } from "./fixtures/effect-fixtures";
import type { DialogFixtureOptions } from "./fixtures/effect-fixtures";
import { renderDialogOracle } from "./fixtures/react-fixtures";

// Expectations come from React Fuse's dialog.browser.test.tsx and alert-dialog.browser.test.tsx:92,
// or from React Fuse's Dialog rendered before the adapter's in the same test.

stampDocumentPerTest();

const CLOSED: DialogFixtureOptions = { open: false, locale: "en-US", closeLabel: null, popupClass: null };

async function openDialog(): Promise<HTMLElement> {
  await userEvent.click(roleNamed("button", "Open terms"));
  await expect.element(page.getByRole("dialog")).toBeInTheDocument();
  const dialog = page.getByRole("dialog").element();
  if (!(dialog instanceof HTMLElement)) throw new Error("Expected the popup");
  return dialog;
}

async function closed(): Promise<void> {
  await vi.waitFor(() => {
    expect(page.getByRole("dialog").query()).toBeNull();
  });
}

/** The accessible name of what has focus once the dialog opens, in React Fuse. */
async function oracleInitialFocus(): Promise<string | null> {
  const oracle = renderDialogOracle(CLOSED);
  await openDialog();
  // Base UI moves focus in a frame or more after the popup mounts.
  await vi.waitFor(() => {
    expect(page.getByRole("dialog").element().contains(document.activeElement)).toBe(true);
  });
  const name = document.activeElement?.textContent ?? null;
  oracle.unmount();
  return name;
}

describe("Dialog on the kit", () => {
  it("opens from the trigger, is named by its title and described by its description, and passes axe", async () => {
    const { host } = mountDialog(CLOSED);
    const dialog = await openDialog();
    expect(page.getByRole("dialog", { name: "Contract terms" }).element()).toBe(dialog);
    expect(dialog.getAttribute("data-slot")).toBe("dialog-content");
    const description = page.getByText("Read before you sign.", { exact: true }).element();
    expect(dialog.getAttribute("aria-describedby")).toBe(description.id);
    await assertNoAxeViolations(host);
    await assertNoAxeViolations(dialog);
  });

  it("moves focus where React Fuse moves it on open, keeps Tab inside, and returns focus on Escape", async () => {
    const expected = await oracleInitialFocus();
    mountDialog(CLOSED);
    const dialog = await openDialog();
    await vi.waitFor(() => {
      expect(dialog.contains(document.activeElement)).toBe(true);
    });
    expect(document.activeElement?.textContent ?? null).toBe(expected);

    const tabbables = [...dialog.querySelectorAll<HTMLElement>("button")];
    const first = tabbables[0];
    const last = tabbables.at(-1);
    if (first === undefined || last === undefined || first === last) throw new Error("Expected two buttons");
    last.focus();
    await userEvent.keyboard("{Tab}");
    await vi.waitFor(() => {
      expect(document.activeElement).toBe(first);
    });
    await userEvent.keyboard("{Shift>}{Tab}{/Shift}");
    await vi.waitFor(() => {
      expect(document.activeElement).toBe(last);
    });
    expect(roleNamed("button", "Behind").contains(document.activeElement)).toBe(false);

    await userEvent.keyboard("{Escape}");
    await closed();
    await expect.element(page.getByRole("button", { name: "Open terms", exact: true })).toHaveFocus();
  });

  it("names the default close button as React Fuse does in every locale, lets closeLabel win, and closes with it", async () => {
    for (const locale of SUPPORTED_LOCALES) {
      const oracle = renderDialogOracle({ ...CLOSED, locale });
      await openDialog();
      const expected = page
        .getByRole("dialog")
        .element()
        .querySelector('[data-slot="dialog-close"][aria-label]');
      const name = expected?.getAttribute("aria-label");
      oracle.unmount();
      if (name == null) throw new Error(`React Fuse drew no corner close in ${locale}`);

      const adapter = mountDialog({ ...CLOSED, locale });
      await openDialog();
      const corner = roleNamed("button", name);
      expect(corner.querySelector("svg")?.getAttribute("aria-hidden"), locale).toBe("true");
      await adapter.stop();
    }

    mountDialog({ ...CLOSED, locale: "nb-NO", closeLabel: "Avslutt" });
    await openDialog();
    expect(page.getByRole("button", { name: "Lukk", exact: true }).query()).toBeNull();
    await userEvent.click(roleNamed("button", "Avslutt"));
    await closed();
  });
});
