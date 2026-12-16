/**
 * Fuse's Checkbox, CheckboxGroup, CheckboxItem, CheckboxItemGroup and CheckboxDescription for Effect
 * UI: the kit's `Checkbox` and `CheckboxGroup` drawn from Fuse's checkbox and selection-group
 * recipes, and the row composites built on them.
 *
 * **Compatibility with React Fuse**
 *
 * - Kit shape: `Checkbox` and `CheckboxGroup` are the kit's headless components, and their parts
 *   take the consumer's builders, as the kit's do:
 *   `checkbox.root(h.button).children(checkbox.indicator(h.span))` and
 *   `checkboxGroup.root(h.div).children(...)`. React Fuse's Checkbox is one element, and its
 *   CheckboxGroup a labeled composite with `label`, `description` and `errorMessage`.
 * - Parts: `checkbox` with `data-skeleton-part`, `checkbox-indicator`, and `checkbox-group` with
 *   `data-direction`, as React Fuse writes them. The kit's root is a native
 *   `<button role="checkbox">` with its hidden input inside, named by a `<label for>` or a wrapping
 *   `<label>`; Base UI's is a `<span>` with a sibling input, named through `aria-labelledby`. Both
 *   CSS paths reset a button that has a `data-slot`, and the accessible name is the same.
 * - Indicator: the part draws React Fuse's `Check`, or `Minus` while indeterminate, only while the
 *   box is checked or indeterminate. The kit keeps the indicator wherever the view draws it, so an
 *   unchecked box holds an empty indicator, where Base UI's unmounts it.
 * - Forms: the kit's hidden input submits `value`, `"on"` by default, under `name` while the box is
 *   checked, and `uncheckedValue` while it is not. A group member without a `name` takes the
 *   group's. `required` sets `aria-required` and adds a native checkbox beside the button in a
 *   `display: contents` span. An unchecked required box blocks native form submission, as in
 *   React Fuse. A disabled box submits nothing and blocks nothing. To validate in `update`, use
 *   Fuse's `Form` or set `novalidate` on the form.
 * - Field: draw the root on `field.control(h.button)`, and pass `disabled: field.disabled`, as the
 *   kit says. An invalid field writes `aria-invalid` and `data-invalid`, which the recipe's invalid
 *   face selects.
 * - Group frame: CheckboxGroup and CheckboxItemGroup draw their own Fuse Field through Fuse's
 *   FieldFrame with a legend, as React Fuse's draw their `FieldFrame` with `heading="legend"`: a
 *   `field-set` fieldset holds the label row, the description, the group and the error. `label` is
 *   the `field-legend`, which names the fieldset and the group; without it, name the group with an
 *   `aria-label` on the root's builder. `labelHidden` hides the legend visually and keeps the name.
 *   The description and the shown error describe the group. The group's `member` part marks each
 *   box: draw the box's root on it, or pass it as a `CheckboxItem`'s `control`, and an invalid
 *   field marks the box `aria-invalid` and describes it by the error. `invalid` shows
 *   `errorMessage`; a `required` group that is invalid with nothing picked shows `requiredMessage`,
 *   else the locale's message for an unchecked box, which React Fuse shows for a required
 *   member. A disabled `FieldSet` around the group disables it.
 * - Focus: Fuse's self focus ring on the box. Space toggles it and Enter does not, as for a native
 *   checkbox.
 * - Rows: `CheckboxItem` is a `SelectionItem.Shell` in the `checkbox-item` slot around a Fuse
 *   `Checkbox`, as React Fuse's is. A CheckboxGroup shares its `orientation` with the rows below
 *   it, so a vertical group joins them into one card, and `CheckboxItemGroup`'s `list` part is the
 *   `role="list"` its rows are items of.
 * - Reset: the hidden input is drawn from the model, so a native form reset cannot move it away
 *   from what the box shows. React Fuse resyncs Base UI's input after a reset instead.
 *
 * **Decided differences from React Fuse**
 *
 * - The value and the group's selection live in the consumer's model: `Toggled` and `Updated` ask
 *   for the next value. There is no `defaultChecked` or `defaultValue`.
 * - A group call returns the group's Fuse Field, not the kit group's own result, because React
 *   Fuse's CheckboxGroup is a labeled composite and the frame is the Field around the kit's group.
 *   Two groups in one view each need a `key`, which names the Field.
 * - A box joins the group's field through the `member` part, because the kit's Field reaches only
 *   the builders its parts are applied to. Base UI's Field reaches every checkbox inside it.
 * - `errorMessage` shows only while `invalid` is set, as Fuse's FieldFrame records, and `required`
 *   is the group's own option, because the kit's group props have none. React Fuse reads a missing
 *   value from its required members after a submit.
 * - CheckboxItemGroup draws its list as a part, `list`, which the rows go in. React Fuse's draws it
 *   around its children.
 * - CheckboxItem takes the kit checkbox's `props`, so `disabled` and `readOnly` are the kit's
 *   spellings of `isDisabled` and `isReadOnly`. Its label row and its SubSections are separate
 *   options, as `SelectionItem.Shell`'s are.
 * - CheckboxDescription's `describedBy` takes a string, drawn as React Fuse's muted `<small>`, or a
 *   view, drawn as given.
 */
