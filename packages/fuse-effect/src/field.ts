/**
 * Fuse's Field for Effect UI: the kit's `Field`, its root, label, legend, description and error
 * drawn from Fuse's field recipe, `FieldSet` on the kit's `Fieldset`, `FieldGroup` and
 * `FieldContent`.
 *
 * **Compatibility with React Fuse**
 *
 * - Kit shape: a headless component whose parts take the consumer's builders. The label names the
 *   control with `<label for>`; Base UI's Field uses `aria-labelledby`. The accessible name is the
 *   same.
 * - Parts: `field` with `data-orientation`, `field-label` with `data-field-heading`,
 *   `field-legend` with `data-variant`, `field-description`, `field-error`, `field-group` and
 *   `field-content`, as React Fuse writes them. `group` and `focusWithin` are the kit's, unstyled,
 *   as React Fuse styles no element in their place. `control` keeps the slot of the component drawn
 *   on it, such as `switch` or `input`. The kit writes the field's state as `data-invalid`,
 *   `data-disabled`, `data-touched`, `data-focused`, `data-dirty` and `data-filled` on the parts it
 *   draws; Base UI also writes them on a control's inner parts, such as a switch's thumb.
 * - Forms: the consumer validates in `update` and passes the outcome as `invalid`, or spreads the
 *   kit's `fieldValidationProps`. `error` returns `undefined` unless the field is invalid and
 *   enabled. React Fuse's `Field.Error` can show the browser's constraint message; here the message
 *   is the consumer's, such as a `Validation` rule's.
 * - Focus: the kit's `Form` focuses the first invalid control after a submit.
 * - Orientation: `vertical`, `horizontal` or `responsive`, which is vertical until the nearest
 *   `FieldGroup` is 28rem wide, then horizontal, as in React Fuse. An `error` or `description`
 *   placed directly in a horizontal root takes a full line below the label and the control. Beside
 *   such a message, an `Input`, `InputGroup` or `Textarea` moves below its label when the two do
 *   not fit on one line, and grows to fill the line when they do. A `Textarea` counts as 12rem wide
 *   for that, whatever it holds. A `Checkbox`, `Switch` or radio stays on its label's line. A text
 *   control sized with a width class, such as `w-10`, keeps that width. One sized with a breakpoint
 *   class such as `sm:w-24`, an inline style or the app's own CSS grows beside a message unless a
 *   `max-width`, such as `max-w-24`, caps it.
 * - Set and group: `FieldSet` is React Fuse's `Field.Set` on the kit's `Fieldset`: a native
 *   `<fieldset>` named by its legend, which disables every field inside it, and lists its description
 *   after the ids the consumer's own `aria-describedby` lists. `FieldGroup` is React Fuse's
 *   `Field.Group`, a column of fields with no kit module, drawn on the consumer's builder.
 * - Content: `FieldContent` is React Fuse's `Field.Content`, a column with no kit module, drawn on
 *   the consumer's builder from the same recipe slot. As a direct child of a horizontal root, or of
 *   a responsive one past its group's width, it aligns a checkbox, switch or radio beside it to the
 *   label's first line.
 * - Press layout hold: as React Fuse's does (#1344), the root holds its height from a press outside
 *   the focused field until that press's click lands, so a message the blur shows or removes, as
 *   the kit's `Validation` does in its `"onBlur"` mode, cannot move the pressed target. Both run
 *   core's `dom/press-layout-hold`; here a private headless part adds its mount to the root in a layer
 *   of its own, so the consumer's `onMount` on the root keeps its slot.
 *
 * **Decided differences from React Fuse**
 *
 * - `Field.Legend`'s `variant` is an option of the `Field` or `FieldSet` that draws the legend,
 *   `legend`, because the kit's `legend` part takes only the builder.
 * - A `FieldSet` holds one description, its `description` part, which describes the fieldset once
 *   `described` is set. React Fuse's `Field.Set` collects every `Field.Description` outside a
 *   field that it holds; the kit's `Fieldset` has no description part, so Fuse names the one it
 *   draws after the legend's id.
 */
