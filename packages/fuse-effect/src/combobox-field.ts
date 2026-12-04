/**
 * Fuse's ComboboxField for Effect UI: a labeled combobox, Fuse's FieldFrame around Fuse's
 * Combobox, as React Fuse's `ComboboxField` draws its `FieldFrame` around the `Combobox` parts.
 *
 * **Compatibility with React Fuse**
 *
 * - Kit shape: no kit module. It is Fuse's Combobox, on the kit's `makeCombobox`, inside Fuse's
 *   FieldFrame, on the kit's `Field`, built as the kit builds its own: a Schema factory,
 *   `makeComboboxField({ value })`, mirrors `makeCombobox`, and `ComboboxField` is
 *   `makeComboboxField({ value: Schema.String })`. The consumer owns `open`, `value` and
 *   `inputValue` and stores what `RequestedOpen`, `RequestedClose`, `Picked` and
 *   `RequestedInputValue` ask for, as with the Combobox. It returns the frame's Fuse Field, with
 *   the combobox inside it.
 * - Parts: the field draws the label row, the field box with the input and its caret and clear
 *   buttons, the popup, then the error and the description, in React Fuse's order. The input is the
 *   consumer's `input` builder, `h.input` when left out, so the attributes React Fuse forwards to
 *   `Combobox.Root`'s input go on that builder. The field box fills the field's width, at `size`.
 *   `view` gets the Combobox's parts and draws the popup's body; left out, it draws the locale's
 *   empty message and one `itemRow` per filtered item.
 * - Label: `label` names the input through `for`, which points at `props.id` when given. Without
 *   `label`, name the input with an `aria-label` on the `input` builder.
 * - Field: the input is the field's control. The description and the shown error describe it, and
 *   `invalid` marks it `aria-invalid` and shows `errorMessage`. A required field that is invalid
 *   and empty, with `value` left out, `null` or `""` as the kit counts it, shows `requiredMessage`,
 *   else the locale's message for a missing choice, "Choose an option." in `en-US`. A disabled `FieldSet` around the field disables the combobox.
 * - Forms: with `name` or `required`, the kit's hidden input submits the selected value under
 *   `name`, never the input's text. A disabled field submits nothing, and a read-only one opens to
 *   show its options, changes nothing, and still submits.
 * - Sheet: with `name` or `required`, the kit draws the input in its form span, which the field box
 *   reads through, as the Combobox records. Load fuse-effect's own sheet, or source fuse-effect in
 *   a Tailwind build: React Fuse's prebuilt sheet alone has none of those classes.
 * - Focus, the top layer and dismissal: the Combobox's.
 * - Siblings: give two combobox fields in one view their own `key`, as two kit Fields need.
 *
 * **Decided differences from React Fuse**
 *
 * - The Combobox's own differences hold: `{ value, label }` items, the consumer's model in place of
 *   `defaultValue` and `onValueChange`, and the caret out of the Tab order.
 * - `disabled`, `required` and `readOnly` are the Combobox's props, where React Fuse names them
 *   `isDisabled`, `isRequired` and `isReadOnly`, as Fuse's SelectField takes them.
 * - No `multiple`, as React Fuse's ComboboxField takes one selection; compose the Combobox in a
 *   Field for more.
 * - No `ref` and no props spread onto the input: the consumer's `input` builder carries them.
 *   `placeholder` is an attribute on that builder, and React Fuse's `inputClassName` is
 *   `fieldBoxClass`.
 * - A `Form` error under `name` does not show: the kit's Field reads no `Form` errors by name, as
 *   Fuse's FieldFrame records. Pass `errorMessage` with `invalid`.
 * - `errorMessage` shows only while `invalid` is set, as Fuse's FieldFrame records.
 * - The input's `aria-describedby` lists the description ahead of the error, as the kit's Field
 *   lists them; React Fuse's lists the error first, in the order they are drawn.
 * - The caret carries no field semantics: the kit's Field wires the input alone, where Base UI's
 *   wires the caret too. While the field is invalid the caret takes `data-invalid`, so it draws the
 *   invalid ring React Fuse's draws, without the `aria-invalid` and `aria-describedby` Base UI gives
 *   it.
 * - `size` is the Combobox's, which React Fuse's ComboboxField does not pass on. It sizes the
 *   field box.
 * - `labelHidden`, `pending` and `success` are the frame's, which React Fuse's ComboboxField does
 *   not pass on. They draw as they do on Fuse's other labeled composites.
 */
import * as Schema from "effect/Schema";
import type * as Html from "effect/ui/html/Html";
import type { ComboboxProps as KitComboboxProps } from "effect/ui/kit";
import type * as View from "effect/ui/View";

import { makeCombobox } from "./combobox";
import type { ComboboxInputOptions, ComboboxOptions, ComboboxParts, ComboboxSize } from "./combobox";
import { FieldFrame } from "./internal/field-frame";
import type { FieldFrameOptions } from "./internal/field-frame";
import type { VoidTagBuilder } from "./internal/styled";

