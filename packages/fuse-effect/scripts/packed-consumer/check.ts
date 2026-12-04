/** The consumer's page for each CSS path. */
export const SHEETS = ["standalone", "tailwind"] as const;

/** Which consumer page a check runs on. */
export type CheckContext = {
  /** The engine and the sheet, such as `webkit tailwind`, that each assertion message starts with. */
  readonly label: string;
  /** The CSS path the page was built with. */
  readonly sheet: (typeof SHEETS)[number];
};
