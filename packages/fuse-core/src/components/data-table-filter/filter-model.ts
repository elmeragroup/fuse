// The headless filter model: pure TypeScript with no React, no TanStack runtime and no directive,
// so a server imports it as it is. The state is TanStack's own `columnFilters` slice. Fuse defines
// only each entry's value, `{ kind, operator, values }`, and the operator fixes how many values it
// holds.

/** The six filter kinds. A field's kind decides its editor, its operators and its predicate. */
export type FilterKind = "option" | "multiOption" | "text" | "number" | "date" | "boolean";

/** A calendar date written `YYYY-MM-DD`, with no time of day. `parseColumnFilters` checks the shape. */
export type IsoDate = string;

type One<T> = readonly [T];
type Many<T> = readonly [T, T, ...T[]];

/** One value a filter holds: an option value, a text, a number, an ISO date or a boolean. */
type Scalar = string | number | boolean;

/**
 * One column's filter, the `value` of a TanStack `columnFilters` entry. It names its kind, so a
 * server parses it without the field config, and its operator fixes how many values it holds:
 * `isAnyOf` holds two or more, `isBetween` exactly two, every other operator one.
 */
export type FilterValue =
  | { readonly kind: "option"; readonly operator: "is" | "isNot"; readonly values: One<string> }
  | { readonly kind: "option"; readonly operator: "isAnyOf" | "isNoneOf"; readonly values: Many<string> }
  | { readonly kind: "multiOption"; readonly operator: "includes" | "excludes"; readonly values: One<string> }
  | {
      readonly kind: "multiOption";
      readonly operator: "includesAnyOf" | "includesAllOf" | "excludesAnyOf" | "excludesAllOf";
      readonly values: Many<string>;
    }
  | {
      readonly kind: "text";
      readonly operator: "contains" | "doesNotContain" | "startsWith" | "doesNotStartWith";
      readonly values: One<string>;
    }
  | {
      readonly kind: "number";
      readonly operator:
        | "is"
        | "isNot"
        | "isGreaterThan"
        | "isGreaterThanOrEqual"
        | "isLessThan"
        | "isLessThanOrEqual";
      readonly values: One<number>;
    }
  | {
      readonly kind: "number";
      readonly operator: "isBetween" | "isNotBetween";
      readonly values: readonly [number, number];
    }
  | {
      readonly kind: "date";
      readonly operator: "is" | "isNot" | "isBefore" | "isOnOrAfter" | "isAfter" | "isOnOrBefore";
      readonly values: One<IsoDate>;
    }
  | {
      readonly kind: "date";
      readonly operator: "isBetween" | "isNotBetween";
      readonly values: readonly [IsoDate, IsoDate];
    }
  | { readonly kind: "boolean"; readonly operator: "is" | "isNot"; readonly values: One<boolean> };

/**
 * The operators of a kind, or of every kind when `K` is left out.
 *
 * @template K - The filter kind.
 */
export type FilterOperator<K extends FilterKind = FilterKind> = Extract<
  FilterValue,
  { readonly kind: K }
>["operator"];

/** How many values an operator takes: one, two or more, or a two-value range. */
export type OperatorTarget = "single" | "multiple" | "range";

/** One `columnFilters` entry with Fuse's value. Entries combine with AND, one per column. */
export type DataTableFilterEntry = { readonly id: string; readonly value: FilterValue };

/** TanStack's `ColumnFiltersState`, narrowed to Fuse's value. */
export type DataTableFilterState = readonly DataTableFilterEntry[];

type OperatorSpec<K extends FilterKind> = {
  readonly target: OperatorTarget;
  /** The operator that means the opposite. */
  readonly negation: FilterOperator<K>;
  /** Whether the operator inverts its match, so a missing cell passes it. */
  readonly negated: boolean;
  /** The operator an option filter moves to when its value count grows past one. */
  readonly plural?: FilterOperator<K>;
  /** The operator an option filter moves to when its value count drops to one. */
  readonly singular?: FilterOperator<K>;
  /**
   * Whether only a field that lists the operator in `operators` offers it, so a server that
   * implements a field's defaults never receives it.
   */
  readonly optIn?: true;
};

type OperatorTable = { readonly [K in FilterKind]: { readonly [O in FilterOperator<K>]: OperatorSpec<K> } };

/**
 * The operator graph: each operator's target, its negation, whether it is negated and, for option
 * kinds, its sibling when the value count crosses one. Only a field that lists an `optIn` operator
 * offers it. Key order is menu order. `satisfies` makes a missing operator, a sibling
 * from another kind or an unknown target a type error.
 */
