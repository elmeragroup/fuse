/**
 * The chart error tiers. Composition errors depend only on props, config
 * and the tree, so they throw in every build. Data errors throw in development and, in production,
 * warn once per Root for each rule and subject, such as a column, and render the fallback the rule
 * names. Both classes stay private, as `CommandCompositionError` does, and each carries its rule.
 *
 * `slot-limit` is the one composition rule the data can trigger. Without a `period`, the rows'
 * range sets the time axis's span. It still throws in every build, because no fallback can draw
 * an axis of more slots than the limit, and building them freezes the tab.
 */
import { isThemeDevelopment } from "../../../theme/validate-theme";
import type { ChartConfig } from "../chart-types";
import type { ModelIssue } from "./cartesian-model";
import type { LiveDataRule, LivePropIssue } from "./live-window";
import type { ScatterDataRule, ScatterIssue } from "./scatter-model";
import type { SlotScale } from "./slot-scale";

/** The composition rules this layer reaches. */
export type ChartCompositionRule =
  | "part-outside-root"
  | "unknown-key"
  | "x-type-mismatch"
  | "time-axis-without-zone"
  | "invalid-window"
  | "baseline-required"
  | "bar-needs-band"
  | "step-curve-needs-cells"
  | "nested-bar-group"
  | "bar-not-in-group"
  | "mixed-sentiment-categorical"
  | "interval-not-nested"
  | "nested-panel"
  | "horizontal-panels"
  | "series-in-two-panels"
  | "stack-across-panels"
  | "scale-color-on-stack"
  | "series-not-in-panel"
  | "key-outside-panels"
  | "part-outside-panel"
  | "series-drawn-twice"
  | "invalid-gauge-domain"
  | "invalid-sweep"
  | "slot-limit"
  | "horizontal-linear-axis"
  | "bar-on-linear-axis";

/** The data rules, each with a production fallback. */
export type ChartDataRule =
  | "non-finite-value"
  | "non-finite-threshold"
  | "value-out-of-range"
  | "invalid-x"
  | "off-grid-x"
  | "duplicate-x"
  | "row-outside-period"
  | "quality-without-value"
  | "invalid-quality"
  | "mixed-sign-expand"
  | "table-column-format"
  | ScatterDataRule
  | "negative-polar-value"
  | "radar-series-cap"
  | "unknown-category"
  | LiveDataRule;

/**
 * The data rules whose messages `DATA_MESSAGES` holds: every rule but the scatter model's and the
 * live line chart's, which `SCATTER_DATA_MESSAGES` and `LIVE_DATA_MESSAGES` hold beside them.
 */
type DataMessageRule = Exclude<ChartDataRule, ScatterDataRule | LiveDataRule>;

/** The development hints, which warn in development only. */
export type ChartHintRule =
  | "reference-outside-domain"
  | "absent-column"
  | "bars-overlap"
  | "bar-variant-needs-html";

/**
 * A part throws it when the consumer composes chart parts in a way that cannot work. Its message
 * starts with the part and names the fix.
 */
export class ChartCompositionError extends Error {
  override readonly name = "ChartCompositionError";
  readonly _tag = "ChartCompositionError" as const;
  /** The part that threw, such as `Chart.Bar`. */
  readonly part: string;
  /** The composition rule the tree breaks. */
  readonly rule: ChartCompositionRule;

  /**
   * @param part - The part that threw, such as `Chart.Bar`.
   * @param rule - The composition rule the tree breaks.
   * @param message - What is wrong and how to fix it.
   */
  constructor(part: string, rule: ChartCompositionRule, message: string) {
    super(`${part} ${message}`);
    this.part = part;
    this.rule = rule;
  }
}

/** Root throws it in development when a data cell breaks a rule that production coerces. */
export class ChartDataError extends Error {
  override readonly name = "ChartDataError";
  readonly _tag = "ChartDataError" as const;
  /** The part that read the data, such as `Chart.Root`. */
  readonly part: string;
  /** The data rule the cell breaks. */
  readonly rule: ChartDataRule;

  /**
   * @param part - The part that read the data, such as `Chart.Root`.
   * @param rule - The data rule the cell breaks.
   * @param message - What is wrong, where, and how production renders it.
   */
  constructor(part: string, rule: ChartDataRule, message: string) {
    super(`${part} ${message}`);
    this.part = part;
    this.rule = rule;
  }
}

