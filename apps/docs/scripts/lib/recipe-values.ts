/**
 * The class strings a recipe module produces when it runs. The docs token extraction reads them
 * in place of a shared module's whole text, so a component lists the rows of a shared recipe it
 * calls and not the rows it never selects. A tailwind-variants recipe runs over every value of
 * every variant axis, the unset default included, so a component that owns a recipe lists each row
 * the recipe can paint.
 */

import { pathToFileURL } from "node:url";

/** A module-level value, as the token extraction reads it. */
export type ModuleValue =
  /** A class string. */
  | { readonly _tag: "Classes"; readonly classes: string }
  /**
   * A tailwind-variants recipe. `classes` runs it over every variant combination and slot on its
   * first call and returns the same list after, so telling a recipe from a string costs no run.
   */
  | { readonly _tag: "Recipe"; readonly classes: () => readonly string[] }
  /** Any other function, such as a component or a class helper, which paints only when called. */
  | { readonly _tag: "Function" }
  /** Anything else, such as an object of unknown origin. */
  | { readonly _tag: "Other" };

/** A loaded module's exports, each read only when asked for. */
export type ModuleExports = {
  /** The module's export names. */
  readonly names: readonly string[];
  /** Reads one export, or yields undefined when the module has no export of that name. */
  readonly read: (name: string) => ModuleValue | undefined;
};

/** Loads a module by absolute path, or returns null when it does not load. */
export type LoadModule = (file: string) => Promise<ModuleExports | null>;

/** The props a tailwind-variants recipe takes: one value per variant axis. */
type RecipeProps = Readonly<Record<string, string | boolean>>;

// oxlint-disable-next-line anti-slop/no-unknown-parameters -- module boundary: a dynamically imported module's export
function isObject(value: unknown): value is object {
  // oxlint-disable-next-line anti-slop/no-runtime-typeof -- module boundary, as above
  return typeof value === "object" && value !== null;
}

/**
 * The classes of one recipe call. A plain recipe returns a class string. A slotted recipe returns
 * an object with one function per slot, which this calls with no props, as a part that takes the
 * slot's default does.
 */
// oxlint-disable-next-line anti-slop/no-unknown-parameters -- module boundary: what a recipe from an imported module returns
function callClasses(output: unknown): readonly string[] {
  // oxlint-disable-next-line anti-slop/no-runtime-typeof -- module boundary, as above: a recipe returns a string or a slot object
  if (typeof output === "string") {
    return [output];
  }
  if (!isObject(output)) {
    return [];
  }
  return Object.values(output).flatMap((slot) => {
    // oxlint-disable-next-line anti-slop/no-runtime-typeof -- module boundary, as above
    if (typeof slot !== "function") {
      return [];
    }
    // SAFETY: tailwind-variants builds each slot of a recipe's result as a function of optional
    // props that returns the slot's class string, or undefined when the slot has none.
    const classes = (slot as () => string | undefined)();
    return classes === undefined ? [] : [classes];
  });
}

/**
 * The values one variant axis takes. tailwind-variants reads an unset boolean axis as `false`, and
 * a compound variant can name the boolean arm the axis does not define, so an axis with a `true` or
 * a `false` key takes both booleans.
 */
// oxlint-disable-next-line anti-slop/no-unknown-parameters -- module boundary: a recipe's variant table
function axisValues(options: unknown): readonly (string | boolean)[] {
  if (!isObject(options)) {
    return [];
  }
  const keys = Object.keys(options);
  const named = keys.filter((key) => key !== "true" && key !== "false");
  return keys.length === named.length ? named : [...named, true, false];
}

/**
 * Every class a tailwind-variants recipe can paint: its output for each props object that leaves
 * each axis unset or sets it to one of its values. tailwind-variants attaches `variantKeys` and the
 * merged `variants`, inherited ones included, to every recipe `tv()` creates.
 */
function recipeClasses(recipe: (props: RecipeProps) => string | object): readonly string[] {
  const variants = "variants" in recipe && isObject(recipe.variants) ? recipe.variants : {};
  let combinations: readonly RecipeProps[] = [{}];
  for (const [axis, options] of Object.entries(variants)) {
    const values = axisValues(options);
    combinations = combinations.flatMap((props) => [
      props,
      ...values.map((value) => ({ ...props, [axis]: value })),
    ]);
  }
  return combinations.flatMap((props) => callClasses(recipe(props)));
}

/**
 * Reads one module-level value without running it. A recipe runs only when its `classes` is
 * called. Nothing else is called: a function or an object that `tv()` did not create may need
 * arguments. A slotted recipe's output, an object of slot functions, carries no mark of its
 * origin, so it reads as any other object.
 *
 * @param value - An export of a dynamically imported module.
 * @returns What the value is, with the classes it paints when it paints any without being called.
 */
// oxlint-disable-next-line anti-slop/no-unknown-parameters -- module boundary: this parses a dynamically imported module's export
export function parseModuleValue(value: unknown): ModuleValue {
  // oxlint-disable-next-line anti-slop/no-runtime-typeof -- module boundary, as above
  if (typeof value === "string") {
    return { _tag: "Classes", classes: value };
  }
  // oxlint-disable-next-line anti-slop/no-runtime-typeof -- module boundary, as above
  if (typeof value === "function") {
    // SAFETY: the check below reads tailwind-variants' `variantKeys`, which `tv()` attaches to each
    // recipe it creates, before anything calls the function. A recipe takes one props object and
    // returns a class string or a slot object.
    const recipe = value as ((props: RecipeProps) => string | object) & { readonly variantKeys?: unknown };
    if (!Array.isArray(recipe.variantKeys)) {
      return { _tag: "Function" };
    }
    let classes: readonly string[] | undefined;
    return { _tag: "Recipe", classes: () => (classes ??= recipeClasses(recipe)) };
  }
  return { _tag: "Other" };
}

/**
 * The classes a module-level value paints without being called.
 *
 * @param value - An export or an imported binding.
 * @returns A string's or a recipe's classes; null for any other value, such as a component, a
 *   helper function or an object of unknown origin, whose module the extraction reads as text.
 */
export function recipeStrings(value: ModuleValue): readonly string[] | null {
  switch (value._tag) {
    case "Classes":
      return [value.classes];
    case "Recipe":
      return value.classes();
    case "Function":
    case "Other":
      return null;
  }
}

/**
 * Imports a `.ts` module through the running process's loader. A `.tsx` file, or a module that
 * throws while it loads, yields null. Each export is parsed only when read, and a recipe runs only
 * when its classes are asked for.
 * `pnpm --filter docs generate` preloads the package's extension-less resolver, so a Fuse source
 * module loads under it.
 *
 * @param file - The module's absolute path.
 * @returns Its exports, or null.
 */
export const loadModule: LoadModule = async (file) => {
  if (!file.endsWith(".ts")) {
    return null;
  }
  let namespace: unknown;
  try {
    namespace = await import(pathToFileURL(file).href);
  } catch {
    // A module that does not load is read as text, as every module was before evaluation existed.
    return null;
  }
  if (!isObject(namespace)) {
    return null;
  }
  const values = new Map(Object.entries(namespace));
  const parsed = new Map<string, ModuleValue>();
  return {
    names: [...values.keys()],
    read: (name) => {
      const cached = parsed.get(name);
      if (cached !== undefined || !values.has(name)) {
        return cached;
      }
      const value = parseModuleValue(values.get(name));
      parsed.set(name, value);
      return value;
    },
  };
};
