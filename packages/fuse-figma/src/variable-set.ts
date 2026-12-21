/**
 * The variables the repository wants a Figma file to hold, keyed by name. A set has no
 * Figma ids. The sync matches collections, modes and variables by name, so one set works
 * for any file.
 */

import * as Brand from "effect/Brand";
import * as Result from "effect/Result";
import * as Schema from "effect/Schema";

/** A gamma-encoded sRGB color with every channel in `0..1`, Figma's `RGBA` value. */
export type Rgba = {
  readonly r: number;
  readonly g: number;
  readonly b: number;
  readonly a: number;
};

/** The address of another variable in the same set. */
export type VariableReference = {
  /** The name of the collection that owns the target. */
  readonly collection: string;

  /** The target variable's name inside that collection. */
  readonly variable: string;
};

/** A value that points at another variable, which Figma resolves per mode. */
export type AliasValue = {
  readonly _tag: "Alias";
  readonly target: VariableReference;
};

/** A literal color. */
export type ColorValue = {
  readonly _tag: "Color";
  readonly color: Rgba;
};

/** A literal number, in Figma's unitless pixels. */
export type FloatValue = {
  readonly _tag: "Float";
  readonly value: number;
};

/** A literal string. */
export type StringValue = {
  readonly _tag: "String";
  readonly value: string;
};

/** A literal value, which a variable can hold only when its type matches. */
export type LiteralValue = ColorValue | FloatValue | StringValue;

/** Any value a variable can take in one mode. */
export type VariableValue = AliasValue | LiteralValue;

/** The Figma variable types the sync writes. */
export type VariableType = "COLOR" | "FLOAT" | "STRING";

/**
 * The Figma picker scopes the REST API lists for the variable types the sync writes, except
 * `FONT_WEIGHT`. The page lists `FONT_WEIGHT` for FLOAT variables, but a real Enterprise file
 * stored it as `FONT_STYLE` on 2026-10-16, so a sync that sent it would never read back what
 * it wrote. The same file kept `FONT_STYLE` on a FLOAT variable, and font weights take that.
 * An empty list hides a variable from every picker while keeping it available as an alias
 * target.
 */
export type VariableScope =
  | "ALL_FILLS"
  | "ALL_SCOPES"
  | "COLOR_OPACITY"
  | "CORNER_RADIUS"
  | "EFFECT_COLOR"
  | "EFFECT_FLOAT"
  | "FONT_FAMILY"
  | "FONT_SIZE"
  | "FONT_STYLE"
  | "FONT_VARIATIONS"
  | "FRAME_FILL"
  | "GAP"
  | "LETTER_SPACING"
  | "LINE_HEIGHT"
  | "OPACITY"
  | "PARAGRAPH_INDENT"
  | "PARAGRAPH_SPACING"
  | "SHAPE_FILL"
  | "STROKE_COLOR"
  | "STROKE_FLOAT"
  | "TEXT_CONTENT"
  | "TEXT_FILL"
  | "WIDTH_HEIGHT";

/** A variable the sync owns. */
export type VariableSpec = {
  /** The variable's name, unique in its collection; `/` separates Figma groups. */
  readonly name: string;

  /** The Figma type, which a sync can set only when it creates the variable. */
  readonly type: VariableType;

  /** The pickers that offer the variable. */
  readonly scopes: readonly VariableScope[];

  /**
   * The CSS a developer writes for it, shown in Figma's code panel. `undefined` leaves the
   * file's code syntax as it is.
   */
  readonly webSyntax: string | undefined;

  /**
   * The text Figma shows for the variable, such as when a designer hovers it in a picker. An
   * empty string is no description, which is what Figma reports for a variable without one.
   * It holds none of the characters Figma stores HTML-escaped, `&`, `<`, `>`, `"` and `'`.
   */
  readonly description: string;

  /** One value per mode of the owning collection, keyed by mode name. */
  readonly values: ReadonlyMap<string, VariableValue>;
};

