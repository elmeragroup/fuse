/**
 * The heading, description and error frame every labeled Fuse composite draws around its control,
 * as React Fuse's package-private `FieldFrame` does. It has no kit module: it is Fuse's `Field` on
 * the kit's `Field`, with React Fuse's frame recipe, and each composite keeps exactly one field.
 *
 * **Compatibility with React Fuse**
 *
 * - Shape: a function over the kit's Field that returns the Fuse Field call. The composite calls it
 *   with the labeled options its consumer gave, the field's state and a `view`, which gets the
 *   field's parts and `draw`. `draw` lays the frame out around the composite's body: the label row,
 *   then the body with the error under it, then the description.
 * - Headings, the kit's three field shapes:
 *   - `label` draws the kit's `label`, which names one `control` through `for`.
 *   - `legend` draws a `<fieldset>` around the frame and the kit's `legend` in the label row, at
 *     the label text size. The fieldset and the composite's `group` point at the legend, as Base
 *     UI's fieldset and radio group do, and the group lists the description and the shown error in
 *     its `aria-describedby`, as Base UI's does. Without a label the group is the kit's
 *     `focusWithin`, which tracks its focus as `group` does and points at no legend.
 *   - `own` is for a control whose focus moves into a popup, such as a select: the root is the
 *     kit's `focusWithin`, and `draw` takes the control's own label part as the heading, which it
 *     draws with the field label's classes and slot. The kit's `label` would point `for` at nothing.
 * - Label row: the heading, the composite's `status`, and the crossfade between the pending spinner
 *   and the success check, which wins over the spinner. Without a label and a status the row is
 *   left out. A hidden label is visually hidden and keeps the name; the row goes with it unless a
 *   status needs it.
 * - Layout: `variant` and `empty` write `data-variant` and `data-empty` on the root, `className`
 *   joins the root's classes, `classNames` gives the label row, the heading, the description and a
 *   content wrapper their classes, and `descriptionBeside` puts the error under that wrapper, as
 *   React Fuse's props of the same meaning do.
 * - Messages: `errorMessage` shows while the field is invalid and enabled. A required field that is
 *   invalid and empty shows `requiredMessage` instead when there is no `errorMessage`, else the
 *   message for a missing value in `locale`, or the nearest `LocaleProvider`'s, as React Fuse's
 *   `Field.Error` words `valueMissing`.
 *
 * **Decided differences from React Fuse**
 *
 * - `errorMessage` shows only while the field is invalid, so React Fuse's
 *   `isErrorMessageAlwaysShown` has no counterpart. React Fuse shows the message whenever it is
 *   given and asks for `isInvalid` beside it; the kit's error part exists only while its field is
 *   invalid, which keeps the control's `aria-describedby` in step with what is shown.
 * - An invalid field with no message for its state draws its error hidden and without the alert
 *   role, so the control's `aria-describedby` points at an element that says nothing. React Fuse
 *   words the browser's failed constraint and omits the error otherwise; the kit has no
 *   `ValidityState`, and its control points at the error's id while the field is invalid.
 * - No `name` and no `legendId`: the kit's Field reads no `Form` errors by name, and it generates
 *   the legend's id, which the frame points the fieldset and the group at.
 * - The legend's fieldset carries no `aria-describedby`, as in React Fuse; the description and the
 *   error describe the group and its members.
 * - Two framed composites in one view each need a `key`, as two kit Fields do.
 */
import { LocalizedStringFormatter } from "@internationalized/string";
import * as Predicate from "effect/Predicate";
import type * as Html from "effect/ui/html/Html";
import * as View from "effect/ui/View";

