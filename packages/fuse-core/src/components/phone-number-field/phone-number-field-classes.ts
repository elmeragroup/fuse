import { cn } from "@elmeragroup/fuse-core/styles/cn";
import { fieldReads } from "@elmeragroup/fuse-core/styles/field-size";
import { selfFocusRingClass } from "@elmeragroup/fuse-core/styles/utils";

// The classes PhoneNumberField draws beside the shared input-group and combobox recipes, for both
// renderers.

/**
 * The country trigger. Its min height is 1.5rem, floored at the fixed 24px target for a host root
 * below 16px. It is a `<button>`, so the inline addon drops its block padding and the trigger fits
 * the field box at both sizes and densities. A preflight-free host gets no UA border or fill.
 *
 * @param editable - Whether the field takes picks: it then takes the hover and pressed faces.
 * @returns The trigger's classes.
 */
export const phoneCountryTriggerClass = (editable: boolean): string =>
  cn(
    selfFocusRingClass,
    "flex min-h-[max(1.5rem,24px)] shrink-0 items-center rounded-inner border-0 bg-transparent px-1 transition-[color,background-color,scale] duration-150",
    editable
      ? // oxlint-disable-next-line fuse/state-face, fuse/forced-state-arm -- the country trigger takes these faces only while the field is editable; the open popup shows the pressed state
        "cursor-pointer hover:bg-muted active:scale-[0.97] data-pressed:bg-muted"
      : "cursor-default"
  );

/** The flag and dial code of the trigger, or of the one country's plain context. */
export const phoneCountryFaceClass = cn("flex items-center gap-1");

/**
 * The dial code beside the flag, at the input's font size, touch floor included, so both runs of
 * digits have one size. Its leading is `normal` because a text input centers its text on the font's
 * normal metrics whatever its line-height; the dial code centers the same way.
 */
export const phoneDialCodeClass = cn(
  fieldReads.entryType(),
  "font-medium min-w-6 leading-[normal] tabular-nums"
);

/** The one country's plain context: a trailing gap puts the flag where the trigger's sits. */
export const phoneSingleCountryClass = cn("flex shrink-0 items-center pr-1");

/** The box around a decorative flag image. */
export const phoneFlagBoxClass = cn("inline-flex h-[15px] w-5 shrink-0 items-center");

/** A decorative flag image. */
export const phoneFlagImageClass = cn("block h-auto w-full");

/**
 * A picker row's dial code. It keeps its width, since the Combobox row lets a label element with no
 * `data-slot` shrink and wrap, and the number must stay whole.
 */
export const phoneRowDialCodeClass = cn("text-sm leading-tight shrink-0 tabular-nums");

/**
 * A picker row's country name, as React Fuse has always written it. `cn` would drop `truncate`
 * beside `text-ellipsis`, and with it the row's `overflow: hidden` and `white-space: nowrap`.
 */
// oxlint-disable-next-line elmera/no-raw-class-map -- `cn` merges `truncate` away beside `text-ellipsis`, so the string stays as React Fuse renders it
export const phoneRowNameClass = "text-sm leading-tight max-w-32 truncate text-ellipsis";

/** The number input, after the input group's control classes. */
export const phoneNumberInputClass = cn("shrink tabular-nums");