export const OPERATORS = {
  option: {
    is: { target: "single", plural: "isAnyOf", negation: "isNot", negated: false },
    isNot: { target: "single", plural: "isNoneOf", negation: "is", negated: true },
    isAnyOf: { target: "multiple", singular: "is", negation: "isNoneOf", negated: false },
    isNoneOf: { target: "multiple", singular: "isNot", negation: "isAnyOf", negated: true },
  },
  multiOption: {
    includes: { target: "single", plural: "includesAnyOf", negation: "excludes", negated: false },
    excludes: { target: "single", plural: "excludesAnyOf", negation: "includes", negated: true },
    includesAnyOf: { target: "multiple", singular: "includes", negation: "excludesAnyOf", negated: false },
    includesAllOf: { target: "multiple", singular: "includes", negation: "excludesAllOf", negated: false },
    excludesAnyOf: { target: "multiple", singular: "excludes", negation: "includesAnyOf", negated: true },
    excludesAllOf: { target: "multiple", singular: "excludes", negation: "includesAllOf", negated: true },
  },
  text: {
    contains: { target: "single", negation: "doesNotContain", negated: false },
    doesNotContain: { target: "single", negation: "contains", negated: true },
    startsWith: { target: "single", negation: "doesNotStartWith", negated: false, optIn: true },
    doesNotStartWith: { target: "single", negation: "startsWith", negated: true, optIn: true },
  },
  number: {
    is: { target: "single", negation: "isNot", negated: false },
    isNot: { target: "single", negation: "is", negated: true },
    isGreaterThan: { target: "single", negation: "isLessThanOrEqual", negated: false },
    isGreaterThanOrEqual: { target: "single", negation: "isLessThan", negated: false },
    isLessThan: { target: "single", negation: "isGreaterThanOrEqual", negated: false },
    isLessThanOrEqual: { target: "single", negation: "isGreaterThan", negated: false },
    isBetween: { target: "range", negation: "isNotBetween", negated: false },
    isNotBetween: { target: "range", negation: "isBetween", negated: true },
  },
  date: {
    is: { target: "single", negation: "isNot", negated: false },
    isNot: { target: "single", negation: "is", negated: true },
    isBefore: { target: "single", negation: "isOnOrAfter", negated: false },
    isOnOrAfter: { target: "single", negation: "isBefore", negated: false },
    isAfter: { target: "single", negation: "isOnOrBefore", negated: false },
    isOnOrBefore: { target: "single", negation: "isAfter", negated: false },
    isBetween: { target: "range", negation: "isNotBetween", negated: false },
    isNotBetween: { target: "range", negation: "isBetween", negated: true },
  },
  boolean: {
    is: { target: "single", negation: "isNot", negated: false },
    isNot: { target: "single", negation: "is", negated: true, optIn: true },
  },
} as const satisfies OperatorTable;

/** The operator table as a lookup by an unparsed operator string. */
type OperatorLookup = { readonly [K in FilterKind]: Readonly<Record<string, OperatorSpec<FilterKind>>> };

/** The same table read by a runtime string. Widening is safe, because every spec is a subtype. */
const OPERATOR_SPECS: OperatorLookup = OPERATORS;

// This is the parse boundary. `columnFilters` values arrive untyped, since TanStack types each entry's
// `value` as unknown and a URL or a request body carries anything. These guards are the only
// runtime type checks, and every predicate below builds on them.

/**
 * Whether an untyped value is a non-null object. Unlike `instanceof Object`, it holds for an
 * object from another realm, such as an iframe.
 *
 * @param value - The value to check.
 * @returns Whether it is an object.
 */
// oxlint-disable-next-line anti-slop/no-unknown-parameters -- the parse boundary over untyped filter state
export function isObject(value: unknown): value is object {
  // oxlint-disable-next-line anti-slop/no-runtime-typeof -- the parse boundary over untyped filter state
  return typeof value === "object" && value !== null;
}

/**
 * Whether an untyped value is a string.
 *
 * @param value - The value to check.
 * @returns Whether it is a string.
 */
// oxlint-disable-next-line anti-slop/no-unknown-parameters -- the parse boundary over untyped filter state
export function isString(value: unknown): value is string {
  // oxlint-disable-next-line anti-slop/no-runtime-typeof -- the parse boundary over untyped filter state
  return typeof value === "string";
}

/**
 * Whether an untyped value is a finite number.
 *
 * @param value - The value to check.
 * @returns Whether it is a finite number.
 */
// oxlint-disable-next-line anti-slop/no-unknown-parameters -- the parse boundary over untyped filter state
export function isFiniteNumber(value: unknown): value is number {
  // oxlint-disable-next-line anti-slop/no-runtime-typeof -- the parse boundary over untyped filter state
  return typeof value === "number" && Number.isFinite(value);
}

/**
 * Whether an untyped value is a boolean.
 *
 * @param value - The value to check.
 * @returns Whether it is `true` or `false`.
 */
// oxlint-disable-next-line anti-slop/no-unknown-parameters -- the parse boundary over untyped filter state
export function isBoolean(value: unknown): value is boolean {
  // oxlint-disable-next-line anti-slop/no-runtime-typeof -- the parse boundary over untyped filter state
  return typeof value === "boolean";
}