/** One Figma variable collection the sync owns completely. */
export type CollectionSpec = {
  /** The collection's name, which identifies it in the target file. */
  readonly name: string;

  /** Mode names in order. */
  readonly modes: readonly string[];

  /** Every variable the collection holds; any other variable in it is stale. */
  readonly variables: readonly VariableSpec[];
};

/**
 * The complete set of collections a sync writes into a file. Only {@link makeVariableSet}
 * builds one, so a set always has these properties:
 *
 * - Collection names are unique, and so are mode and variable names inside a collection.
 * - Every collection has between 1 and 40 modes and at most 5,000 variables, and no mode
 *   name is longer than 40 characters, Figma's limits.
 * - No retired collection name is also the name of a collection the set holds.
 * - Every renamed collection's new name is a collection the set holds, and its old name is
 *   neither held nor retired. Each old mode name maps to a mode of the renamed collection.
 * - No two renamed collections share a new name.
 * - No old mode name is also a mode of the renamed collection, unless it maps to itself. Every
 *   sync applies the map by name, so it would rename the set's own mode.
 * - Every variable has exactly one value for each mode of its collection.
 * - Every scope applies to its variable's type. `ALL_SCOPES` stands alone, and `ALL_FILLS`
 *   stands alone among the fill scopes.
 * - No description holds a character Figma stores HTML-escaped.
 * - Every literal matches its variable's type.
 * - Every alias targets a variable of the set with the same type.
 * - No chain of aliases leads back to where it started, in any mode.
 */
export type VariableSet = {
  readonly collections: readonly CollectionSpec[];

  /**
   * Names of collections the sync once owned and now removes. A sync deletes a local
   * collection with one of these names and leaves library collections and extensions alone.
   */
  readonly retiredCollections: readonly string[];

  /**
   * Collections the sync once owned under another name. A sync renames a local collection
   * with the old name, and its modes, in place by id, so the frames pinned to its modes keep
   * their pins. A file that holds only the new name has migrated. A sync refuses to plan when
   * the file holds the old name twice, holds both names, or would give two modes one name.
   */
  readonly renamedCollections: readonly CollectionRename[];
} & Brand.Brand<"VariableSet">;

/** A collection the sync renames in place, and the modes it renames with it. */
export type CollectionRename = {
  /** The name earlier syncs wrote. */
  readonly from: string;

  /** The name of the collection the set holds now. */
  readonly to: string;

  /** Each old mode name and the mode name it becomes. A mode left out keeps its name. */
  readonly modes: ReadonlyMap<string, string>;
};

/** The collections given to {@link makeVariableSet} break one of a set's rules. */
export class InvalidVariableSet extends Schema.TaggedError<InvalidVariableSet>()("InvalidVariableSet", {
  message: Schema.String,
  location: Schema.String,
}) {}

/** Aliases in the collections given to {@link makeVariableSet} lead back to where they started. */
export class AliasCycle extends Schema.TaggedError<AliasCycle>()("AliasCycle", {
  message: Schema.String,

  /** The qualified names along the cycle, starting and ending with the same variable. */
  cycle: Schema.Array(Schema.String),
}) {}

/** Figma's limits on one collection. */
const MAX_MODES = 40;
const MAX_MODE_NAME_LENGTH = 40;
const MAX_VARIABLES = 5000;

const brandVariableSet = Brand.nominal<VariableSet>();

/**
 * The variable types each scope applies to. The REST API's variable types page lists the
 * valid scopes per type, at https://developers.figma.com/docs/rest-api/variables-types/.
 * The page lists `FONT_STYLE` for STRING only, and a real Enterprise file also kept it on a
 * FLOAT variable.
 */
