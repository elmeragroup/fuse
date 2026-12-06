/**
 * Fuse's AutocompleteField for Effect UI: a labeled autocomplete, Fuse's FieldFrame around Fuse's
 * Autocomplete, as React Fuse's `AutocompleteField` draws its `FieldFrame` around the
 * `Autocomplete` parts.
 *
 * **Compatibility with React Fuse**
 *
 * - Kit shape: no kit module. It is Fuse's Autocomplete, on the kit's `Autocomplete`, inside Fuse's
 *   FieldFrame, on the kit's `Field`, built as the kit builds its own. The kit's Autocomplete has no
 *   Schema factory, so the field has none either. The consumer owns `open` and `value`, the text,
 *   and stores what `RequestedOpen`, `RequestedClose` and `Updated` ask for, as with the
 *   Autocomplete. It returns the frame's Fuse Field, with the autocomplete inside it.
 * - Parts: the field draws the label row, the field box with the input and, when asked for, its
 *   caret and clear buttons, the status, the popup, then the error and the description, in React
 *   Fuse's order. The input is the consumer's `input` builder, `h.input` when left out, so the
 *   attributes React Fuse forwards to `Autocomplete.Root`'s input go on that builder. The field box
 *   fills the field's width, at `size`. `view` gets the Autocomplete's parts and draws the popup's
 *   body; left out, it draws the locale's empty message and one `itemRow` per filtered item.
 * - Status: `status` draws in the Autocomplete's `status` part beside the input, outside the
 *   popup, so the one live region stays in the page while the popup opens and closes.
 * - Label: `label` names the input through `for`, which points at `props.id` when given. Without
 *   `label`, name the input with an `aria-label` on the `input` builder.
 * - Field: the input is the field's control. The description and the shown error describe it, and
 *   `invalid` marks it `aria-invalid` and shows `errorMessage`. A required field that is invalid
 *   and empty shows `requiredMessage`, else the locale's message for a missing value. A disabled
 *   `FieldSet` around the field disables the autocomplete.
 * - Forms: the input carries `name`, `form` and `required`, so a form submits the text once, a
 *   picked suggestion's included. A disabled field submits nothing, and a read-only one opens to
 *   show its suggestions, changes nothing, and still submits.
 * - Focus, the top layer and dismissal: the Autocomplete's.
 * - Siblings: give two autocomplete fields in one view their own `key`, as two kit Fields need.
 *
 * **Decided differences from React Fuse**
 *
 * - The Autocomplete's own differences hold: `{ value, label }` items, the consumer's model in
 *   place of `defaultValue` and `onValueChange`, and the caret out of the Tab order.
 * - `disabled`, `required` and `readOnly` are the Autocomplete's props, where React Fuse names them
 *   `isDisabled`, `isRequired` and `isReadOnly`, as Fuse's SelectField takes them.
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
 * - `size` is the Autocomplete's, which React Fuse's AutocompleteField does not pass on. It sizes the
 *   field box.
 * - `labelHidden`, `pending` and `success` are the frame's, which React Fuse's AutocompleteField
 *   does not pass on. They draw as they do on Fuse's other labeled composites.
 */
import type * as Html from "effect/ui/html/Html";
import type { AutocompleteProps as KitAutocompleteProps } from "effect/ui/kit";
import type * as View from "effect/ui/View";

import { Autocomplete } from "./autocomplete";
import type {
  AutocompleteInputOptions,
  AutocompleteOptions,
  AutocompleteParts,
  AutocompleteSize,
} from "./autocomplete";
import { FieldFrame } from "./internal/field-frame";
import type { FieldFrameOptions } from "./internal/field-frame";
import type { VoidTagBuilder } from "./internal/styled";

/**
 * Options for a Fuse autocomplete field: the Autocomplete's, the labeled frame's, and the field
 * box's.
 *
 * @template Msg - The message the field's view sends.
 * @template RV - What the view requires.
 * @template RF - What the fallback requires.
 */