/**
 * Whether a value names one of the six kinds.
 *
 * @param kind - The value to check.
 * @returns Whether it is a filter kind.
 */
// oxlint-disable-next-line anti-slop/no-unknown-parameters -- the parse boundary over untyped filter state
function isFilterKind(kind: unknown): kind is FilterKind {
  return isString(kind) && Object.hasOwn(OPERATOR_SPECS, kind);
}

/**
 * Every operator of a kind, in menu order.
 *
 * @template K - The filter kind.
 * @param kind - The kind whose operators to list.
 * @returns The kind's operators.
 */
function operatorsFor<K extends FilterKind>(kind: K): readonly FilterOperator<K>[] {
  // SAFETY: the table's keys for `kind` are exactly `FilterOperator<K>`, which `satisfies` checks.
  return Object.keys(OPERATORS[kind]) as FilterOperator<K>[];
}

/**
 * The operators a field of a kind gets when it lists none: every operator but the opt-in ones, in
 * menu order.
 *
 * @param kind - The kind.
 * @returns The kind's default operators.
 */
function defaultOperatorsFor(kind: FilterKind): readonly FilterOperator[] {
  return operatorsFor(kind).filter((operator) => OPERATOR_SPECS[kind][operator]?.optIn !== true);
}

/**
 * Whether a value is one of a kind's operators.
 *
 * @template K - The filter kind.
 * @param kind - The kind.
 * @param operator - The value to check.
 * @returns Whether it is an operator of `kind`.
 */
export function isOperatorOf<K extends FilterKind>(
  kind: K,
  // oxlint-disable-next-line anti-slop/no-unknown-parameters -- the parse boundary over untyped filter state
  operator: unknown
): operator is FilterOperator<K> {
  return isString(operator) && Object.hasOwn(OPERATOR_SPECS[kind], operator);
}

/**
 * The number of values an operator takes.
 *
 * @param kind - The operator's kind.
 * @param operator - The operator.
 * @returns `single`, `multiple` or `range`.
 */
export function targetOf(kind: FilterKind, operator: FilterOperator): OperatorTarget {
  return OPERATOR_SPECS[kind][operator]?.target ?? "single";
}

/**
 * Whether an operator inverts its match, so a missing cell passes it.
 *
 * @param kind - The operator's kind.
 * @param operator - The operator.
 * @returns Whether the operator is negated.
 */
export function isNegated(kind: FilterKind, operator: FilterOperator): boolean {
  return OPERATOR_SPECS[kind][operator]?.negated ?? false;
}

/**
 * The part of a field the policy reads: its kind, its own operator list, for option kinds its
 * options, and for a boolean whether it is a toggle.
 */
export type OperatorPolicy = {
  readonly kind: FilterKind;
  readonly operators?: readonly FilterOperator[] | undefined;
  readonly options?: readonly { readonly value: string }[] | undefined;
  /** Whether a boolean field is a toggle, which allows only `is` and admits only `true`. */
  readonly toggle?: boolean | undefined;
};

/**
 * The values a field offers as options.
 *
 * @param field - The field.
 * @returns Its option values, empty for a field without options.
 */
function optionValues(field: OperatorPolicy): ReadonlySet<string> {
  return new Set((field.options ?? []).map((option) => option.value));
}

/**
 * Whether a field admits a filter value: the kinds match, the field allows the operator, an
 * option value is one of the field's options, and a toggle's value is `true`. The parse and every
 * reducer read this one rule, so a value an action writes is one the Root shows as a chip.
 *
 * @param field - The field.
 * @param value - The filter value.
 * @returns Whether the field admits it.
 */
export function fieldAdmits(field: OperatorPolicy, value: FilterValue): boolean {
  if (value.kind !== field.kind || !allowedOperators(field).includes(value.operator)) {
    return false;
  }
  if (value.kind === "boolean") {
    return field.toggle !== true || value.values[0];
  }
  if (value.kind !== "option" && value.kind !== "multiOption") {
    return true;
  }
  const known = optionValues(field);
  return value.values.every((item) => known.has(item));
}

/**
 * Whether a boolean toggle is on: the field is a toggle, and it admits its filter, which is then
 * `is` `true`. A toggle's filter from before the config changed, such as `is` `false`, is not on,
 * so its chip still states it in full.
 *
 * @param field - The field.
 * @param value - The field's filter, if any.
 * @returns Whether the toggle is on.
 */
export function isToggleOn(field: OperatorPolicy, value: FilterValue | undefined): boolean {
  return field.toggle === true && value !== undefined && fieldAdmits(field, value);
}

/** Upserts a value only when the field admits it, and otherwise leaves the state as it was. */
function upsertAdmitted(
  state: DataTableFilterState,
  id: string,
  field: OperatorPolicy,
  value: FilterValue | null
): DataTableFilterEntry[] {
  return value === null || !fieldAdmits(field, value) ? [...state] : upsertFilter(state, id, value);
}

