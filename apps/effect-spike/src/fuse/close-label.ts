/** A locale Fuse ships strings for, as React Fuse's `LocaleProvider` takes it. */
export type FuseLocale = "nb-NO" | "sv-SE" | "en-US" | "fi-FI";

// Fuse's `overlay.close` row, copied from `packages/fuse/src/components/overlay/intl/`. No facade
// exports the overlay dictionaries, and React Fuse resolves them through a React hook.
const CLOSE = {
  "en-US": "Close",
  "fi-FI": "Sulje",
  "nb-NO": "Lukk",
  "sv-SE": "Stäng",
} satisfies Readonly<Record<FuseLocale, string>>;

/**
 * The accessible name of an overlay's close button in a locale.
 *
 * @param locale - The locale.
 * @returns The localized `close` string.
 */
export const closeLabel = (locale: FuseLocale): string => CLOSE[locale];
