/**
 * Fuse's ActionBar for Effect UI: a toolbar of actions on a selection that floats at the bottom of
 * its nearest positioned ancestor while the selection holds items, drawn on the kit's `Toolbar`
 * with Fuse's action bar recipe and strings.
 *
 * **Compatibility with React Fuse**
 *
 * - Kit shape: no kit module for the bar. Its bar is the kit's `Toolbar`, which keeps the tab stop
 *   and moves focus with the arrow keys, so the consumer lists every item's `value` in `items`, as
 *   the kit does, and draws one `clear` or `button` part for each. `root`, `separator` and `button`
 *   keep the kit toolbar's signatures, so `button` takes the consumer's `h.button`. The selection's size, `count`,
 *   lives in the consumer's model, and each button reports its press as the consumer's message.
 * - Parts: `action-bar-status`, `action-bar-positioner`, `action-bar`, `action-bar-count`,
 *   `action-bar-clear`, `action-bar-button`, `action-bar-button-label` and `action-bar-separator`,
 *   as React Fuse writes them. Clear and the buttons are extra-small ghost Fuse Buttons. The kit's
 *   view returns one node, so the live region and the positioner sit in an `action-bar-region`
 *   `<div>` with `display: contents`, where React Fuse renders them as siblings.
 * - Presence: while `count` is above zero the bar rises into place, and when it returns to zero the
 *   bar falls away and leaves the page once its transitions finish. The leaving bar is `inert`, and
 *   its count keeps the last value above zero. If focus was in the bar, as after Clear, or in a
 *   menu drawn inside it, it returns to the element it came from in this selection, or leaves the
 *   page when there is none or it is gone, as in React Fuse. A modal dialog drawn inside the bar
 *   that is still open when the selection ends drops focus to the page, where React Fuse returns it.
 *   The router's Back restores none of the bar's motion, so a bar whose `count` changed while its
 *   page was closed shows for the new count.
 *   The presence finds the bar by `data-fuse-action-bar`, which carries the bar's own id, so a bar
 *   whose `data-slot` the consumer renames still settles its exit. React Fuse holds the bar in a
 *   ref and writes no such attribute. Row F records it without gating.
 * - Layout: the bar is no wider than its nearest positioned ancestor less 16px at each side. When
 *   its items do not fit on one row, it wraps them onto more rows and grows upward, as in React
 *   Fuse.
 * - Announcements: a visually hidden `role="status"` region announces the count, such as
 *   "3 selected", each time it changes. The count part itself is not a live region.
 * - Strings: the bar's name is `aria-label`, else "Bulk actions"; Clear's name is its `label`, else
 *   "Clear selection"; and the count reads "3 selected". Each comes in `locale`, else in the nearest
 *   `LocaleProvider`'s locale, else in `en-US`. A bar named by `aria-labelledby` writes no
 *   `aria-label`.
 * - Disabled: `disabled` disables every item, and the arrow keys still reach them unless an item's
 *   entry sets `focusableWhenDisabled: false`, as in React Fuse. An entry's `disabled` disables one
 *   item. Clear and the buttons take no Button `props` or `pending`, since the toolbar owns each
 *   item's `type` and disabled state.
 */
import { LocalizedStringFormatter } from "@internationalized/string";
import type * as Html from "effect/ui/html/Html";
import { Toolbar } from "effect/ui/kit";
import type { ToolbarItem } from "effect/ui/kit";
import * as View from "effect/ui/View";

import { actionBarVariants } from "@elmeragroup/fuse-core/components/action-bar/action-bar-variants";
import { actionBarStrings } from "@elmeragroup/fuse-core/components/action-bar/intl/index";
import { buttonVariants } from "@elmeragroup/fuse-core/components/button/button-variants";
import { X } from "@elmeragroup/fuse-core/icons/phosphor/x";
import type { SupportedLocale } from "@elmeragroup/fuse-core/intl/supported-locale";

import { Button } from "./button";
import type { ButtonOptions } from "./button";
import { ActionBarPresence } from "./internal/action-bar-presence";
import { ENABLED, drawButton } from "./internal/button-surface";
import { DEFAULT_LOCALE, makeLocaleReader } from "./internal/locale-reader";
import { phosphorIcon } from "./internal/phosphor-icon";
import { makePressRelay, relayPresses } from "./internal/press-relay";
import { attributed, styled, withFinished, withForward } from "./internal/styled";
import type { Keyed, TagBuilder } from "./internal/styled";
import type { ToolbarParts } from "./toolbar";

const LocaleReader = makeLocaleReader("ActionBar");

/**
 * The buttons' presses, on a layer of Fuse's own, so a `click` handler the consumer sets on a
 * button runs as well.
 */
const ActionPresses = makePressRelay("ActionBar", { preventDefault: false });

