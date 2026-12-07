import * as Effect from "effect/Effect";
import * as Schema from "effect/Schema";
import * as Stream from "effect/Stream";
import * as Html from "effect/ui/html/Html";
import type { InputElement } from "effect/ui/kit";
import * as Mount from "effect/ui/Mount";

import { isHTMLElementNamed } from "@elmeragroup/fuse-core/dom/dom-node";
import { insertDigitsOnly, stripNonDigits } from "@elmeragroup/fuse-core/dom/numeric-insert";

export { stripNonDigits };

/**
 * Attaches core's numeric insertion rule to the input's `beforeinput` while the input is in the
 * page, so `maxlength` counts the digits of an insertion that mixes digits with other characters,
 * as React Fuse's Input does. The rule dispatches the `input` event the host reads the edit from.
 */
// A part's decoration builder has no element type, so the mount takes any node and listens only on
// an input, which the filtered control always is in a browser host.
// oxlint-disable-next-line anti-slop/no-unknown-parameters -- a part's decoration builder has no node type, so the mount narrows the host node itself
export const InsertDigitsOnly = Mount.makeStream("Fuse.Input.InsertDigitsOnly", {}, (input: unknown) =>
  isHTMLElementNamed(input, "input")
    ? Stream.callback<never>(() =>
        Effect.acquireRelease(
          Effect.sync(() => input.addEventListener("beforeinput", insertDigitsOnly)),
          () => Effect.sync(() => input.removeEventListener("beforeinput", insertDigitsOnly))
        )
      )
    : Stream.empty
);

/**
 * The numeric insertion rule as a headless part, as the kit draws its own behavior: `input` adds the
 * rule's mount in a layer of its own, so a consumer's `onMount` on the same builder keeps its slot
 * and both run.
 */
export const NumericFilter = Html.component({
  name: "FuseNumericFilter",
  model: Schema.Struct({}),
  message: Schema.Never,
}).make({
  init: () => ({}),
  update: ($) => $.model,
  parts: (p) => ({ input: p.part((b) => b.onMount(InsertDigitsOnly())) }),
});

/**
 * The kit Input's `element` and `onUpdate` under the numeric filter, for a part that returns the
 * `<input>` builder: `inputmode="numeric"` unless the element has an `inputmode`, the insertion
 * rule's mount on the element itself, which takes its one mount, and `onUpdate` with the digits
 * alone.
 *
 * @template Msg - The message an edit sends.
 * @template R - The element's requirements.
 * @param element - The consumer's input builder.
 * @param onUpdate - The consumer's `onUpdate`.
 * @returns The filtered `element` and `onUpdate`.
 */
export const numericInput = <Msg, R>(
  element: InputElement<Msg, R>,
  onUpdate: ((event: { readonly value: string }) => Msg | undefined) | undefined
) => ({
  element: element.attr("inputmode", element.elementAttrs.inputmode ?? "numeric").onMount(InsertDigitsOnly()),
  onUpdate:
    onUpdate === undefined
      ? undefined
      : ({ value }: { readonly value: string }) => onUpdate({ value: stripNonDigits(value) }),
});
