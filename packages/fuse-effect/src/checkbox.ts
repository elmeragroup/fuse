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
 *   group's. `required` writes `aria-required` and leaves the check to the form: an unchecked
 *   required box fails through `Validation` in the consumer's `update`, where React Fuse's blocks
 *   the browser's submit. A disabled box submits nothing.
 * - Field: draw the root on `field.control(h.button)`, and pass `disabled: field.disabled`, as the
 *   kit says. An invalid field writes `aria-invalid` and `data-invalid`, which the recipe's invalid
 *   face selects. A group's frame is the kit Field's `group` and `legend`, with `field.member` on
 *   each box.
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
 * - CheckboxGroup and CheckboxItemGroup take `orientation` and the kit's props. The labeled frame,
 *   React Fuse's `label`, `description`, `errorMessage` and `isLabelHidden`, is the consumer's
 *   Field: Fuse's Field for Effect UI does not style the kit's `legend` and `group` yet, which the
 *   field composites add.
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

import { phosphorIcon } from "./internal/phosphor-icon";
import { SelectionGroupLayout, selectionListPart } from "./internal/selection-layout";
import { styled } from "./internal/styled";
import { SelectionItem } from "./selection-item";
import type { SelectionItemShellOptions } from "./selection-item";

const check = phosphorIcon(CheckGlyph);
const minus = phosphorIcon(MinusGlyph);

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
            const styledIndicator: unknown = styled(element, slots.indicator(), {
              "data-slot": "checkbox-indicator",
            });
            if (!(styledIndicator instanceof View.ElementBuilder))
              throw new Error("A part takes an element builder, such as h.span");
            const marked =
              checkbox.checked || checkbox.indeterminate
                ? View.withContent(styledIndicator, [(checkbox.indeterminate ? minus : check)(h)])
                : styledIndicator;
            // SAFETY: styled and View.withContent each return a copy of the builder given, of the
            // same class and tag, which is the builder's own type, as its attr method returns it.
            return checkbox.indicator(marked as ReturnType<B["attr"]>);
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
 * same types, where `root` draws Fuse's group layout.
 */
export type CheckboxGroupParts = Component.Headless.Parts<typeof KitCheckboxGroup>;

/** Options for `CheckboxGroup`: the kit's options, Fuse's `orientation`, and a `view` over the styled parts. */
export type CheckboxGroupOptions<Msg, RV, RF> = Omit<
  Parameters<typeof KitCheckboxGroup<Msg, RV, RF>>[1],
  "view"
> & {
  /** How the boxes line up. `vertical` when left out. */
  readonly orientation?: CheckboxGroupOrientation | undefined;
  readonly view: (parts: CheckboxGroupParts) => View.Content<NoInfer<Msg>, RV>;
};

const groupRoot = (parts: CheckboxGroupParts, orientation: CheckboxGroupOrientation) =>
  View.wrapPart(parts.root, <B extends View.PartTarget<string>>(element: B): ReturnType<B["attr"]> =>
    parts.root(
      styled(element, selectionGroupOrientationVariants({ orientation }).group(), {
        "data-slot": "checkbox-group",
        "data-direction": orientation,
      })
    )
  );

/**
 * Fuse's CheckboxGroup drawn on the kit's checkbox group. It shares its `orientation` with the
 * `CheckboxItem` rows below it, and returns the kit call's own result.
 *
 * @template Msg - The message the group's view sends.
 * @template RV - What the view requires.
 * @template RF - What the fallback requires.
 * @param h - The consumer's view helper.
 * @param options - The kit's options, `orientation` and the `view`.
 * @returns The kit checkbox group.
 */
export const CheckboxGroup = <Msg, RV = never, RF = never>(
  h: Html.H<Msg>,
  options: CheckboxGroupOptions<Msg, RV, RF>
) => {
  const { view, orientation = "vertical", ...kit } = options;
  return KitCheckboxGroup<Msg, RV, RF>(h, {
    ...kit,
    view: (checkboxGroup) =>
      SelectionGroupLayout(h, {
        props: { orientation, list: false },
        view: () => view({ ...checkboxGroup, root: groupRoot(checkboxGroup, orientation) }),
      }),
  });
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
 * list's `listitem` role and its `orientation`. It returns the kit call's own result.
 *
 * @template Msg - The message the group's view sends.
 * @template RV - What the view requires.
 * @template RF - What the fallback requires.
 * @param h - The consumer's view helper.
 * @param options - The kit's options, `orientation` and the `view`.
 * @returns The kit checkbox group.
 */
export const CheckboxItemGroup = <Msg, RV = never, RF = never>(
  h: Html.H<Msg>,
  options: CheckboxItemGroupOptions<Msg, RV, RF>
) => {
  const { view, orientation = "vertical", ...kit } = options;
  const list = selectionListPart(orientation);
  return KitCheckboxGroup<Msg, RV, RF>(h, {
    ...kit,
    view: (checkboxGroup) =>
      SelectionGroupLayout(h, {
        props: { orientation, list: true },
        view: () => view({ ...checkboxGroup, root: groupRoot(checkboxGroup, orientation), list }),
      }),
  });
};

/**
 * Options for `CheckboxItem`: the kit checkbox's options, without its `view`, and the row's
 * options from `SelectionItem.Shell`.
 */
export type CheckboxItemOptions<Msg, RV, RF> = Omit<
  Parameters<typeof KitCheckbox<Msg, RV, RF>>[1],
  "view" | "key"
> &
  Pick<
    SelectionItemShellOptions<Msg, RV>,
    "key" | "controlPosition" | "subSectionSelectable" | "element" | "children" | "subSections"
  >;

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
  const { key, controlPosition, subSectionSelectable, element, children, subSections, ...kit } = options;
  return SelectionItem.Shell<Msg, RV | RF>(h, {
    key,
    slot: "checkbox-item",
    control: Checkbox<Msg, RV, RF>(h, {
      ...kit,
      view: (checkbox) => checkbox.root(h.button).children(checkbox.indicator(h.span)),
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
