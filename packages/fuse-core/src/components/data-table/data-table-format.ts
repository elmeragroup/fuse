/**
 * Locale formatting for the default cells. TanStack types every registered cell on every column
 * regardless of its value type, so `<cell.NumberCell />` compiles on a string column. A registered
 * cell therefore parses `getValue()` into a {@link CellValue} first, and a cell handed a value of
 * another kind renders its raw text instead of throwing.
 */
import { numberFormat } from "@elmeragroup/fuse-core/internal/intl-cache";
import { canonicalSpaces } from "@elmeragroup/fuse-core/intl/canonical-spaces";

import { formatDateTime } from "../../intl/date-time-join";
import type { SupportedLocale } from "../../intl/supported-locale";

/**
 * The `Intl.NumberFormatOptions` members a number cell documents. The API extractor skips the
 * TypeScript standard library, so Fuse redeclares each member with its own JSDoc to list it in the
 * API reference. Each type is `Intl`'s own. The four rounding members spell out their ES2023 union,
 * so a consumer whose `lib` predates ES2023 reads the same type instead of a missing member.
 * `localeMatcher`, `unit` and `unitDisplay` pass through undocumented: the supported locales need
 * no locale matching, and no cell has the unit style.
 */
type DocumentedNumberFormatOptions = {
  /**
   * The fewest digits after the decimal separator. In standard notation without other digit
   * options, defaults to `0` in a `DataTable.Number` cell and to the currency's minor-unit digits in
   * a `DataTable.Currency` cell, such as `2` for `"NOK"`. A value above the default maximum raises
   * the maximum to match. `notation` gives the defaults of the other notations.
   */
  minimumFractionDigits?: Intl.NumberFormatOptions["minimumFractionDigits"];
  /**
   * The most digits after the decimal separator. `Intl` rounds the rest away. In standard notation
   * without other digit options, defaults to `3` in a `DataTable.Number` cell and to the
   * currency's minor-unit digits in a `DataTable.Currency` cell.
   */
  maximumFractionDigits?: Intl.NumberFormatOptions["maximumFractionDigits"];
  /** The fewest digits before the decimal separator, padded with leading zeros. Defaults to `1`. */
  minimumIntegerDigits?: Intl.NumberFormatOptions["minimumIntegerDigits"];
  /**
   * The fewest significant digits, padded with trailing zeros, such as "1.50" for 1.5 with `3`.
   * Setting a significant-digit option makes the cell round by significant digits instead of
   * fraction digits, unless `roundingPriority` weighs the two.
   */
  minimumSignificantDigits?: Intl.NumberFormatOptions["minimumSignificantDigits"];
  /**
   * The most significant digits, such as "123,000" for 123,456 with `3` in `en-US`. Setting a
   * significant-digit option makes the cell round by significant digits instead of fraction
   * digits, unless `roundingPriority` weighs the two.
   */
  maximumSignificantDigits?: Intl.NumberFormatOptions["maximumSignificantDigits"];
  /**
   * Which rounding wins when the cell has both fraction and significant digits, set or defaulted.
   * `"morePrecision"` takes the finer rounding step and `"lessPrecision"` the coarser one: with two
   * fraction and two significant digits, 1.2345 renders as "1.23" or as "1.2". Defaults to
   * `"auto"`, where significant digits a cell sets win. In compact notation without digit options,
   * `"auto"` takes the finer step, as `"morePrecision"` does.
   */
  roundingPriority?: "auto" | "morePrecision" | "lessPrecision" | undefined;
  /**
   * The step the last shown digit rounds to, such as `5` for "$1.25" from 1.23 in a USD
   * `DataTable.Currency` cell, or for "¥125" from 123 in a JPY one. A step above `1` needs rounding
   * by fraction digits alone, with equal minimum and maximum fraction digits, set or defaulted.
   * Significant digits, compact notation without digit options, or a `roundingPriority` other than
   * `"auto"` make the cell throw. Defaults to `1`.
   */
  roundingIncrement?:
    | 1
    | 2
    | 5
    | 10
    | 20
    | 25
    | 50
    | 100
    | 200
    | 250
    | 500
    | 1000
    | 2000
    | 2500
    | 5000
    | undefined;
  /**
   * How the cell rounds the digits it drops. With `maximumFractionDigits: 0`, `"floor"` writes 1.7
   * as "1" and `"halfEven"` writes 2.5 as "2". Defaults to `"halfExpand"`, which rounds a half away
   * from zero.
   */
  roundingMode?:
    | "ceil"
    | "floor"
    | "expand"
    | "trunc"
    | "halfCeil"
    | "halfFloor"
    | "halfExpand"
    | "halfTrunc"
    | "halfEven"
    | undefined;
  /**
   * Whether a number whose shown value rounds to a whole number drops its fraction zeros. The shown
   * value comes before any compact suffix or exponent, so "1.20K" keeps its zeros. `"stripIfInteger"`
   * writes 5 and 4.999 as "$5" in a USD `DataTable.Currency` cell in `en-US`, and 5.5 still as
   * "$5.50". Defaults to `"auto"`.
   */
  trailingZeroDisplay?: "auto" | "stripIfInteger" | undefined;
  /**
   * How the cell writes the number. `"compact"` writes a magnitude word, such as "123k" for
   * 123,456 and "1,2 mill." for 1,234,567 in `nb-NO`. Without digit options it keeps every integer
   * digit of the compact number and rounds a smaller one to 2 significant digits, in both cells.
   * `"scientific"` and `"engineering"` write an exponent, such as "1.235E5", with 0 to 3 fraction
   * digits by default in both cells. Defaults to `"standard"`.
   */
  notation?: Intl.NumberFormatOptions["notation"];
  /**
   * The digits the cell writes, such as `"arab"` for "١٢٬٣٤٥٫٦" from 12,345.6 in `en-US`. Defaults
   * to the locale's digits, `"latn"` in every supported locale.
   */
  numberingSystem?: Intl.NumberFormatOptions["numberingSystem"];
  /**
   * Whether a compact number writes its magnitude as a short or a long word, such as "1,2 mill."
   * or "1,2 millioner" in `nb-NO`. A `DataTable.Currency` cell takes the long word only where the
   * locale's pattern has one, such as with `currencyDisplay: "name"`. Applies only with
   * `notation: "compact"`. Defaults to `"short"`.
   */
  compactDisplay?: Intl.NumberFormatOptions["compactDisplay"];
  /**
   * When the cell writes a sign, judged on the rounded number. `"exceptZero"` writes `+` before a
   * positive number and no sign on zero, which suits a change column. `"negative"` signs negative
   * numbers but not negative zero. Defaults to `"auto"`, which signs negative numbers, negative
   * zero included. The sign follows the locale's pattern; `currencySign` tells where an accounting
   * `DataTable.Currency` cell writes parentheses instead.
   */
  signDisplay?: Intl.NumberFormatOptions["signDisplay"];
  /**
   * The digit grouping rule. `"always"` or `true` writes a separator wherever one fits, `"min2"`
   * groups from five integer digits, such as "1234" and "12,345" in `en-US`, and `false` writes no separators. Defaults to `"auto"`, the locale's rule, and to `"min2"` with
   * `notation: "compact"`. The strings `"true"` and `"false"` also select the default.
   */
  useGrouping?: Intl.NumberFormatOptions["useGrouping"];
  /**
   * How a `DataTable.Currency` cell names the currency, such as `"code"` for "5,00 NOK" and
   * `"name"` for "5,00 norske kroner" in `nb-NO`. A `DataTable.Number` cell ignores it. Defaults to
   * `"symbol"`.
   */
  currencyDisplay?: Intl.NumberFormatOptions["currencyDisplay"];
  /**
   * How a `DataTable.Currency` cell writes a negative amount. `"accounting"` takes the locale's
   * accounting pattern, such as "($5.00)" in `en-US`. Whether a negative amount gets parentheses
   * depends on the pattern the locale picks for it: some locales keep the minus sign, and an
   * `en-US` compact cell writes -5 as "($5)" but -5,000 as "-$5K". A `DataTable.Number` cell ignores it. Defaults to
   * `"standard"`, a minus sign.
   */
  currencySign?: Intl.NumberFormatOptions["currencySign"];
};

