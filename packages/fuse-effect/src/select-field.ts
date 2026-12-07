/**
 * Fuse's SelectField for Effect UI: a labeled select, drawn on Fuse's FieldFrame around Fuse's
 * Select, as React Fuse's `SelectField` draws its `FieldFrame` around the `Select` parts.
 *
 * **Compatibility with React Fuse**
 *
 * - Kit shape: no kit module. It is Fuse's Select, on the kit's `makeSelect`, inside Fuse's
 *   FieldFrame, on the kit's `Field`, built as the kit builds its own: a Schema factory,
 *   `makeSelectField({ value })`, mirrors `makeSelect`, and `SelectField` is
 *   `makeSelectField({ value: Schema.String })`. The consumer owns `open` and `value` and stores
 *   what `RequestedOpen`, `RequestedClose` and `Picked` ask for, as with the Select. It returns the
 *   frame's Fuse Field, with the select inside it.
 * - Parts: the field draws the label row, the trigger with the selected label or the placeholder and
 *   the caret, the popup, then the error and the description, in React Fuse's order. The trigger is
 *   the consumer's `trigger` builder, `h.button` when left out, so the attributes and classes React
 *   Fuse forwards to `Select.Trigger` go on that builder. It fills the field's width, at `size`.
 *   `view` gets the Select's parts and draws the options inside the popup; left out, it draws one
 *   `itemRow` per item.
 * - Label: the select's own `label` part is the heading, drawn with `Field.Label`'s classes and
 *   `field-label` slot, as the FieldFrame's `own` heading records, and marked `data-invalid` and
 *   `data-disabled` with the field, as Base UI's Field marks its label. It names the trigger, and a
 *   press on it focuses the trigger. Without `label`, name the trigger with an `aria-label` on the
 *   `trigger` builder.
 * - Field: the trigger is the field's `member`, and the field's root tracks focus within, so focus
 *   moving into the popup keeps the field focused. The description and the shown error describe
 *   the trigger, and `invalid` marks it `aria-invalid` and `data-invalid` and shows `errorMessage`.
 *   A required field that is invalid and empty shows `requiredMessage`, else the locale's message
 *   for a missing choice, "Choose an option." in `en-US`. A disabled `FieldSet` around the field
 *   disables the select.
 * - Forms: with `name` or `required`, the kit's hidden input submits the selection under `name`,
 *   with the form `form` names. A disabled field submits nothing, and a read-only one opens to show
 *   its options, changes nothing, and still submits.
 * - Focus, the top layer and dismissal: the Select's.
 * - Siblings: give two select fields in one view their own `key`, as two kit Fields need.
 *
 * **Decided differences from React Fuse**
 *
 * - No `defaultValue`, `onValueChange` or uncontrolled field: the consumer's model owns the value,
 *   as with the Select, and `Picked` stands for `onValueChange`. `items` lists every option with its
 *   label, as the Select records, so `itemToStringLabel`, `itemToStringValue` and
 *   `isItemEqualToValue` have no counterpart.
 * - No `multiple`, as React Fuse's SelectField takes one value; compose the Select in a Field for
 *   more.
 * - No `ref` and no props spread onto the trigger: the consumer's `trigger` builder carries them, and
 *   React Fuse's `triggerClassName` is that builder's class.
 * - A `Form` error under `name` does not show: the kit's Field reads no `Form` errors by name, as
 *   Fuse's FieldFrame records. Pass `errorMessage` with `invalid`.
 * - A required field shows its message once the consumer passes `invalid`. React Fuse's Form
 *   validates on submit and focuses the trigger; the consumer's `Validation` rule decides here.
 * - `errorMessage` shows only while `invalid` is set, as Fuse's FieldFrame records.
 * - The label is the kit's `<div>`, which names the trigger through its `aria-labelledby`, where
 *   React Fuse's is a `<label for>` the trigger. The kit's Select documents its label part for a
 *   field; a press on either focuses the trigger.
 * - The closed popup and its options stay in the page, inside the kit's hidden top-layer
 *   positioner, as with the Select. Base UI mounts them when the popup opens.
 * - The trigger's `aria-describedby` lists the description ahead of the error, as the kit's Field
 *   lists them; React Fuse's lists the error first, in the order they are drawn.
 * - `labelHidden`, `pending` and `success` are the frame's, which React Fuse's SelectField does
 *   not pass on. They draw as they do on Fuse's other labeled composites.
 */
import * as Schema from "effect/Schema";
import type * as Html from "effect/ui/html/Html";
import type { SelectProps as KitSelectProps } from "effect/ui/kit";
import type * as View from "effect/ui/View";

import { cn } from "@elmeragroup/fuse-core/styles/cn";

import { FieldFrame } from "./internal/field-frame";
import type { FieldFrameOptions } from "./internal/field-frame";
import type { TagBuilder } from "./internal/styled";
import { makeSelect } from "./select";
import type { SelectOptions, SelectParts, SelectSize } from "./select";

