"use client";

import type { ComponentProps, ReactElement, ReactNode } from "react";
import { useId } from "react";

import { Checkbox as CheckboxPrimitive } from "@base-ui/react/checkbox";
import { CheckboxGroup as CheckboxGroupPrimitive } from "@base-ui/react/checkbox-group";

import { cn } from "@elmeragroup/fuse-core/styles/cn";
import { mergeClassName } from "@elmeragroup/fuse-core/styles/merge-class-name";

import { useCheckedResetSync } from "../../hooks/use-checked-reset-sync";
import { Check } from "../../icons/generated/check";
import { Minus } from "../../icons/generated/minus";
import { definedProps } from "../../internal/defined-props";
import { isTextNode } from "../../internal/is-text-node";
import type { SkeletonPart } from "../../theme/tokens/skeleton-roles";
import { FieldFrame } from "../field/field-frame";
import type { RequiredMessageProps } from "../field/required-message-props";
import { SelectionGroupLayout, SelectionItemGroup } from "../selection-item/selection-item";
import { selectionGroupOrientationVariants } from "../selection-item/selection-item-variants";
import { checkboxVariants } from "./checkbox-variants";

const slots = checkboxVariants();

type CheckboxPrimitiveProps = ComponentProps<typeof CheckboxPrimitive.Root>;

/** Props for `Checkbox`, Base UI's checkbox props. */
type CheckboxProps = Omit<CheckboxPrimitiveProps, "required"> & {
  /**
   * Whether the user must check the box before the form submits. Inside a `Form` with its
   * default settings, a required checkbox outside a `Field.Root` lets the submit through
   * unchecked. Inside a `Field.Root` it blocks the submit, and it shows a message only with a
   * `Field.Error` beside it. Label it as
   * `/components/checkbox#usage` does. With a `LocaleProvider`, the message is Fuse's for an
   * unchecked box in its locale, "Check this box to continue." in `en-US` and "Kryss av i denne
   * boksen for å fortsette." in `nb-NO`. To word it, pass `requiredMessage` to
   * the `Field.Root`.
   */
  required?: CheckboxPrimitiveProps["required"];
};

/**
 * A 16px checkbox with no label, built on Base UI's checkbox, which owns the checked state. It
 * shows a `Minus` while indeterminate and a `Check` otherwise. Label it with `Field.Root` and
 * `Field.Label`, or use `CheckboxItem`. A disabled checkbox dims to 50% inside or outside a
 * field. The box rounds with `rounded-md`, capped at 4px in every theme. A native form reset,
 * including React's reset after a form action, keeps the shown state and the submitted value in
 * step. An uncontrolled checkbox does not return to `defaultChecked`.
 */
export function Checkbox({ className, inputRef, required = false, ...props }: CheckboxProps): ReactElement {
  const syncedInputRef = useCheckedResetSync(inputRef);
  return (
    <CheckboxPrimitive.Root
      inputRef={syncedInputRef}
      data-slot="checkbox"
      className={mergeClassName(className, slots.root())}
      required={required}
      {...definedProps(props)}
      data-skeleton-part={"checkbox" satisfies SkeletonPart}>
      <CheckboxPrimitive.Indicator
        data-slot="checkbox-indicator"
        className={slots.indicator()}
        render={(indicatorProps, state) => (
          <span {...indicatorProps}>{state.indeterminate ? <Minus /> : <Check />}</span>
        )}
      />
    </CheckboxPrimitive.Root>
  );
}