/**
 * The operators a field allows, in menu order: its own list, else its kind's defaults, without the
 * opt-in operators. A listed multi-value option operator also allows its one-value sibling,
 * because a filter starts from one tick and `isAnyOf` cannot hold one value. So `["isAnyOf"]`
 * allows `is` too, while `["is", "isNot"]` stays single-select. A boolean toggle allows `is` alone,
 * whatever it lists. The parse, every reducer and every editor read this one list, so every filter
 * an action writes survives the parse.
 *
 * @param field - The field.
 * @returns The allowed operators.
 */
export function allowedOperators(field: OperatorPolicy): readonly FilterOperator[] {
  if (field.kind === "boolean" && field.toggle === true) {
    return ["is"];
  }
  const listed = field.operators ?? defaultOperatorsFor(field.kind);
  const allowed = [...listed];
  for (const operator of listed) {
    const singular = OPERATOR_SPECS[field.kind][operator]?.singular;
    if (singular !== undefined && !allowed.includes(singular)) {
      allowed.push(singular);
    }
  }
  return allowed;
}

/**
 * The allowed operator an option filter takes at a value count, starting from `base`. Past one
 * value it is the base's plural, else another allowed multi-value operator whose one-value sibling
 * is the base, such as `includesAllOf` for `includes`. At one value it is the base's singular.
 * Otherwise it is the base itself.
 *
 * @param field - The field.
 * @param base - The current operator, or the one a new filter starts with.
 * @param count - The value count after the change.
 * @returns The operator, or `undefined` when the field allows none for that count.
 */
function operatorForCount(
  field: OperatorPolicy,
  base: FilterOperator,
  count: number
): FilterOperator | undefined {
  const allowed = allowedOperators(field);
  const specs = OPERATOR_SPECS[field.kind];
  const spec = specs[base];
  if (spec === undefined) {
    return undefined;
  }
  if (count >= 2 && spec.target === "single") {
    const siblings = allowed.filter((operator) => {
      const sibling = specs[operator];
      return sibling?.target === "multiple" && sibling.singular === base;
    });
    return [spec.plural, ...siblings].find(
      (operator): operator is FilterOperator => operator !== undefined && allowed.includes(operator)
    );
  }
  if (count === 1 && spec.target === "multiple") {
    return spec.singular !== undefined && allowed.includes(spec.singular) ? spec.singular : undefined;
  }
  return allowed.includes(base) ? base : undefined;
}

/**
 * The operators a chip's operator menu offers: the field's allowed operators, and for option
 * kinds only those that take the current value count, so the operator never disagrees with it.
 *
 * @param field - The field.
 * @param current - The applied filter, if any.
 * @returns The operators to offer.
 */
export function operatorChoices(
  field: OperatorPolicy,
  current: FilterValue | undefined
): readonly FilterOperator[] {
  // An applied operator the field no longer allows stays the current choice, so the Select can
  // show it. Picking another moves to an allowed one.
  const allowed = allowedOperators(field);
  const all =
    current === undefined || allowed.includes(current.operator) ? allowed : [current.operator, ...allowed];
  const { kind } = field;
  if ((kind === "option" || kind === "multiOption") && current !== undefined) {
    const target = targetOf(kind, current.operator);
    return all.filter((operator) => targetOf(kind, operator) === target);
  }
  return all;
}

/**
 * The operators an operator list offers: `operatorChoices`, and first the list's current operator
 * when they leave it out, such as an editor's draft operator, so the list can show it.
 *
 * @param field - The field.
 * @param applied - The applied filter, if any.
 * @param current - The list's current operator.
 * @returns The operators, in menu order.
 */
export function operatorMenu(
  field: OperatorPolicy,
  applied: FilterValue | undefined,
  current: FilterOperator
): readonly FilterOperator[] {
  const choices = operatorChoices(field, applied);
  return choices.includes(current) ? choices : [current, ...choices];
}

/**
 * The entries with `id` moved to `index`, held to the list's end, such as a ghost chip's filter
 * returning to its place.
 *
 * @param entries - The entries.
 * @param id - The entry to move.
 * @param index - Where it goes.
 * @returns The entries, the same array when none has `id`.
 */
export function moveEntry<Entry extends { readonly id: string }>(
  entries: readonly Entry[],
  id: string,
  index: number
): readonly Entry[] {
  const entry = entries.find((item) => item.id === id);
  if (entry === undefined) {
    return entries;
  }
  const rest = entries.filter((item) => item.id !== id);
  rest.splice(Math.min(index, rest.length), 0, entry);
  return rest;
}

const ISO_DATE = /^(\d{4})-(\d{2})-(\d{2})$/u;

/**
 * Whether a value is a real calendar date written `YYYY-MM-DD`. `2026-13-01` and `2026-02-30`
 * fail.
 *
 * @param value - The value to check.
 * @returns Whether it is an ISO calendar date.
 */
