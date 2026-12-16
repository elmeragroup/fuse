/**
 * Fuse's RadioGroup and RadioItemGroup for Effect UI: the kit's `RadioGroup`, its group, radios and
 * indicator drawn from Fuse's radio and selection-group recipes, and the rows built on them.
 *
 * **Compatibility with React Fuse**
 *
 * - Kit shape: a headless component from a Schema factory, as the kit's. `makeRadioGroup({ value })`
 *   creates the group for the values the schema describes, on the kit group the kit's
 *   `makeRadioGroup` creates for that schema, and `RadioGroup` is
 *   `makeRadioGroup({ value: Schema.String })`. The consumer owns `value` and stores what `Picked`
 *   asks for. `items` lists every radio in navigation order, with its `disabled` and `readOnly`
 *   flags. Each call returns the group's Fuse Field, with the kit group inside it.
 * - Parts and their `data-slot`: `root` is `radio-group` with `data-direction`, laid out by the
 *   group's `orientation`. `radio` is the 16px circle, `radio-group-item` with its skeleton part,
 *   and `indicator` is `radio-group-indicator`, as React Fuse writes them. The kit's radio is a
 *   native `<button role="radio">`; Base UI's is a `<span>` with a hidden radio input beside it.
 *   Both CSS paths reset a button that has a `data-slot`, and the accessible name is the same.
 * - Composed parts: `radioWithDot` draws the circle with the indicator and its dot, as React Fuse's
 *   `RadioGroupItem` does. `radioRow` draws React Fuse's `Radio`: a `field-item` row whose `<label>`
 *   wraps the circle and the label's content, so a click anywhere on the label picks the radio.
 *   `iconButton` draws React Fuse's `RadioIconButton` on the kit's `radio` part, at its `size`.
 * - Rows: `radioItem` draws React Fuse's `RadioItem`, a `SelectionItem.Shell` in the `radio-item`
 *   slot around the circle `radioWithDot` draws. A group shares its `orientation` with the rows
 *   below it, so a vertical group joins them into one card. `makeRadioItemGroup` and
 *   `RadioItemGroup` draw React Fuse's `RadioItemGroup`: the same group, whose `list` part is the
 *   `role="list"` its rows are items of.
 * - Frame: the group draws its own Fuse Field through Fuse's FieldFrame with a legend, as React
 *   Fuse's draws its `FieldFrame` with `heading="legend"`: a `field-set` fieldset holds the label
 *   row, the description, the radiogroup and the error. `label` is the `field-legend` at the label
 *   text size, which names the fieldset and the radiogroup; without it, name the radiogroup with an
 *   `aria-label` on the root's builder. The description and the shown error describe the
 *   radiogroup and each radio. `labelHidden` hides the legend visually and keeps the name.
 * - Pending: `pending` is React Fuse's `isPending`. It writes `aria-busy` on the radiogroup and
 *   shows a decorative spinner at the end of the label row, which shows even without `label`.
 * - Indicator: the kit draws it only while its radio is checked or animating out, as Base UI mounts
 *   it only while checked.
 * - Field and forms: the root is the field's `group` and each radio one of its `member`s, as the
 *   kit documents, so the consumer draws them on plain builders. `invalid` writes `aria-invalid`
 *   on the radiogroup and `data-invalid` on the radiogroup, each radio, its indicator and each
 *   row, as Base UI's Field does, and shows `errorMessage`. The recipe's invalid face selects it on
 *   the radio. A required group that is invalid with nothing picked shows `requiredMessage`, else
 *   the locale's message for a missing choice. A disabled `FieldSet` around the group disables
 *   it. With `name`, the kit keeps the picked value in one hidden input inside the radiogroup,
 *   drawn from the model, so a native form reset cannot move it away from what the group shows.
 *   React Fuse resyncs Base UI's inputs after a reset instead.
 * - Validation: `required` sets `aria-required` and adds a native checkbox inside the group
 *   when it has an enabled radio. An empty required group blocks native form submission, as in
 *   React Fuse. To validate in `update`, use Fuse's `Form` or set `novalidate` on the form.
 * - Focus and keys: the kit's roving tab stop. Arrow keys move focus and pick the next enabled
 *   radio, wrapping at the ends, and Tab leaves the group, as in React Fuse. A read-only group moves
 *   focus without picking.
 *
 * **Decided differences from React Fuse**
 *
 * - The value lives in the consumer's model: `Picked` asks for the next value. There is no
 *   `defaultValue` or `onChange`, and `items` lists the radios, because the kit reads no options
 *   from the page. A radio drawn for a value that is not in `items` throws.
 * - `errorMessage` shows only while `invalid` is set, as Fuse's FieldFrame records.
 * - A call returns the group's Fuse Field, not the kit group's own result, because React Fuse's
 *   RadioGroup is a labeled composite and the frame is the Field around the kit's group. Two groups
 *   in one view each need a `key`, which names the Field.
 * - The radios carry no `aria-invalid`: the kit keeps validity on the radiogroup. Base UI writes it
 *   on every radio.
 * - `RadioItem` is the group's `radioItem` part, as `Radio` is `radioRow`, because the kit draws a
 *   radio only through its group's parts. Its row options are `SelectionItem.Shell`'s, so
 *   `controlPosition` and `subSectionSelectable` are spelled as there, and the row's disabled state
 *   is its item's `disabled` in `items`, not an `isDisabled` of its own.
 * - RadioItemGroup draws its list as a part, `list`, which the rows go in. React Fuse's draws it
 *   around its children.
 */