export type CheckboxGroupProps = RequiredMessageProps & {
  /** The group's visible name, rendered as `Field.Legend variant="label"`. Leave it out to drop the legend row. */
  label?: string;
  /**
   * Whether the legend is visually hidden. It stays the group's accessible name. Use it for a group
   * under a heading that already names it. The description, or the first option without one,
   * moves up into the legend's place.
   */
  isLabelHidden?: boolean;
  /** Supporting text above the options, rendered as `Field.Description`. */
  description?: string;
  /**
   * The error text, rendered as `Field.Error` when truthy. While it is falsy, the field shows
   * its own validation error instead, such as a native constraint message.
   */
  errorMessage?: ReactNode;
  /**
   * How the options line up. `vertical` stacks them `--surface-gap-sm` apart, and joins
   * `CheckboxItem` rows into one card with a line between rows. `horizontal` wraps them in a row
   * `--surface-gap-lg` apart, and each `CheckboxItem` row is a card of its own. The cards share the
   * line in equal widths. A `basis-*` class on a row sets the width below which it wraps.
   */
  orientation?: "vertical" | "horizontal";
  /**
   * Controlled selected values. The group decides which members with a `value` are checked, so
   * their own `checked` and `defaultChecked` have no effect.
   */
  value?: string[];
  /**
   * Uncontrolled initial selected values. Start a member checked by listing its `value` here, not
   * with its `defaultChecked`, which the group ignores.
   */
  defaultValue?: string[];
  /** Called with the selected values as a `string[]` when the selection changes. */
  onChange?: (value: string[]) => void;
  /**
   * Every member value, for a group with a `parent` checkbox. The parent is checked when all of
   * them are selected, indeterminate when some are, and unchecked when none are. Checking it
   * selects them all.
   */
  allValues?: string[];
  /** Whether every option is disabled. */
  isDisabled?: boolean;
  /** Whether the field is invalid, so the options show the invalid face. */
  isInvalid?: boolean;
  /**
   * The form field name every checked option submits its `value` under. On submit, Base UI checks
   * the group's validity only when it has a `name`, so `requiredMessage` shows on submit only with
   * one. On change or blur, a member's own validation can show it without a `name`. Mark at least
   * one member `required` too, because only a required member reports a missing value.
   */
  name?: string;
  /** The `id` of the element that holds the options. */
  id?: string;
  /** Extra classes for the element that holds the options. */
  className?: string;
  /**
   * The options. Write each `Checkbox` in a `Field.Item` with a `Field.Label` around it and its
   * text, or use `CheckboxItem` rows.
   */
  children?: ReactNode;
};

/**
 * A labeled group of checkboxes, built on Field and Base UI's checkbox group. A native form
 * reset, including React's reset after a form action, keeps the selection of Fuse members and
 * the submitted values in step. An uncontrolled group does not return to `defaultValue`.
 */
export function CheckboxGroup({
  label,
  isLabelHidden = false,
  description,
  errorMessage,
  requiredMessage,
  orientation = "vertical",
  value,
  defaultValue,
  onChange,
  allValues,
  isDisabled,
  isInvalid,
  name,
  id,
  className,
  children,
}: CheckboxGroupProps): ReactElement {
  // Base UI's CheckboxGroup takes `aria-labelledby` only from a `Field.Label`, so under a legend the
  // options group, which carries the error as its description, has no name. Base UI's RadioGroup
  // falls back to the fieldset legend. Until CheckboxGroup does too (#504), point it at the legend.
  const legendId = useId();
  const labelledBy = label ? legendId : undefined;
  return (
    <FieldFrame
      heading="legend"
      label={label}
      legendId={legendId}
      isLabelHidden={isLabelHidden}
      description={description}
      errorMessage={errorMessage}
      requiredMessage={requiredMessage}
      name={name}
      invalid={isInvalid}
      disabled={isDisabled}>
      <CheckboxGroupPrimitive
        data-slot="checkbox-group"
        // The layout axis, as Card writes it: a vertical stack of selection shells is connected.
        data-direction={orientation}
        {...definedProps({
          "aria-labelledby": labelledBy,
          id,
          value,
          defaultValue,
          onValueChange: onChange,
          allValues,
          disabled: isDisabled,
        })}
        className={cn(selectionGroupOrientationVariants({ orientation }).group(), className)}>
        <SelectionGroupLayout orientation={orientation}>{children}</SelectionGroupLayout>
      </CheckboxGroupPrimitive>
    </FieldFrame>
  );
}