// oxlint-disable-next-line anti-slop/no-unknown-parameters -- the parse boundary over untyped filter state
export function isIsoDate(value: unknown): value is IsoDate {
  if (!isString(value)) {
    return false;
  }
  const match = ISO_DATE.exec(value);
  if (match === null) {
    return false;
  }
  const [year = 0, month = 0, day = 0] = match.slice(1).map(Number);
  return new Date(Date.UTC(year, month - 1, day)).toISOString().slice(0, 10) === value;
}

function valuesFit(kind: FilterKind, values: readonly unknown[]): boolean {
  switch (kind) {
    case "number":
      return values.every(isFiniteNumber);
    case "date":
      return values.every(isIsoDate);
    case "text":
      return values.every((value) => isString(value) && value.trim() !== "");
    case "option":
    case "multiOption":
      return values.every(isString) && new Set(values).size === values.length;
    case "boolean":
      return values.every(isBoolean);
  }
}

function countFits(target: OperatorTarget, count: number): boolean {
  switch (target) {
    case "single":
      return count === 1;
    case "multiple":
      return count >= 2;
    case "range":
      return count === 2;
  }
}

/**
 * Builds a filter value when the operator belongs to the kind, the value count fits the
 * operator, every value has the kind's type, and a range runs low to high. This is the one place
 * a runtime array becomes a typed tuple.
 *
 * @param kind - The filter kind.
 * @param operator - The operator, any string.
 * @param values - The values, any type.
 * @returns The value, or `null` when any check fails.
 */
export function toFilterValue(
  kind: FilterKind,
  operator: string,
  values: readonly unknown[]
): FilterValue | null {
  const spec = OPERATOR_SPECS[kind][operator];
  if (spec === undefined || !countFits(spec.target, values.length) || !valuesFit(kind, values)) {
    return null;
  }
  if (spec.target === "range") {
    const [low, high] = values;
    // Numbers compare by value and ISO dates by text, and valuesFit made both the same type.
    const ordered =
      isFiniteNumber(low) && isFiniteNumber(high)
        ? low <= high
        : isString(low) && isString(high) && low <= high;
    if (!ordered) {
      return null;
    }
  }
  // SAFETY: the operator belongs to `kind`, and the count and element types match its target,
  // which is exactly the FilterValue member for that kind and operator. TypeScript cannot relate
  // a runtime array to the union's tuples, so the cast goes through unknown.
  // oxlint-disable-next-line anti-slop/no-chained-type-assertions -- the checks above are the parse; the union of tuples has no runtime constructor
  return { kind, operator, values: [...values] } as unknown as FilterValue;
}

/**
 * Whether an unknown value is a well-formed filter value, checked from scratch.
 *
 * @param value - The value to check.
 * @returns Whether it is a `FilterValue`.
 */
// oxlint-disable-next-line anti-slop/no-unknown-parameters -- the parse boundary over untyped filter state
export function isFilterValue(value: unknown): value is FilterValue {
  if (!isObject(value) || !("kind" in value && "operator" in value && "values" in value)) {
    return false;
  }
  const { kind, operator, values } = value;
  return (
    isFilterKind(kind) &&
    isString(operator) &&
    Array.isArray(values) &&
    toFilterValue(kind, operator, values) !== null
  );
}

/**
 * Whether two filter values say the same thing: the same kind, operator and values, position by
 * position. Order counts for every kind. A text, number or date value is positional, a range's
 * start before its end, and an option list keeps the order the chip's summary shows it in, so a
 * reordered list is a change the host made. A host that parses its filters again, such as from the
 * URL, hands over equal copies, which this treats as no change.
 *
 * @param left - One filter value, or `undefined` for none.
 * @param right - The other.
 * @returns Whether they are equal.
 */
export function filterValuesEqual(left: FilterValue | undefined, right: FilterValue | undefined): boolean {
  if (left === undefined || right === undefined) {
    return left === right;
  }
  return (
    left.kind === right.kind &&
    left.operator === right.operator &&
    left.values.length === right.values.length &&
    left.values.every((value, index) => value === right.values[index])
  );
}

/**
 * Whether two filter states say the same thing, entry by entry, in order.
 *
 * @param left - One filter state.
 * @param right - The other.
 * @returns Whether they are equal.
 */
export function sameFilters(left: DataTableFilterState, right: DataTableFilterState): boolean {
  return (
    left.length === right.length &&
    left.every((entry, index) => {
      const other = right[index];
      return other !== undefined && other.id === entry.id && filterValuesEqual(entry.value, other.value);
    })
  );
}

// The reducers. Every UI write is one of these, applied through one `setColumnFilters` updater. They
// never reorder entries: a changed filter keeps its chip's place, and a new one goes last.

/**
 * A field's filter.
 *
 * @param state - The filter state.
 * @param id - The column id.
 * @returns The filter, or `undefined`.
 */
