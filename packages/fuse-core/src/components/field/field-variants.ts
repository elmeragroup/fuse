/**
 * Runtime-free Field recipes. The public entry does not export them, since there is no proven
 * recipe-borrowing use. `fieldVariants` holds the `root`, `title`, `label`, `description`, `error`,
 * `group` and `set` slots, and its `orientation` axis styles `root`. The Title and the Label share their
 * heading classes: `title` puts its centering before them, and `label` its composition arms.
 * `description` and `error` are the other text parts. `group` is a column of fields, the container a
 * responsive root reads. `set` stacks a `Field.Set`'s parts, closer
 * around a checkbox or radio group. `field.tsx` resolves the slots of the parts without an axis
 * once at module scope. `fieldLegendVariants` is Legend's own recipe, whose `variant` sets its text
 * size. The headings, the description and the error read the label type pair, as a label-variant
 * legend does.
 *
 * The headings, the description, the error and the legend each take `wrap-anywhere`, which is
 * `overflow-wrap: anywhere`. A line breaks inside a word only when that word does not fit on a line
 * by itself, and the text's min-content width drops to about one character. A parent that
 * sizes to its content can then shrink the field to its controls' own minimum width, so a compound
 * word or an email address no longer holds the field wider than the parent's room.
 * `overflow-wrap: break-word` breaks the same words but keeps the longest one in the min-content
 * width. The max-content width is unchanged, so a 300px label still sizes a field to 300px in a
 * 400px panel. A horizontal root sets `break-word` on a heading beside a control that shrinks, as
 * its orientation's comment says.
 */
import { cn } from "../../styles/cn";
import { fieldLabelCardShellClass } from "../../styles/inner-corner/field-label";
import { labelTypeClass } from "../../styles/label-type";
import { tv } from "../../styles/tv";
import { pressLayoutHoldClass } from "./press-layout-hold-class";

const headingClass = cn(
  labelTypeClass,
  "font-medium flex w-fit gap-2 wrap-anywhere group-data-disabled/field:opacity-50"
);

export const fieldVariants = tv({
  slots: {
    root: cn("group/field flex w-full data-invalid:text-error", pressLayoutHoldClass),
    title: ["items-center", headingClass],
    label: [
      fieldLabelCardShellClass,
      "group/field-label peer/field-label has-data-checked:border-primary/30",
      "has-[>[data-slot=field]]:w-full has-[>[data-slot=field]]:flex-col",
      "has-[>[data-slot=checkbox]]:cursor-pointer has-[>[data-slot=checkbox]]:items-center",
      headingClass,
    ],
    description: [
      labelTypeClass,
      "font-normal text-left text-pretty wrap-anywhere text-muted-foreground group-has-data-horizontal/field:text-balance last:mt-0 [&>a]:underline [&>a]:underline-offset-4 [&>a:hover]:text-primary [[data-variant=legend]+&]:-mt-1.5",
    ],
    error: [labelTypeClass, "font-normal wrap-anywhere text-error"],
    group:
      "group/field-group @container/field-group flex w-full flex-col gap-(--surface-gap-xl) *:data-[slot=checkbox-group]:gap-(--surface-gap-md) *:data-[slot=field-group]:gap-(--surface-gap-lg) *:data-[slot=radio-group]:gap-(--surface-gap-md)",
    // A fieldset of selection cards stacks its parts in one `minmax(0,1fr)` column instead of a
    // flex column. Its min-content width then leaves the cards out, so a parent that sizes to its
    // content can shrink it and the cards wrap. Its max-content width still counts them.
    set: [
      "flex flex-col gap-(--surface-gap-xl) has-[>[data-slot=checkbox-group]]:gap-(--surface-gap-md) has-[>[data-slot=radio-group]]:gap-(--surface-gap-md)",
      "has-[>:is([data-slot=checkbox-group],[data-slot=radio-group])_[data-selection-item]]:grid has-[>:is([data-slot=checkbox-group],[data-slot=radio-group])_[data-selection-item]]:grid-cols-[minmax(0,1fr)]",
    ],
  },
  variants: {
    // A vertical root is the labeled composites' stack, its label 4px from its control at both
    // densities, so a field built from parts looks like a `TextField`. A horizontal root sets a
    // control beside its label `--surface-gap-md` apart, which follows density. The responsive
    // root is the vertical one below the field group's md width and the horizontal one past it.
    orientation: {
      // A vertical root stretches its children to its width, except a Checkbox or Switch, which keep
      // their own size. Stretched in a root that sized to its content, they shrank to their border
      // or thumb. `:where()` keeps the selector at the specificity of one class.
      vertical: {
        root: "flex-col gap-1 [&>.sr-only]:w-auto [&>:where(:not([data-slot=checkbox],[data-slot=switch]))]:w-full",
      },
      // A horizontal heading beside a control that is not a Checkbox, Switch or Radio takes
      // `overflow-wrap: break-word` instead of `anywhere`, so its longest word stays in its
      // min-content width and a short label never splits beside an Input that has room to give.
      // The row never shrinks the heading below that word, so a word wider than the row overflows
      // it, in a fixed 216px row beside an Input as in a parent that sizes to its content. A
      // choice row keeps `anywhere`, since its control keeps its own size. That holds when the
      // choice control sits beside the heading and when a `Field.Label` holds it at any depth.
      horizontal: {
        root: "flex-row items-center gap-(--surface-gap-md) has-[>[data-slot=field-content]]:items-start *:data-field-heading:flex-auto not-has-[>:is([data-slot=checkbox],[data-slot=switch],[data-slot=radio-group-item]),>[data-field-heading]_:is([data-slot=checkbox],[data-slot=switch],[data-slot=radio-group-item])]:*:data-field-heading:wrap-break-word has-[>[data-slot=field-content]]:[&>[role=checkbox],[role=radio]]:mt-px",
      },
      // The md row resets the stretch through the stretch's own child selector, so it leaves a
      // Checkbox or Switch at its size, as the horizontal orientation does. Tailwind emits that
      // reset after the stretch, since it adds a variant to the same selector, and it wins at equal
      // specificity. A `*:` reset sorts before the stretch and loses.
      responsive: {
        root: "@md/field-group:flex-row @md/field-group:items-center @md/field-group:gap-(--surface-gap-md) @md/field-group:[&>:where(:not([data-slot=checkbox],[data-slot=switch]))]:w-auto @md/field-group:has-[>[data-slot=field-content]]:items-start @md/field-group:*:data-field-heading:flex-auto @md/field-group:not-has-[>:is([data-slot=checkbox],[data-slot=switch],[data-slot=radio-group-item]),>[data-field-heading]_:is([data-slot=checkbox],[data-slot=switch],[data-slot=radio-group-item])]:*:data-field-heading:wrap-break-word @md/field-group:has-[>[data-slot=field-content]]:[&>[role=checkbox],[role=radio]]:mt-px flex-col gap-1 [&>.sr-only]:w-auto [&>:where(:not([data-slot=checkbox],[data-slot=switch]))]:w-full",
      },
    },
  },
  defaultVariants: {
    orientation: "vertical",
  },
});

export const fieldLegendVariants = tv({
  base: "font-medium mb-3 text-balance wrap-anywhere",
  variants: {
    // `legend` titles a fieldset at a fixed 16/24px, and `label` reads the label type pair to match a
    // `Field.Label`.
    variant: {
      legend: "text-base",
      label: labelTypeClass,
    },
  },
  defaultVariants: {
    variant: "legend",
  },
});
