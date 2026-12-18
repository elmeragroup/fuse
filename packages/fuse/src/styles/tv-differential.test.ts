import { readdirSync } from "node:fs";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import type { ClassValue } from "tailwind-variants";
import { createTV as createTV3 } from "tailwind-variants-3";
import { describe, expect, it, vi } from "vitest";

import type * as TvModule from "@elmeragroup/fuse-core/styles/tv";
import { twMergeConfig } from "@elmeragroup/fuse-core/styles/tw-merge-config";

// Unit under test: Fuse's `tv`, the lite tailwind-variants 4 given Fuse's tailwind-merge instance.
// Its oracle is the path every recipe shipped with before it: tailwind-variants 3.3.1, configured
// with the same `twMergeConfig`, merging through its vendored copy of tailwind-merge. The source
// modules load twice, once with each engine as `tv`, and the two builds of each recipe pair up by
// call site. Both are called with the same props, so every difference is a change a consumer
// would see.
// `tailwind-variants-3` is a temporary oracle alias, removed with this test (#1260).

/** The classes of a slot, keyed by slot name. */
type SlotClasses = Readonly<Record<string, ClassValue>>;

/**
 * A compound variant or compound slot entry: its conditions, keyed by variant, beside `class`,
 * `className` and `slots`.
 */
type CompoundEntry = Readonly<Record<string, ClassValue | SlotClasses | true>>;

/** The parts of a recipe's author config the test reads. The whole config is passed on. */
type RecipeConfig = {
  readonly extend?: Recipe;
  readonly slots?: SlotClasses;
  readonly variants?: Readonly<Record<string, Readonly<Record<string, ClassValue | SlotClasses>>>>;
  readonly compoundVariants?: ReadonlyArray<CompoundEntry>;
  readonly compoundSlots?: ReadonlyArray<CompoundEntry>;
};

/** A variant value as a caller passes it: a key of the variant, or a boolean for `true`/`false` keys. */
type Choice = string | boolean;
type Props = Readonly<Record<string, Choice | undefined>>;

type SlotFunction = (props?: Props) => string | undefined;
type RecipeResult = string | undefined | Readonly<Record<string, SlotFunction>>;
type Recipe = (props?: Props) => RecipeResult;

/** `tv` as the test calls it. A recipe module passes only its config. */
type TvFunction = (config: RecipeConfig) => Recipe;

type Recorded = {
  readonly site: string;
  readonly config: RecipeConfig;
  readonly recipe: Recipe;
};

/** The engine recipe modules build with while they load, and every recipe built since the last load. */
type Builds = {
  engine: TvFunction | undefined;
  recorded: Recorded[];
};

const builds = vi.hoisted((): Builds => ({
  engine: undefined,
  recorded: [],
}));

// Recipes are module constants, built once at import, so the only place their author config
// exists is the call into `tv`. The replacement builds each recipe with the engine of the current
// load and records it with its call site. The source modules load once per engine, so each side
// builds every recipe on its own, including a config that calls another recipe, such as
// ActionBar's `root` slot reading Toolbar's.
// oxlint-disable-next-line anti-slop/no-module-mocking -- a recipe's author config exists only as the argument to tv at module load; the mock builds it with the engine under comparison
vi.mock("@elmeragroup/fuse-core/styles/tv", () => ({
  tv: (config: RecipeConfig, ...options: ReadonlyArray<object>): Recipe => {
    if (options.length > 0) throw new Error("a recipe passed tv options, which the 3.3.1 build drops");
    if (builds.engine === undefined) throw new Error("a recipe module loaded outside a comparison load");
    const recipe = builds.engine(config);
    builds.recorded.push({ site: callSite(new Error().stack ?? ""), config, recipe });
    return recipe;
  },
}));

/** The recipe module and line that called `tv`, read from the replacement's stack. */
function callSite(stack: string): string {
  const frame = stack
    .split("\n")
    .slice(1)
    .find((line) => line.includes("/src/") && !line.includes("differential"));
  const match = frame === undefined ? null : /\/src\/([^?:)]+)(?:\?[^:)]*)?:(\d+)/.exec(frame);
  return match === null ? "unknown" : `${match[1]}:${match[2]}`;
}