const SCOPE_TYPES = {
  ALL_FILLS: ["COLOR"],
  ALL_SCOPES: ["COLOR", "FLOAT", "STRING"],
  COLOR_OPACITY: ["FLOAT"],
  CORNER_RADIUS: ["FLOAT"],
  EFFECT_COLOR: ["COLOR"],
  EFFECT_FLOAT: ["FLOAT"],
  FONT_FAMILY: ["STRING"],
  FONT_SIZE: ["FLOAT"],
  FONT_STYLE: ["FLOAT", "STRING"],
  FONT_VARIATIONS: ["STRING"],
  FRAME_FILL: ["COLOR"],
  GAP: ["FLOAT"],
  LETTER_SPACING: ["FLOAT"],
  LINE_HEIGHT: ["FLOAT"],
  OPACITY: ["FLOAT"],
  PARAGRAPH_INDENT: ["FLOAT"],
  PARAGRAPH_SPACING: ["FLOAT"],
  // oxlint-disable-next-line anti-slop/no-shape-in-symbol-names -- the key is Figma's own scope name, which the REST API sends and expects verbatim
  SHAPE_FILL: ["COLOR"],
  STROKE_COLOR: ["COLOR"],
  STROKE_FLOAT: ["FLOAT"],
  TEXT_CONTENT: ["FLOAT", "STRING"],
  TEXT_FILL: ["COLOR"],
  WIDTH_HEIGHT: ["FLOAT"],
} as const satisfies Record<VariableScope, readonly VariableType[]>;

/** The fill scopes that `ALL_FILLS` covers, which Figma refuses beside it. */
export const FILL_SCOPES: readonly VariableScope[] = ["FRAME_FILL", "SHAPE_FILL", "TEXT_FILL"];

const LITERAL_TYPES = {
  Color: "COLOR",
  Float: "FLOAT",
  String: "STRING",
} as const satisfies Record<LiteralValue["_tag"], VariableType>;

/**
 * The name a variable has across the whole set, `<collection>/<variable>`.
 *
 * @param collection - The owning collection's name.
 * @param variable - The variable's name inside it.
 */
export function qualifiedName(collection: string, variable: string): string {
  return `${collection}/${variable}`;
}

/**
 * Check the collections once, so the planner can rely on the rules listed on
 * {@link VariableSet}.
 *
 * @param collections - The collections a sync should own, in the order it creates them.
 * @param retiredCollections - Names of collections a sync should delete from the file.
 * @param renamedCollections - Collections a sync should rename in place from an older name.
 * @returns The set, the first rule a collection breaks, or an alias cycle.
 */
export function makeVariableSet(
  collections: readonly CollectionSpec[],
  retiredCollections: readonly string[] = [],
  renamedCollections: readonly CollectionRename[] = []
): Result.Result<VariableSet, InvalidVariableSet | AliasCycle> {
  const variables = new Map<string, VariableSpec>();
  const collectionNames = new Set<string>();
  for (const collection of collections) {
    if (collectionNames.has(collection.name)) {
      return invalid(collection.name, "appears twice");
    }
    collectionNames.add(collection.name);
    if (collection.modes.length === 0) {
      return invalid(collection.name, "has no modes");
    }
    if (collection.modes.length > MAX_MODES) {
      return invalid(
        collection.name,
        `has ${collection.modes.length} modes, more than the ${MAX_MODES} Figma allows`
      );
    }
    const longName = collection.modes.find((mode) => mode.length > MAX_MODE_NAME_LENGTH);
    if (longName !== undefined) {
      return invalid(
        collection.name,
        `names the mode "${longName}", longer than the ${MAX_MODE_NAME_LENGTH} characters Figma allows`
      );
    }
    if (new Set(collection.modes).size !== collection.modes.length) {
      return invalid(collection.name, "names a mode twice");
    }
    if (collection.variables.length > MAX_VARIABLES) {
      return invalid(
        collection.name,
        `has ${collection.variables.length} variables, more than the ${MAX_VARIABLES} Figma allows`
      );
    }
    for (const variable of collection.variables) {
      const name = qualifiedName(collection.name, variable.name);
      if (variables.has(name)) {
        return invalid(name, "appears twice");
      }
      variables.set(name, variable);
    }
  }

  const retired = retiredCollections.find(
    (name, index) => collectionNames.has(name) || retiredCollections.indexOf(name) !== index
  );
  if (retired !== undefined) {
    return invalid(retired, collectionNames.has(retired) ? "is both held and retired" : "is retired twice");
  }

  const renameProblem = renamedCollectionsProblem(collections, retiredCollections, renamedCollections);
  if (renameProblem !== undefined) {
    return invalid(renameProblem.location, renameProblem.problem);
  }

  for (const collection of collections) {
    for (const variable of collection.variables) {
      const problem =
        scopeProblem(variable) ??
        descriptionProblem(variable) ??
        valueProblem(collection, variable, variables);
      if (problem !== undefined) {
        return invalid(qualifiedName(collection.name, variable.name), problem);
      }
    }
  }

  const cycle = aliasCycle(collections);
  if (cycle !== undefined) {
    return Result.fail(
      new AliasCycle({
        message: `The Figma variable set is invalid: ${describeCycle(cycle)}. Aliases must not form a cycle.`,
        cycle,
      })
    );
  }
  return Result.succeed(brandVariableSet({ collections, retiredCollections, renamedCollections }));
}