export function findFilter(state: DataTableFilterState, id: string): FilterValue | undefined {
  return state.find((entry) => entry.id === id)?.value;
}

/**
 * Puts `value` at `id` in its place, or last when new. A `null` value removes the entry.
 *
 * @param state - The filter state.
 * @param id - The column id.
 * @param value - The new value, or `null` to remove it.
 * @returns The next state.
 */
function upsertFilter(
  state: DataTableFilterState,
  id: string,
  value: FilterValue | null
): DataTableFilterEntry[] {
  if (value === null) {
    return state.filter((entry) => entry.id !== id);
  }
  const index = state.findIndex((entry) => entry.id === id);
  if (index === -1) {
    return [...state, { id, value }];
  }
  return state.map((entry, at) => (at === index ? { id, value } : entry));
}

/**
 * Removes a field's filter.
 *
 * @param state - The filter state.
 * @param id - The column id.
 * @returns The next state.
 */
export function removeFilter(state: DataTableFilterState, id: string): DataTableFilterEntry[] {
  return upsertFilter(state, id, null);
}

/**
 * The multi-value operator an open value list holds after a write, such as `includesAllOf` once an
 * untick left its filter at `includes`. Pass it to `toggleOption` and `setOptionValues` while that
 * list stays open, and drop it as the list closes. A write that starts from no filter or leaves none
 * ends it.
 *
 * @param before - The filter state before the write.
 * @param after - The filter state after it.
 * @param id - The column id of the list's field.
 * @param held - The operator held before the write, or `null` for none.
 * @returns The operator to hold, or `null` for none.
 */
export function heldAfterWrite(
  before: DataTableFilterState,
  after: DataTableFilterState,
  id: string,
  held: FilterOperator | null
): FilterOperator | null {
  const from = findFilter(before, id);
  const to = findFilter(after, id);
  if (from === undefined || to === undefined) {
    return null;
  }
  return targetOf(from.kind, from.operator) === "multiple" ? from.operator : held;
}

/**
 * Ticks or unticks one option. The first tick creates the filter from `start`. The operator then
 * follows the count among the operators the field allows, and unticking the last value removes
 * the filter. A second value takes `held` while the filter has its one-value form. A field that
 * allows no multi-value operator for the current one is single-select. A second tick replaces the
 * first, and an untick that leaves values no allowed operator holds, such as a multi-selection
 * applied before the field turned single-select, removes the filter.
 *
 * @param state - The filter state.
 * @param id - The column id.
 * @param field - The field's kind, `option` or `multiOption`, and its operators.
 * @param optionValue - The option to tick or untick.
 * @param start - The operator a new filter starts from, the field's first.
 * @param held - The operator the field's open list holds, from `heldAfterWrite`, or `null` for none.
 * @returns The next state.
 */
export function toggleOption(
  state: DataTableFilterState,
  id: string,
  field: OperatorPolicy & { readonly kind: "option" | "multiOption" },
  optionValue: string,
  start: FilterOperator,
  held: FilterOperator | null = null
): DataTableFilterEntry[] {
  const { kind } = field;
  const current = admittedPart(field, findFilter(state, id), held);
  const values = current?.values.filter(isString) ?? [];
  const adding = !values.includes(optionValue);
  const next = adding ? [...values, optionValue] : values.filter((value) => value !== optionValue);
  if (next.length === 0) {
    return removeFilter(state, id);
  }
  const base = current?.operator ?? start;
  const operator = operatorForCount(field, base, next.length);
  if (operator !== undefined) {
    return upsertAdmitted(state, id, field, toFilterValue(kind, operator, next));
  }
  if (!adding) {
    // No allowed operator holds what is left, as when a field turned single-select under an
    // applied multi-selection: an untick deselects, and the filter goes.
    return removeFilter(state, id);
  }
  const single = operatorForCount(field, base, 1);
  return single === undefined
    ? [...state]
    : upsertAdmitted(state, id, field, toFilterValue(kind, single, [optionValue]));
}

/**
 * Sets an option or multi-option filter's values in one write, as a list's Select all does. Values
 * the field does not offer and repeats drop out. The operator then follows the count from the
 * current one, or from `start` for a new filter, as a tick's does: `is` becomes `isAnyOf`, a
 * negated operator stays negated, and `includesAllOf` stays itself. Two or more values take `held`
 * while the filter has its one-value form. An empty list removes the filter, and a count no allowed
 * operator holds, such as two values on a single-select field, leaves the state as it was.
 *
 * @param state - The filter state.
 * @param id - The column id.
 * @param field - The field's kind, `option` or `multiOption`, its operators and its options.
 * @param values - The values the filter holds after the write.
 * @param start - The operator a new filter starts from, the field's first.
 * @param held - The operator the field's open list holds, from `heldAfterWrite`, or `null` for none.
 * @returns The next state.
 */
