/**
 * A locale with built-in translations in Fuse.
 *
 * @public
 */
export type SupportedLocale = "nb-NO" | "sv-SE" | "en-US" | "fi-FI";

/**
 * `locales` as given, once it names every `SupportedLocale` and nothing else: a tuple that drops or
 * adds a locale fails to compile. The union stays a literal union, because API Extractor would
 * otherwise make every entry that names `SupportedLocale` export the tuple too.
 */
const everyLocale = <const T extends readonly SupportedLocale[]>(
  locales: T & ([Exclude<SupportedLocale, T[number]>] extends [never] ? unknown : never)
): T => locales;

/** Every supported locale, in the order `SupportedLocale` names them. */
export const SUPPORTED_LOCALES = everyLocale(["nb-NO", "sv-SE", "en-US", "fi-FI"]);
