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
 */
import { Input as KitInput } from "effect/ui/kit";
import type { InputElement } from "effect/ui/kit";

import { inputVariants } from "@elmeragroup/fuse-core/components/input/input-class";

import { styled } from "./internal/styled";

/** The control size: `default`, the md control size, or `sm`. */
export type InputSize = NonNullable<NonNullable<Parameters<typeof inputVariants>[0]>["size"]>;

/** Options for `Input`: the kit's options and Fuse's `size`. */
export type InputOptions<Msg, R> = Parameters<typeof KitInput<Msg, R>>[1] & {
  /** The control size. `default` when left out. */
  readonly size?: InputSize | undefined;
};

/**
 * Fuse's Input drawn on the kit's input. It returns the kit call's own result, the `<input>` builder.
 *
 * @template Msg - The message an edit sends.
 * @template R - The element's requirements.
 * @param h - The consumer's view helper.
 * @param options - The kit's options and `size`.
 * @returns The `<input>` builder.
 */
export const Input = <Msg, R = never>(
  h: { readonly input: InputElement<Msg> },
  options: InputOptions<Msg, R>
): InputElement<Msg, R> => {
  const { size = "default", element, ...kit } = options;
  const base: InputElement<Msg, R> = element ?? h.input;
  return KitInput<Msg, R>(h, {
    ...kit,
    element: styled(
      base.attrs({ "data-slot": "input", "data-size": size, "data-skeleton-part": "input" }),
      inputVariants({ size })
    ),
  });
};
