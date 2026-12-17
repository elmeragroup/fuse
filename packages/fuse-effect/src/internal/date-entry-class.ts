import type * as View from "effect/ui/View";

import { datePlaceholders } from "@elmeragroup/fuse-core/components/date-field/date-placeholders";
import type { SupportedLocale } from "@elmeragroup/fuse-core/intl/supported-locale";
import { cn } from "@elmeragroup/fuse-core/styles/cn";
import { withinFocusRingControlClass } from "@elmeragroup/fuse-core/styles/utils";

import { withOwnStyle } from "./chart-style";
import { withDefaults } from "./styled";

/**
 * The classes of a text input inside a date box, where React Fuse draws its segments: it fills the
 * box's row, has no box of its own, takes the segments' 2px inset and tabular figures, and gives
 * its focus ring to the box, which rings while a `date-segment` focus-ring control inside it is
 * keyboard-focused. A placeholder shows in muted italic, as React Fuse draws an empty segment.
 */
export const dateEntryInputClass = cn(
  "min-w-0 flex-1 cursor-text self-stretch bg-transparent p-0.5 text-foreground tabular-nums",
  "placeholder:text-muted-foreground placeholder:italic",
  "disabled:cursor-not-allowed disabled:text-muted-foreground",
  withinFocusRingControlClass
);

/**
 * The input with `--date-width`, one tabular digit per character of the locale's date pattern.
 * A native input's `size` counts the font's average character, which can cut off the year.
 *
 * @param element - The input builder.
 * @param pattern - The kit's date pattern.
 * @returns The builder with the date's text width in `ch`.
 */
export const withDateWidth = <B extends View.PartTarget<"input">>(element: B, pattern: string) =>
  withOwnStyle(element, `--date-width:${String(pattern.length)}ch`);

/**
 * The room the format hint takes beyond the date's digits, `--hint-room`, set to 0.3ch while a
 * placeholder shows. The range end adds `var(--hint-room,0px)` to its width. The date input before
 * a time takes no room, so the time keeps its room. Letters run wider than tabular digits. The
 * widest hint takes 10.2ch in Times New Roman, Arial and Verdana, upright or italic, and fits 10ch in
 * the system sans-serif. In Trebuchet MS `mm/dd/yyyy` takes 11.1ch and its last letter clips, since
 * room for it would move a narrow range's end under its start. A filled input keeps its date's width.
 */
export const dateHintRoomClass = cn("placeholder-shown:[--hint-room:0.3ch]");

/**
 * The locale's date format hint, such as `mm/dd/yyyy` in en-US and `pp.kk.vvvv` in fi-FI. It keeps
 * the kit's pattern, its order and separators, and writes each unit in the letters React Fuse's
 * empty segments show.
 *
 * @param pattern - The kit's date pattern.
 * @param locale - The input's locale.
 * @returns The hint.
 */
const dateHint = (pattern: string, locale: SupportedLocale): string => {
  const letters = datePlaceholders(locale);
  return pattern.replace(/yyyy|mm|dd/g, (unit) =>
    unit === "yyyy" ? letters.year : unit === "mm" ? letters.month : letters.day
  );
};

/**
 * The input with the locale's date format hint as its `placeholder`, unless the consumer gives one.
 *
 * @param element - The input builder.
 * @param pattern - The kit's date pattern.
 * @param locale - The input's locale.
 * @returns The builder with the hint.
 */
export const withDateHint = <B extends View.PartTarget<"input">>(
  element: B,
  pattern: string,
  locale: SupportedLocale
) => withDefaults(element, { placeholder: dateHint(pattern, locale) });

/** The focus-ring marker the date box's ring selects, as React Fuse's segments carry it. */
export const DATE_ENTRY_RING = { "data-focus-ring-control": "date-segment" } as const;
