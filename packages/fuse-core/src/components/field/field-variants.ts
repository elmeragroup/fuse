/**
 * Runtime-free Field recipes. The public entry does not export them, since there is no proven
 * recipe-borrowing use. `fieldVariants` holds the `root`, `title`, `label`, `content`, `description`,
 * `error`, `group` and `set` slots, and its `orientation` axis styles `root`. The Title and the Label
 * share their heading classes: `title` puts its centering before them, and `label` its composition
 * arms. `content` is the column that holds a heading and its messages beside a control, which a
 * horizontal root aligns to its start. `description` and `error` are the other text parts. `group`
 * is a column of fields, the container a responsive root reads. `set` stacks a `Field.Set`'s parts, closer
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
      // A label that holds a Checkbox aligns its children to the start, and the Checkbox moves its
      // center onto the first line. The Checkbox and the text stay together when the label is
      // taller than its text, as in a grid row that a taller neighbor stretches. A child of another
      // height, such as an icon or a Badge, starts at the label's top with the text instead of
      // centering on it. A direct `.sr-only` child takes no line, so beside one the label keeps its
      // children centered. A visually hidden supplement belongs inside the visible text's own
      // element, as in `<span>Visible<span class="sr-only">…</span></span>`.
      "has-[>[data-slot=checkbox]]:cursor-pointer has-[>[data-slot=checkbox]]:items-center has-[>[data-slot=checkbox]]:not-has-[>.sr-only]:items-start not-has-[>.sr-only]:*:data-[slot=checkbox]:translate-y-[calc(var(--label-leading)/2-50%)]",
      headingClass,
    ],
    content: "group/field-content leading-snug flex flex-1 flex-col gap-1",
    description: [
      labelTypeClass,
      "font-normal text-left text-pretty wrap-anywhere text-muted-foreground group-has-data-horizontal/field:text-balance last:mt-0 [&>a]:underline [&>a]:underline-offset-4 [&>a:hover]:text-primary [[data-variant=legend]+&]:-mt-1.5",
    ],
    error: [labelTypeClass, "font-normal wrap-anywhere text-error"],
    group:
      "group/field-group @container/field-group flex w-full flex-col gap-(--surface-gap-xl) *:data-[slot=checkbox-group]:gap-(--surface-gap-md) *:data-[slot=field-group]:gap-(--surface-gap-lg) *:data-[slot=radio-group]:gap-(--surface-gap-md)",
    // A `<fieldset>` keeps the browser's `min-inline-size: min-content`, so without `min-w-0` one
    // unbreakable child would widen it past its container. A fieldset of selection cards stacks its
    // parts in one `minmax(0,1fr)` column instead of a flex column. Its min-content width then
    // leaves the cards out, so a parent that sizes to its content can shrink it and the cards wrap.
    // Its max-content width still counts them.
    set: [
      "flex min-w-0 flex-col gap-(--surface-gap-xl) has-[>[data-slot=checkbox-group]]:gap-(--surface-gap-md) has-[>[data-slot=radio-group]]:gap-(--surface-gap-md)",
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
      // A horizontal root sets the heading beside its control. In one row, a heading beside a
      // control that shrinks takes `overflow-wrap: break-word` instead of `anywhere`, so its longest
      // word stays in its min-content width and a short label never splits beside an Input that has
      // room to give. The row never shrinks the heading below that word, so a word wider than the
      // row overflows a `break-word` heading. A heading beside a Checkbox, Switch or Radio keeps
      // `anywhere`, since its control keeps its own size. That holds when the control sits beside
      // the heading and when a `Field.Label` holds it at any depth.
      //
      // A direct `Field.Error` or `Field.Description` takes a full line under the heading and the
      // control, which wrap onto separate lines when they do not fit side by side. The lines sit 4px
      // apart, as in a vertical root, and the heading keeps `anywhere`, since it can take a line of
      // its own. Beside such a message, the heading takes its text's width, and a control that
      // carries its recipe's `w-full`, an Input, InputGroup or Textarea, grows from a basis in place
      // of its 100% width, so the two share a line when they fit. An Input, or an InputGroup around
      // one, grows from its max-content width. A Textarea, or an InputGroup around one, grows from
      // a fixed 12rem. Its `field-sizing-content` width follows its text, so a basis read from that
      // width would move the field below its label while the user types. tailwind-merge drops
      // `w-full` for a width class without a breakpoint prefix, such as `w-10`, so a control sized
      // that way keeps its width and the heading grows, as in a row without a message. A
      // breakpoint class such as `sm:w-24`, an inline style, the app's own CSS or a `basis-*` class
      // leaves the control growing, and a `max-width` caps it. React renders a Textarea
      // through `Field.Control`, which writes `data-slot="field-control"` over the Textarea's
      // `textarea`, so the list also matches `textarea[data-slot=field-control]`. A heading beside a
      // Checkbox, Switch or Radio takes `basis-0`, which keeps it on its control's line once the row
      // wraps.
      //
      // A Checkbox, Switch or Radio and a heading beside it both align to the row's start, and the
      // control moves its center to half the label's line height, onto the first line, at either
      // density and either Switch size. A taller sibling, such as a Button, stays centered. An
      // empty or visually hidden heading has no line to align to, so the control stays centered.
      horizontal: {
        root: [
          "flex-row items-center gap-(--surface-gap-md) has-[>[data-slot=field-content]]:items-start *:data-field-heading:flex-auto not-has-[>[data-slot=field-error],>[data-slot=field-description],>:is([data-slot=checkbox],[data-slot=switch],[data-slot=radio-group-item]),>[data-field-heading]_:is([data-slot=checkbox],[data-slot=switch],[data-slot=radio-group-item])]:*:data-field-heading:wrap-break-word has-[>[data-slot=field-content]]:[&>[role=checkbox],[role=radio]]:mt-px",
          "has-[>:is([data-slot=field-error],[data-slot=field-description])]:flex-wrap has-[>:is([data-slot=field-error],[data-slot=field-description])]:gap-y-1 [&>:is([data-slot=field-error],[data-slot=field-description])]:basis-full",
          "has-[>:is([data-slot=field-error],[data-slot=field-description])]:has-[>:is([data-slot=input],[data-slot=input-group],[data-slot=textarea],textarea[data-slot=field-control]):where(.w-full)]:*:data-field-heading:flex-initial has-[>:is([data-slot=field-error],[data-slot=field-description])]:[&>:is([data-slot=input],[data-slot=input-group]:not(:has(>textarea))):where(.w-full)]:flex-[1_1_max-content] has-[>:is([data-slot=field-error],[data-slot=field-description])]:[&>:is([data-slot=textarea],textarea[data-slot=field-control],[data-slot=input-group]:has(>textarea)):where(.w-full)]:flex-[1_1_12rem]",
          "has-[>:is([data-slot=field-error],[data-slot=field-description])]:has-[>:is([data-slot=checkbox],[data-slot=switch],[data-slot=radio-group-item])]:*:data-field-heading:basis-0",
          "has-[>[data-field-heading]:not(:empty,.sr-only)]:[&>:is([data-slot=checkbox],[data-slot=switch],[data-slot=radio-group-item])]:translate-y-[calc(var(--label-leading)/2-50%)] has-[>[data-field-heading]:not(:empty,.sr-only)]:[&>:is([data-slot=checkbox],[data-slot=switch],[data-slot=radio-group-item])]:self-start has-[>:is([data-slot=checkbox],[data-slot=switch],[data-slot=radio-group-item])]:[&>[data-field-heading]:not(:empty,.sr-only)]:self-start",
        ],
      },
      // The md row resets the stretch through the stretch's own child selector, so it leaves a
      // Checkbox or Switch at its size, as the horizontal orientation does. Tailwind emits that
      // reset after the stretch, since it adds a variant to the same selector, and it wins at equal
      // specificity. A `*:` reset sorts before the stretch and loses. The md row leaves out the
      // horizontal sizing beside a message. Its reset gives an Input its own width and lets the
      // heading grow, as in a row without a message.
      responsive: {
        root: [
          "@md/field-group:flex-row @md/field-group:items-center @md/field-group:gap-(--surface-gap-md) @md/field-group:[&>:where(:not([data-slot=checkbox],[data-slot=switch]))]:w-auto @md/field-group:has-[>[data-slot=field-content]]:items-start @md/field-group:*:data-field-heading:flex-auto @md/field-group:not-has-[>[data-slot=field-error],>[data-slot=field-description],>:is([data-slot=checkbox],[data-slot=switch],[data-slot=radio-group-item]),>[data-field-heading]_:is([data-slot=checkbox],[data-slot=switch],[data-slot=radio-group-item])]:*:data-field-heading:wrap-break-word @md/field-group:has-[>[data-slot=field-content]]:[&>[role=checkbox],[role=radio]]:mt-px flex-col gap-1 [&>.sr-only]:w-auto [&>:where(:not([data-slot=checkbox],[data-slot=switch]))]:w-full",
          "@md/field-group:has-[>:is([data-slot=field-error],[data-slot=field-description])]:flex-wrap @md/field-group:has-[>:is([data-slot=field-error],[data-slot=field-description])]:gap-y-1 @md/field-group:[&>:is([data-slot=field-error],[data-slot=field-description])]:basis-full",
          "@md/field-group:has-[>:is([data-slot=field-error],[data-slot=field-description])]:has-[>:is([data-slot=checkbox],[data-slot=switch],[data-slot=radio-group-item])]:*:data-field-heading:basis-0",
          "@md/field-group:has-[>[data-field-heading]:not(:empty,.sr-only)]:[&>:is([data-slot=checkbox],[data-slot=switch],[data-slot=radio-group-item])]:self-start @md/field-group:has-[>[data-field-heading]:not(:empty,.sr-only)]:[&>:is([data-slot=checkbox],[data-slot=switch],[data-slot=radio-group-item])]:translate-y-[calc(var(--label-leading)/2-50%)] @md/field-group:has-[>:is([data-slot=checkbox],[data-slot=switch],[data-slot=radio-group-item])]:[&>[data-field-heading]:not(:empty,.sr-only)]:self-start",
        ],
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