/**
 * Options for a Fuse combobox field: the Combobox's, for one selection, the labeled frame's, and the
 * field box's.
 *
 * @template V - The values the combobox holds.
 * @template Msg - The message the field's view sends.
 * @template RV - What the view requires.
 * @template RF - What the fallback requires.
 */
export type ComboboxFieldOptions<V extends string, Msg, RV, RF> = Omit<
  ComboboxOptions<V, Msg, RV, RF>,
  "props" | "view"
> &
  FieldFrameOptions<Msg> &
  Pick<ComboboxInputOptions, "showClear" | "clearLabel" | "triggerLabel"> & {
    /**
     * The Combobox's props, for one selection and a popup under the input. `value` is one value, or
     * `null` or `""` for none, and `multiple`, `inline` and `inputInPopup` cannot be set.
     */
    readonly props: Omit<KitComboboxProps<V>, "value" | "multiple" | "inline" | "inputInPopup"> & {
      readonly value?: V | null | undefined;
      readonly multiple?: undefined;
      readonly inline?: undefined;
      readonly inputInPopup?: undefined;
    };
    /**
     * Whether the field is invalid: the input is marked `aria-invalid`, the field box takes the
     * invalid look, and the error shows.
     */
    readonly invalid?: boolean | undefined;
    /** The field box's control size, written as its `data-size`. `default` when left out. */
    readonly size?: ComboboxSize | undefined;
    /** Whether the caret button shows. It hides while the clear button shows. `true` when left out. */
    readonly showTrigger?: boolean | undefined;
    /** Extra classes, merged onto the field's root. */
    readonly className?: string | undefined;
    /** Extra classes for the field box, which fills the field's width. */
    readonly fieldBoxClass?: string | undefined;
    /**
     * The consumer's `h.input`, drawn as the combobox's input, with any attribute React Fuse forwards
     * to it, such as `placeholder`, or an `aria-label` when there is no `label`. `h.input` when left
     * out.
     */
    readonly input?: VoidTagBuilder<Msg, never, "input"> | undefined;
    /**
     * Draws the popup's body from the Combobox's parts, such as `emptyRow`, `list` and `itemRow`.
     * The locale's empty message and one `itemRow` per filtered item when left out.
     */
    readonly view?: ((parts: ComboboxParts<Msg, V>) => View.Content<NoInfer<Msg>, RV>) | undefined;
  };

/**
 * Creates Fuse's ComboboxField for the values a string-encoded schema describes, on Fuse's Combobox
 * that {@link makeCombobox} creates for the same schema. Create it once at module level, as the
 * kit's `makeCombobox`: each call creates a new component.
 *
 * @template V - The values the combobox holds.
 * @param options - The schema of the combobox's values.
 * @returns The combobox field, a function that returns the frame's Fuse Field.
 */
export const makeComboboxField = <V extends string>(options: { readonly value: Schema.Codec<V, string> }) => {
  const FuseCombobox = makeCombobox(options);
  return <Msg, RV = never, RF = never>(
    h: Html.H<Msg>,
    fieldOptions: ComboboxFieldOptions<V, Msg, RV, RF>
  ) => {
    const {
      key,
      props,
      invalid = false,
      size,
      showTrigger,
      showClear,
      clearLabel,
      triggerLabel,
      className,
      fieldBoxClass,
      input = h.input,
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
      heading: "label",
      options: { label, labelHidden, description, errorMessage, requiredMessage, pending, success },
      missing: "choice",
      className,
      state: {
        id: props.id,
        invalid: invalid ? true : undefined,
        disabled: props.disabled,
        // An empty string is no value, as the kit's hidden input counts it.
        filled: props.value !== undefined && props.value !== null && props.value !== "",
        required: props.required,
      },
      view: (frame) =>
        FuseCombobox<Msg, RV, RF>(h, {
          ...kit,
          key: undefined,
          size,
          // The field's `disabled` covers a disabled `FieldSet` around it, and its modes hold even
          // for props a cast let past the field's type.
          props: { ...props, disabled: frame.disabled, multiple: false, inline: false, inputInPopup: false },
          view: (combobox) =>
            frame.draw([
              combobox.inputWithButtons(frame.control(input), {
                invalid,
                class: fieldBoxClass,
                showTrigger,
                showClear,
                clearLabel,
                triggerLabel,
              }),
              combobox.content(
                {},
                view === undefined
                  ? [
                      combobox.emptyRow(h.div),
                      combobox
                        .list(h.div)
                        .children(
                          combobox.items.map(({ value }) =>
                            combobox.itemRow({ element: h.div.key(value), value })
                          )
                        ),
                    ]
                  : view(combobox)
              ),
            ]),
        }),
    });
  };
};

/**
 * Fuse's ComboboxField for string values: {@link makeComboboxField} over `Schema.String`, as Fuse's
 * `Combobox` is `makeCombobox` over it.
 */
export const ComboboxField = makeComboboxField({ value: Schema.String });