/** The first rename that breaks a set's rename rules, with where it breaks them. */
function renamedCollectionsProblem(
  collections: readonly CollectionSpec[],
  retiredCollections: readonly string[],
  renamedCollections: readonly CollectionRename[]
): { readonly location: string; readonly problem: string } | undefined {
  const olds = new Set<string>();
  for (const rename of renamedCollections) {
    const held = collections.find((collection) => collection.name === rename.to);
    if (held === undefined) {
      return { location: rename.from, problem: `is renamed to "${rename.to}", which the set does not hold` };
    }
    if (collections.some((collection) => collection.name === rename.from)) {
      return { location: rename.from, problem: "is both held and renamed" };
    }
    if (retiredCollections.includes(rename.from)) {
      return { location: rename.from, problem: "is both retired and renamed" };
    }
    if (olds.has(rename.from)) {
      return { location: rename.from, problem: "is renamed twice" };
    }
    olds.add(rename.from);
    const other = renamedCollections.find(({ from, to }) => from !== rename.from && to === rename.to);
    if (other !== undefined) {
      return {
        location: rename.from,
        problem: `is renamed to "${rename.to}", and so is "${other.from}". Keep one of the two renames`,
      };
    }
    const targets = [...rename.modes.values()];
    const missing = targets.find((mode) => !held.modes.includes(mode));
    if (missing !== undefined) {
      return { location: rename.from, problem: `renames a mode to "${missing}", which "${rename.to}" lacks` };
    }
    if (new Set(targets).size !== targets.length) {
      return { location: rename.from, problem: "renames two modes to one name" };
    }
    const reused = [...rename.modes].find(([from, to]) => from !== to && held.modes.includes(from));
    if (reused !== undefined) {
      return {
        location: rename.from,
        problem: `renames its mode "${reused[0]}" to "${reused[1]}", but "${rename.to}" also has a mode "${reused[0]}". Give that mode a name the rename does not map`,
      };
    }
  }
  return undefined;
}

/**
 * The first alias cycle in the set, as the qualified names along it, or `undefined`.
 *
 * Figma resolves an alias with the layer's mode for the target collection, so whether a
 * chain loops depends on the modes a layer sets, and a set cannot know which combinations
 * designers pick. The check is therefore conservative. It counts every target a variable
 * aliases in any of its modes and refuses any cycle in that graph. It can refuse a set in
 * which no mode combination loops, which is the safe side for a file designers bind to.
 */