import * as Predicate from "effect/Predicate";
import type * as Component from "effect/ui/Component";
import type * as Html from "effect/ui/html/Html";
import { Checkbox as KitCheckbox, CheckboxGroup as KitCheckboxGroup } from "effect/ui/kit";
import * as View from "effect/ui/View";

import {
  checkboxDescriptionColumnsClass,
  checkboxDescriptionFieldClass,
  checkboxDescriptionNodeNoteClass,
  checkboxDescriptionRowClass,
  checkboxDescriptionTextNoteClass,
} from "@elmeragroup/fuse-core/components/checkbox/checkbox-description-classes";
import { checkboxVariants } from "@elmeragroup/fuse-core/components/checkbox/checkbox-variants";
import { selectionGroupOrientationVariants } from "@elmeragroup/fuse-core/components/selection-item/selection-item-variants";
import type { SelectionItemGroupOrientation } from "@elmeragroup/fuse-core/components/selection-item/selection-item-variants";
import { Check as CheckGlyph } from "@elmeragroup/fuse-core/icons/phosphor/check";
import { Minus as MinusGlyph } from "@elmeragroup/fuse-core/icons/phosphor/minus";
import { cn } from "@elmeragroup/fuse-core/styles/cn";

import type { FieldParts } from "./field";
import { failureBoundary } from "./internal/failure-boundary";
import { FieldFrame } from "./internal/field-frame";
import type { FieldFrameOptions } from "./internal/field-frame";
import { decorativeIcon } from "./internal/phosphor-icon";
import { SelectionGroupLayout, selectionListPart } from "./internal/selection-layout";
import { styled, withForward } from "./internal/styled";
import type { TagBuilder } from "./internal/styled";
import { SelectionItem } from "./selection-item";
import type { SelectionItemShellOptions } from "./selection-item";

const check = decorativeIcon(CheckGlyph);
const minus = decorativeIcon(MinusGlyph);

const slots = checkboxVariants();

/**
 * The parts a Fuse checkbox gives its `view`: the kit checkbox's own parts and state, with the same
 * types, where `root` and `indicator` draw Fuse's checkbox recipe.
 */
export type CheckboxParts = Component.Headless.Parts<typeof KitCheckbox>;

/** Options for `Checkbox`: the kit's options and a `view` over the styled parts. */
export type CheckboxOptions<Msg, RV, RF> = Omit<Parameters<typeof KitCheckbox<Msg, RV, RF>>[1], "view"> & {
  readonly view: (parts: CheckboxParts) => View.Content<NoInfer<Msg>, RV>;
};

/**
 * Fuse's Checkbox drawn on the kit's checkbox: a 16px box with no label of its own. It returns the
 * kit call's own result.
 *
 * @template Msg - The message the checkbox's view sends.
 * @template RV - What the view requires.
 * @template RF - What the fallback requires.
 * @param h - The consumer's view helper.
 * @param options - The kit's options and the `view`.
 * @returns The kit checkbox.
 */