import { fieldFrameVariants } from "@elmeragroup/fuse-core/components/field/field-frame-variants";
import { fieldVariants } from "@elmeragroup/fuse-core/components/field/field-variants";
import { fieldStrings } from "@elmeragroup/fuse-core/components/field/intl/index";
import { Check } from "@elmeragroup/fuse-core/icons/phosphor/check";
import { SpinnerGap } from "@elmeragroup/fuse-core/icons/phosphor/spinner-gap";
import { cn } from "@elmeragroup/fuse-core/styles/cn";
import {
  iconCrossfadeHidden,
  iconCrossfadeShown,
  iconCrossfadeTransition,
} from "@elmeragroup/fuse-core/styles/utils";

import { Field } from "../field";
import type { FieldParts } from "../field";
import { DEFAULT_LOCALE, makeLocaleReader } from "./locale-reader";
import { phosphorIcon } from "./phosphor-icon";
import { styled } from "./styled";
import type { TagBuilder } from "./styled";

const LocaleReader = makeLocaleReader("FieldFrame");

const slots = fieldFrameVariants();
const legendDescriptionSlots = fieldFrameVariants({ legendDescription: true });
const fieldSlots = fieldVariants();
const spinner = phosphorIcon(SpinnerGap);
const check = phosphorIcon(Check);

/**
 * The labeled options a Fuse composite takes and hands to its frame, as React Fuse's composites
 * take `label`, `isLabelHidden`, `description`, `errorMessage`, `requiredMessage`, `isPending` and
 * `isSuccess`.
 *
 * @template Msg - The message the composite's view sends.
 */
export type FieldFrameOptions<Msg> = {
  /** The visible heading, which names the control. Without it, name the control with `aria-label`. */
  readonly label?: string | undefined;
  /** Whether the heading is visually hidden. It still names the control. */
  readonly labelHidden?: boolean | undefined;
  /** Supporting copy, drawn as the field's description. */
  readonly description?: View.Input<Msg> | undefined;
  /** The error copy, drawn as the field's error while the field is invalid. */
  readonly errorMessage?: View.Input<Msg> | undefined;
  /**
   * The message for a required value left empty. It shows in place of the locale's message while
   * the field is invalid, required and empty. `errorMessage` shows in place of it.
   */
  readonly requiredMessage?: View.Input<Msg> | undefined;
  /** Whether a spinner shows at the end of the label row. The row shows even without `label`. */
  readonly pending?: boolean | undefined;
  /**
   * Whether a check shows at the end of the label row, in place of the `pending` spinner. The row
   * shows even without `label`.
   */
  readonly success?: boolean | undefined;
};

/** Which of the locale's messages a missing value shows: a value's, a choice's, or a checkbox's. */
export type MissingValueKind = "value" | "choice" | "checkbox";

/** The locale's message for each kind of missing value. */
const MISSING_KEYS = {
  value: "valueMissing",
  choice: "valueMissingChoice",
  checkbox: "valueMissingCheckbox",
} as const;

/**
 * The locale's message for a missing value of `kind`, as the frame shows it.
 *
 * @param locale - The locale of the message.
 * @param kind - Which kind of value is missing.
 * @returns The message.
 */
export const missingValueMessage = (locale: string, kind: MissingValueKind): string =>
  new LocalizedStringFormatter(locale, fieldStrings).format(MISSING_KEYS[kind]);

/**
 * How the frame is headed: a `label` for one control, a `legend` for a group, or the control's
 * `own` label part for a control whose focus moves into a popup.
 */
export type FieldFrameHeading = "label" | "legend" | "own";

/** The field state a composite gives its frame: the kit Field's props, and `required`. */
export type FieldFrameState = {
  /** The control's id, which the label points at. Generated when left out. */
  readonly id?: string | undefined;
  readonly invalid?: boolean | undefined;
  readonly disabled?: boolean | undefined;
  readonly dirty?: boolean | undefined;
  /** Whether the field holds a value. A required, invalid field that is not filled is missing one. */
  readonly filled?: boolean | undefined;
  /** Whether the field needs a value. */
  readonly required?: boolean | undefined;
};