function aliasCycle(collections: readonly CollectionSpec[]): readonly string[] | undefined {
  const targets = new Map<string, ReadonlySet<string>>();
  for (const collection of collections) {
    for (const variable of collection.variables) {
      const aliased = new Set<string>();
      for (const value of variable.values.values()) {
        if (value._tag === "Alias")
          aliased.add(qualifiedName(value.target.collection, value.target.variable));
      }
      targets.set(qualifiedName(collection.name, variable.name), aliased);
    }
  }

  // A depth-first walk. `path` is the chain being followed; `cleared` holds variables whose
  // every chain already ended without a cycle.
  const path: string[] = [];
  const cleared = new Set<string>();
  const walk = (name: string): readonly string[] | undefined => {
    const start = path.indexOf(name);
    if (start !== -1) return [...path.slice(start), name];
    if (cleared.has(name)) return undefined;
    path.push(name);
    for (const target of targets.get(name) ?? []) {
      const cycle = walk(target);
      if (cycle !== undefined) return cycle;
    }
    path.pop();
    cleared.add(name);
    return undefined;
  };
  for (const name of targets.keys()) {
    const cycle = walk(name);
    if (cycle !== undefined) return cycle;
  }
  return undefined;
}

function scopeProblem(variable: VariableSpec): string | undefined {
  if (variable.scopes.includes("ALL_SCOPES") && variable.scopes.length > 1) {
    return "combines ALL_SCOPES with other scopes";
  }
  if (variable.scopes.includes("ALL_FILLS") && variable.scopes.some((scope) => FILL_SCOPES.includes(scope))) {
    return "combines ALL_FILLS with other fill scopes";
  }
  const misfit = variable.scopes.find((scope) => !typeHasScope(variable.type, scope));
  return misfit === undefined ? undefined : `is a ${variable.type} variable but has the scope ${misfit}`;
}

/**
 * The characters a real Enterprise file stored HTML-escaped on 2026-10-19: a description sent
 * as `a & b "c" 'd' <e>` read back as `a &amp; b &quot;c&quot; &#39;d&#39; &lt;e&gt;`, through
 * the REST API and the Plugin API alike. Figma shows the escaped text, and the sync would see a
 * changed description on every run, so a description must not hold them.
 */
const ESCAPED_DESCRIPTION_CHARACTER = /[&<>"']/u;

function descriptionProblem(variable: VariableSpec): string | undefined {
  const escaped = ESCAPED_DESCRIPTION_CHARACTER.exec(variable.description)?.[0];
  return escaped === undefined
    ? undefined
    : `has the character ${escaped} in its description, which Figma stores HTML-escaped`;
}

function typeHasScope(type: VariableType, scope: VariableScope): boolean {
  const types: readonly VariableType[] = SCOPE_TYPES[scope];
  return types.includes(type);
}

function valueProblem(
  collection: CollectionSpec,
  variable: VariableSpec,
  variables: ReadonlyMap<string, VariableSpec>
): string | undefined {
  const missing = collection.modes.find((mode) => !variable.values.has(mode));
  if (missing !== undefined) {
    return `has no value for mode "${missing}"`;
  }
  if (variable.values.size !== collection.modes.length) {
    return "has a value for a mode its collection does not have";
  }
  for (const [mode, value] of variable.values) {
    if (value._tag !== "Alias") {
      const type = LITERAL_TYPES[value._tag];
      if (type !== variable.type) {
        return `is a ${variable.type} variable but holds a ${type} value in mode "${mode}"`;
      }
      continue;
    }
    const targetName = qualifiedName(value.target.collection, value.target.variable);
    const target = variables.get(targetName);
    if (target === undefined) {
      return `aliases "${targetName}", which the set does not define`;
    }
    if (target.type !== variable.type) {
      return `is a ${variable.type} variable but aliases the ${target.type} variable "${targetName}"`;
    }
  }
  return undefined;
}

/** `"a" aliases "b", which aliases "a"`, for a cycle that starts and ends at the same name. */
function describeCycle(cycle: readonly string[]): string {
  const quoted = cycle.map((name) => `"${name}"`);
  const then = quoted.slice(2).map((name) => `, which aliases ${name}`);
  return [quoted.slice(0, 2).join(" aliases "), ...then].join("");
}

function invalid(location: string, problem: string): Result.Result<never, InvalidVariableSet> {
  return Result.fail(
    new InvalidVariableSet({
      message: `The Figma variable set is invalid: "${location}" ${problem}.`,
      location,
    })
  );
}