export const Checkbox = <Msg, RV = never, RF = never>(
  h: Html.H<Msg>,
  options: CheckboxOptions<Msg, RV, RF>
) => {
  const { view, ...kit } = options;
  return KitCheckbox<Msg, RV, RF>(h, {
    ...kit,
    view: (checkbox) =>
      view({
        ...checkbox,
        root: View.wrapPart(
          checkbox.root,
          <B extends View.PartTarget<"button">>(element: B): ReturnType<B["attr"]> =>
            checkbox.root(
              styled(element, slots.root(), { "data-slot": "checkbox", "data-skeleton-part": "checkbox" })
            )
        ),
        indicator: View.wrapPart(
          checkbox.indicator,
          <B extends View.PartTarget<"span">>(element: B): ReturnType<B["attr"]> => {
            const styledIndicator = styled(element, slots.indicator(), { "data-slot": "checkbox-indicator" });
            const mark = checkbox.indeterminate ? minus : checkbox.checked ? check : undefined;
            return checkbox.indicator(
              mark === undefined
                ? styledIndicator
                : withForward(styledIndicator, () => ({ append: [mark()] }))
            );
          }
        ),
      }),
  });
};

/**
 * How a group's boxes line up: `vertical` stacks them `--surface-gap-sm` apart, and `horizontal`
 * wraps them in a row `--surface-gap-lg` apart. A vertical group joins `CheckboxItem` rows into one
 * card, and a horizontal group makes each row a card of its own.
 */
export type CheckboxGroupOrientation = SelectionItemGroupOrientation;

/**
 * The parts a Fuse checkbox group gives its `view`: the kit group's own parts and state, with the
 * same types, where `root` draws Fuse's group layout as the frame's group, and the frame's
 * `member`, which a box's root takes so the field's state and messages reach it.
 */
export type CheckboxGroupParts = Component.Headless.Parts<typeof KitCheckboxGroup> & {
  /**
   * Marks a box's root a member of the group's field: it writes `aria-invalid` while the field is
   * invalid and lists the description and the shown error in `aria-describedby`. Draw each box on
   * it, as `checkbox.root(group.member(h.button))`, or pass it as a `CheckboxItem`'s `control`.
   */
  readonly member: FieldParts["member"];
};

/**
 * Options for `CheckboxGroup`: the kit's options, the labeled frame's, Fuse's `orientation`,
 * `invalid` and `required`, and a `view` over the styled parts.
 */
export type CheckboxGroupOptions<Msg, RV, RF> = Omit<
  Parameters<typeof KitCheckboxGroup<Msg, RV, RF>>[1],
  "view"
> &
  Omit<FieldFrameOptions<Msg>, "pending" | "success"> & {
    /** How the boxes line up. `vertical` when left out. */
    readonly orientation?: CheckboxGroupOrientation | undefined;
    /**
     * Whether the field is invalid: each member is marked `aria-invalid` and takes the invalid
     * face, and the error shows.
     */
    readonly invalid?: boolean | undefined;
    /**
     * Whether the group needs at least one selection. Check the group's value in `update` and
     * set `invalid` when it is empty. Without an explicit `errorMessage`, the empty invalid group
     * shows `requiredMessage` or the locale's message for an unchecked box. The browser checks
     * each enabled member marked `required` separately, so leave that prop off the members
     * unless each one must be checked.
     */
    readonly required?: boolean | undefined;
    readonly view: (parts: CheckboxGroupParts) => View.Content<NoInfer<Msg>, RV>;
  };

const groupRoot = (
  parts: Component.Headless.Parts<typeof KitCheckboxGroup>,
  group: FieldParts["group"],
  orientation: CheckboxGroupOrientation
) =>
  View.wrapPart(parts.root, <B extends View.PartTarget<string>>(element: B): ReturnType<B["attr"]> =>
    parts.root(
      styled(group(element), selectionGroupOrientationVariants({ orientation }).group(), {
        "data-slot": "checkbox-group",
        "data-direction": orientation,
      })
    )
  );

