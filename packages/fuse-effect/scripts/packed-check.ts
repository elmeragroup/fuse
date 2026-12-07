/**
 * What the packed gate's family checks share. `packed-consumer.ts` runs every module in
 * `packed-checks/`, each of which exports one `check`.
 */
import assert from "node:assert/strict";
import type { FileChooser, Locator, Page } from "playwright";

/** The consumer's page for each CSS path. */
export const SHEETS = ["standalone", "tailwind"] as const;

/**
 * A family's element on the page, the wrapper `main.ts` draws around the part that
 * `test/packed-consumer/app/families/<name>.ts` declares.
 *
 * @param page - The consumer's page.
 * @param name - The family module's file name, without `.ts`.
 * @returns The locator of that one wrapper.
 */
export function familyRoot(page: Page, name: string): Locator {
  return page.locator(`[data-family="${name}"]`);
}

/**
 * The page operations every check shares: the keyboard, the pointer, the address and scripts run in
 * the page. They find no element, so a check cannot reach another family's through them; a script
 * reads only what `packed-check-root` allows, such as focus and animations.
 */
export type CheckPage = Pick<Page, "evaluate" | "keyboard" | "mouse" | "url" | "waitForFunction">;

/**
 * Fails unless `locator`'s element holds focus.
 *
 * @param locator - The element that should hold focus.
 * @param message - The assertion's message.
 */
export async function assertFocused(locator: Locator, message: string): Promise<void> {
  assert.equal(await locator.evaluate((element) => element === document.activeElement), true, message);
}

/**
 * Waits until no element in the family's `root` carries `data-starting-style`, so every popup in it
 * has started its entrance.
 *
 * @param page - The check's page.
 * @param root - The check's family element.
 */
export async function entered(page: CheckPage, root: Locator): Promise<void> {
  await page.waitForFunction(
    (family) => family.querySelector("[data-starting-style]") === null,
    await root.elementHandle()
  );
}

/** The browser engines the gate runs, in order. */
export const ENGINES = ["chromium", "webkit"] as const;

/** What every check gets of the consumer page. It holds no Playwright `Page`. */
type SharedContext = {
  /** The keyboard, the pointer, the address and scripts. */
  readonly page: CheckPage;
  /**
   * The elements of `outer` that contain an element of `role`, as `getByRole` finds it. Playwright
   * looks for that element inside each element of `outer`, never elsewhere on the page.
   */
  readonly containing: (outer: Locator, ...role: Parameters<Locator["getByRole"]>) => Locator;
  /** Presses `trigger`, at `position` or its center, and returns the file chooser it opens. */
  readonly openFileChooser: (
    trigger: Locator,
    position?: { readonly x: number; readonly y: number }
  ) => Promise<FileChooser>;
  /** The browser engine the page runs in. */
  readonly engine: (typeof ENGINES)[number];
  /** The engine and the sheet, such as `webkit tailwind`, that each assertion message starts with. */
  readonly label: string;
  /** The CSS path the page was built with. */
  readonly sheet: (typeof SHEETS)[number];
};

/**
 * What a family's check gets of the consumer page. `packed-check-root` forbids reaching a page from
 * it, so the check finds elements only inside its own family's `root`.
 */
export type CheckContext = SharedContext & {
  /**
   * The check's own family element, `familyRoot` of the check's file name. A check finds its
   * elements inside it, so another family's listbox or button cannot match. The runner fails the
   * check when its family is missing from the page.
   */
  readonly root: Locator;
};

/** What a check of the whole page, such as `theme`, gets: any family's element, but no root of its own. */
export type PageCheckContext = SharedContext & {
  /** The element of the family `name`, its module's file name without `.ts`. */
  readonly familyRoot: (name: string) => Locator;
};

/** One family's check, the `check` export of a module in `packed-checks/`. */
export type PackedCheck = {
  /**
   * Where the check runs among the others, lowest first, with a tie broken by the module's name. A
   * check starts where the previous one left the page: its focus, pointer and scroll.
   */
  readonly order: number;
  /** Drives the page and fails with an assertion. */
  readonly run: (context: CheckContext) => Promise<void>;
};

/** A check of the whole page, the `check` export of a module in `packed-checks/` with no family. */
export type PackedPageCheck = {
  /** As `PackedCheck`'s. */
  readonly order: number;
  /** Marks the check as one of the whole page. */
  readonly scope: "page";
  /** Drives the page and fails with an assertion. */
  readonly run: (context: PageCheckContext) => Promise<void>;
};
