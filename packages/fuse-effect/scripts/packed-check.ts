/**
 * What the packed gate's family checks share. `packed-consumer.ts` runs every module in
 * `packed-checks/`, each of which exports one `check`.
 */
import type { Locator, Page } from "playwright";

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

/** Which consumer page a check runs on. */
export type CheckContext = {
  /**
   * The check's own family element, `familyRoot` of the check's file name. A check finds its
   * elements inside it, so another family's listbox or button cannot match. The runner fails a
   * check whose family is missing from the page, except a check of the whole page such as `theme`.
   * The inner locator of a `has` filter resolves inside the outer element, so it starts from `page`.
   */
  readonly root: Locator;
  /** The engine and the sheet, such as `webkit tailwind`, that each assertion message starts with. */
  readonly label: string;
  /** The CSS path the page was built with. */
  readonly sheet: (typeof SHEETS)[number];
};

/** One family's check, the `check` export of a module in `packed-checks/`. */
export type PackedCheck = {
  /**
   * Where the check runs among the others, lowest first, with a tie broken by the module's name. A
   * check starts where the previous one left the page: its focus, pointer and scroll.
   */
  readonly order: number;
  /** Drives the page and fails with an assertion. */
  readonly run: (page: Page, context: CheckContext) => Promise<void>;
};
