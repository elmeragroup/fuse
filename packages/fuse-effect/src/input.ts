/**
 * Fuse's Input for Effect UI: the kit's `Input`, drawn as Fuse's field box.
 *
 * **Compatibility with React Fuse**
 *
 * - Kit shape: a view function that returns the `<input>` builder; the value lives in the
 *   consumer's Model and `onUpdate` reports each edit. React Fuse's Input is uncontrolled unless
 *   given `value`.
 * - Parts: `input`, with `data-size` and `data-skeleton-part`, as React Fuse writes it.
 * - Forms: a disabled input is left out of its form's submission, as natively.
 * - Field: pass `field.control(h.input)` as `element`, and the field names and describes it.
 * - Filter: `filter: "numeric"` keeps digits only, as React Fuse's does. `onUpdate` reports the
 *   digits, `inputmode="numeric"` is written unless `element` has an `inputmode`, and `maxlength`
 *   counts the digits of an insertion that mixes in other characters, through fuse-core's rule,
 *   which React Fuse's Input runs too.
 *
 * **Decided differences from React Fuse**
 *
 * - The filter's rule takes the element's one mount, since `Input` returns the builder rather
 *   than a view, so a filtered input's builder carries no mount of its own. React Fuse merges its
 *   listener into the caller's `ref`.
 */
import { Input as KitInput } from "effect/ui/kit";
import type { InputElement } from "effect/ui/kit";

import { inputVariants } from "@elmeragroup/fuse-core/components/input/input-class";

import { numericInput } from "./internal/numeric-filter";
import { styled } from "./internal/styled";

/** The control size: `default`, the md control size, or `sm`. */
export type InputSize = NonNullable<NonNullable<Parameters<typeof inputVariants>[0]>["size"]>;

/** Options for `Input`: the kit's options and Fuse's `size` and `filter`. */
export type InputOptions<Msg, R> = Parameters<typeof KitInput<Msg, R>>[1] & {
  /** The control size. `default` when left out. */
  readonly size?: InputSize | undefined;
  /**
   * Keeps digits only: `onUpdate` reports the edit's digits, and `maxlength` counts the digits of
   * an insertion that mixes in other characters. It writes `inputmode="numeric"` unless `element`
   * has an `inputmode`, and takes the element's one mount.
   */
  readonly filter?: "numeric" | undefined;
};

/**
 * Fuse's Input drawn on the kit's input. It returns the kit call's own result, the `<input>` builder.
 *
 * @template Msg - The message an edit sends.
 * @template R - The element's requirements.
 * @param h - The consumer's view helper.
 * @param options - The kit's options, `size` and `filter`.
 * @returns The `<input>` builder.
 */
export const Input = <Msg, R = never>(
  h: { readonly input: InputElement<Msg> },
  options: InputOptions<Msg, R>
): InputElement<Msg, R> => {
  const { size = "default", element, filter, ...kit } = options;
  const base: InputElement<Msg, R> = styled(
    (element ?? h.input).attrs({ "data-slot": "input", "data-size": size, "data-skeleton-part": "input" }),
    inputVariants({ size })
  );
  return KitInput<Msg, R>(
    h,
    filter === "numeric" ? { ...kit, ...numericInput(base, kit.onUpdate) } : { ...kit, element: base }
  );
};