// SAFETY: tailwind-variants 3.3.1 reads the same config keys that 4 accepted, and its recipe is
// called through the same structural type as the new one.
const tv3 = createTV3({ twMergeConfig }) as TvFunction;

const sourceRoot = fileURLToPath(new URL("..", import.meta.url));

/** Core's `src`, whose modules the package emits as its own. */
const coreRoot = fileURLToPath(new URL("../../../fuse-core/src", import.meta.url));

/** The source modules under `root`, relative to it. */
const sourceModules = (root: string): string[] =>
  readdirSync(root, { recursive: true, encoding: "utf8" })
    .filter((path) => /\.tsx?$/.test(path) && !/\.(?:test|test-d|d)\.tsx?$/.test(path))
    .toSorted();

/**
 * Every source module of the package, relative to `src`, then core's, so each recipe module builds
 * its recipes.
 */
const modules = [
  ...sourceModules(sourceRoot).map((path) => ({ root: sourceRoot, path })),
  ...sourceModules(coreRoot).map((path) => ({ root: coreRoot, path: `core/${path}` })),
];

/** One load of every source module under one engine. */
type Load = {
  /** Each module, by its path relative to `src`. */
  readonly modules: ReadonlyArray<readonly [path: string, module: object]>;
  /** Each recipe built, keyed by its call site and the call's place among that site's calls. */
  readonly recipes: ReadonlyMap<string, Recorded>;
};

