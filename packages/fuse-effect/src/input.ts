/**
 * Fuse's Input for Effect UI: the kit's `Input`, drawn as Fuse's field box.
 *
 * **Compatibility with React Fuse**
 *
 * - Kit shape: a view function that returns the `<input>` builder; the value lives in the
 *   consumer's Model and `onUpdate` reports each edit. React Fuse's Input is uncontrolled unless
 *   given `value`.
 * - Parts: `input`, with `data-size` and `data-skeleton-part`, as React Fuse writes it. An
 *   `element` that has a `data-slot`, such as `toolbar.input`, keeps it, as React Fuse's Input keeps
 *   the slot of a `render` parent.
 * - Forms: a disabled input is left out of its form's submission, as natively.
 * - Field: pass `field.control(h.input)` as `element`, and the field names and describes it.
 * - Filter: `filter: "numeric"` keeps digits only, as React Fuse's does. `onUpdate` reports the
 *   digits, `inputmode="numeric"` is written unless `element` has an `inputmode`, and `maxlength`
 *   counts the digits of an insertion that mixes in other characters, through fuse-core's rule,
 *   which React Fuse's Input runs too.
 *
 * **Decided differences from React Fuse**
 *
 * - An input given `filter`, `"numeric"` or `"off"`, returns the filter's owner, a headless
 *   component that draws the input, since the filter's rule needs a layer of its own beside a mount
 *   the consumer sets on `element`. Put native attributes on `element`, and give two filtered inputs
 *   in one view each their own `key`, or a key on `element`. `"off"` keeps the owner and filters
 *   nothing, so pass `filter: digitsOnly ? "numeric" : "off"` for a filter that turns on and off,
 *   and the input keeps its focus and selection. An input whose `filter` is left out or `undefined`
 *   returns the builder, as the kit's Input does, and takes the kit's `{ input }` helper in place of
 *   `h`. React Fuse merges its listener into the caller's `ref`.
 */
import type * as Html from "effect/ui/html/Html";
import type { Input as KitInput, InputElement } from "effect/ui/kit";

import { inputVariants } from "@elmeragroup/fuse-core/components/input/input-class";

import { filterableInput, makeNumericFilter } from "./internal/numeric-filter";
import type { FilterOptions, InputFilter, NumericInput } from "./internal/numeric-filter";
import { ownerKey, styled } from "./internal/styled";

export type { InputFilter };

/** The control size: `default`, the md control size, or `sm`. */
export type InputSize = NonNullable<NonNullable<Parameters<typeof inputVariants>[0]>["size"]>;

/** Options for `Input`: the kit's options and Fuse's `size`. */
export type InputOptions<Msg, R> = Parameters<typeof KitInput<Msg, R>>[1] & {
  /** The control size. `default` when left out. */
  readonly size?: InputSize | undefined;
  /** Leave it out, or pass `undefined`, for an unfiltered input; see `NumericInputOptions` to filter. */
  readonly filter?: undefined;
};

/** Options for a filtered `Input`: `Input`'s options, the `filter` and the key of its owner. */
export type NumericInputOptions<Msg, R> = FilterOptions<InputOptions<Msg, R>>;

/** Options for an `Input` whose `filter` may be left out, such as options built ahead of the call. */
type MaybeFilteredInputOptions<Msg, R> = Omit<NumericInputOptions<Msg, R>, "filter"> & {
  readonly filter?: InputFilter | undefined;
};

/** The filter's owner of Fuse's Input. */
const NumericFilterOwner = makeNumericFilter("Input");

/**
 * Fuse's Input drawn on the kit's input. With `filter` left out or `undefined`, it returns the kit
 * call's own result, the `<input>` builder. With `filter`, `"numeric"` or `"off"`, it returns the
 * filter's owner, a headless component that draws the kit's input.
 *
 * @template Msg - The message an edit sends.
 * @template R - The element's requirements.
 * @param h - The consumer's view helper, or the kit's `{ input }` helper for an unfiltered input.
 * @param options - The kit's options, `size`, and `filter` with its `key`.
 * @returns The `<input>` builder, or the filter's owner.
 */
export function Input<Msg, R = never>(
  h: { readonly input: InputElement<Msg> },
  options: InputOptions<Msg, R>
): InputElement<Msg, R>;
export function Input<Msg, R = never>(
  h: Html.H<Msg>,
  options: NumericInputOptions<Msg, R>
): NumericInput<Msg, R>;
export function Input<Msg, R = never>(
  h: Html.H<Msg>,
  options: MaybeFilteredInputOptions<Msg, R>
): InputElement<Msg, R> | NumericInput<Msg, R>;
export function Input<Msg, R = never>(
  h: Html.H<Msg> | { readonly input: InputElement<Msg> },
  options: MaybeFilteredInputOptions<Msg, R>
): InputElement<Msg, R> | NumericInput<Msg, R> {
  // Each option is read by name, so options that inherit a field, such as a `filter` getter, keep it.
  const { element, props, onUpdate, key } = options;
  const size = options.size ?? "default";
  // `input` is the slot of an element with none, so a part the consumer stacks it on, such as
  // `toolbar.input`, keeps its own, as React Fuse's Input yields to a `render` parent's slot.
  const base: InputElement<Msg, R> = styled(
    (element ?? h.input).attrs({ "data-size": size, "data-skeleton-part": "input" }),
    inputVariants({ size }),
    {},
    { defaultSlot: "input" }
  );
  return filterableInput<Msg, R>(
    h,
    NumericFilterOwner,
    { key: ownerKey(key, element), filter: options.filter },
    { element: base, props, onUpdate }
  );
}
