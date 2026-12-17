/** React Aria's per-language placeholders for the date segments, from Chrome's and Firefox's date input. */
type DatePlaceholders = { readonly year: string; readonly month: string; readonly day: string };

const ENGLISH_PLACEHOLDERS: DatePlaceholders = { year: "yyyy", month: "mm", day: "dd" };
const DATE_PLACEHOLDERS = new Map<string, DatePlaceholders>([
  ["en", ENGLISH_PLACEHOLDERS],
  ["nb", { year: "åååå", month: "mm", day: "dd" }],
  ["sv", { year: "åååå", month: "mm", day: "dd" }],
  ["fi", { year: "vvvv", month: "kk", day: "pp" }],
]);

/** Each locale's date placeholders, read once per locale rather than per segment. */
const placeholdersByLocale = new Map<string, DatePlaceholders>();

/**
 * The letters an empty year, month and day show in the locale's language, such as `vvvv`, `kk` and
 * `pp` in Finnish. A language without its own letters shows the English ones.
 *
 * @param locale - The locale.
 * @returns The placeholders.
 */
export function datePlaceholders(locale: string): DatePlaceholders {
  let placeholders = placeholdersByLocale.get(locale);
  if (placeholders === undefined) {
    placeholders = DATE_PLACEHOLDERS.get(new Intl.Locale(locale).language) ?? ENGLISH_PLACEHOLDERS;
    placeholdersByLocale.set(locale, placeholders);
  }
  return placeholders;
}
