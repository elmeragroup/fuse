/**
 * Fuse's Tabs for Effect UI: the kit's `Tabs`, a list of tabs that each show one panel, drawn from
 * Fuse's tabs recipe.
 *
 * **Compatibility with React Fuse**
 *
 * - Kit shape: a headless component from a Schema factory, as the kit's. `makeTabs({ value })`
 *   creates the tabs for the values the schema describes, on the kit tabs the kit's `makeTabs`
 *   creates for that schema, and `Tabs` is `makeTabs({ value: Schema.String })`. The consumer owns
 *   `value` and stores what `Selected` asks for. `tabs` lists every tab in the order the list shows
 *   them. Each call returns the kit call's own result.
 * - Parts and their `data-slot`: the parts keep the kit's names and signatures. `root` is `tabs`,
 *   `list` is `tabs-list` with `data-variant`, `tab` is `tabs-trigger` and `panel` is
 *   `tabs-content`, as React Fuse writes `Root`, `List`, `Trigger` and `Content`. The kit writes
 *   `data-orientation` on every part, `data-active` and `data-disabled` on a tab, and
 *   `data-starting-style` and `data-ending-style` on a panel, the attributes the recipe selects, as
 *   Base UI does. A closing panel hides on the render that closes it, as in React Fuse.
 * - `variant` is an option of the call, beside the kit's `props`, and reaches the list, where React
 *   Fuse's `Tabs.List` takes it. `default` places the tabs on a muted track and fills the active
 *   one, and `line` marks it with a line.
 * - Keyboard and focus: one tab holds the tab stop. The arrow keys of the orientation move focus,
 *   wrapping unless `loopFocus` is false, and Home and End go to the ends. A tab opens its panel
 *   when it takes focus, unless `activateOnFocus` is `false`, as React Fuse's `Tabs.List` defaults
 *   it. Enter and Space activate the focused tab. A disabled tab keeps its focus and never
 *   activates, and a disabled link tab cancels its middle-click, so it opens no new tab. Fuse's self focus ring is on each tab and on the open panel.
 * - Forms: the tabs are `type="button"` and submit nothing.
 *
 * **Decided differences from React Fuse**
 *
 * - No `defaultValue` and no `onValueChange`: the consumer's model owns `value`, and `Selected`
 *   stands for `onValueChange`.
 * - `tabs` lists every tab, because the kit reads no tabs from the page. A tab or panel drawn for a
 *   value that is not in `tabs` fails the render.
 * - `activateOnFocus` is on unless the props turn it off, where the kit's default is off, so Fuse's
 *   tabs keep React Fuse's default.
 * - An enabled tab carries no `aria-disabled`. Base UI writes `aria-disabled="false"`; the kit's tab
 *   writes the attribute only while the tab is disabled.
 * - A panel's `data-index` is its tab's place in `tabs`. Base UI numbers a panel among the panels it
 *   has mounted. No Fuse class selects it.
 * - `indicator` is the kit's part, drawn as the kit draws it. React Fuse's Tabs draws no indicator,
 *   so it has no Fuse slot or style.
 */
import * as Schema from "effect/Schema";
import type * as Component from "effect/ui/Component";
import type * as Html from "effect/ui/html/Html";
import { makeTabs as makeKitTabs } from "effect/ui/kit";
import type {
  Tabs as KitStringTabs,
  TabsEvents as KitTabsEvents,
  TabsProps as KitTabsProps,
} from "effect/ui/kit";
import * as View from "effect/ui/View";

import {
  tabsContentClass,
  tabsRootClass,
  tabsTriggerClass,
} from "@elmeragroup/fuse-core/components/tabs/tabs-classes";
import { tabsListVariants } from "@elmeragroup/fuse-core/components/tabs/tabs-variants";

import { guardAriaDisabled } from "./internal/aria-disabled-guard";
import { styled } from "./internal/styled";

/** The kit tabs for values of type `V`. */
type KitTabsOf<V extends string> = ReturnType<typeof makeKitTabs<V>>;

/** The list style: `default` places the tabs on a muted track, and `line` draws no track. */
export type TabsVariant = NonNullable<NonNullable<Parameters<typeof tabsListVariants>[0]>["variant"]>;

/**
 * The parts Fuse's tabs give their `view`: the kit's, under its names and signatures.
 *
 * @template V - The values the tabs hold.
 */
export type TabsParts<V extends string = string> = Component.Headless.Parts<KitTabsOf<V>>;

/**
 * Options for Fuse's tabs: the kit's, the list's `variant`, and a `view` over the styled parts.
 *
 * @template V - The values the tabs hold.
 * @template Msg - The message the tabs' view sends.
 * @template RV - What the view requires.
 * @template RF - What the fallback requires.
 */
export type TabsOptions<V extends string, Msg, RV, RF> = View.Child.Options<
  KitTabsProps<V>,
  KitTabsEvents<V>,
  NoInfer<Msg>
> & {
  /** The list style. `default` when left out. */
  readonly variant?: TabsVariant | undefined;
  /** Shown if the tabs fail, until their key changes, as the kit's. It does not depend on the values. */
  readonly fallback?: Parameters<typeof KitStringTabs<Msg, never, RF>>[1]["fallback"];
  readonly view: (parts: TabsParts<V>) => View.Content<NoInfer<Msg>, RV>;
};

/**
 * Creates Fuse's Tabs for the values a string-encoded schema describes, on the kit tabs `makeTabs`
 * from `effect/ui/kit` creates for the same schema. Create it once at module level, as the kit's:
 * each call creates a new component.
 *
 * @template V - The values the tabs hold.
 * @param options - The schema of the tabs' values.
 * @returns The tabs, a function that returns the kit call's own result.
 */
export const makeTabs = <V extends string>(options: { readonly value: Schema.Codec<V, string> }) => {
  const KitTabs = makeKitTabs(options);
  return <Msg, RV = never, RF = never>(h: Html.H<Msg>, tabsOptions: TabsOptions<V, Msg, RV, RF>) => {
    const { view, variant = "default", props, ...kit } = tabsOptions;
    return KitTabs<Msg, RV, RF>(h, {
      ...kit,
      // React Fuse's list opens a tab's panel when the tab takes focus, unless told otherwise.
      props: { ...props, activateOnFocus: props.activateOnFocus ?? true },
      view: (tabs) => {
        const root: TabsParts<V>["root"] = (element) =>
          tabs.root(styled(element, tabsRootClass, { "data-slot": "tabs" }));
        const list: TabsParts<V>["list"] = (element) =>
          tabs.list(
            styled(element, tabsListVariants({ variant }), {
              "data-slot": "tabs-list",
              "data-variant": variant,
            })
          );
        // The kit cancels a disabled tab's click; a disabled link tab also cancels its middle-click,
        // which would open its `href` in a new tab.
        const tab: TabsParts<V>["tab"] = ({ element, value }) => {
          const drawn = tabs.tab({
            element: styled(element, tabsTriggerClass, { "data-slot": "tabs-trigger" }),
            value,
          });
          return element instanceof View.ElementBuilder && element.tag === "a"
            ? guardAriaDisabled(drawn)
            : drawn;
        };
        const panel: TabsParts<V>["panel"] = ({ element, value }) =>
          tabs.panel({ element: styled(element, tabsContentClass, { "data-slot": "tabs-content" }), value });
        return view({ ...tabs, root, list, tab, panel });
      },
    });
  };
};

/** Fuse's Tabs for string values: {@link makeTabs} over `Schema.String`, as the kit's `Tabs`. */
export const Tabs = makeTabs({ value: Schema.String });