import * as Schema from "effect/Schema";
import type * as Component from "effect/ui/Component";
import type * as Html from "effect/ui/html/Html";
import { makeRadioGroup as makeKitRadioGroup } from "effect/ui/kit";
import type {
  RadioGroup as KitStringRadioGroup,
  RadioGroupEvents as KitRadioGroupEvents,
  RadioGroupProps as KitRadioGroupProps,
} from "effect/ui/kit";
import type * as View from "effect/ui/View";

import {
  radioIconButtonVariants,
  radioRowVariants,
  radioVariants,
} from "@elmeragroup/fuse-core/components/radio-group/radio-group-variants";
import { selectionGroupOrientationVariants } from "@elmeragroup/fuse-core/components/selection-item/selection-item-variants";
import type { SelectionItemGroupOrientation } from "@elmeragroup/fuse-core/components/selection-item/selection-item-variants";
import { SpinnerGap } from "@elmeragroup/fuse-core/icons/phosphor/spinner-gap";

import { failureBoundary } from "./internal/failure-boundary";
import { FieldFrame } from "./internal/field-frame";
import type { FieldFrameOptions, FieldFrameParts } from "./internal/field-frame";
import { phosphorIcon } from "./internal/phosphor-icon";
import { SelectionGroupLayout, selectionListPart } from "./internal/selection-layout";
import { styled } from "./internal/styled";
import type { TagBuilder } from "./internal/styled";
import { SelectionItem } from "./selection-item";
import type { SelectionItemShellOptions } from "./selection-item";

const slots = radioVariants();
const rowSlots = radioRowVariants();
const spinner = phosphorIcon(SpinnerGap);

/** How the radios line up: stacked `--surface-gap-sm` apart, or wrapped in a row `--surface-gap-lg` apart. */
export type RadioGroupOrientation = SelectionItemGroupOrientation;

/** The icon button's size, matching Button's icon sizes. */
export type RadioIconButtonSize = NonNullable<
  NonNullable<Parameters<typeof radioIconButtonVariants>[0]>["size"]
>;

/** The kit radio group for values of type `V`. */
type KitRadioGroupOf<V extends string> = ReturnType<typeof makeKitRadioGroup<V>>;

type KitParts<V extends string> = Component.Headless.Parts<KitRadioGroupOf<V>>;

/**
 * Options for a group's `radioItem` part: the radio's value and the button it is drawn on, and the
 * row's options from `SelectionItem.Shell`.
 *
 * @template Msg - The message the row sends.
 * @template R - What the row's content requires.
 * @template V - The values the group holds.
 */
export type RadioItemOptions<Msg, R, V extends string> = Pick<
  SelectionItemShellOptions<Msg, R>,
  "key" | "controlPosition" | "subSectionSelectable" | "element" | "children" | "subSections"
> & {
  /** The value the group takes when this row is picked. */
  readonly value: V;
  /** The button the circle is drawn on. `h.button` when left out. */
  readonly control?: TagBuilder<Msg, R, "button"> | undefined;
};