import type * as Component from "effect/ui/Component";
import type * as Html from "effect/ui/html/Html";
import { Field as KitField, Fieldset as KitFieldset } from "effect/ui/kit";
import * as View from "effect/ui/View";

import { fieldLegendVariants, fieldVariants } from "@elmeragroup/fuse-core/components/field/field-variants";

import { describedAfter } from "./internal/described-by";
import { failureBoundary } from "./internal/failure-boundary";
import { PressLayoutHold } from "./internal/press-layout-hold";
import { styled } from "./internal/styled";

/**
 * How the label, control, description and error sit: stacked, side by side, or stacked until the
 * nearest `FieldGroup` is 28rem wide and side by side past it.
 */
export type FieldOrientation = NonNullable<NonNullable<Parameters<typeof fieldVariants>[0]>["orientation"]>;

/** A legend's text size: `legend` titles a set at 16px on a 24px line, `label` matches a field label. */
export type FieldLegendVariant = NonNullable<
  NonNullable<Parameters<typeof fieldLegendVariants>[0]>["variant"]
>;

/**
 * The parts a Fuse field gives its `view`: the kit field's own parts and state, with the same types,
 * where `root`, `label`, `legend`, `description` and `error` draw Fuse's field recipe on the builder given.
 */
export type FieldParts = Component.Headless.Parts<typeof KitField>;

/** Options for `Field`: the kit's options, Fuse's `orientation` and `legend`, and a `view` over the styled parts. */
export type FieldOptions<Msg, RV, RF> = Omit<Parameters<typeof KitField<Msg, RV, RF>>[1], "view"> & {
  /** How the parts sit. `vertical` when left out. */
  readonly orientation?: FieldOrientation | undefined;
  /** The `legend` part's text size, written as its `data-variant`. `legend` when left out. */
  readonly legend?: FieldLegendVariant | undefined;
  readonly view: (parts: FieldParts) => View.Content<NoInfer<Msg>, RV>;
};

/**
 * Draws a legend from Fuse's legend recipe at `variant`.
 *
 * @param element - The consumer's builder.
 * @param variant - The legend's text size.
 * @returns The styled builder.
 */
const legendPart = <B extends View.PartTarget<string>>(element: B, variant: FieldLegendVariant) =>
  styled(element, fieldLegendVariants({ variant }), { "data-slot": "field-legend", "data-variant": variant });

/**
 * Fuse's Field drawn on the kit's field. It returns the kit call's own result.
 *
 * @template Msg - The message the field's view sends.
 * @template RV - What the view requires.
 * @template RF - What the fallback requires.
 * @param h - The consumer's view helper.
 * @param options - The kit's options, `orientation`, `legend` and the `view`.
 * @returns The kit field.
 */
