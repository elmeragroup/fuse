import { BASE_VOCABULARY, describeParts, partDifferences } from "./part-differences";
import type { PartDescription, PartDifference } from "./part-differences";

// Row F's registry. Each component adds `cases/<component>.ts` exporting `parity`, a
// `ParityModule`; `parity.browser.test.ts` gathers them with `import.meta.glob` through
// `collectParity`, so a new component edits no shared list.

/** Row F's comparison, with one module's attributes added to the shared vocabulary. */
export type Comparer = {
  /** Describes the parts under `roots` with the given slots. */
  readonly describe: (roots: ReadonlyArray<Element>, slots: ReadonlySet<string>) => Array<PartDescription>;
  /** The differences between React Fuse's parts and Effect UI's. */
  readonly differences: (
    react: ReadonlyArray<PartDescription>,
    effect: ReadonlyArray<PartDescription>
  ) => Array<PartDifference>;
};

/** A case that compares React Fuse's parts with Effect UI's and gates on their differences. */
export type DifferenceCase = {
  readonly _tag: "differences";
  /** The test's title, such as `Switch off`. */
  readonly title: string;
  /** The prefix of the case's lines in the record, such as `switch/off`. Unique across modules. */
  readonly name: string;
  /** Draws both sides and returns their differences. */
  readonly differences: (compare: Comparer) => Promise<ReadonlyArray<PartDifference>>;
};

/** A test that holds the two renderers to each other in a way that records no differences. */
export type CheckCase = {
  readonly _tag: "check";
  /** The test's title. */
  readonly title: string;
  /** Runs the test's assertions. */
  readonly run: () => Promise<void>;
};

/** One test of row F. */
export type ParityCase = DifferenceCase | CheckCase;

/** What `cases/<component>.ts` exports as `parity`. */
export type ParityModule = {
  /** Where the module's cases run among the others, and so where its lines go in the record. Ties break by path. */
  readonly order: number;
  /** The module's tests, in the order they run. */
  readonly cases: ReadonlyArray<ParityCase>;
  /** Each gated difference of the module's cases, keyed as row F prints it, with its cause. */
  readonly expected: Readonly<Record<string, string>>;
  /** The causes of the ungated differences of the module's cases. The record prints them; nothing fails on them. */
  readonly recorded: Readonly<Record<string, string>>;
  /**
   * The module's markers that name an element by id or carry a generated key, beyond the ARIA ones,
   * compared by what they name. The module's own cases read them.
   */
  readonly idReferences: ReadonlyArray<string>;
  /** The `data-*` attributes the module's parts write or select that row F gates on, in the module's own cases. */
  readonly gatedData: ReadonlyArray<string>;
};

/** A difference case bound to its module's comparison. */
export type BoundDifferenceCase = Omit<DifferenceCase, "differences"> & {
  /** Draws both sides and returns their differences, compared with the case's module's attributes. */
  readonly differences: () => Promise<ReadonlyArray<PartDifference>>;
};

/** Every module's cases in order, each bound to its module's comparison, with their entries merged. */
export type Parity = {
  readonly cases: ReadonlyArray<BoundDifferenceCase | CheckCase>;
  readonly expected: ReadonlyMap<string, string>;
  readonly recorded: ReadonlyMap<string, string>;
};

/**
 * Makes a difference case.
 *
 * @param title - The test's title.
 * @param name - The prefix of the case's lines in the record.
 * @param differences - Draws both sides and returns their differences.
 * @returns The case.
 */
export const differenceCase = (
  title: string,
  name: string,
  differences: (compare: Comparer) => Promise<ReadonlyArray<PartDifference>>
): DifferenceCase => ({ _tag: "differences", title, name, differences });

/**
 * Makes a check case.
 *
 * @param title - The test's title.
 * @param run - The test's assertions.
 * @returns The case.
 */
export const checkCase = (title: string, run: () => Promise<void>): CheckCase => ({
  _tag: "check",
  title,
  run,
});

/**
 * Draws React Fuse's component, opens it, describes its parts and unmounts it, then does the same
 * for Effect UI's, which stays mounted for the test's teardown.
 *
 * @param options.compare - Row F's comparison.
 * @param options.slots - The `data-slot` values that belong to the component.
 * @param options.oracle - Renders React Fuse's side.
 * @param options.effect - Mounts Effect UI's side.
 * @param options.ready - Waits for Effect UI's side to draw before it opens. None when left out.
 * @param options.open - Opens the side on the page and waits for it to settle.
 * @returns The differences between the two sides' parts.
 */
