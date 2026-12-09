import * as Effect from "effect/Effect";
import * as Schema from "effect/Schema";
import * as Stream from "effect/Stream";
import * as Html from "effect/ui/html/Html";
import { Input as KitInput } from "effect/ui/kit";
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

/** Whether the filter keeps digits only. Off, the owner draws the kit's input as it is. */
const NumericFilterProps = Schema.Struct({ numeric: Schema.Boolean });

/**
 * Makes the numeric filter's owner for one public component, such as Fuse's Input or InputGroup's
 * Input: a headless part, as the kit draws its own behavior. While `numeric` is on, `input` adds the
 * insertion rule's mount in a layer of its own, so a consumer's `onMount` on the same builder keeps
 * its slot and both run. The filter turns on and off through the prop, so the `<input>` stays
 * mounted, with its focus and selection. Each component makes its own at module scope, so the two
 * drawn side by side are told apart by their names.
 *
 * @param name - The public component's name, such as `"Input"`.
 * @returns The owner.
 */
export const makeNumericFilter = (name: string) =>
  Html.component({
    name: `Fuse${name}NumericFilter`,
    props: NumericFilterProps,
    model: Schema.Struct({}),
    message: Schema.Never,
  }).make({
    init: () => ({}),
    update: ($) => $.model,
    parts: (p) => ({ input: p.part((b) => (p.props.numeric ? b.onMount(InsertDigitsOnly()) : b)) }),
  });

/** A numeric filter's owner, which `makeNumericFilter` makes. */
export type NumericFilter = ReturnType<typeof makeNumericFilter>;

/** The kit Input's options, as Fuse's `Input` and `InputGroup.Input` take them. */
type KitInputOptions<Msg, R> = Parameters<typeof KitInput<Msg, R>>[1];

/**
 * The filter of Fuse's `Input` and `InputGroup.Input`. `"numeric"` keeps digits only, and `"off"`
 * keeps every character under the same owner, so a filter that turns on and off keeps the input
 * mounted.
 */
export type InputFilter = "numeric" | "off";

/**
 * Options for a filtered `Input` or `InputGroup.Input`: the input's unfiltered options `O`, the
 * `filter`, and the key of the filter's owner.
 *
 * @template O - The input's unfiltered options.
 */
export type FilterOptions<O> = Omit<O, "filter"> & {
  /**
   * `"numeric"` keeps digits only: `onUpdate` reports the edit's digits, and `maxlength` counts the
   * digits of an insertion that mixes in other characters. It writes `inputmode="numeric"` unless
   * `element` has an `inputmode`. `"off"` filters nothing. Pass a filter that turns on and off as
   * `filter: digitsOnly ? "numeric" : "off"`, so the input keeps its focus and selection when it
   * changes.
   */
  readonly filter: InputFilter;
  /** The key of the filtered input among its siblings, as a kit component's. The key set on `element` when left out. */
  readonly key?: string | undefined;
};

/** What `filteredInput` takes beside the kit's options. */
type FilteredInputOptions = {
  /** The owner's key among its siblings. */
  readonly key: string;
  /** The filter. */
  readonly filter: InputFilter;
};

/**
 * The kit's `Input` under a filter's owner, for `Input` and `InputGroup.Input`. Under
 * `filter: "numeric"`: `inputmode="numeric"` unless the element has an `inputmode`, the insertion
 * rule on the owner's layer, and `onUpdate` with the digits alone. Under `"off"`, the kit's input as
 * it is, so a filter that turns on and off keeps the same `<input>`.
 *
 * @template Msg - The message an edit sends.
 * @template R - The element's requirements.
 * @param h - The consumer's view helper.
 * @param owner - The component's own filter owner.
 * @param filter - The owner's key and the filter.
 * @param kit - The kit Input's options, with the element already drawn.
 * @returns The filter's owner, which draws the `<input>`.
 */
const filteredInput = <Msg, R>(
  h: Html.H<Msg>,
  owner: NumericFilter,
  filter: FilteredInputOptions,
  kit: KitInputOptions<Msg, R> & { readonly element: InputElement<Msg, R> }
) => {
  const { element, onUpdate } = kit;
  const numeric = filter.filter === "numeric";
  return owner<Msg, R>(h, {
    key: filter.key,
    props: { numeric },
    view: (rule) =>
      KitInput<Msg, R>(h, {
        ...kit,
        element: rule.input(
          numeric ? element.attr("inputmode", element.elementAttrs.inputmode ?? "numeric") : element
        ),
        onUpdate:
          onUpdate === undefined || !numeric
            ? onUpdate
            : ({ value }: { readonly value: string }) => onUpdate({ value: stripNonDigits(value) }),
      }),
  });
};

/**
 * The kit's `Input` for `Input` and `InputGroup.Input`: the kit call's own result while `filter` is
 * `undefined`, and the filter's owner around it for `"numeric"` or `"off"`.
 *
 * @template Msg - The message an edit sends.
 * @template R - The element's requirements.
 * @param h - The consumer's view helper, or the kit's `{ input }` helper while `filter` is `undefined`.
 * @param owner - The component's own filter owner.
 * @param filter - The owner's key and the filter, `undefined` for no owner.
 * @param kit - The kit Input's options, with the element already drawn.
 * @returns The `<input>` builder, or the filter's owner.
 */
export const filterableInput = <Msg, R>(
  h: Html.H<Msg> | { readonly input: InputElement<Msg> },
  owner: NumericFilter,
  filter: { readonly key: string; readonly filter: InputFilter | undefined },
  kit: KitInputOptions<Msg, R> & { readonly element: InputElement<Msg, R> }
) => {
  if (filter.filter === undefined) return KitInput<Msg, R>(h, kit);
  // `Input` and `InputGroup.Input` take the kit's `{ input }` helper only in the overload whose
  // `filter` is left out or `undefined`, so a filter always comes with the whole view helper.
  if (!isViewHelper(h)) throw new Error("A filtered input takes the view helper, h");
  return filteredInput<Msg, R>(h, owner, { key: filter.key, filter: filter.filter }, kit);
};

/**
 * Whether a helper is the whole view helper rather than the kit's `{ input }` helper: the view
 * helper's prototype carries a builder for every HTML tag, such as `div`.
 */
const isViewHelper = <Msg>(h: Html.H<Msg> | { readonly input: InputElement<Msg> }): h is Html.H<Msg> =>
  "div" in h;

/**
 * What a filtered input returns: its filter's owner, which draws the `<input>`.
 *
 * @template Msg - The message an edit sends.
 * @template R - The element's requirements.
 */
export type NumericInput<Msg, R> = ReturnType<typeof filteredInput<Msg, R>>;