/**
 * The parts a Fuse radio group gives its `view`: the kit group's state and its `root`, `radio` and
 * `indicator` parts drawn from Fuse's recipe, with the same names and signatures, and
 * `radioWithDot`, `radioRow`, `iconButton` and `radioItem`, which draw React Fuse's
 * `RadioGroupItem`, `Radio`, `RadioIconButton` and `RadioItem`. `root` is the field's group and
 * each radio one of its members.
 *
 * @template Msg - The message the group's view sends.
 * @template V - The values the group holds.
 */
export type RadioGroupParts<Msg, V extends string = string> = KitParts<V> & {
  /**
   * The consumer's `h.button`, drawn as the 16px circle with the indicator and its 8px dot while
   * the radio is checked, as React Fuse's `RadioGroupItem` draws it.
   */
  readonly radioWithDot: <R = never>(options: {
    readonly element: TagBuilder<Msg, R, "button">;
    readonly value: V;
  }) => TagBuilder<Msg, R, "button">;
  /**
   * The consumer's `h.div`, drawn as React Fuse's `Radio`: a `field-item` row whose `<label>` wraps
   * the circle and `label`, so a click anywhere on the label picks the radio. A disabled radio dims
   * the circle and the label's content once each.
   */
  readonly radioRow: <R = never, const C extends ReadonlyArray<View.Input<Msg, unknown>> = []>(
    options: {
      readonly element: TagBuilder<Msg, R, "div">;
      readonly value: V;
      /** The button the circle is drawn on. `h.button` when left out. */
      readonly control?: TagBuilder<Msg, R, "button"> | undefined;
    },
    ...label: C
  ) => TagBuilder<Msg, R | View.Requirements<C[number]>, "div">;
  /**
   * The consumer's `h.button`, drawn as React Fuse's `RadioIconButton` at `size`, `icon` when left
   * out. Name it with an `aria-label`, because it shows only an icon.
   */
  readonly iconButton: <R = never>(options: {
    readonly element: TagBuilder<Msg, R, "button">;
    readonly value: V;
    readonly size?: RadioIconButtonSize | undefined;
  }) => TagBuilder<Msg, R, "button">;
  /**
   * React Fuse's `RadioItem`: a `SelectionItem.Shell` in the `radio-item` slot around the circle
   * that `radioWithDot` draws. The label row's text names the radio, and a click anywhere on it
   * picks the radio. The row shows as disabled while its item in `items` is disabled. Draw its
   * content with `SelectionItem`'s parts. In a vertical group the rows join into one card; in a
   * RadioItemGroup's `list` each row is a `listitem`. A row's `key` is its `value` unless given.
   */
  readonly radioItem: <R = never>(
    options: RadioItemOptions<Msg, R, V>
  ) => ReturnType<typeof SelectionItem.Shell<Msg, R>>;
};

/**
 * Options for a Fuse radio group: the kit's, the labeled frame's, Fuse's `orientation`, and a `view`
 * over the styled parts.
 *
 * @template V - The values the group holds.
 * @template Msg - The message the group's view sends.
 * @template RV - What the view requires.
 * @template RF - What the fallback requires.
 */
export type RadioGroupOptions<V extends string, Msg, RV, RF> = View.Child.Options<
  KitRadioGroupProps<V>,
  KitRadioGroupEvents<V>,
  NoInfer<Msg>
> &
  Omit<FieldFrameOptions<Msg>, "pending" | "success"> & {
    /** Shown if the group fails, until its key changes, as the kit's. It does not depend on the values. */
    readonly fallback?: Parameters<typeof KitStringRadioGroup<Msg, never, RF>>[1]["fallback"];
    /** How the radios line up. `vertical` when left out. */
    readonly orientation?: RadioGroupOrientation | undefined;
    /**
     * Whether the options are still loading. A pending group writes `aria-busy` on its radiogroup and
     * shows a decorative spinner at the end of the label row, which shows even without `label`.
     */
    readonly pending?: boolean | undefined;
    readonly view: (parts: RadioGroupParts<Msg, V>) => View.Content<NoInfer<Msg>, RV>;
  };

/**
 * The parts a Fuse radio item group gives its `view`: the group's parts, and `list`, the
 * `role="list"` its `radioItem` rows go in.
 *
 * @template Msg - The message the group's view sends.
 * @template V - The values the group holds.
 */
