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
 * - List layout: a horizontal list is as wide as its tabs, up to its container's width, and past
 *   that scrolls sideways in its own box and shows the browser's scrollbar, the pointer path to a
 *   hidden tab. A scrollbar that takes room adds its height to the list, and the tabs keep theirs.
 *   In a taller list, the default list centers its tabs vertically and the `line` list sets them on
 *   its bottom edge, so the underline stays there. Size the track with a `min-h-*` class on the
 *   list, not `h-*`, so the list can grow to fit a scrollbar that takes room. A fixed height can
 *   leave it too little, and the scrollbar then clips the tabs. The list clips what a tab draws
 *   past the list's padding. A vertical list wraps its labels, so the panel keeps the rest of the
 *   root. Its width is at most the larger of 128px and half the root's width. Both come from the
 *   recipe React Fuse's `Tabs.List` draws.
 * - List scroll: core's `watchTabList` scrolls the selected tab into view at mount and when another
 *   tab is selected, and a tab into view as it takes focus. When the list or a tab resizes, it
 *   scrolls the tab it last scrolled into view back into view, until the user scrolls the list. It
 *   scrolls only the list, never the page or another ancestor, in right-to-left text too, as React
 *   Fuse's `Tabs.List` does. As in React Fuse, a root stretched across a block, a flex column or a
 *   `minmax(0, 1fr)` grid track is as wide as its container. As a flex row's item, or a grid item
 *   in a `1fr` track, it is at least as wide as the list's tabs and runs past a narrower container.
 *   Give it `min-w-0` there so the list scrolls, and give a flex row's item or grid item that wraps
 *   the root, such as a `Card`, `min-w-0` too. A root that does not stretch, under `items-start` or
 *   `justify-items-start`, is as wide as its tabs. Give it `w-full` there.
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
 *   so it has no Fuse slot or style. The kit measures it against the list's scroll position, so it
 *   moves with the tabs as the list scrolls.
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
import type * as View from "effect/ui/View";

import {
  tabsContentClass,
  tabsRootClass,
  tabsTriggerClass,
} from "@elmeragroup/fuse-core/components/tabs/tabs-classes";
import { tabsListVariants } from "@elmeragroup/fuse-core/components/tabs/tabs-variants";
import { watchTabList } from "@elmeragroup/fuse-core/dom/tabs/tab-list";

import { elementMount, mountPart } from "./internal/element-mount";
import { failureBoundary } from "./internal/failure-boundary";
import { builderTag, guardAriaDisabled, styled } from "./internal/styled";

/**
 * Core's `watchTabList` on the list as a headless part, as the kit draws its own behavior. Its
 * `root`, on the list, adds the watch in a layer of its own, so the kit's parts on the same builder
 * keep their slots.
 */
const ListScroll = mountPart("FuseTabsListScroll", elementMount("Fuse.Tabs.ListScroll", watchTabList));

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
  return <Msg, RV = never, RF = never>(
    h: Html.H<Msg>,
    tabsOptions: TabsOptions<V, Msg, RV, RF>
  ): ReturnType<typeof KitTabs<Msg, RV, RF>> => {
    const { view, variant = "default", props, ...kit } = tabsOptions;
    return KitTabs(h, {
      ...kit,
      // React Fuse's list opens a tab's panel when the tab takes focus, unless told otherwise.
      props: { ...props, activateOnFocus: props.activateOnFocus ?? true },
      view: (tabs) =>
        ListScroll(h, {
          ...failureBoundary(kit),
          view: (scroll) => {
            const root: TabsParts<V>["root"] = (element) =>
              tabs.root(styled(element, tabsRootClass, { "data-slot": "tabs" }));
            const list: TabsParts<V>["list"] = (element) =>
              tabs.list(
                styled(scroll.root(element), tabsListVariants({ variant }), {
                  "data-slot": "tabs-list",
                  "data-variant": variant,
                })
              );
            // The kit cancels a disabled tab's click; a disabled link tab also cancels its
            // middle-click, which would open its `href` in a new tab.
            const tab: TabsParts<V>["tab"] = ({ element, value }) => {
              const drawn = tabs.tab({
                element: styled(element, tabsTriggerClass, { "data-slot": "tabs-trigger" }),
                value,
              });
              return builderTag(element) === "a" ? guardAriaDisabled(drawn) : drawn;
            };
            const panel: TabsParts<V>["panel"] = ({ element, value }) =>
              tabs.panel({
                element: styled(element, tabsContentClass, { "data-slot": "tabs-content" }),
                value,
              });
            return view({ ...tabs, root, list, tab, panel });
          },
        }),
    });
  };
};

/** Fuse's Tabs for string values: {@link makeTabs} over `Schema.String`, as the kit's `Tabs`. */
export const Tabs = makeTabs({ value: Schema.String });