/** The classes a composite gives the frame's parts, as React Fuse's `FieldFrameClassNames`. */
export type FieldFrameClassNames = {
  /** The label row. */
  readonly labelRow?: string | undefined;
  /** The label, the legend, or the composite's own heading. */
  readonly label?: string | undefined;
  /**
   * The wrapper around the body, its error and its description, with this string as its exact
   * class. Without it the frame draws no wrapper, and they are the root's or the fieldset's
   * children.
   */
  readonly content?: string | undefined;
  /** The description. */
  readonly description?: string | undefined;
};

/**
 * Lays the frame out around the composite's body. With the `own` heading it takes the body and the
 * control's label part, such as `() => select.label(h.div)`, as functions. The frame builds the
 * label part only when it has a label, and before the body, because the kit's control points its
 * parts at the label only once the label part is built, and at a label never drawn otherwise.
 *
 * @template Msg - The message the composite's view sends.
 * @template H - The frame's heading.
 */
export type FieldFrameDraw<Msg, H extends FieldFrameHeading> = H extends "own"
  ? <R = never>(
      body: () => View.Input<Msg, R>,
      heading: () => TagBuilder<Msg, never, "div">
    ) => View.Content<Msg, R>
  : <R = never>(body: View.Input<Msg, R>) => View.Content<Msg, R>;

/**
 * The parts a frame gives its composite: the Fuse Field's parts, where `group` points at the
 * legend and lists the description and the error, and `draw`.
 *
 * @template Msg - The message the composite's view sends.
 * @template H - The frame's heading.
 */
export type FieldFrameParts<Msg, H extends FieldFrameHeading = FieldFrameHeading> = FieldParts & {
  /** Lays the frame out around the composite's `body`, in React Fuse's order. */
  readonly draw: FieldFrameDraw<Msg, H>;
};

/**
 * What `FieldFrame` takes.
 *
 * @template Msg - The message the composite's view sends.
 * @template RV - What the composite's view requires.
 * @template H - The frame's heading.
 */
export type FieldFrameConfig<Msg, RV, H extends FieldFrameHeading> = {
  /** The field's key, the composite's own. */
  readonly key?: string | undefined;
  /** How the frame is headed. */
  readonly heading: H;
  /** The labeled options the consumer gave the composite. */
  readonly options: FieldFrameOptions<Msg>;
  /** The field's state. */
  readonly state: FieldFrameState;
  /** A component-owned status at the end of the label row, such as a radio group's spinner. */
  readonly status?: View.Input<Msg> | undefined;
  /** Which of the locale's messages a missing value shows. `value` when left out. */
  readonly missing?: MissingValueKind | undefined;
  /** The locale the missing value's message is in. The nearest `LocaleProvider`'s when left out. */
  readonly locale?: string | undefined;
  /** Written as the root's `data-variant`, as TextField's card writes it. */
  readonly variant?: string | undefined;
  /** Whether the composite's value is empty, written as the root's `data-empty`. */
  readonly empty?: boolean | undefined;
  /** Extra classes, merged onto the root. */
  readonly className?: string | undefined;
  /** Per-part classes. */
  readonly classNames?: FieldFrameClassNames | undefined;
  /**
   * Whether the content wrapper lays the description out beside the body, so the error goes under
   * the wrapper instead of joining it.
   */
  readonly descriptionBeside?: boolean | undefined;
  readonly view: (parts: FieldFrameParts<Msg, H>) => View.Content<NoInfer<Msg>, RV>;
};

/**
 * Splits a token list, such as an `aria-describedby` value.
 *
 * @param value - The attribute's value, empty when it is absent.
 * @returns Its tokens.
 */
const tokens = (value: string): ReadonlyArray<string> => value.split(/\s+/).filter((token) => token !== "");

/**
 * Writes a token list, or removes the attribute when it is empty.
 *
 * @param list - The tokens.
 * @returns The attribute's value.
 */