const slots = actionBarVariants();
const xIcon = phosphorIcon(X);

/**
 * What `clear` takes: the kit item's `value`, the consumer's `h.button` and the press. The kit's
 * `Toolbar` writes each item's `type` and disabled state from `items` and the bar's `disabled`, so
 * Button's `props` and `pending` are not taken, here or by `button`.
 */
export type ActionBarButtonOptions<Msg, R> = Pick<ButtonOptions<Msg, R>, "element" | "onPress"> & {
  /** The value of this button's entry in `items`. */
  readonly value: string;
};

/**
 * The builder `button` takes: a keyed `<button>` builder with `disabled`, such as `h.button` or an
 * `Html.VoidElement`. The kit toolbar's `button` types a bare `View.ElementBuilder` too, but Effect
 * UI 4.2.0 calls `disabled` on it when the part is applied, which a bare builder lacks.
 */
export type ActionBarButtonElement = Keyed<"button"> & {
  readonly disabled: (disabled: boolean) => View.PartTarget<"button">;
};

/**
 * What `button` takes: the kit toolbar button's options and the press.
 *
 * @template Msg - The message the press sends.
 * @template B - The consumer's builder.
 */
export type ActionBarActionOptions<Msg, B> = Pick<ButtonOptions<Msg, never>, "onPress"> & {
  /** The consumer's `h.button`. */
  readonly element: B;
  /** The value of this button's entry in `items`. */
  readonly value: string;
};

/**
 * The parts an action bar gives its `view`.
 *
 * @template Msg - The message the bar's view sends.
 */
export type ActionBarParts<Msg> = {
  /** The consumer's `h.div`, drawn as the bar, the kit toolbar's root. */
  readonly root: ToolbarParts["root"];
  /** The consumer's `h.span`, drawn as the count. Without children it reads "3 selected" in the locale. */
  readonly count: <R = never>(element: TagBuilder<Msg, R, "span">) => TagBuilder<Msg, R, "span">;
  /**
   * The button that clears the selection, an extra-small ghost icon button with an X unless given
   * children. `onPress` empties the selection in the consumer's `update`; the bar leaves once
   * `count` is zero. `label` replaces its name, "Clear selection".
   */
  readonly clear: <R = never>(
    options: ActionBarButtonOptions<Msg, R> & { readonly label?: string | undefined }
  ) => ReturnType<typeof Button<Msg, R>>;
  /**
   * The consumer's `h.button`, drawn as an action on the selection, an extra-small ghost Button,
   * the kit toolbar's `button`. Give it an icon marked `data-icon="inline-start"`, then its words
   * in a `buttonLabel`. `onPress` is sent from a layer of the bar's own, so a `click` handler on
   * the builder runs as well, and neither runs while the item is disabled.
   */
  readonly button: (<B extends ActionBarButtonElement>(
    options: ActionBarActionOptions<Msg, B>
  ) => ReturnType<B["attr"]>) &
    Pick<ToolbarParts["button"], "~R">;
  /** The consumer's `h.span`, drawn as a button's words, visually hidden while the bar's container is narrower than 28rem. */
  readonly buttonLabel: <R = never>(element: TagBuilder<Msg, R, "span">) => TagBuilder<Msg, R, "span">;
  /** The consumer's `h.div`, drawn as the toolbar's hairline between items. */
  readonly separator: ToolbarParts["separator"];
  /** Whether an item is disabled by its entry or by the bar. */
  readonly isDisabled: (value: string) => boolean;
};

/** Options for `ActionBar`. */
export type ActionBarOptions<Msg, RV> = {
  /** How many items the selection holds, from the consumer's model. The bar shows while it is above zero. */
  readonly count: number;
  /** Every Clear and button in the bar, in the order they are drawn, as the kit's `Toolbar` takes them. */
  readonly items: ReadonlyArray<ToolbarItem>;
  /**
   * The bar's distance from the bottom of its nearest positioned ancestor, in px. Give that ancestor
   * `position: relative` and draw the bar as its last child. `16` when left out.
   */
  readonly offset?: number | undefined;
  /** Whether every item is disabled. */
  readonly disabled?: boolean | undefined;
  /** The bar's name, in place of "Bulk actions". */
  readonly "aria-label"?: string | undefined;
  /** The ids of the elements that name the bar, in place of its `aria-label`. */
  readonly "aria-labelledby"?: string | undefined;
  /** The locale of the bar's strings, which wins over the nearest `LocaleProvider`'s. */
  readonly locale?: SupportedLocale | undefined;
  /** The bar's key among its siblings. Give two bars in one view each their own. */
  readonly key?: string | undefined;
  /** Draws the bar with the parts. */
  readonly view: (parts: ActionBarParts<Msg>) => View.Content<Msg, RV>;
};