/**
 * Draws a checkbox group in its frame: a Fuse Field whose legend is the group's `label`, around the
 * kit group in Fuse's selection layout. The field's `disabled` covers a disabled `FieldSet` around
 * it, and the key names the field, so the kit group inside it needs none.
 *
 * @param h - The consumer's view helper.
 * @param options - The group's options without its `view`.
 * @param list - Whether the rows go in a `role="list"`.
 * @param view - Draws the group's parts.
 * @returns The kit field around the kit group.
 */
const framedGroup = <Msg, RV, RF>(
  h: Html.H<Msg>,
  options: Omit<CheckboxGroupOptions<Msg, RV, RF>, "view">,
  list: boolean,
  view: (parts: CheckboxGroupParts) => View.Content<NoInfer<Msg>, RV>
) => {
  const {
    orientation = "vertical",
    invalid = false,
    required = false,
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
      invalid: invalid ? true : undefined,
      disabled: kit.props.disabled,
      filled: kit.props.value.length > 0,
      required,
    },
    missing: "checkbox",
    view: (frame) => {
      // Typed as the kit call's result, so the group's requirements stay the kit call's rather than
      // the narrower ones inferred through the layout.
      const group: ReturnType<typeof KitCheckboxGroup<Msg, RV, RF>> = KitCheckboxGroup(h, {
        ...kit,
        props: { ...kit.props, disabled: frame.disabled },
        view: (checkboxGroup) =>
          SelectionGroupLayout(h, {
            ...failureBoundary(kit),
            props: { orientation, list },
            view: () =>
              view({
                ...checkboxGroup,
                root: groupRoot(checkboxGroup, frame.group, orientation),
                member: frame.member,
              }),
          }),
      });
      return frame.draw(group);
    },
  });
};

/**
 * Fuse's CheckboxGroup drawn on the kit's checkbox group, inside its own Fuse Field. It shares its
 * `orientation` with the `CheckboxItem` rows below it, and returns the Field.
 *
 * @template Msg - The message the group's view sends.
 * @template RV - What the view requires.
 * @template RF - What the fallback requires.
 * @param h - The consumer's view helper.
 * @param options - The kit's options, the labeled frame's, `orientation`, `invalid`, `required` and the `view`.
 * @returns The Field around the kit checkbox group.
 */
export const CheckboxGroup = <Msg, RV = never, RF = never>(
  h: Html.H<Msg>,
  options: CheckboxGroupOptions<Msg, RV, RF>
) => {
  const { view, ...rest } = options;
  return framedGroup(h, rest, false, view);
};

/**
 * The parts a Fuse checkbox item group gives its `view`: the group's parts, and `list`, the
 * `role="list"` its `CheckboxItem` rows go in.
 */
export type CheckboxItemGroupParts = CheckboxGroupParts & {
  /**
   * The list of rows: a vertical list is one connected card, and a horizontal list wraps its rows
   * `--surface-gap-lg` apart. It takes the consumer's builder, such as `h.div`.
   */
  readonly list: <B extends View.PartTarget<string>>(element: B) => ReturnType<B["attr"]>;
};

/** Options for `CheckboxItemGroup`: CheckboxGroup's options, with a `view` that also gets `list`. */
export type CheckboxItemGroupOptions<Msg, RV, RF> = Omit<CheckboxGroupOptions<Msg, RV, RF>, "view"> & {
  readonly view: (parts: CheckboxItemGroupParts) => View.Content<NoInfer<Msg>, RV>;
};

/**
 * A CheckboxGroup for `CheckboxItem` rows, which go in its `list` part. The rows below it read the
 * list's `listitem` role and its `orientation`. It returns the group's Field.
 *
 * @template Msg - The message the group's view sends.
 * @template RV - What the view requires.
 * @template RF - What the fallback requires.
 * @param h - The consumer's view helper.
 * @param options - CheckboxGroup's options.
 * @returns The Field around the kit checkbox group.
 */