export function setOptionValues(
  state: DataTableFilterState,
  id: string,
  field: OperatorPolicy & { readonly kind: "option" | "multiOption" },
  values: readonly string[],
  start: FilterOperator,
  held: FilterOperator | null = null
): DataTableFilterEntry[] {
  const known = optionValues(field);
  const next = [...new Set(values)].filter((value) => known.has(value));
  if (next.length === 0) {
    return removeFilter(state, id);
  }
  const operator = optionOperatorFor(state, id, field, next.length, start, held);
  return operator === undefined
    ? [...state]
    : upsertAdmitted(state, id, field, toFilterValue(field.kind, operator, next));
}

/**
 * The operator `setOptionValues` writes for a count of values: the count's form of the current
 * operator, or of `start` for a new filter.
 */
function optionOperatorFor(
  state: DataTableFilterState,
  id: string,
  field: OperatorPolicy,
  count: number,
  start: FilterOperator,
  held: FilterOperator | null = null
): FilterOperator | undefined {
  const base = admittedPart(field, findFilter(state, id), held)?.operator ?? start;
  return operatorForCount(field, base, count);
}

/**
 * Whether `setOptionValues` can write the filter's admitted values plus `added` new ones, under
 * the field's current operator, or `start` for a new filter. Under `isNot` on a field that allows
 * `isAnyOf` but not `isNoneOf`, it cannot add a second value, though the same field can hold it
 * under `is`. A list's Select all asks this before it offers a press.
 *
 * @param state - The filter state.
 * @param id - The column id.
 * @param field - The field's kind, `option` or `multiOption`, its operators and its options.
 * @param added - How many values the write would add, none of them picked yet.
 * @param start - The operator a new filter starts from, the field's first.
 * @returns Whether some allowed operator holds that many values.
 */
export function canAddOptionValues(
  state: DataTableFilterState,
  id: string,
  field: OperatorPolicy & { readonly kind: "option" | "multiOption" },
  added: number,
  start: FilterOperator
): boolean {
  const count = (admittedPart(field, findFilter(state, id))?.values.length ?? 0) + added;
  return optionOperatorFor(state, id, field, count, start) !== undefined;
}

/**
 * Whether a field allows an operator that holds two or more values, so a list of its values can
 * pick many at once. A single-select option field and every boolean field allow none.
 *
 * @param field - The field.
 * @returns Whether it allows a multi-value operator.
 */
export function allowsManyValues(field: OperatorPolicy): boolean {
  return allowedOperators(field).some((operator) => targetOf(field.kind, operator) === "multiple");
}

/**
 * Picks `true` or `false` on a boolean field. On a toggle, a pick of `true` turns it off when it
 * is on, and otherwise writes `is` `true`, which also replaces a value the toggle no longer
 * admits. A toggle ignores `false`, since off means no filter. On any other boolean field, a pick
 * of the applied value removes the filter, and a pick of the other value replaces it in place,
 * keeping the operator.
 *
 * @param state - The filter state.
 * @param id - The column id.
 * @param field - The boolean field's operators and whether it is a toggle.
 * @param picked - The value picked.
 * @param start - The operator a new filter starts from, the field's first.
 * @returns The next state.
 */
export function toggleBoolean(
  state: DataTableFilterState,
  id: string,
  field: OperatorPolicy & { readonly kind: "boolean" },
  picked: boolean,
  start: FilterOperator
): DataTableFilterEntry[] {
  const current = findFilter(state, id);
  if (field.toggle === true) {
    if (!picked) {
      return [...state];
    }
    return isToggleOn(field, current)
      ? removeFilter(state, id)
      : upsertAdmitted(state, id, field, toFilterValue("boolean", "is", [true]));
  }
  const admitted = admittedPart(field, current);
  if (admitted?.values[0] === picked) {
    return removeFilter(state, id);
  }
  return upsertAdmitted(state, id, field, toFilterValue("boolean", admitted?.operator ?? start, [picked]));
}

/**
 * Sets a filter's operator and values. An empty list removes the filter, and an operator the
 * field does not allow or an invalid combination leaves the state as it was.
 *
 * @param state - The filter state.
 * @param id - The column id.
 * @param field - The field's kind and operators.
 * @param operator - The operator.
 * @param values - The values.
 * @returns The next state.
 */
export function setFilterValues(
  state: DataTableFilterState,
  id: string,
  field: OperatorPolicy,
  operator: FilterOperator,
  values: readonly Scalar[]
): DataTableFilterEntry[] {
  if (values.length === 0) {
    return removeFilter(state, id);
  }
  // An editor that continues an applied filter whose operator the config has since left out moves
  // to an allowed one. Any other operator the field leaves out writes nothing.
  const continued =
    findFilter(state, id)?.operator === operator && !allowedOperators(field).includes(operator);
  const write = continued ? reconcileOperator(field, operator, values) : { operator, values };
  return write === undefined
    ? [...state]
    : upsertAdmitted(state, id, field, toFilterValue(field.kind, write.operator, write.values));
}

