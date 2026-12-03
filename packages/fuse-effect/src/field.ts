/**
 * Fuse's Field for Effect UI: the kit's `Field`, its root, label, description and error drawn from
 * Fuse's field recipe.
 *
 * **Compatibility with React Fuse**
 *
 * - Kit shape: a headless component whose parts take the consumer's builders. The label names the
 *   control with `<label for>`; Base UI's Field uses `aria-labelledby`. The accessible name is the
 *   same.
 * - Parts: `field` with `data-orientation`, `field-label` with `data-field-heading`,
 *   `field-description` and `field-error`, as React Fuse writes them. `control` keeps the slot of
 *   the component drawn on it, such as `switch` or `input`. The kit writes the field's state as
 *   `data-invalid`, `data-disabled`, `data-touched`, `data-focused`, `data-dirty` and `data-filled`
 *   on the parts it draws; Base UI also writes them on a control's inner parts, such as a switch's
 *   thumb.
 * - Forms: the consumer validates in `update` and passes the outcome as `invalid`, or spreads the
 *   kit's `fieldValidationProps`. `error` returns `undefined` unless the field is invalid and
 *   enabled. React Fuse's `Field.Error` can show the browser's constraint message; here the message
 *   is the consumer's, such as a `Validation` rule's.
 * - Focus: the kit's `Form` focuses the first invalid control after a submit.
 * - Orientation: `vertical` or `horizontal`. React Fuse's `responsive` switches by the width of its
 *   `Field.Group` container, which this package has no part for yet.
 * - Press layout hold: as React Fuse's does (#1344), the root holds its height from a press outside
 *   the focused field until that press's click lands, so a message the blur shows or removes, as
 *   the kit's `Validation` does in its `"onBlur"` mode, cannot move the pressed target. Both run
 *   core's `dom/press-layout-hold`; here a private headless part adds its mount to the root in a layer
 *   of its own, so the consumer's `onMount` on the root keeps its slot.
 */
import type * as Component from "effect/ui/Component";
import type * as Html from "effect/ui/html/Html";
import { Field as KitField } from "effect/ui/kit";
import * as View from "effect/ui/View";

import { fieldVariants } from "@elmeragroup/fuse-core/components/field/field-variants";

import { PressLayoutHold } from "./internal/press-layout-hold";
import { styled } from "./internal/styled";

/**
 * How the label, control, description and error sit: stacked or side by side. The recipe's
 * `responsive` orientation reads the width of React Fuse's `Field.Group`, which this package does
 * not have yet, so it is left out.
 */
export type FieldOrientation = Exclude<
  NonNullable<NonNullable<Parameters<typeof fieldVariants>[0]>["orientation"]>,
  "responsive"
>;

/**
 * The parts a Fuse field gives its `view`: the kit field's own parts and state, with the same types,
 * where `root`, `label`, `description` and `error` draw Fuse's field recipe on the builder given.
 */
export type FieldParts = Component.Headless.Parts<typeof KitField>;

/** Options for `Field`: the kit's options, Fuse's `orientation`, and a `view` over the styled parts. */
export type FieldOptions<Msg, RV, RF> = Omit<Parameters<typeof KitField<Msg, RV, RF>>[1], "view"> & {
  /** How the parts sit. `vertical` when left out. */
  readonly orientation?: FieldOrientation | undefined;
  readonly view: (parts: FieldParts) => View.Content<NoInfer<Msg>, RV>;
};

/**
 * Fuse's Field drawn on the kit's field. It returns the kit call's own result.
 *
 * @template Msg - The message the field's view sends.
 * @template RV - What the view requires.
 * @template RF - What the fallback requires.
 * @param h - The consumer's view helper.
 * @param options - The kit's options, `orientation` and the `view`.
 * @returns The kit field.
 */
export const Field = <Msg, RV = never, RF = never>(h: Html.H<Msg>, options: FieldOptions<Msg, RV, RF>) => {
  const { orientation = "vertical", view, ...kit } = options;
  // React Fuse takes the root from the orientation and the other parts from the recipe's defaults.
  const slots = fieldVariants();
  const root = fieldVariants({ orientation }).root();
  return KitField<Msg, RV, RF>(h, {
    ...kit,
    view: (field) =>
      PressLayoutHold(h, {
        view: (hold) =>
          view({
            ...field,
            root: View.wrapPart(
              field.root,
              <B extends View.PartTarget<string>>(element: B): ReturnType<B["attr"]> =>
                field.root(
                  hold.root(styled(element, root, { "data-slot": "field", "data-orientation": orientation }))
                )
            ),
            label: View.wrapPart(
              field.label,
              <B extends View.PartTarget<"label">>(element: B): ReturnType<B["attr"]> =>
                field.label(
                  styled(element, slots.label(), { "data-slot": "field-label", "data-field-heading": "" })
                )
            ),
            description: View.wrapPart(
              field.description,
              <B extends View.PartTarget<string>>(element: B): ReturnType<B["attr"]> =>
                field.description(styled(element, slots.description(), { "data-slot": "field-description" }))
            ),
            // The kit's `error` is a plain function, not a part, so there are no requirements to carry.
            error: <B extends View.PartTarget<string>>(element: B): ReturnType<B["attr"]> | undefined =>
              field.error(styled(element, slots.error(), { "data-slot": "field-error" })),
          }),
      }),
  });
};