/** What each data rule says after the part, ending with the production fallback. */
export const DATA_MESSAGES = {
  "non-finite-value":
    "received a value cell that is not a finite number. Pass numbers, null or undefined. Production counts the reading as missing.",
  "non-finite-threshold":
    "received a threshold color whose threshold is not a finite number. Pass a number, such as the period's average. Production paints every value in the threshold's below role.",
  "value-out-of-range": "received a value above 1e15 in magnitude. Production counts the reading as missing.",
  "invalid-x":
    "received an x that is not a valid Date or epoch milliseconds on a time axis, or not a finite number within 1e15 in magnitude on a linear axis. Production drops the row.",
  "off-grid-x":
    "received a time-axis x that is not a slot start in the chart's zone. A day stored as UTC midnight is the common cause, so store each slot's start instant in the market's zone. Production moves the row to the slot that holds the instant.",
  "duplicate-x": "received two rows for one slot or category. Production keeps the first row in data order.",
  "row-outside-period": "received a row outside `period`. Production drops the row.",
  "quality-without-value":
    "received an estimated or corrected quality on a reading with no value. Production counts the reading as missing.",
  "invalid-quality":
    'received a quality that is not "measured", "estimated", "corrected" or "missing". Production draws the reading as estimated.',
  "mixed-sign-expand":
    'received a stacked slot with both signs under stackOffset="expand". Production divides the slot by the sum of its magnitudes and keeps the signs apart.',
  "table-column-format":
    "received a format that does not fit its cells, a time preset on numbers or a value format on Date cells. Production prints each cell through its type's default format.",
  "negative-polar-value":
    "received a value below 0. A slice is a share of a whole and a ring fills a share of its maximum, so neither has a negative reading. Show a credit as a text row beside the chart, or draw it in a Chart.Bar stack. Production draws the value as 0, and the Table and the texts keep its sign.",
  "radar-series-cap":
    "received more than 4 series. A radar chart compares at most 4 polygons, so pick the 4 that matter, or split the chart. Production draws the first 4 config keys.",
  "unknown-category":
    "received a row whose category has no config entry. Add the category to config. Production folds the row into the Other slice.",
} as const satisfies { readonly [R in DataMessageRule]: string };

/**
 * Checks that a part names a config key.
 *
 * @param part - The calling part's display name.
 * @param config - The Root's config.
 * @param key - The key the part names.
 * @throws {ChartCompositionError} `unknown-key`, listing the valid keys.
 */
export function assertKnownKey(part: string, config: ChartConfig, key: string): void {
  if (Object.hasOwn(config, key)) return;
  const keys = Object.keys(config)
    .map((name) => JSON.stringify(name))
    .join(", ");
  throw new ChartCompositionError(
    part,
    "unknown-key",
    `received dataKey ${JSON.stringify(key)}, which names no config key. Use one of ${keys}.`
  );
}

/**
 * Checks that a Bar draws on a band axis, the one x scale that gives each slot a width for a bar to
 * fill. A point axis gives its slots no width, and a linear axis places each row at a number.
 *
 * @param scale - Root's x scale.
 * @throws {ChartCompositionError} `bar-needs-band` under a point x scale, and `bar-on-linear-axis`
 *   under a linear one.
 */
export function assertBarAxis(scale: SlotScale): void {
  if (scale === "band") return;
  if (scale === "point") {
    throw new ChartCompositionError(
      "Chart.Bar",
      "bar-needs-band",
      'draws under xScale="point", where slots have no width. Use the default xScale="band".'
    );
  }
  throw new ChartCompositionError(
    "Chart.Bar",
    "bar-on-linear-axis",
    'requires a band, which xScale="linear" does not provide. Use xScale="band" with categories or time slots. For a numeric axis, draw a Chart.Line or a Chart.Area.'
  );
}

/** A data issue that names its own row and subject, as a live line chart's window reports a skipped row. */
export type RowSubjectIssue = {
  readonly rule: DataMessageRule;
  readonly row: number;
  /** The column the rule is about. */
  readonly subject: string;
};

/** A data issue whose message `DATA_MESSAGES` holds. */
type DataMessageIssue = ModelIssue | RowSubjectIssue;

/** Every data issue a Root reports: a cartesian model's, one that names its row, or a prop's. */
export type DataIssue = DataMessageIssue | ScatterIssue | LivePropIssue;

/**
 * What a data issue is about, so production warns once per rule and subject however many rows break
 * it: the column for a cell, the x axis for a row, the stack for a mixed-sign slot, and an issue's
 * own subject where it names one.
 *
 * @param issue - The issue.
 * @returns The subject.
 */
function dataSubject(issue: DataIssue): string {
  if ("subject" in issue) return issue.subject;
  if ("key" in issue) return issue.key;
  return issue.rule === "mixed-sign-expand" ? issue.stack : "x";
}

/**
 * One key for a rule and its subject, which no two pairs share, since a rule name holds no line
 * break.
 *
 * @param rule - The rule.
 * @param subject - What the issue is about, such as a column.
 * @returns The key.
 */