export async function openedDifferences(options: {
  readonly compare: Comparer;
  readonly slots: ReadonlySet<string>;
  readonly oracle: () => { readonly host: Element; readonly unmount: () => void };
  readonly effect: () => { readonly host: Element };
  readonly ready?: () => Promise<void>;
  readonly open: () => Promise<void>;
}): Promise<Array<PartDifference>> {
  const oracle = options.oracle();
  await options.open();
  const react = options.compare.describe([oracle.host], options.slots);
  oracle.unmount();

  const effect = options.effect();
  await options.ready?.();
  await options.open();
  return options.compare.differences(react, options.compare.describe([effect.host], options.slots));
}

/**
 * The same entry for each of several cases, as row F keys it, such as `alert-dialog/neutral <line>`.
 *
 * @param names - The cases' names.
 * @param line - The difference after the case's name.
 * @param cause - The cause.
 * @returns The entries.
 */
export const forCases = (
  names: ReadonlyArray<string>,
  line: string,
  cause: string
): Readonly<Record<string, string>> => Object.fromEntries(names.map((name) => [`${name} ${line}`, cause]));

/**
 * The entries for the parts that row F numbers because they share a key, such as
 * `navigation-menu/open navigation-menu-trigger #2`, with one cause.
 *
 * @param key - The case's name and the part's key.
 * @param parts - The parts' numbers.
 * @param detail - The difference after the part.
 * @param cause - The cause.
 * @returns The entries.
 */
export const forParts = (
  key: string,
  parts: ReadonlyArray<number>,
  detail: string,
  cause: string
): Readonly<Record<string, string>> => forEachPart(key, parts, () => detail, cause);

/**
 * The entries for the parts that row F numbers because they share a key, each with its own
 * difference, as when the difference names an element inside that part, with one cause.
 *
 * @param key - The case's name and the part's key.
 * @param parts - The parts' numbers.
 * @param detail - Makes the difference after the part from the part's number.
 * @param cause - The cause.
 * @returns The entries.
 */
export const forEachPart = (
  key: string,
  parts: ReadonlyArray<number>,
  detail: (part: number) => string,
  cause: string
): Readonly<Record<string, string>> =>
  Object.fromEntries(parts.map((part) => [`${key} #${String(part)}: ${detail(part)}`, cause]));

/**
 * The number of each part from the first to `count`.
 *
 * @param count - The last part's number.
 * @returns The numbers.
 */
export const upTo = (count: number): ReadonlyArray<number> =>
  Array.from({ length: count }, (_, index) => index + 1);

/**
 * Gathers the case modules that `import.meta.glob` found, in order.
 *
 * @param modules - Each module's exports, keyed by its path.
 * @returns The cases in order, each compared with the shared vocabulary and its own module's
 * attributes, and the merged entries.
 * @throws When a module exports no `parity`, when two cases share a name or a title, or when an
 * entry's line names no case of its own module. Each is a defect in the registry.
 */
export function collectParity(modules: Readonly<Record<string, { readonly parity?: ParityModule }>>): Parity {
  const ordered = Object.entries(modules)
    .map(([path, exports]) => {
      if (exports.parity === undefined) throw new Error(`${path} exports no \`parity\``);
      return { path, module: exports.parity };
    })
    .sort((a, b) => a.module.order - b.module.order || a.path.localeCompare(b.path));
  const names = new Map<string, string>();
  const titles = new Map<string, string>();
  const expected = new Map<string, string>();
  const recorded = new Map<string, string>();
  const cases: Array<BoundDifferenceCase | CheckCase> = [];
  for (const { path, module } of ordered) {
    const vocabulary = {
      idReferences: new Set([...BASE_VOCABULARY.idReferences, ...module.idReferences]),
      gatedData: new Set([...BASE_VOCABULARY.gatedData, ...module.gatedData]),
    };
    const compare: Comparer = {
      describe: (roots, slots) => describeParts(roots, slots, vocabulary),
      differences: (react, effect) => partDifferences(react, effect, vocabulary),
    };
    const own: Array<string> = [];
    for (const entry of module.cases) {
      const title = titles.get(entry.title);
      if (title !== undefined) throw new Error(`${path} and ${title} both name a test "${entry.title}"`);
      titles.set(entry.title, path);
      if (entry._tag === "check") {
        cases.push(entry);
        continue;
      }
      const claimed = names.get(entry.name);
      if (claimed !== undefined) throw new Error(`${path} and ${claimed} both claim the case ${entry.name}`);
      names.set(entry.name, path);
      own.push(entry.name);
      cases.push({ ...entry, differences: () => entry.differences(compare) });
    }
    for (const [entries, into] of [
      [module.expected, expected],
      [module.recorded, recorded],
    ] as const)
      for (const [line, cause] of Object.entries(entries)) {
        if (!own.some((name) => line.startsWith(`${name} `)))
          throw new Error(`${path}: "${line}" names none of its module's cases`);
        into.set(line, cause);
      }
  }
  return { cases, expected, recorded };
}
