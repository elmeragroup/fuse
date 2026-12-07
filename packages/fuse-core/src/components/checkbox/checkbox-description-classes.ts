import { cn } from "@elmeragroup/fuse-core/styles/cn";

// The classes of CheckboxDescription, which both renderers draw. The children sit in one grid
// item, a row with the horizontal field's gap, so a checkbox and a sibling label stay side by side
// in the first column. That column takes the children's content width up to the row's width less
// 5rem and the gap, so a long label wraps at its spaces and leaves the note about 5rem. A field
// whose own classes set a wider width keeps it, and the note wraps in what is left. The note's
// `::before` is an empty 5rem block, so a row in a parent that sizes to its content counts 5rem for
// a shorter note and the cap leaves the label whole. The block and the note take `max-w-full`,
// which only applies once the row has a width, so a narrow note column squeezes them instead of the
// row overflowing. The note breaks anywhere, so an email address in it cannot take the label's
// room. A node note sits in one grid item, so a fragment's parts stay together in the second
// column. That item takes the string note's text size, so its line box, and with it an inline
// link, sits level with the label. `justify-items-start` keeps a note at its own width, or 5rem
// when that is wider.

/** The row's grid. */
export const checkboxDescriptionRowClass = cn("grid items-start justify-items-start");

/** The row's columns: one with no note, two with one. */
export const checkboxDescriptionColumnsClass = {
  alone: cn("grid-cols-1"),
  noted: cn("grid-cols-[fit-content(calc(100%_-_5rem_-_var(--spacing)*2))_minmax(0,1fr)] gap-2"),
} as const;

/** The cell around the labeled checkbox. */
export const checkboxDescriptionFieldClass = cn("flex items-start gap-(--surface-gap-md)");

/** A string note, drawn as a muted `<small>`. */
export const checkboxDescriptionTextNoteClass = cn(
  "text-sm max-w-full wrap-anywhere text-muted-foreground before:block before:w-[5rem] before:max-w-full before:content-['']"
);

/** Any other note, drawn as given inside a `<div>`. */
export const checkboxDescriptionNodeNoteClass = cn(
  "text-sm max-w-full wrap-anywhere before:block before:w-[5rem] before:max-w-full before:content-['']"
);