/**
 * Number format options a number cell accepts. `style` and `currency` belong to the cell kind. A
 * member left out of `DocumentedNumberFormatOptions`, such as `localeMatcher`, still passes
 * through to `Intl.NumberFormat`.
 */
export type NumberFormatOptions = Omit<
  Intl.NumberFormatOptions,
  "style" | "currency" | keyof DocumentedNumberFormatOptions
> &
  DocumentedNumberFormatOptions;

/** The time zone a date cell formats in. */
type TimeZoneOption = {
  /**
   * The IANA time zone, such as `"Europe/Oslo"`. Defaults to the `LocaleProvider` zone, and to
   * the runtime's local time zone when the provider has none. A table that renders on the server
   * and hydrates in the browser needs one of the two, or the server and browser text can differ.
   */
  timeZone?: Intl.DateTimeFormatOptions["timeZone"];
};

/**
 * The date style a date or date-time cell writes when its options name none. React Fuse's cells
 * repeat it as a literal in their destructured defaults, which the API reference prints as written.
 */
export const DEFAULT_DATE_STYLE = "medium";

/**
 * The time style a date-time cell writes when its options name none. React Fuse's date-time cell
 * repeats it as a literal, as `DEFAULT_DATE_STYLE` says.
 */
export const DEFAULT_TIME_STYLE = "short";