export const CheckboxItemGroup = <Msg, RV = never, RF = never>(
  h: Html.H<Msg>,
  options: CheckboxItemGroupOptions<Msg, RV, RF>
) => {
  const { view, ...rest } = options;
  const list = selectionListPart(rest.orientation ?? "vertical");
  return framedGroup(h, rest, true, (parts) => view({ ...parts, list }));
};

/**
 * Options for `CheckboxItem`: the kit checkbox's options, without its `view`, the button the box is
 * drawn on, and the row's options from `SelectionItem.Shell`.
 */
export type CheckboxItemOptions<Msg, RV, RF> = Omit<
  Parameters<typeof KitCheckbox<Msg, RV, RF>>[1],
  "view" | "key"
> &
  Pick<
    SelectionItemShellOptions<Msg, RV>,
    "key" | "controlPosition" | "subSectionSelectable" | "element" | "children" | "subSections"
  > & {
    /**
     * The button the box is drawn on, such as a group's `member(h.button)`, so the group's field
     * marks and describes it. `h.button` when left out.
     */
    readonly control?: TagBuilder<Msg, RV, "button"> | undefined;
  };

/**
 * A labeled checkbox row: a Fuse `Checkbox` in a `SelectionItem.Shell` in the `checkbox-item`
 * slot. Inside a CheckboxGroup, `props.value` makes it a member and `props.parent` the group's
 * parent. A disabled row shows the disabled row. Draw its content with `SelectionItem`'s parts.
 *
 * @template Msg - The message the row sends.
 * @template RV - What the content requires.
 * @template RF - What the checkbox's fallback requires.
 * @param h - The consumer's view helper.
 * @param options - The checkbox's options and the row's.
 * @returns The row.
 */
export const CheckboxItem = <Msg, RV = never, RF = never>(
  h: Html.H<Msg>,
  options: CheckboxItemOptions<Msg, RV, RF>
) => {
  const { key, controlPosition, subSectionSelectable, element, children, subSections, control, ...kit } =
    options;
  return SelectionItem.Shell<Msg, RV | RF>(h, {
    key,
    slot: "checkbox-item",
    control: Checkbox<Msg, RV, RF>(h, {
      ...kit,
      view: (checkbox) => checkbox.root(control ?? h.button).children(checkbox.indicator(h.span)),
    }),
    controlPosition,
    disabled: kit.props?.disabled,
    subSectionSelectable,
    element,
    children,
    subSections,
  });
};

/** Options for `CheckboxDescription`. */
export type CheckboxDescriptionOptions<Msg, RV> = {
  /** The labeled checkbox the note sits beside, usually a Field holding a `Checkbox`. */
  readonly children: View.Input<NoInfer<Msg>, RV>;
  /**
   * The note after the checkbox. A string draws as a muted `<small>`, and a view draws as given. An
   * empty string, `null` or `false` draws no note. Screen readers do not read it as the checkbox's
   * description; use the Field's `description` when they should.
   */
  readonly describedBy?: View.Input<NoInfer<Msg>, RV> | undefined;
};

/**
 * A row with a checkbox and a note after it. The note is not the checkbox's accessible
 * description.
 *
 * @template Msg - The message the row's content sends.
 * @template RV - What the content requires.
 * @param h - The consumer's view helper.
 * @param options - The labeled checkbox and the note.
 * @returns The row.
 */
export const CheckboxDescription = <Msg, RV = never>(
  h: Html.H<Msg>,
  options: CheckboxDescriptionOptions<Msg, RV>
) => {
  const { describedBy } = options;
  const note =
    describedBy === undefined || describedBy === null || describedBy === false || describedBy === ""
      ? null
      : Predicate.isString(describedBy)
        ? h.small.class(checkboxDescriptionTextNoteClass).children(describedBy)
        : h.div.class(checkboxDescriptionNodeNoteClass).children(describedBy);
  return h.div
    .class(
      cn(
        checkboxDescriptionRowClass,
        note === null ? checkboxDescriptionColumnsClass.alone : checkboxDescriptionColumnsClass.noted
      )
    )
    .children(h.div.class(checkboxDescriptionFieldClass).children(options.children), note);
};