const joined = (list: ReadonlyArray<string>): string | undefined =>
  list.length === 0 ? undefined : list.join(" ");

/**
 * Whether a view input draws something.
 *
 * @param input - The input.
 * @returns `false` for `undefined`, `null` and `false`.
 */
const drawn = <Msg>(input: View.Input<Msg> | undefined): boolean =>
  input !== undefined && input !== null && input !== false;

/**
 * Draws React Fuse's FieldFrame on the kit's Field. It returns the Fuse Field call's own result.
 *
 * @template Msg - The message the composite's view sends.
 * @template RV - What the composite's view requires.
 * @template H - The frame's heading.
 * @param h - The consumer's view helper.
 * @param config - The heading, the labeled options, the state, the layout and the composite's `view`.
 * @returns The kit field.
 */
export const FieldFrame = <Msg, RV = never, H extends FieldFrameHeading = FieldFrameHeading>(
  h: Html.H<Msg>,
  config: FieldFrameConfig<Msg, RV, H>
) => {
  const {
    key,
    heading,
    options,
    state,
    status,
    missing = "value",
    locale,
    variant,
    empty = false,
    className,
    classNames = {},
    descriptionBeside = false,
    view,
  } = config;
  const { label, labelHidden = false, description, errorMessage, requiredMessage } = options;
  const pending = options.pending === true;
  const success = options.success === true;
  const hasLabel = label !== undefined && label !== "";
  const hasDescription = drawn(description);
  const hasCrossfade = pending || success;
  const hasStatus = drawn(status) || hasCrossfade;
  const isMissing = state.invalid === true && state.required === true && state.filled !== true;
  // A visible legend gives up its margin above a description, which cancels the fieldset's gap.
  const legendDescription = heading === "legend" && hasLabel && !labelHidden && hasDescription;
  // An attribute written as `undefined` is left off the element.
  const rootAttributes = { "data-variant": variant, "data-empty": empty ? "" : undefined };
  return Field<Msg, RV>(h, {
    key,
    props: {
      id: state.id,
      invalid: state.invalid,
      disabled: state.disabled,
      dirty: state.dirty,
      filled: state.filled,
      described: hasDescription ? true : undefined,
    },
    legend: "label",
    view: (field) => {
      // The kit writes its generated ids on the parts, so a part applied to a throwaway builder
      // reads them: the fieldset and the group point at the legend, and the group at the
      // description and the shown error, as Base UI's fieldset and group do.
      const legendId = String(field.legend(h.div).elementAttrs.id);
      const descriptionId = hasDescription ? String(field.description(h.p).elementAttrs.id) : undefined;
      // `undefined` unless the field is invalid and enabled.
      const errorElement = field.error(h.div);
      const group: FieldParts["group"] = View.wrapPart(
        field.group,
        <B extends View.PartTarget<string>>(element: B): ReturnType<B["attr"]> => {
          // Without a legend, `focusWithin` tracks the group's focus as `group` does, and points
          // `aria-labelledby` at nothing, where `group` would point it at a legend never drawn.
          const grouped: unknown = hasLabel ? field.group(element) : field.focusWithin(element);
          if (!(grouped instanceof View.ElementBuilder))
            throw new Error("A part takes an element builder, such as h.div");
          const errorId = errorElement === undefined ? undefined : String(errorElement.elementAttrs.id);
          const ids = [descriptionId, errorId].filter((id): id is string => id !== undefined);
          const out = grouped.forward((node) =>
            node.attr(
              "aria-describedby",
              joined([...tokens(String(node.elementAttrs["aria-describedby"] ?? "")), ...ids])
            )
          );
          // SAFETY: `forward` returns a copy of the same builder class and tag, the type its `attr` returns.
          return out as ReturnType<B["attr"]>;
        }
      );
      const missingMessage = (resolved: string) => missingValueMessage(resolved, missing);
      const errorText = errorMessage ?? (isMissing ? requiredMessage : undefined);
      const error =
        errorElement === undefined
          ? null
          : drawn(errorText)
            ? errorElement.children(errorText)
            : !isMissing
              ? errorElement.attrs({ role: undefined, hidden: "" })
              : locale !== undefined
                ? errorElement.children(missingMessage(locale))
                : LocaleReader(h, {
                    key: "required-message",
                    view: (reader) => errorElement.children(missingMessage(reader.locale ?? DEFAULT_LOCALE)),
                  });
      const descriptionNode = hasDescription
        ? field
            .description(
              h.p.class(
                cn(
                  legendDescription ? legendDescriptionSlots.description() : slots.description(),
                  classNames.description
                )
              )
            )
            .children(description)
        : null;
      const headingClass = cn(
        labelHidden && "sr-only",
        legendDescription && legendDescriptionSlots.label(),
        classNames.label
      );
      const crossfade = hasCrossfade
        ? h.div.class(slots.status()).children(
            spinner(h, {
              element: h.svg.class(
                cn(
                  slots.pendingMark(),
                  iconCrossfadeTransition,
                  success ? iconCrossfadeHidden : iconCrossfadeShown
                )
              ),
            }),
            check(h, {
              element: h.svg.class(
                cn(
                  slots.successMark(),
                  iconCrossfadeTransition,
                  success ? iconCrossfadeShown : iconCrossfadeHidden
                )
              ),
            })
          )
        : null;
      const layout = <R>(
        body: () => View.Input<Msg, R>,
        own: (() => TagBuilder<Msg, never, "div">) | undefined
      ) => {
        const headingNode = !hasLabel
          ? null
          : own !== undefined
            ? styled(own(), cn(fieldSlots.label(), headingClass), {
                "data-slot": "field-label",
                "data-field-heading": "",
              }).children(label)
            : heading === "legend"
              ? field.legend(h.div.class(headingClass)).children(label)
              : field.label(h.label.class(headingClass)).children(label);
        const labelRow =
          hasLabel || hasStatus
            ? h.div
                .class(cn(slots.labelRow(), labelHidden && !hasStatus && "sr-only", classNames.labelRow))
                .children(headingNode, status, crossfade)
            : null;
        // The error sits under the body, ahead of a trailing description. A description beside the
        // body shares the wrapper's row, so the error goes under the whole wrapper instead.
        const leading = heading === "legend" ? descriptionNode : null;
        const trailing = heading === "legend" ? null : descriptionNode;
        const inner = [leading, body(), descriptionBeside ? null : error, trailing] as const;
        const content =
          classNames.content === undefined ? inner : [h.div.class(classNames.content).children(...inner)];
        const framed = [labelRow, ...content, descriptionBeside ? error : null] as const;
        const rootElement = (heading === "own" ? field.focusWithin(h.div) : h.div).attrs(rootAttributes);
        if (heading === "legend") {
          const fieldset = h.fieldset.attrs({ "aria-labelledby": hasLabel ? legendId : undefined });
          return field
            .root(rootElement.class(cn(className)))
            .children(styled(fieldset, fieldSlots.set(), { "data-slot": "field-set" }).children(...framed));
        }
        return field.root(rootElement.class(cn(slots.root(), className))).children(...framed);
      };
      // SAFETY: TypeScript cannot narrow the conditional draw type by the heading's value. The
      // closure covers both shapes: under the `own` heading the body and the label part arrive as
      // functions, and under the others the body arrives as itself. A view input is never a
      // function, so a function body is the `own` shape.
      const draw = (<R>(
        body: View.Input<Msg, R> | (() => View.Input<Msg, R>),
        own?: () => TagBuilder<Msg, never, "div">
      ) => layout(() => (Predicate.isFunction(body) ? body() : body), own)) as FieldFrameDraw<Msg, H>;
      return view({ ...field, group, draw });
    },
  });
};
