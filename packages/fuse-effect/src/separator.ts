/**
 * Fuse's Separator for Effect UI: the kit's `Separator`, drawn with Fuse's separator hairline.
 *
 * **Compatibility with React Fuse**
 *
 * - Kit shape: a view function with no state. It returns the kit call's own result, the `<div>`
 *   builder, so the consumer chains classes and attributes on it. React Fuse's Separator is a
 *   component built on Base UI's.
 * - Parts: `separator`, as React Fuse writes it. The kit writes `role="separator"`,
 *   `aria-orientation` and `data-orientation`, the attribute the hairline's `data-horizontal` and
 *   `data-vertical` classes select, as Base UI does.
 * - Focus: none. A separator is not focusable, in either renderer.
 * - Classes: a consumer class chained on the builder, before or after the call, wins over a
 *   conflicting hairline class, as React Fuse's `className` does.
 *
 * - Decorative: a consumer's `role="none"` or `role="presentation"` stays, and `aria-orientation`
 *   goes, as the kit documents.
 *
 * **Decided differences from React Fuse**
 *
 * - `orientation` goes in the kit's `props`, beside `element`, where React Fuse takes it as a prop.
 */
import { Separator as KitSeparator } from "effect/ui/kit";
import type { SeparatorElement } from "effect/ui/kit";

import { separatorClass } from "@elmeragroup/fuse-core/components/separator/separator-class";

import { styled } from "./internal/styled";

/** Options for `Separator`: the kit's `element` and `props`. */
export type SeparatorOptions<Msg, R> = NonNullable<Parameters<typeof KitSeparator<Msg, R>>[1]>;

/**
 * Fuse's Separator drawn on the kit's separator: a 1px line in the border color, across its
 * orientation. A vertical line stretches to the height of its flex row. For a shorter one, chain
 * `data-vertical:h-4 data-vertical:self-auto` and center the row with `items-center`. Both classes
 * need a Tailwind build that imports `@elmeragroup/fuse-effect/css`. For a host on the prebuilt
 * `styles.css` whose own Tailwind build does not import that entry, chain
 * `data-[orientation=vertical]:h-4 data-[orientation=vertical]:self-auto!`. For a line on each side
 * of a label in a flex row, such as "or continue with", chain `data-horizontal:flex-1` on each line
 * so the two share the room the label leaves. For a host on the prebuilt `styles.css` whose own
 * Tailwind build does not import that entry, chain `data-[orientation=horizontal]:flex-1!`.
 *
 * @template Msg - The message the consumer's view sends.
 * @template R - The element's requirements.
 * @param h - The consumer's view helper.
 * @param options - The kit's `element` and `props`, with `orientation`.
 * @returns The `<div>` builder.
 */
export const Separator = <Msg, R = never>(
  h: { readonly div: SeparatorElement<Msg> },
  options: SeparatorOptions<Msg, R> = {}
): SeparatorElement<Msg, R> => {
  const base: SeparatorElement<Msg, R> = options.element ?? h.div;
  return KitSeparator<Msg, R>(h, {
    ...options,
    element: styled(base, separatorClass, { "data-slot": "separator" }),
  });
};