export type AutocompleteFieldOptions<Msg, RV, RF> = Omit<AutocompleteOptions<Msg, RV, RF>, "props" | "view"> &
  FieldFrameOptions<Msg> &
  Pick<AutocompleteInputOptions, "showTrigger" | "showClear" | "clearLabel" | "triggerLabel"> & {
    /**
     * The Autocomplete's props. The field always draws its popup under the input, so `inline` and
     * `inputInPopup` cannot be set.
     */
    readonly props: Omit<KitAutocompleteProps, "inline" | "inputInPopup"> & {
      readonly inline?: undefined;
      readonly inputInPopup?: undefined;
    };
    /**
     * Whether the field is invalid: the input is marked `aria-invalid`, the field box takes the
     * invalid look, and the error shows.
     */
    readonly invalid?: boolean | undefined;
    /** The field box's control size, written as its `data-size`. `default` when left out. */
    readonly size?: AutocompleteSize | undefined;
    /**
     * The state of a search the app runs, such as the number of results, drawn in the `status` part
     * beside the input. It stays in the page while the popup opens and closes, so screen readers
     * announce each change. Draw the empty list's states, such as loading or no results, with
     * `emptyRow` in `view` instead.
     */
    readonly status?: View.Input<Msg> | undefined;
    /** Extra classes, merged onto the field's root. */
    readonly className?: string | undefined;
    /** Extra classes for the field box, which fills the field's width. */
    readonly fieldBoxClass?: string | undefined;
    /**
     * The consumer's `h.input`, drawn as the autocomplete's input, with any attribute React Fuse
     * forwards to it, such as `placeholder`, or an `aria-label` when there is no `label`. `h.input`
     * when left out.
     */
    readonly input?: VoidTagBuilder<Msg, never, "input"> | undefined;
    /**
     * Draws the popup's body from the Autocomplete's parts, such as `emptyRow`, `list` and
     * `itemRow`. The locale's empty message and one `itemRow` per filtered item when left out.
     */
    readonly view?: ((parts: AutocompleteParts<Msg>) => View.Content<NoInfer<Msg>, RV>) | undefined;
  };

/**
 * Fuse's AutocompleteField: Fuse's Autocomplete in Fuse's FieldFrame. It returns the frame's Fuse
 * Field.
 *
 * @template Msg - The message the field's view sends.
 * @template RV - What the view requires.
 * @template RF - What the fallback requires.
 * @param h - The consumer's view helper.
 * @param options - The Autocomplete's options, the labeled frame's, and the field box's.
 * @returns The frame's Fuse Field around the autocomplete.
 */
export const AutocompleteField = <Msg, RV = never, RF = never>(
  h: Html.H<Msg>,
  options: AutocompleteFieldOptions<Msg, RV, RF>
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
    status,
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
  } = options;
  return FieldFrame(h, {
    key,
    heading: "label",
    options: { label, labelHidden, description, errorMessage, requiredMessage, pending, success },
    className,
    state: {
      id: props.id,
      invalid: invalid ? true : undefined,
      disabled: props.disabled,
      filled: props.value !== "",
      required: props.required,
    },
    view: (frame) =>
      Autocomplete<Msg, RV, RF>(h, {
        ...kit,
        key: undefined,
        size,
        // The field's `disabled` covers a disabled `FieldSet` around it. Props built ahead of the
        // call can still carry `inline` or `inputInPopup`, so both are written off here.
        props: { ...props, disabled: frame.disabled, inline: false, inputInPopup: false },
        view: (autocomplete) =>
          frame.draw([
            autocomplete.inputWithButtons(frame.control(input), {
              invalid,
              class: fieldBoxClass,
              showTrigger,
              showClear,
              clearLabel,
              triggerLabel,
            }),
            autocomplete.status(h.div).children(status),
            autocomplete.content(
              {},
              view === undefined
                ? [
                    autocomplete.emptyRow(h.div),
                    autocomplete
                      .list(h.div)
                      .children(
                        autocomplete.items.map(({ value }) =>
                          autocomplete.itemRow({ element: h.div.key(value), value })
                        )
                      ),
                  ]
                : view(autocomplete)
            ),
          ]),
      }),
  });
};
