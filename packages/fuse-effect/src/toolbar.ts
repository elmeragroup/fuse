/**
 * Fuse's Toolbar for Effect UI: the kit's `Toolbar`, a bar of controls that is one Tab stop, its
 * root, groups and separators drawn from Fuse's toolbar recipe.
 *
 * **Compatibility with React Fuse**
 *
 * - Kit shape: a headless component. `items` lists every button, link and input in the order they
 *   are drawn, and `groups` every group, so the toolbar moves focus without reading the page. The
 *   call returns the kit call's own result, and the parts keep the kit's names and signatures:
 *   `root`, `group`, `button`, `link`, `input` and `separator`, where React Fuse names them
 *   `Root`, `Group`, `Button`, `Link`, `Input` and `Separator`.
 * - Parts and their `data-slot`: `toolbar`, `toolbar-group`, `toolbar-button`, `toolbar-link`,
 *   `toolbar-input` and `toolbar-separator`, as React Fuse writes them, with the `toolbar-button`
 *   skeleton part on each button. The root is the bar: a bordered popover fill that rounds with
 *   `rounded-lg` and publishes `--inner-corner`. Buttons, links and inputs take the look of the
 *   Fuse `Button`, `Toggle` or `Input` the consumer stacks on the part, as React Fuse's `render`
 *   does. The kit writes `role="toolbar"`, `aria-orientation` and `data-orientation`, the
 *   attribute the recipe's vertical column selects, and the separator's orientation across the
 *   bar's, as Base UI does.
 * - Layout: as in React Fuse, a horizontal bar is as wide as its items and no wider than its
 *   container, and it wraps its items onto more rows when they do not fit on one. In a flex row it
 *   shrinks beside its siblings and wraps its items, and `shrink-0` keeps it on one row. A bar
 *   placed with `absolute left-1/2 -translate-x-1/2` has only half its container to fit into, so
 *   give it `w-max` to keep one row while it fits, or center it with `inset-x-0 mx-auto` instead.
 *   An `Input` on the input part grows into the row's free space from a floor of 11 digits of its
 *   text, and it moves to the next row before it narrows below the floor. The floor sets its size
 *   along the row, so a `w-*` class does not size it there. `--toolbar-input-floor` on the `Input`
 *   sets the floor and `max-w-*` caps it. An input inside a group moves to the next row with its
 *   whole group, so put it straight in the bar. A labeled field in the bar, such as a
 *   `SelectField`, starts from its content's width and grows into the row's free space, so a
 *   `w-*` class on it does not size it there and `max-w-*` caps it. A vertical bar keeps its items
 *   in one column.
 * - Keyboard and focus: one item holds the tab stop, the one focused last or else the first that
 *   can take focus. The arrow keys of the bar's orientation move focus, wrapping unless
 *   `loopFocus` is false, as Base UI's do. Home and End go to the ends, as the kit documents.
 * - ToggleGroup: a `ToggleGroup` inside leaves the tab stop and the arrow keys to the toolbar. Draw
 *   each item on a toolbar button, `group.item({ element: toolbar.button({ element: h.button,
 *   value }), value })`, so the item keeps its `toggle-group-item` slot, as React Fuse's does. The
 *   part drawn last writes its slot, so a Popover trigger inside `toolbar.button` becomes a
 *   `toolbar-button`, as under React Fuse's `render`.
 * - Disabled: a disabled toolbar, group or item keeps its buttons and inputs in the arrow-key order
 *   with `aria-disabled`, and a press does nothing, as in React Fuse. A link is never disabled.
 * - Forms: the buttons are `type="button"` and submit nothing.
 *
 * **Decided differences from React Fuse**
 *
 * - `items` and `groups` list the toolbar's entries by `value`, because the kit reads no items
 *   from the page. An item's `disabled` and `focusableWhenDisabled` go on its entry, where React
 *   Fuse takes them as props of `Toolbar.Button` or `Toolbar.Input`.
 * - An enabled button carries no `aria-disabled`. Base UI writes `aria-disabled="false"`; the kit's
 *   button writes the attribute only while it is disabled and focusable.
 * - A component stacked inside an item, such as a `Popover` trigger, takes
 *   `disabled: toolbar.isDisabled(value)` itself, as the kit documents. React Fuse's `render`
 *   passes the disabled state through Base UI's props.
 */
import type * as Component from "effect/ui/Component";
import type * as Html from "effect/ui/html/Html";
import { Toolbar as KitToolbar } from "effect/ui/kit";

import { toolbarVariants } from "@elmeragroup/fuse-core/components/toolbar/toolbar-variants";

import { attributed, styled } from "./internal/styled";

const slots = toolbarVariants();

/** The parts a Fuse toolbar gives its `view`: the kit's, under its names and signatures. */
export type ToolbarParts = Component.Headless.Parts<typeof KitToolbar>;

/**
 * Fuse's Toolbar drawn on the kit's toolbar. Call it as the kit's: the consumer's `h`, the `props`
 * with `items`, and a `view` over the parts. Give every toolbar a name with `aria-label` on the
 * root, such as `"Invoice"`.
 *
 * @template Msg - The message the consumer's view sends.
 * @template RV - What the view requires.
 * @template RF - What the fallback requires.
 * @param h - The consumer's view helper.
 * @param options - The kit's options.
 * @returns The kit call's own result.
 */
export const Toolbar = <Msg, RV = never, RF = never>(
  h: Html.H<Msg>,
  options: Parameters<typeof KitToolbar<Msg, RV, RF>>[1]
) => {
  const { view, ...kit } = options;
  return KitToolbar<Msg, RV, RF>(h, {
    ...kit,
    view: (toolbar) => {
      const root: ToolbarParts["root"] = (element) =>
        toolbar.root(styled(element, slots.root(), { "data-slot": "toolbar" }));
      const group: ToolbarParts["group"] = ({ element, value }) =>
        toolbar.group({ element: styled(element, slots.group(), { "data-slot": "toolbar-group" }), value });
      const button: ToolbarParts["button"] = ({ element, value }) =>
        toolbar.button({
          element: attributed(element, {
            "data-slot": "toolbar-button",
            "data-skeleton-part": "toolbar-button",
          }),
          value,
        });
      const link: ToolbarParts["link"] = ({ element, value }) =>
        toolbar.link({ element: attributed(element, { "data-slot": "toolbar-link" }), value });
      const input: ToolbarParts["input"] = ({ element, value }) =>
        toolbar.input({ element: attributed(element, { "data-slot": "toolbar-input" }), value });
      const separator: ToolbarParts["separator"] = (element) =>
        toolbar.separator(styled(element, slots.separator(), { "data-slot": "toolbar-separator" }));
      return view({ ...toolbar, root, group, button, link, input, separator });
    },
  });
};