export function issueKey(rule: ChartDataRule | ChartHintRule, subject: string): string {
  return `${rule}\n${subject}`;
}

/** The data issues of one rule and subject: the first of them and how many there are. */
type IssueGroup<TIssue extends DataIssue> = {
  readonly rule: ChartDataRule;
  readonly subject: string;
  readonly first: TIssue;
  readonly count: number;
};

/**
 * Groups data issues by rule and subject, in the order the groups first appear, so production warns
 * once for each group with its count.
 *
 * @param issues - The model's issues, in data order.
 * @returns Each group's first issue and count.
 */
function issueGroups<TIssue extends DataIssue>(issues: readonly TIssue[]): IssueGroup<TIssue>[] {
  const groups = new Map<string, { -readonly [K in keyof IssueGroup<TIssue>]: IssueGroup<TIssue>[K] }>();
  for (const issue of issues) {
    const subject = dataSubject(issue);
    const key = issueKey(issue.rule, subject);
    const group = groups.get(key);
    if (group === undefined) groups.set(key, { rule: issue.rule, subject, first: issue, count: 1 });
    else group.count += 1;
  }
  return [...groups.values()];
}

/** One warning a Root gives in production: a data rule, what it is about and the full message. */
export type IssueRecord = {
  readonly rule: ChartDataRule;
  readonly subject: string;
  readonly message: string;
};

/**
 * Warns once per Root for each rule and subject, such as a column, a stack or a pair of Bars: a
 * data rule's production fallback, or a development hint.
 */
export type WarnOnce = (rule: ChartDataRule | ChartHintRule, subject: string, message: string) => void;

/**
 * The production warnings a part gives for its data issues, one per rule and subject, in the order
 * the groups first appear. Each message starts with the part and counts the group's issues when
 * there are more than one.
 *
 * @param owner - The part that read the data, such as `Chart.Root`.
 * @param issues - The issues, in data order.
 * @param describe - What an issue says after the part, given the first issue of its group and the
 *   group's count.
 * @returns The records, which the part warns through `useIssueWarnings`.
 * @throws {ChartDataError} In development, for the first issue, since a data error throws there.
 */
export function issueRecords<TIssue extends DataIssue>(
  owner: string,
  issues: readonly TIssue[],
  describe: (issue: TIssue, count?: number) => string
): IssueRecord[] {
  const [first] = issues;
  if (first !== undefined && isThemeDevelopment()) {
    throw new ChartDataError(owner, first.rule, describe(first));
  }
  return issueGroups(issues).map(({ rule, subject, first: issue, count }) => ({
    rule,
    subject,
    message: `${owner} ${describe(issue, count)}`,
  }));
}

/**
 * What a data issue says after the part: the rule's message, then where it first broke, and how
 * many times when more than once.
 *
 * @param message - The rule's message, from `DATA_MESSAGES` or a family's own table.
 * @param issue - The first issue of its rule and subject.
 * @param rowAt - The row each slot reads, which names a cell issue's row.
 * @param count - How many issues share the rule and subject.
 * @returns The text.
 */
export function issueMessage(
  message: string,
  issue: DataIssue,
  rowAt: readonly (number | undefined)[],
  count = 1
): string {
  const more = count > 1 ? `, the first of ${String(count)}` : "";
  if ("kind" in issue) return `${message} Prop ${JSON.stringify(issue.subject)}${more}.`;
  const row = "row" in issue ? issue.row : "key" in issue ? rowAt[issue.slot] : undefined;
  const where =
    row !== undefined ? `Row ${String(row)}` : "slot" in issue ? `Slot ${String(issue.slot)}` : "";
  const named = "subject" in issue ? issue.subject : "key" in issue ? issue.key : undefined;
  const key = named === undefined ? "" : ` of ${JSON.stringify(named)}`;
  return `${message} ${where}${key}${more}.`;
}

/**
 * What a data issue says after the part, through its rule's message in `DATA_MESSAGES`.
 *
 * @param issue - The first issue of its rule and subject.
 * @param rowAt - The row each slot reads, which names a cell issue's row.
 * @param count - How many issues share the rule and subject.
 * @returns The text.
 */
export function dataMessage(
  issue: DataMessageIssue,
  rowAt: readonly (number | undefined)[],
  count = 1
): string {
  return issueMessage(DATA_MESSAGES[issue.rule], issue, rowAt, count);
}

/**
 * Whether the build is a development build, where data errors throw and hints warn. It shares the
 * theme validator's one `NODE_ENV` read, which bundlers replace at build time.
 */
export { isThemeDevelopment as isChartDevelopment } from "../../../theme/validate-theme";