export type RadioItemGroupParts<Msg, V extends string = string> = RadioGroupParts<Msg, V> & {
  /**
   * The list of rows: a vertical list is one connected card, and a horizontal list wraps its rows
   * `--surface-gap-lg` apart. It takes the consumer's builder, such as `h.div`.
   */
  readonly list: <B extends View.PartTarget<string>>(element: B) => ReturnType<B["attr"]>;
};

/** Options for a Fuse radio item group: a radio group's options, with a `view` that also gets `list`. */
export type RadioItemGroupOptions<V extends string, Msg, RV, RF> = Omit<
  RadioGroupOptions<V, Msg, RV, RF>,
  "view"
> & {
  readonly view: (parts: RadioItemGroupParts<Msg, V>) => View.Content<NoInfer<Msg>, RV>;
};

/**
 * Fuse's parts over the kit group's parts.
 *
 * @param h - The consumer's view helper.
 * @param group - The kit group's parts.
 * @param frame - The frame's parts: the group is the field's group, and each radio a member.
 * @param options - The group's props, its orientation and whether it is pending.
 * @returns The parts a Fuse radio group gives its view.
 */
const fuseParts = <V extends string, Msg>(
  h: Html.H<Msg>,
  group: KitParts<V>,
  frame: FieldFrameParts<Msg>,
  options: {
    readonly props: KitRadioGroupProps<V>;
    readonly orientation: RadioGroupOrientation;
    readonly pending: boolean;
  }
): RadioGroupParts<Msg, V> => {
  const { props, orientation, pending } = options;
  // The kit keeps `aria-invalid` on the radiogroup, so each radio takes the invalid face from
  // `data-invalid`, as a radio in an invalid Field does through `field.member`. The group, the
  // rows and the indicator carry it too, as Base UI's Field writes it on them.
  const invalidState: Readonly<Record<string, string>> = group.invalid ? { "data-invalid": "" } : {};
  const busy: Readonly<Record<string, string>> = pending ? { "aria-busy": "true" } : {};
  const root: KitParts<V>["root"] = (element) =>
    group.root(
      styled(frame.group(element), selectionGroupOrientationVariants({ orientation }).group(), {
        ...invalidState,
        ...busy,
        "data-slot": "radio-group",
        "data-direction": orientation,
      })
    );
  const radio: KitParts<V>["radio"] = (radioOptions) =>
    group.radio({
      ...radioOptions,
      element: styled(frame.member(radioOptions.element), slots.root(), {
        ...invalidState,
        "data-slot": "radio-group-item",
        "data-skeleton-part": "radio-group-item",
      }),
    });
  const indicator: KitParts<V>["indicator"] = (indicatorOptions) =>
    group.indicator({
      ...indicatorOptions,
      element: styled(indicatorOptions.element, slots.indicator(), {
        ...invalidState,
        "data-slot": "radio-group-indicator",
      }),
    });
  const radioWithDot: RadioGroupParts<Msg, V>["radioWithDot"] = ({ element, value }) =>
    radio({ element, value }).children(
      indicator({ element: h.span, value })?.children(h.span.class(slots.dot()))
    );
  return {
    ...group,
    root,
    radio,
    indicator,
    radioWithDot,
    radioRow: ({ element, value, control = h.button }, ...label) =>
      styled(element, rowSlots.root(), { ...invalidState, "data-slot": "field-item" }).children(
        h.label
          .class(rowSlots.label())
          .children(
            radioWithDot({ element: control, value }),
            h.span.class(rowSlots.content()).children(...label)
          )
      ),
    iconButton: ({ element, value, size = "icon" }) =>
      group.radio({
        element: styled(frame.member(element), radioIconButtonVariants({ size }), {
          ...invalidState,
          "data-slot": "radio-icon-button",
        }),
        value,
      }),
    radioItem: ({ value, control = h.button, ...shell }) =>
      SelectionItem.Shell(h, {
        ...shell,
        // Rows in one group hold distinct values, so two unkeyed rows are two paths.
        key: shell.key ?? value,
        slot: "radio-item",
        control: radioWithDot({ element: control, value }),
        disabled: props.items.some((item) => item.value === value && item.disabled === true),
      }),
  };
};

