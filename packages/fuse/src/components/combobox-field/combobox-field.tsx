import type { ReactElement, ReactNode, Ref } from "react";

import { definedProps } from "../../internal/defined-props";
import type { ListItemOf, ListItems } from "../../internal/list-items";
import { ComboboxContent, ComboboxInput, ComboboxRoot } from "../combobox/combobox";
import type { ComboboxInputProps, ComboboxRootProps } from "../combobox/combobox";
import { FieldFrame } from "../field/field-frame";
import type { RequiredMessageProps } from "../field/required-message-props";

/**
 * The Root props the field names itself or leaves to the compound. It names `items`,
 * `filteredItems`, `name`, `disabled` as `isDisabled`, `required` as `isRequired`, `readOnly` as
 * `isReadOnly` and `children`. It leaves `multiple`, since the field takes one selection, and
 * `inline`, since it always renders the popup.
 */
type ComboboxFieldOwnedRootProps =
  | "items"
  | "filteredItems"
  | "name"
  | "disabled"
  | "required"
  | "readOnly"
  | "inline"
  | "multiple"
  | "children";

/**
 * Props for `ComboboxField`. It takes the field's props, the input's `aria-label`,
 * `aria-labelledby`, `placeholder`, `showTrigger`, `showClear` and `ref`, and the remaining
 * props of `Combobox.Root` for one selection.
 *
 * @template Items - The `items` array, flat or of groups.
 * @template Filtered - The `filteredItems` array, flat or of groups.
 * @template Value - One item of `items`, which is the selected value and what
 * `itemToStringValue` receives.
 */
export type ComboboxFieldProps<
  Items extends readonly unknown[] = readonly never[],
  Filtered extends readonly unknown[] = readonly never[],
  Value = ListItemOf<Items extends readonly never[] ? Filtered : Items>,
> = RequiredMessageProps &
  Omit<ComboboxRootProps<Value>, ComboboxFieldOwnedRootProps> & {
    /**
     * The visible label, rendered as `Field.Label` 4px above the input. It names the input. For a
     * label row with an info button, or a label beside the input, compose `Field.Root` and the
     * `Combobox` parts instead.
     */
    label?: string;
    /** The input's accessible name when the field has no `label`. */
    "aria-label"?: ComboboxInputProps["aria-label"];
    /** The IDs of the elements that name the input when the field has no `label`. */
    "aria-labelledby"?: ComboboxInputProps["aria-labelledby"];
    /** Supporting text, rendered as `Field.Description` below the error. */
    description?: string;
    /**
     * The error message, rendered as `Field.Error` under the input, ahead of the description,
     * while it is truthy. Pass `isInvalid` with it, so the field marks the input invalid too. Without it,
     * the field shows its own error, such as one `Form` holds under its `name` or the required
     * message.
     */
    errorMessage?: ReactNode;
    /** Whether the field shows as invalid, with the invalid look. */
    isInvalid?: boolean;
    /**
     * Whether a selection is required, so the field blocks an empty submit. The message is Fuse's
     * for a missing choice, in the locale of the `LocaleProvider` the field needs: "Choose an
     * option." in `en-US` and "Velg et alternativ." in `nb-NO`. To word it, pass
     * `requiredMessage`.
     */
    isRequired?: boolean;
    /** Whether the field, the input and its buttons are disabled. */
    isDisabled?: boolean;
    /**
     * Whether the combobox is read-only, with the muted read-only fill. The input stays focusable and its
     * popup still opens to show the options, but choosing one, typing and the clear button change
     * nothing. The value still submits under `name`.
     */
    isReadOnly?: boolean;
    /**
     * The `name` the selected value submits under, once, and under which `Form` routes its errors.
     * A `Form` error under it shows below the input, also in the first HTML a server renders, until
     * the selection changes. A new `errors` object shows it again.
     */
    name?: string;
    /** The text the empty input shows. */
    placeholder?: string;
    /**
     * Whether the field renders the caret button that opens the list. It hides while the clear button
     * shows.
     */
    showTrigger?: boolean;
    /** Whether the field renders a button that clears the selection while there is one. */
    showClear?: boolean;
    /** Extra classes for the field's root. */
    className?: string;
    /** Extra classes for the input's field box, which fills the field's width. */
    inputClassName?: string;
    /**
     * The input the user types in. `inputRef` is the Root's hidden input. The props the field does
     * not name, `id` included, go to `Combobox.Root`, and the label points at that `id`.
     */
    ref?: Ref<HTMLInputElement>;
    /**
     * The options: a flat array, or an array of groups that each carry their own `items`. Do not pass
     * nullish entries. With object items, the item type sets the value's type and what
     * `itemToStringLabel` and `itemToStringValue` receive. The field takes one selection, which
     * `value`, `defaultValue` and `onValueChange` hold. For multiple selection or chips, compose
     * `Field.Root` and the `Combobox` parts.
     */
    items?: (Items & NoInfer<ListItems<Items, Value>>) | undefined;
    /**
     * The options the list shows, for filtering outside the list, such as with Base UI's
     * `useFilter()` hook. When given, the list shows these and does not filter `items` itself.
     * With `items` also given, this array keeps its own flat or grouped structure. Do not pass
     * nullish entries, as in `items`.
     */
    filteredItems?: (Filtered & NoInfer<ListItems<Filtered, Value>>) | undefined;
    /**
     * The popup's content, rendered inside `Combobox.Content`. Pass a `Combobox.List` that renders
     * each item as a `Combobox.Item`, and a `Combobox.Empty` beside it for a search that matches
     * nothing.
     */
    children?: ReactNode;
  };

