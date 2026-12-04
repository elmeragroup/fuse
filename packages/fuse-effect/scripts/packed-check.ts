/**
 * What the packed gate's family checks share. `packed-consumer.ts` runs every module in
 * `packed-checks/`, each of which exports one `check`.
 */
import type { Page } from "playwright";

/** The consumer's page for each CSS path. */
export const SHEETS = ["standalone", "tailwind"] as const;

/** Which consumer page a check runs on. */
export type CheckContext = {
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