/**
 * Draws a radio group in its frame: a Fuse Field whose legend is the group's `label`, around the kit
 * group in Fuse's selection layout. The field's `disabled` covers a disabled `FieldSet` around it,
 * and the key names the field, so the kit group inside it needs none.
 *
 * @param h - The consumer's view helper.
 * @param KitRadioGroup - The kit group for the values.
 * @param options - The group's options without its `view`.
 * @param list - Whether the rows go in a `role="list"`.
 * @param view - Draws the group's parts.
 * @returns The kit field around the kit group.
 */
const framedGroup = <V extends string, Msg, RV, RF>(
  h: Html.H<Msg>,
  KitRadioGroup: KitRadioGroupOf<V>,
  options: Omit<RadioGroupOptions<V, Msg, RV, RF>, "view">,
  list: boolean,
  view: (parts: RadioGroupParts<Msg, V>) => View.Content<NoInfer<Msg>, RV>
) => {
  const {
    orientation = "vertical",
    pending = false,
    label,
    labelHidden,
    description,
    errorMessage,
    requiredMessage,
    key,
    ...kit
  } = options;
  return FieldFrame(h, {
    key,
    heading: "legend",
    options: { label, labelHidden, description, errorMessage, requiredMessage },
    state: {
      invalid: kit.props.invalid,
      disabled: kit.props.disabled,
      filled: kit.props.value !== null,
      required: kit.props.required,
    },
    status: pending ? spinner(h, { element: h.svg.class("animate-spin size-3") }) : undefined,
    missing: "choice",
    view: (frame) => {
      const props: KitRadioGroupProps<V> = { ...kit.props, disabled: frame.disabled };
      // Typed as the kit call's result, so the group's requirements stay the kit call's rather than
      // the narrower ones inferred through the layout.
      const group: ReturnType<typeof KitRadioGroup<Msg, RV, RF>> = KitRadioGroup(h, {
        ...kit,
        props,
        view: (parts) =>
          SelectionGroupLayout(h, {
            ...failureBoundary(kit),
            props: { orientation, list },
            view: () => view(fuseParts(h, parts, frame, { props, orientation, pending })),
          }),
      });
      return frame.draw(group);
    },
  });
};

/**
 * Creates Fuse's RadioGroup for the values a string-encoded schema describes, on the kit group
 * `makeRadioGroup` from `effect/ui/kit` creates for the same schema. Create it once at module level,
 * as the kit's: each call creates a new component. The group shares its `orientation` with the
 * `radioItem` rows below it.
 *
 * @template V - The values the group holds.
 * @param options - The schema of the group's values.
 * @returns The radio group, a function that returns its Fuse Field around the kit group.
 */
export const makeRadioGroup = <V extends string>(options: { readonly value: Schema.Codec<V, string> }) => {
  const KitRadioGroup = makeKitRadioGroup(options);
  return <Msg, RV = never, RF = never>(h: Html.H<Msg>, groupOptions: RadioGroupOptions<V, Msg, RV, RF>) => {
    const { view, ...rest } = groupOptions;
    return framedGroup(h, KitRadioGroup, rest, false, (parts) => view(parts));
  };
};

/** Fuse's RadioGroup for string values: {@link makeRadioGroup} over `Schema.String`, as the kit's `RadioGroup`. */
export const RadioGroup = makeRadioGroup({ value: Schema.String });

/**
 * Creates Fuse's RadioItemGroup for the values a string-encoded schema describes: a radio group for
 * `radioItem` rows, which go in its `list` part. The rows read the list's `listitem` role and the
 * group's `orientation`. Create it once at module level, as {@link makeRadioGroup}.
 *
 * @template V - The values the group holds.
 * @param options - The schema of the group's values.
 * @returns The radio item group, a function that returns its Fuse Field around the kit group.
 */
export const makeRadioItemGroup = <V extends string>(options: {
  readonly value: Schema.Codec<V, string>;
}) => {
  const KitRadioGroup = makeKitRadioGroup(options);
  return <Msg, RV = never, RF = never>(
    h: Html.H<Msg>,
    groupOptions: RadioItemGroupOptions<V, Msg, RV, RF>
  ) => {
    const { view, ...rest } = groupOptions;
    const list = selectionListPart(rest.orientation ?? "vertical");
    return framedGroup(h, KitRadioGroup, rest, true, (parts) => view({ ...parts, list }));
  };
};

/** Fuse's RadioItemGroup for string values: {@link makeRadioItemGroup} over `Schema.String`. */
export const RadioItemGroup = makeRadioItemGroup({ value: Schema.String });