/**
 * Options for a Fuse select field: the Select's, without `multiple`, the labeled frame's, and the
 * trigger's.
 *
 * @template V - The values the select holds.
 * @template Msg - The message the field's view sends.
 * @template RV - What the view requires.
 * @template RF - What the fallback requires.
 */
export type SelectFieldOptions<V extends string, Msg, RV, RF> = Omit<
  SelectOptions<V, Msg, RV, RF>,
  "props" | "view"
> &
  FieldFrameOptions<Msg> & {
    /**
     * The Select's props. The field takes one value, so `multiple` is left out and `value` holds one
     * value or none.
     */
    readonly props: Omit<KitSelectProps<V>, "multiple" | "value"> & {
      /** The selected value. `null`, `undefined` and `""` select nothing, as the kit reads them. */
      readonly value?: V | null | undefined;
      readonly multiple?: undefined;
    };
    /**
     * Whether the field is invalid: the trigger is marked `aria-invalid` and takes the invalid look,
     * and the error shows.
     */
    readonly invalid?: boolean | undefined;
    /** The trigger's control size, written as its `data-size`. `default` when left out. */
    readonly size?: SelectSize | undefined;
    /** Extra classes, merged onto the field's root. */
    readonly className?: string | undefined;
    /**
     * The consumer's `h.button`, drawn as the trigger, with any attribute or class React Fuse
     * forwards to `Select.Trigger`, such as an `aria-label` when there is no `label`. Its class
     * merges after the class that fills the field's width. `h.button` when left out.
     */
    readonly trigger?: TagBuilder<Msg, never, "button"> | undefined;
    /**
     * Draws the options inside the popup from the Select's parts, such as `itemRow`, `group` and
     * `separator`. One `itemRow` per item when left out.
     */
    readonly view?: ((parts: SelectParts<Msg, V>) => View.Content<NoInfer<Msg>, RV>) | undefined;
  };

/**
 * Whether a select field holds a value. The kit reads `""` as no selection, as for its form value.
 *
 * @param value - The field's value.
 * @returns `false` for `undefined`, `null` and `""`.
 */
const holdsValue = (value: string | null | undefined): boolean =>
  value !== undefined && value !== null && value !== "";

/**
 * Creates Fuse's SelectField for the values a string-encoded schema describes, on Fuse's Select that
 * {@link makeSelect} creates for the same schema. Create it once at module level, as the kit's
 * `makeSelect`: each call creates a new component.
 *
 * @template V - The values the select holds.
 * @param options - The schema of the select's values.
 * @returns The select field, a function that returns the frame's Fuse Field.
 */
export const makeSelectField = <V extends string>(options: { readonly value: Schema.Codec<V, string> }) => {
  const FuseSelect = makeSelect(options);
  return <Msg, RV = never, RF = never>(h: Html.H<Msg>, fieldOptions: SelectFieldOptions<V, Msg, RV, RF>) => {
    const {
      key,
      props,
      invalid = false,
      size = "default",
      className,
      trigger = h.button,
      label,
      labelHidden,
      description,
      errorMessage,
      requiredMessage,
      pending,
      success,
      view,
      ...kit
    } = fieldOptions;
    return FieldFrame(h, {
      key,
      heading: "own",
      options: { label, labelHidden, description, errorMessage, requiredMessage, pending, success },
      missing: "choice",
      className,
      state: {
        id: props.id,
        invalid: invalid ? true : undefined,
        disabled: props.disabled,
        filled: holdsValue(props.value),
        required: props.required,
      },
      view: (frame) =>
        FuseSelect<Msg, RV, RF>(h, {
          ...kit,
          key: undefined,
          // The field's `disabled` covers a disabled `FieldSet` around it. `multiple` stays off even
          // when a cast set it, since the field holds one value.
          props: { ...props, disabled: frame.disabled, multiple: false },
          view: (select) =>
            frame.draw(
              () => [
                select
                  // The trigger's recipe merges the builder's class after its own `w-fit`, so the
                  // width goes on the builder's class, ahead of the consumer's, as React Fuse's
                  // `cn("w-full", triggerClassName)` does.
                  .triggerWithCaret(
                    frame.member(trigger.attr("class", cn("w-full", trigger.elementAttrs.class))),
                    { size }
                  )
                  .children(select.value(h.span)),
                select.content(
                  {},
                  view === undefined
                    ? props.items.map(({ value }) => select.itemRow({ element: h.div, value }))
                    : view(select)
                ),
              ],
              // Base UI's Field marks its label with the field's state; the kit's select label
              // carries none, so the field writes it.
              () =>
                select.label(
                  h.div.attrs({
                    "data-invalid": invalid ? "" : undefined,
                    "data-disabled": frame.disabled ? "" : undefined,
                  })
                )
            ),
        }),
    });
  };
};

/**
 * Fuse's SelectField for string values: {@link makeSelectField} over `Schema.String`, as Fuse's
 * `Select` is `makeSelect` over it.
 */
export const SelectField = makeSelectField({ value: Schema.String });