/**
 * Labeled combobox composite over Field and the `Combobox` parts: the label, the input with its
 * options, then the error and the description, laid out like `TextField`, with the label 4px from
 * the input. The input fills the field's width, and the selected option is the value.
 * Without `label`, pass `aria-label` or `aria-labelledby` to name `Combobox.Input`.
 * A `ref` goes to the input. Props the field does not name go to `Combobox.Root`,
 * including `id`, which the label points at. The field takes one selection. Use the `Combobox`
 * namespace for multiple selection, chips or a custom layout, such as a label row with an info
 * button or a horizontal field.
 *
 * Server-renderable: it owns no state, and its parts are client modules.
 *
 * @template Items - The `items` array, flat or of groups.
 * @template Filtered - The `filteredItems` array, flat or of groups.
 * @template Value - One item of `items`, which is the selected value and what
 * `itemToStringValue` receives. `items` decides it. Without `items`, `filteredItems` does. When
 * neither is given, `value`, `defaultValue` or an annotated callback sets it.
 */
export function ComboboxField<
  Items extends readonly unknown[] = readonly never[],
  Filtered extends readonly unknown[] = readonly never[],
  Value = ListItemOf<Items extends readonly never[] ? Filtered : Items>,
>({
  label,
  "aria-label": ariaLabel,
  "aria-labelledby": ariaLabelledby,
  description,
  errorMessage,
  requiredMessage,
  isInvalid = false,
  isRequired = false,
  isDisabled = false,
  isReadOnly = false,
  name,
  placeholder,
  showTrigger = true,
  showClear = false,
  className,
  inputClassName,
  ref,
  children,
  ...props
}: ComboboxFieldProps<Items, Filtered, Value>): ReactElement {
  return (
    <FieldFrame
      className={className}
      name={name}
      invalid={isInvalid}
      disabled={isDisabled}
      label={label}
      description={description}
      requiredMessage={requiredMessage}
      errorMessage={errorMessage}>
      <ComboboxRoot<Items, Filtered, Value>
        {...definedProps(props)}
        required={isRequired}
        disabled={isDisabled}
        readOnly={isReadOnly}>
        <ComboboxInput
          ref={ref}
          {...definedProps({
            placeholder,
            className: inputClassName,
            ...(!label && { "aria-label": ariaLabel, "aria-labelledby": ariaLabelledby }),
          })}
          showTrigger={showTrigger}
          showClear={showClear}
        />
        <ComboboxContent>{children}</ComboboxContent>
      </ComboboxRoot>
    </FieldFrame>
  );
}

ComboboxField.displayName = "ComboboxField";