/**
 * A `CheckboxGroup` for `CheckboxItem` rows, which it puts in a `role="list"`. A vertical
 * group joins the rows into one card. A horizontal group wraps them, `--surface-gap-lg`
 * apart, each a card of its own.
 */
export function CheckboxItemGroup({ orientation = "vertical", ...props }: CheckboxGroupProps): ReactElement {
  // The default is spelled here because the docs API extractor reads a part's
  // documented defaults out of its own destructuring.
  return (
    <CheckboxGroup {...props} orientation={orientation}>
      <SelectionItemGroup orientation={orientation}>{props.children}</SelectionItemGroup>
    </CheckboxGroup>
  );
}

export type CheckboxDescriptionProps = {
  /**
   * The labeled checkbox the note sits beside, usually a `Field.Root` holding a `Checkbox`. It
   * sizes the row's first column, so a percentage width on it resolves against that column, not
   * the row.
   */
  children?: ReactNode;
  /**
   * The note after the checkbox. A string renders as a muted `<small>`, and any other node
   * renders as given. Screen readers do not read it as the checkbox's description. Use
   * `Field.Description` when they should.
   */
  describedBy?: ReactNode;
};

// React renders nothing for these, and `0` renders as text.
function isAbsentNote(node: ReactNode): boolean {
  return node === undefined || node === null || node === false || node === true || node === "";
}

/** A row with a checkbox and a note after it. The note is not the checkbox's accessible description. */
export function CheckboxDescription({ children, describedBy }: CheckboxDescriptionProps): ReactElement {
  // Only a string `describedBy` becomes the muted `<small>` note. `false`, `true` and `""` render
  // nothing, so a conditional note that is off leaves the row one column with no gap, as `null`
  // does. The children sit in one grid item, a row with the horizontal field's gap, so a checkbox
  // and a sibling label stay side by side in the first column. That column takes the children's
  // content width up to the row's width less 5rem and the gap, so a long label wraps at its spaces
  // and leaves the note about 5rem. A field whose own classes set a wider width keeps it, and the
  // note wraps in what is left. The note's `::before` is an empty 5rem block, so a row in a parent
  // that sizes to its content counts 5rem for a shorter note and the cap leaves the label whole.
  // The block and the note take `max-w-full`, which only applies once the row has a width, so a
  // narrow note column squeezes them instead of the row overflowing. The note breaks anywhere, so an
  // email address in it cannot take the label's room. A node note sits in one grid item, so a
  // fragment's parts stay together in the second column. That item takes the string note's text
  // size, so its line box, and with it an inline link, sits level with the label.
  // `justify-items-start` keeps a note at its own width, or 5rem when that is wider.
  const note = isAbsentNote(describedBy) ? null : isTextNode(describedBy) ? (
    <small className="text-sm max-w-full wrap-anywhere text-muted-foreground before:block before:w-[5rem] before:max-w-full before:content-['']">
      {describedBy}
    </small>
  ) : (
    <div className="text-sm max-w-full wrap-anywhere before:block before:w-[5rem] before:max-w-full before:content-['']">
      {describedBy}
    </div>
  );
  return (
    <div
      className={cn(
        "grid items-start justify-items-start",
        note === null
          ? "grid-cols-1"
          : "grid-cols-[fit-content(calc(100%_-_5rem_-_var(--spacing)*2))_minmax(0,1fr)] gap-2"
      )}>
      <div className="flex items-start gap-(--surface-gap-md)">{children}</div>
      {note}
    </div>
  );
}

Checkbox.displayName = "Checkbox";
CheckboxGroup.displayName = "CheckboxGroup";
CheckboxItemGroup.displayName = "CheckboxItemGroup";
CheckboxDescription.displayName = "CheckboxDescription";