/**
 * Converts values when the operator's target changes. A single value becomes `[v, upper]`, with
 * `upper` the known maximum when it is above `v`, else `[v, v]`. A range becomes its first value.
 * The same target keeps the values.
 *
 * @template T - The values' type.
 * @param kind - The field's kind.
 * @param from - The current operator.
 * @param to - The new operator.
 * @param values - The current values.
 * @param upper - The known maximum, for a range.
 * @returns The converted values.
 */
export function convertValues<T extends Scalar>(
  kind: FilterKind,
  from: FilterOperator,
  to: FilterOperator,
  values: readonly T[],
  upper?: T
): readonly T[] {
  const fromTarget = targetOf(kind, from);
  const toTarget = targetOf(kind, to);
  const first = values[0];
  if (fromTarget === toTarget || first === undefined) {
    return values;
  }
  if (toTarget === "range") {
    return [first, upper !== undefined && upper > first ? upper : first];
  }
  if (toTarget === "single") {
    return [first];
  }
  return values;
}

/**
 * Sets a filter's operator and converts its values to the new target.
 *
 * @param state - The filter state.
 * @param id - The column id.
 * @param field - The field's kind and operators.
 * @param operator - The new operator.
 * @param upper - The known maximum, for a change to a range.
 * @returns The next state, unchanged when the field has no filter or does not allow `operator`, and
 *   without the filter when none of its values is still an option.
 */
export function setFilterOperator(
  state: DataTableFilterState,
  id: string,
  field: OperatorPolicy,
  operator: FilterOperator,
  upper?: string | number
): DataTableFilterEntry[] {
  const current = admittedPart(field, findFilter(state, id));
  if (current === undefined || !allowedOperators(field).includes(operator)) {
    return [...state];
  }
  // Every value left the config, so no value remains to take the operator: the pick removes it.
  if (current.values.length === 0) {
    return removeFilter(state, id);
  }
  const values = convertValues(field.kind, current.applied, operator, current.values, upper);
  // An option filter that lost values to the config takes the picked operator's form for its count.
  const counted =
    field.kind === "option" || field.kind === "multiOption"
      ? (operatorForCount(field, operator, values.length) ?? operator)
      : operator;
  return upsertAdmitted(state, id, field, toFilterValue(field.kind, counted, values));
}

/** An applied filter's admitted operator, if any, its applied operator, and its admitted values. */
type AdmittedPart = {
  readonly operator: FilterOperator | undefined;
  readonly applied: FilterOperator;
  readonly values: readonly Scalar[];
};

/**
 * The part of an applied filter its field still admits, which an edit starts from: its option
 * values that are still options, and its operator when the field still allows it. A filter
 * applied before the config changed stays visible until the user edits it, and then the edit
 * drops what the config left out, all in that edit's one write.
 *
 * @param field - The field.
 * @param current - The applied filter, if any.
 * @param held - The operator the field's open list holds. While `current` has its one-value form
 *   and the field allows it, it stands in for the filter's own.
 * @returns Its admitted values and operator, or `undefined` without a filter of the field's kind.
 */
function admittedPart(
  field: OperatorPolicy,
  current: FilterValue | undefined,
  held: FilterOperator | null = null
): AdmittedPart | undefined {
  if (current?.kind !== field.kind) {
    return undefined;
  }
  const known = optionValues(field);
  const values =
    current.kind === "option" || current.kind === "multiOption"
      ? current.values.filter((value) => known.has(value))
      : current.values;
  const allowed = allowedOperators(field);
  const returns = held !== null && OPERATOR_SPECS[field.kind][held]?.singular === current.operator;
  const operator = returns && allowed.includes(held) ? held : current.operator;
  return {
    operator: allowed.includes(operator) ? operator : undefined,
    applied: current.operator,
    values,
  };
}

/**
 * An allowed operator for values written under one the field has left out: the first allowed
 * operator that takes that many values, else the field's first allowed operator with the values
 * converted to its form.
 *
 * @param field - The field.
 * @param operator - The operator the field has left out.
 * @param values - The values.
 * @returns The write, or `undefined` when the field allows nothing.
 */
function reconcileOperator(
  field: OperatorPolicy,
  operator: FilterOperator,
  values: readonly Scalar[]
): { readonly operator: FilterOperator; readonly values: readonly Scalar[] } | undefined {
  const allowed = allowedOperators(field);
  const fitting = allowed.find((candidate) =>
    countFits(OPERATOR_SPECS[field.kind][candidate]?.target ?? "single", values.length)
  );
  if (fitting !== undefined) {
    return { operator: fitting, values };
  }
  const [first] = allowed;
  return first === undefined
    ? undefined
    : { operator: first, values: convertValues(field.kind, operator, first, values) };
}