/** The date style a date cell formats in. */
type DateStyleOption = {
  /**
   * How much of the date the cell writes, from `"short"` for "04.03.2026" to `"full"` for
   * "onsdag 4. mars 2026" in `nb-NO`.
   */
  dateStyle?: Intl.DateTimeFormatOptions["dateStyle"];
};

/** Date format options a date cell accepts. */
export type DateFormatOptions = DateStyleOption & TimeZoneOption;

/** Date-time format options a date-time cell accepts. */
export type DateTimeFormatOptions = DateStyleOption &
  TimeZoneOption & {
    /**
     * How much of the time the cell writes, from `"short"` for "14:05" in `nb-NO` to `"full"`,
     * which adds the seconds and a long time zone label.
     */
    timeStyle?: Intl.DateTimeFormatOptions["timeStyle"];
  };

/** A cell value, parsed from TanStack's untyped `getValue()` into the kinds the cells format. */
export type CellValue =
  | { readonly kind: "number"; readonly value: number }
  | { readonly kind: "date"; readonly value: Date }
  | { readonly kind: "text"; readonly value: string };

/**
 * Parses a cell's untyped value into the kind a cell formats. A boolean or a bigint reads as its
 * text, and a value with no text of its own, such as `null`, an object or a symbol, as empty text.
 *
 * @param value - The cell's value, as the table reads it from its row.
 * @returns The parsed value.
 */
// oxlint-disable-next-line anti-slop/no-unknown-parameters -- the parse boundary over a column's untyped value
export function cellValueOf(value: unknown): CellValue {
  if (value instanceof Date) {
    return { kind: "date", value };
  }
  // oxlint-disable-next-line anti-slop/no-runtime-typeof -- a cell's value is untyped per column; this is the parse at that boundary
  switch (typeof value) {
    case "number":
      return { kind: "number", value };
    case "string":
      return { kind: "text", value };
    case "boolean":
    case "bigint":
      return { kind: "text", value: String(value) };
    default:
      // null, undefined, objects, symbols and functions have no text of their own.
      return { kind: "text", value: "" };
  }
}