/** Loads every source module afresh, one at a time, with recipes built by `engine`. */
async function load(engine: TvFunction): Promise<Load> {
  vi.resetModules();
  builds.engine = engine;
  builds.recorded = [];
  const loaded: Array<readonly [string, object]> = [];
  for (const { root, path } of modules) {
    // SAFETY: a module namespace is an object. Only its export names and values are read, and a
    // value is only looked up among the recorded recipes.
    // oxlint-disable-next-line elmera/no-internal-dynamic-import -- the test loads every source module so each recipe module builds its recipes; the package itself never lazy-loads
    loaded.push([path, (await import(/* @vite-ignore */ join(root, path.replace(/^core\//, "")))) as object]);
  }
  builds.engine = undefined;
  const seen = new Map<string, number>();
  const recipes = new Map(
    builds.recorded.map((entry) => {
      const index = (seen.get(entry.site) ?? 0) + 1;
      seen.set(entry.site, index);
      return [`${entry.site} #${String(index)}`, entry] as const;
    })
  );
  return { modules: loaded, recipes };
}

/** The config of a recipe and of each `extend` parent, the furthest ancestor first. */
function chain(entry: Recorded, byRecipe: ReadonlyMap<Recipe, Recorded>): RecipeConfig[] {
  const parent = entry.config.extend === undefined ? undefined : byRecipe.get(entry.config.extend);
  if (entry.config.extend !== undefined && parent === undefined) {
    throw new Error(`${entry.site} extends a recipe that the recording tv did not build`);
  }
  return [...(parent === undefined ? [] : chain(parent, byRecipe)), entry.config];
}

/** A variant key as a caller passes it: `true` and `false` keys as booleans. */
function choiceOf(key: string): Choice {
  return key === "true" ? true : key === "false" ? false : key;
}

/**
 * Every variant name with the values a caller passes. A variant with a `true` or `false` key gets
 * both booleans, since a component passes `false` as often as it omits the prop.
 */
function variantValues(configs: ReadonlyArray<RecipeConfig>): Map<string, Choice[]> {
  const keys = new Map<string, Set<string>>();
  for (const config of configs) {
    for (const [name, options] of Object.entries(config.variants ?? {})) {
      keys.set(name, new Set([...(keys.get(name) ?? []), ...Object.keys(options)]));
    }
  }
  return new Map(
    [...keys].map(([name, names]) => {
      const boolean = names.has("true") || names.has("false");
      return [name, [...new Set([...names, ...(boolean ? ["true", "false"] : [])])].map(choiceOf)];
    })
  );
}

/** The slot names of a recipe and its `extend` parents. */
function slotNames(configs: ReadonlyArray<RecipeConfig>): string[] {
  return [...new Set(configs.flatMap((config) => Object.keys(config.slots ?? {})))];
}

/** The props of every condition in a compound variant or compound slot, with array values expanded. */
function compoundConditions(configs: ReadonlyArray<RecipeConfig>): Props[] {
  return configs
    .flatMap((config) => [...(config.compoundVariants ?? []), ...(config.compoundSlots ?? [])])
    .map((entry) =>
      Object.entries(entry)
        .filter(([key]) => key !== "class" && key !== "className" && key !== "slots")
        .map(
          ([key, value]) =>
            [key, (Array.isArray(value) ? value : [value]).map((one) => choiceOf(String(one)))] as const
        )
    )
    .flatMap(product);
}

/** Product of variant choices up to this many combinations; above it, each value alone and every pair. */
const FULL_PRODUCT_LIMIT = 512;

/** An omitted variant, which takes its default. */
const OMITTED = Symbol("omitted");

/** A variant name and the choices a call makes for it. */
type Axis = readonly [name: string, options: ReadonlyArray<Choice | undefined | typeof OMITTED>];

/** Every combination of one option per axis, an `OMITTED` option leaving its variant out. */
function product(axes: ReadonlyArray<Axis>): Props[] {
  return axes.reduce<Props[]>(
    (all, [name, options]) =>
      all.flatMap((combo) =>
        options.map((option) => (option === OMITTED ? combo : { ...combo, [name]: option }))
      ),
    [{}]
  );
}

/** No variant passed, then each option alone and with each option of every later axis. */
function singlesAndPairs(axes: ReadonlyArray<Axis>): Props[] {
  return [
    {},
    ...axes.flatMap(([first, firstOptions], index) =>
      firstOptions.flatMap((a) =>
        a === OMITTED
          ? []
          : [
              { [first]: a },
              ...axes
                .slice(index + 1)
                .flatMap(([second, secondOptions]) =>
                  secondOptions.flatMap((b) => (b === OMITTED ? [] : [{ [first]: a, [second]: b }]))
                ),
            ]
      )
    ),
  ];
}

/**
 * The variant combinations a recipe is called with: each variant omitted, passed as `undefined` or
 * passed each value, then every compound condition.
 */
function combinations(configs: ReadonlyArray<RecipeConfig>): Props[] {
  const axes = [...variantValues(configs)].map(([name, options]): Axis => [
    name,
    [OMITTED, undefined, ...options],
  ]);
  const size = axes.reduce((total, [, options]) => total * options.length, 1);
  return [
    ...(size <= FULL_PRODUCT_LIMIT ? product(axes) : singlesAndPairs(axes)),
    ...compoundConditions(configs),
  ];
}

/**
 * Consumer classes passed with each call: plain utilities that conflict with recipe classes,
 * Fuse's own extension classes, axis classes over logical sides from the recipe or before and after
 * them in the same string, `sr-only` and the `place-*` shorthands over the classes they set,
 * arbitrary values, responsive and state modifiers, and important.
 */
const OVERRIDES = [
  "rounded-none",
  "rounded-[2px]",
  "p-0 px-2",
  "mx-1 inset-x-0",
  "border-x-0 py-0",
  "my-0 border-y-0 scroll-px-1",
  "pe-8 px-4",
  "px-4 pe-8",
  "ps-4 px-2",
  "px-2 ps-4",
  "sr-only",
  "place-items-start place-content-center place-self-center",
  "text-sm",
  "leading-5",
  "h-12 w-full",
  "bg-primary hover:bg-secondary",
  "mark-fill-primary",
  "sm:hidden md:flex",
  "data-disabled:opacity-100 aria-invalid:border-destructive",
  "!p-0 !text-xs",
] as const;

/** A pair passed as `class` and `className` together, in both orders. */
const PAIR = ["px-1 text-xs", "px-3 text-lg"] as const;

/** What one call returns: the recipe result's slot names and the classes of the slot called. */
type Outcome = {
  readonly slots: string;
  readonly classes: string | undefined;
};

/** One call on a recipe, with the consumer classes it passes. */
type Call = {
  readonly label: string;
  readonly consumer: ReadonlyArray<string>;
  readonly run: (recipe: Recipe) => Outcome;
};

function slotCall(slot: string, combo: Props, props: Props): Call["run"] {
  return (recipe) => {
    const result = recipe(combo);
    const slotFunction = result instanceof Object ? result[slot] : undefined;
    if (slotFunction === undefined) throw new Error(`slot ${slot} is missing`);
    return { slots: slotKeys(result), classes: slotFunction(props) };
  };
}

function plainCall(props: Props): Call["run"] {
  return (recipe) => {
    const result = recipe(props);
    if (result instanceof Object) throw new Error("a slot recipe was called as a plain one");
    return { slots: slotKeys(result), classes: result };
  };
}

const PROP_SETS: ReadonlyArray<{
  readonly label: string;
  readonly props: Readonly<Record<string, string | undefined>>;
}> = [
  { label: "no class", props: {} },
  { label: "class and className undefined", props: { class: undefined, className: undefined } },
  ...OVERRIDES.map((override) => ({
    label: `class ${JSON.stringify(override)}`,
    props: { class: override },
  })),
  { label: "className", props: { className: PAIR[0] } },
  { label: "class then className", props: { class: PAIR[0], className: PAIR[1] } },
  { label: "className then class", props: { class: PAIR[1], className: PAIR[0] } },
];

/** Every call made on one recipe: each combination crossed with each consumer class. */
function calls(configs: ReadonlyArray<RecipeConfig>): Call[] {
  const slots = slotNames(configs);
  return combinations(configs).flatMap((combo) =>
    PROP_SETS.flatMap(({ label, props }) => {
      const consumer = tokens([props.class, props.className].join(" "));
      return slots.length > 0
        ? [...new Set(["base", ...slots])].map((slot) => ({
            label: `${JSON.stringify(combo)} ${slot} ${label}`,
            consumer,
            run: slotCall(slot, combo, props),
          }))
        : [{ label: `${JSON.stringify(combo)} ${label}`, consumer, run: plainCall({ ...combo, ...props }) }];
    })
  );
}

/** A difference between the 3.3.1 path and Fuse's `tv` for one call. */
type Difference = {
  readonly recipe: string;
  readonly call: string;
  readonly consumer: ReadonlyArray<string>;
  readonly old: string | undefined;
  readonly new: string | undefined;
};

/**
 * The differences accepted on review, each with its reason. A difference that matches none fails
 * the test.
 */
const ACCEPTED: ReadonlyArray<{
  readonly reason: string;
  readonly matches: (difference: Difference) => boolean;
}> = [
  {
    // tailwind-variants 4 returns `""` for a slot with no classes, where 3.3.1 returned
    // `undefined`. React renders `class=""` for the empty string and no attribute for
    // `undefined`; neither applies a style.
    reason: "an empty slot is the empty string",
    matches: (difference) => difference.old === undefined && difference.new === "",
  },
  {
    // A consumer's axis class, such as `px-*`, after a logical side of the same property, such as
    // `pe-*`, from the recipe or earlier in the consumer's own classes. Tailwind 4 emits each side
    // after its axis class (`.px-4` writes `padding-inline`, then `.pe-8` writes
    // `padding-inline-end`), so with both classes the side wins whatever their order.
    // tailwind-merge 3.7.1 drops the earlier side and the later axis class applies, as `cn` already
    // merged it. The merge copy that tailwind-variants 3.3.1 vendors keeps both.
    reason: "a later consumer axis class replaces a logical side of the same property",
    matches: (difference) => replacedByLater(difference, AXIS_SIDES),
  },
  {
    // A consumer's `sr-only` after a recipe class that sets one of its properties, such as
    // `relative` or `h-4`. Tailwind 4 emits that class after `.sr-only`, so with both classes it
    // overrides the one declaration and the element stays in flow or keeps its size.
    // tailwind-merge 3.7.1 drops the earlier class and `sr-only` applies whole, as `cn` already
    // merged it. The vendored copy keeps both.
    reason: "a later consumer sr-only replaces a class that sets one of its properties",
    matches: (difference) => replacedByLater(difference, SR_ONLY),
  },
  {
    // A consumer's `place-*` shorthand after a recipe class that sets one of its two properties,
    // such as `items-center` under `place-items-start`. Tailwind 4 emits that class after the
    // shorthand, so with both classes it overrides that half of the shorthand. tailwind-merge
    // 3.7.1 drops the earlier class and the shorthand applies whole, as `cn` already merged it.
    // The vendored copy keeps both.
    reason: "a later consumer place-* shorthand replaces a class that sets one of its properties",
    matches: (difference) => replacedByLater(difference, PLACE),
  },
];

/** A class that replaces earlier classes setting a property it also sets, and the classes it replaces. */
type Replacement = {
  readonly property: string;
  readonly later: RegExp;
  readonly earlier: RegExp;
};

/**
 * Each axis class and the logical sides it replaces, for each property the comparison reaches. A
 * width and a color class of a border side are different properties, so only width classes pair.
 */
const AXIS_SIDES: ReadonlyArray<Replacement> = [
  { property: "padding-inline", later: /^px-/, earlier: /^p[se]-/ },
  { property: "padding-block", later: /^py-/, earlier: /^pb[se]-/ },
  { property: "margin-inline", later: /^-?mx-/, earlier: /^-?m[se]-/ },
  { property: "margin-block", later: /^-?my-/, earlier: /^-?mb[se]-/ },
  { property: "inset-inline", later: /^-?inset-x-/, earlier: /^-?(?:start|end)-/ },
  { property: "border-inline-width", later: /^border-x(?:-\d+)?$/, earlier: /^border-[se](?:-\d+)?$/ },
];

/** `sr-only` and the classes that set a property it sets: Tailwind 4's `.sr-only` rule. */
const SR_ONLY: ReadonlyArray<Replacement> = [
  { property: "position", later: /^sr-only$/, earlier: /^(?:static|fixed|absolute|relative|sticky)$/ },
  { property: "width and height", later: /^sr-only$/, earlier: /^(?:w|h|size)-/ },
  { property: "padding", later: /^sr-only$/, earlier: /^(?:p[xytrblse]?|pb[se])-/ },
  { property: "margin", later: /^sr-only$/, earlier: /^-?(?:m[xytrblse]?|mb[se])-/ },
  { property: "overflow", later: /^sr-only$/, earlier: /^overflow(?:-[xy])?-/ },
  { property: "white-space", later: /^sr-only$/, earlier: /^whitespace-/ },
];

/**
 * Each `place-*` shorthand and the classes it replaces that the comparison reaches: Fuse's recipes
 * set `align-items`, `justify-content`, `align-self` and `justify-self`.
 */
const PLACE: ReadonlyArray<Replacement> = [
  { property: "align-items", later: /^place-items-/, earlier: /^items-/ },
  {
    property: "justify-content",
    later: /^place-content-/,
    // `justify-center-safe` and `justify-end-safe` set it too, as `safe center` and `safe flex-end`.
    earlier: /^justify-(?:normal|start|end|center|between|around|evenly|stretch|baseline)(?:-safe)?$/,
  },
  { property: "align-self, justify-self", later: /^place-self-/, earlier: /^(?:self|justify-self)-/ },
];

/**
 * Whether the new result is the old one with some classes removed, each by a later consumer class
 * that replaces it under the same modifiers, and every other class kept in its place.
 */
function replacedByLater(difference: Difference, table: ReadonlyArray<Replacement>): boolean {
  const before = tokens(difference.old);
  const after = tokens(difference.new);
  const removed = before.filter((token) => !after.includes(token));
  const replaced = removed.every((earlier) =>
    before
      .slice(before.indexOf(earlier) + 1)
      .some((later) => difference.consumer.includes(later) && replaces(table, later, earlier))
  );
  const kept = before.filter((token) => !removed.includes(token));
  return removed.length > 0 && replaced && kept.join(" ") === after.join(" ");
}

/** Whether a class replaces an earlier one under the same modifiers, by one row of a table. */
function replaces(table: ReadonlyArray<Replacement>, later: string, earlier: string): boolean {
  const [laterModifiers, laterUtility] = splitModifiers(later);
  const [earlierModifiers, earlierUtility] = splitModifiers(earlier);
  return (
    laterModifiers === earlierModifiers &&
    table.some((row) => row.later.test(laterUtility) && row.earlier.test(earlierUtility))
  );
}

/** A class split into its modifiers and its utility, at the last `:` outside brackets. */
function splitModifiers(token: string): readonly [string, string] {
  let depth = 0;
  let at = -1;
  for (let index = 0; index < token.length; index += 1) {
    const character = token.charAt(index);
    if (character === "[") depth += 1;
    else if (character === "]") depth -= 1;
    else if (character === ":" && depth === 0) at = index;
  }
  return [token.slice(0, at + 1), token.slice(at + 1)];
}

/** A recipe result's slot names, sorted and joined, or `"plain"` for a recipe without slots. */
function slotKeys(result: RecipeResult): string {
  return result instanceof Object ? Object.keys(result).toSorted().join(" ") : "plain";
}

function tokens(classes: string | undefined): string[] {
  return (classes ?? "").split(" ").filter((token) => token !== "");
}

// Both loads run while the file is collected, outside any test's time limit: they import every
// source module, twice. Each recipe then gets its own test, so one slow recipe on a busy runner
// cannot time out the others.
const actual = await vi.importActual<typeof TvModule>("@elmeragroup/fuse-core/styles/tv");
// SAFETY: a recipe module passes one config object, and the recipe tv returns is called only
// through the structural types above.
const next = await load(actual.tv as TvFunction);
const old = await load(tv3);
const byRecipe = new Map<Recipe, Recorded>([...next.recipes.values()].map((entry) => [entry.recipe, entry]));

describe("Fuse's tv against tailwind-variants 3.3.1", () => {
  it("builds the same recipes under both engines, every exported recipe among them", () => {
    expect([...old.recipes.keys()]).toEqual([...next.recipes.keys()]);
    const recipes: ReadonlySet<unknown> = new Set(byRecipe.keys());
    const exported = next.modules
      .filter(([path]) => /^[^/]+\.ts$/.test(path))
      .flatMap(([path, module]) =>
        Object.entries(module)
          .filter(([name]) => name.endsWith("Variants"))
          .map(([name, value]) => ({ name: `${path} ${name}`, compared: recipes.has(value) }))
      );
    expect(exported.length).toBeGreaterThan(0);
    expect(exported.filter((recipe) => !recipe.compared)).toEqual([]);
  });

  it.each([...next.recipes.keys()])(
    "gives %s the slots and classes it had, for each variant combination and consumer class",
    (key) => {
      const entry = next.recipes.get(key);
      const oldRecipe = old.recipes.get(key)?.recipe;
      if (entry === undefined || oldRecipe === undefined) throw new Error(`${key} has no 3.3.1 recipe`);
      const unexplained: Difference[] = [];
      const slotMismatches: string[] = [];
      for (const call of calls(chain(entry, byRecipe))) {
        // Each call runs twice per engine: tailwind-variants caches a recipe's resolved classes.
        for (const repeat of [1, 2]) {
          const label = `${call.label} #${String(repeat)}`;
          const before = call.run(oldRecipe);
          const after = call.run(entry.recipe);
          // Both engines return the same slots, so a slot only one of them adds fails here.
          if (before.slots !== after.slots) {
            slotMismatches.push(`${label}: ${before.slots} / ${after.slots}`);
          }
          const difference = {
            recipe: key,
            call: label,
            consumer: call.consumer,
            old: before.classes,
            new: after.classes,
          };
          if (difference.old === difference.new) continue;
          if (!ACCEPTED.some((rule) => rule.matches(difference))) unexplained.push(difference);
        }
      }
      expect(slotMismatches.slice(0, 20)).toEqual([]);
      expect(unexplained.slice(0, 20)).toEqual([]);
    }
  );
});