const draw = <Msg, RV>(h: Html.H<Msg>, options: ActionBarOptions<Msg, RV>, locale: SupportedLocale) => {
  const strings = new LocalizedStringFormatter(locale, actionBarStrings);
  const selected = (count: number): string => strings.format("selected", { count });
  return ActionBarPresence(h, {
    key: options.key,
    props: { count: options.count },
    view: (presence) => {
      const bar = relayPresses<Msg, RV>(h, ActionPresses, {
        view: (press) =>
          Toolbar(h, {
            props: { items: options.items, disabled: options.disabled, orientation: "horizontal" },
            view: (toolbar) =>
              options.view({
                root: (element) =>
                  toolbar.root(
                    withForward(
                      presence.bar(styled(element, slots.root(), { "data-slot": "action-bar" })),
                      () => ({
                        attrs: {
                          "aria-label":
                            options["aria-labelledby"] === undefined
                              ? (options["aria-label"] ?? strings.format("label"))
                              : options["aria-label"],
                          "aria-labelledby": options["aria-labelledby"],
                          "data-starting-style": presence.status === "starting" ? "" : undefined,
                          "data-ending-style": presence.status === "ending" ? "" : undefined,
                        },
                      })
                    )
                  ),
                count: (element) =>
                  withFinished(
                    styled(element, slots.count(), { "data-slot": "action-bar-count" }),
                    (node) => ({
                      append: node.hasChildren ? [] : [selected(presence.shown)],
                    })
                  ),
                clear: ({ value, label, element, onPress }) =>
                  Button(h, {
                    onPress,
                    variant: "ghost",
                    size: "icon-xs",
                    element: toolbar.button({
                      element: (element ?? h.button)
                        .attrs({
                          "data-slot": "action-bar-clear",
                          "aria-label": label ?? strings.format("clear"),
                        })
                        .forward((node) =>
                          (node.content ?? []).length === 0
                            ? node.children(xIcon(h, { element: h.svg.attr("aria-hidden", "true") }))
                            : node
                        ),
                      value,
                    }),
                  }),
                button: View.wrapPart(
                  toolbar.button,
                  <B extends ActionBarButtonElement>({
                    value,
                    element,
                    onPress,
                  }: ActionBarActionOptions<Msg, B>) => {
                    // Button's ghost look on whatever builder the toolbar's item takes. The toolbar writes
                    // the item's type and disabled state, and cancels the press of a disabled item.
                    const drawn = drawButton(
                      toolbar.button({
                        element: attributed(element, { "data-slot": "action-bar-button" }),
                        value,
                      }),
                      {
                        recipe: buttonVariants({ variant: "ghost", size: "xs" }),
                        size: "xs",
                        status: ENABLED,
                      }
                    );
                    // A disabled item sends no press. The kit cancels the click of a disabled, focusable
                    // button only on the consumer's layer, so this layer checks the item itself.
                    return onPress === undefined
                      ? drawn
                      : press(drawn, () => (toolbar.isDisabled(value) ? undefined : onPress));
                  }
                ),
                buttonLabel: (element) =>
                  styled(element, slots.buttonLabel(), { "data-slot": "action-bar-button-label" }),
                separator: (element) =>
                  toolbar.separator(
                    styled(element, slots.separator(), { "data-slot": "action-bar-separator" })
                  ),
                isDisabled: toolbar.isDisabled,
              }),
          }),
      });
      return presence.region(h.div.attr("data-slot", "action-bar-region").class("contents")).children(
        h.span
          .attrs({ "data-slot": "action-bar-status", role: "status" })
          .class("sr-only")
          .children(presence.open ? selected(options.count) : ""),
        presence.mounted
          ? h.div
              .attrs({
                "data-slot": "action-bar-positioner",
                style: `--action-bar-offset: ${String(options.offset ?? 16)}px;`,
                inert: presence.open ? undefined : "",
              })
              .class(slots.positioner())
              .children(bar)
          : null
      );
    },
  });
};

/**
 * Fuse's ActionBar. It draws the bar's live region and, while `count` is above zero or the bar is
 * leaving, the positioned bar with the consumer's `view`, inside a `LocaleReader` unless `locale` is
 * given.
 *
 * @template Msg - The message the bar's view sends.
 * @template RV - What the view requires.
 * @param h - The consumer's view helper.
 * @param options - The count, the items, the bar's name, offset, locale and key, and the `view`.
 * @returns The bar's view.
 */
export const ActionBar = <Msg, RV = never>(h: Html.H<Msg>, options: ActionBarOptions<Msg, RV>) =>
  options.locale === undefined
    ? LocaleReader(h, {
        key: options.key ?? "",
        view: (reader) => draw(h, options, reader.locale ?? DEFAULT_LOCALE),
      })
    : draw(h, options, options.locale);