/**
 * The raw text of a parsed cell value.
 *
 * @param cell - The parsed value.
 * @returns A number or date as `String()` renders it, or the text itself.
 */
export function cellValueText(cell: CellValue): string {
  return cell.kind === "text" ? cell.value : String(cell.value);
}

/**
 * Formats a number for the locale.
 *
 * @param locale - The active supported locale.
 * @param value - The number.
 * @param options - Digits, grouping and notation.
 * @returns The formatted number, with every space written as U+00A0.
 */
export function formatNumberCell(
  locale: SupportedLocale,
  value: number,
  options: NumberFormatOptions
): string {
  return canonicalSpaces(numberFormat(locale, options).format(value));
}

/**
 * Formats an amount in a currency for the locale.
 *
 * @param locale - The active supported locale.
 * @param value - The amount.
 * @param currency - The ISO 4217 code, such as `"NOK"`.
 * @param options - Digits, grouping and currency display.
 * @returns The formatted amount, with every space written as U+00A0.
 */
export function formatCurrencyCell(
  locale: SupportedLocale,
  value: number,
  currency: string,
  options: NumberFormatOptions
): string {
  const currencyOptions: Intl.NumberFormatOptions = { ...options, style: "currency", currency };
  return canonicalSpaces(numberFormat(locale, currencyOptions).format(value));
}

/**
 * Formats a date, or a date and time, for the locale.
 *
 * @param locale - The active supported locale.
 * @param value - The date. An invalid date renders as `"Invalid Date"`, which `Intl` would throw on.
 * @param options - Date and time styles and the time zone.
 * @returns The formatted date, with every space written as U+00A0. A date and a time join through
 * `formatDateTime`, which writes CLDR 48's join, so Node and every browser engine write the same
 * text.
 */
export function formatDateCell(locale: SupportedLocale, value: Date, options: DateTimeFormatOptions): string {
  return Number.isNaN(value.getTime())
    ? String(value)
    : canonicalSpaces(formatDateTime(locale, options, value.getTime()));
}

/**
 * Formats a date cell's date in `DEFAULT_DATE_STYLE` unless `options` names another, in the
 * options' `timeZone`, else `timeZone`. A style passed as `undefined` keeps its default.
 *
 * @param locale - The active supported locale.
 * @param value - The date.
 * @param options - The date style and the time zone.
 * @param timeZone - The zone when the options name none, the `LocaleProvider`'s.
 * @returns The formatted date, as `formatDateCell` writes it.
 */
export function formatDateOnlyCell(
  locale: SupportedLocale,
  value: Date,
  options: DateFormatOptions,
  timeZone: string | undefined
): string {
  return formatDateCell(locale, value, {
    ...options,
    dateStyle: options.dateStyle ?? DEFAULT_DATE_STYLE,
    timeZone: options.timeZone ?? timeZone,
  });
}

/**
 * Formats a date-time cell's date and time in `DEFAULT_DATE_STYLE` and `DEFAULT_TIME_STYLE` unless
 * `options` names others, in the options' `timeZone`, else `timeZone`. A style passed as `undefined`
 * keeps its default.
 *
 * @param locale - The active supported locale.
 * @param value - The date.
 * @param options - The date and time styles and the time zone.
 * @param timeZone - The zone when the options name none, the `LocaleProvider`'s.
 * @returns The formatted date and time, as `formatDateCell` writes them.
 */
export function formatDateTimeCell(
  locale: SupportedLocale,
  value: Date,
  options: DateTimeFormatOptions,
  timeZone: string | undefined
): string {
  return formatDateCell(locale, value, {
    ...options,
    dateStyle: options.dateStyle ?? DEFAULT_DATE_STYLE,
    timeStyle: options.timeStyle ?? DEFAULT_TIME_STYLE,
    timeZone: options.timeZone ?? timeZone,
  });
}