export const Field = <Msg, RV = never, RF = never>(h: Html.H<Msg>, options: FieldOptions<Msg, RV, RF>) => {
  const { orientation = "vertical", legend = "legend", view, ...kit } = options;
  // React Fuse takes the root from the orientation and the other parts from the recipe's defaults.
  const slots = fieldVariants();
  const root = fieldVariants({ orientation }).root();
  // Typed as the kit call's result, so the field's requirements stay the kit call's rather than the
  // ones inferred through the hold.
  const kitField: ReturnType<typeof KitField<Msg, RV, RF>> = KitField(h, {
    ...kit,
    view: (field) =>
      PressLayoutHold(h, {
        ...failureBoundary(kit),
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
            legend: View.wrapPart(
              field.legend,
              <B extends View.PartTarget<string>>(element: B): ReturnType<B["attr"]> =>
                field.legend(legendPart(element, legend))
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
  return kitField;
};

/** The kit fieldset's parts. */
type KitFieldsetParts = Component.Headless.Parts<typeof KitFieldset>;

/**
 * The parts a Fuse field set gives its `view`: the kit fieldset's state and its `root` and `legend`
 * drawn from Fuse's recipe, with the same types, and `description`.
 */
export type FieldSetParts = KitFieldsetParts & {
  /**
   * The consumer's builder, such as `h.p`, drawn as the set's description. Draw it once, with
   * `described` set, so the fieldset points at it.
   */
  readonly description: <B extends View.PartTarget<string>>(element: B) => ReturnType<B["attr"]>;
};

/** Options for `FieldSet`: the kit fieldset's options, Fuse's `legend` and `described`, and a `view`. */
export type FieldSetOptions<Msg, RV, RF> = Omit<Parameters<typeof KitFieldset<Msg, RV, RF>>[1], "view"> & {
  /** The `legend` part's text size, written as its `data-variant`. `legend` when left out. */
  readonly legend?: FieldLegendVariant | undefined;
  /** Whether the view draws `description`, so the fieldset lists it in its `aria-describedby`. */
  readonly described?: boolean | undefined;
  readonly view: (parts: FieldSetParts) => View.Content<NoInfer<Msg>, RV>;
};

/**
 * Fuse's `Field.Set` drawn on the kit's fieldset: a native `<fieldset>` named by its legend, whose
 * `disabled` disables every Fuse `Field` inside it. It returns the kit call's own result.
 *
 * @template Msg - The message the set's view sends.
 * @template RV - What the view requires.
 * @template RF - What the fallback requires.
 * @param h - The consumer's view helper.
 * @param options - The kit fieldset's options, `legend`, `described` and the `view`.
 * @returns The kit fieldset.
 */
export const FieldSet = <Msg, RV = never, RF = never>(
  h: Html.H<Msg>,
  options: FieldSetOptions<Msg, RV, RF>
) => {
  const { legend = "legend", described = false, view, ...kit } = options;
  const slots = fieldVariants();
  return KitFieldset<Msg, RV, RF>(h, {
    ...kit,
    view: (set) => {
      // The kit keeps the legend's id to itself, and writes it on the legend part, so the
      // description takes an id from it that no other set can have.
      const descriptionId = `${String(set.legend(h.div).elementAttrs.id)}-description`;
      return view({
        ...set,
        root: View.wrapPart(
          set.root,
          <B extends View.PartTarget<"fieldset">>(element: B): ReturnType<B["attr"]> =>
            set.root(
              styled(described ? describedAfter(element, [descriptionId]) : element, slots.set(), {
                "data-slot": "field-set",
              })
            )
        ),
        legend: View.wrapPart(
          set.legend,
          <B extends View.PartTarget<string>>(element: B): ReturnType<B["attr"]> =>
            set.legend(legendPart(element, legend))
        ),
        description: (element) =>
          styled(element, slots.description(), { "data-slot": "field-description", id: descriptionId }),
      });
    },
  });
};

/**
 * Fuse's `Field.Group`: the consumer's builder, such as `h.div`, drawn as a column of fields with a
 * wider gap between fields than inside one. A field with the `responsive` orientation reads its
 * width. It has no kit module and keeps no state.
 *
 * @param element - The consumer's builder.
 * @returns The builder with the group's class and `data-slot`.
 */
export const FieldGroup = <B extends View.PartTarget<string>>(element: B): ReturnType<B["attr"]> =>
  styled(element, fieldVariants().group(), { "data-slot": "field-group" });

/**
 * Fuse's `Field.Content`: the consumer's builder, such as `h.div`, drawn as the column that holds a
 * label and its description or error beside a checkbox, switch or radio, 4px apart. It aligns the
 * control to the label's first line only as a direct child of the field's root. It has no kit
 * module and keeps no state.
 *
 * @param element - The consumer's builder.
 * @returns The builder with the content's class and `data-slot`.
 */
export const FieldContent = <B extends View.PartTarget<string>>(element: B): ReturnType<B["attr"]> =>
  styled(element, fieldVariants().content(), { "data-slot": "field-content" });
