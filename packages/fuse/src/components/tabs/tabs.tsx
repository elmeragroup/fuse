"use client";

import type { ComponentProps, ReactElement } from "react";

import { Tabs as TabsPrimitive } from "@base-ui/react/tabs";
import type { VariantProps } from "tailwind-variants";

import {
  tabsContentClass,
  tabsRootClass,
  tabsTriggerClass,
} from "@elmeragroup/fuse-core/components/tabs/tabs-classes";
import { tabsListVariants } from "@elmeragroup/fuse-core/components/tabs/tabs-variants";
import { mergeClassName } from "@elmeragroup/fuse-core/styles/merge-class-name";

type TabsListPrimitiveProps = ComponentProps<typeof TabsPrimitive.List>;

type TabsRootPrimitiveProps = ComponentProps<typeof TabsPrimitive.Root>;

type TabsRootProps = Omit<TabsRootPrimitiveProps, "defaultValue"> & {
  /**
   * The value of the tab that opens first, when the tabs are not controlled. Defaults to `0`.
   * `null` opens no tab. When the first tab is disabled, pass the value of the tab to open first.
   * Base UI moves the selection off a disabled tab only in the browser after hydration, so the
   * server HTML does not show the right tab open.
   */
  defaultValue?: TabsRootPrimitiveProps["defaultValue"];
};

/**
 * Tabs that switch between panels, built on Base UI's tabs. Root writes `data-orientation` into
 * the server HTML, so the `data-horizontal:flex-col` layout applies on first paint.
 * Use `orientation="vertical"` for long labels when the panel has room beside it.
 */
export function TabsRoot({ className, orientation = "horizontal", ...props }: TabsRootProps): ReactElement {
  return (
    <TabsPrimitive.Root
      data-slot="tabs"
      data-orientation={orientation}
      orientation={orientation}
      className={mergeClassName(className, tabsRootClass)}
      {...props}
    />
  );
}

/**
 * The strip of tabs. The default list publishes `--inner-corner` for its triggers, its corner
 * less its 4px padding. The `line` list publishes none.
 */
export function TabsList({
  className,
  variant = "default",
  activateOnFocus = true,
  ...props
}: Omit<TabsListPrimitiveProps, "activateOnFocus"> & {
  /**
   * Whether a tab opens its panel when it gets focus. Unset, it does, so the arrow keys move focus
   * and switch panels in one step. Pass `false` to switch only on Enter, Space or a click.
   */
  activateOnFocus?: TabsListPrimitiveProps["activateOnFocus"];
  /**
   * The list style. `default` places the tabs on a muted track and fills the active one. `line`
   * draws no track and marks the active tab with a line. Use one style throughout a page.
   */
  variant?: VariantProps<typeof tabsListVariants>["variant"];
}): ReactElement {
  return (
    <TabsPrimitive.List
      data-slot="tabs-list"
      data-variant={variant}
      activateOnFocus={activateOnFocus}
      className={mergeClassName(className, tabsListVariants({ variant }))}
      {...props}
    />
  );
}

/**
 * One tab. An inactive tab reads `--muted-foreground`, the text role held to 4.5:1 on `muted` and
 * on every surface a line list sits on. Hover and the active tab read the foreground.
 * Name the panel in one or two words. Keep the label beside a decorative icon and the order
 * of tabs stable. Explain a disabled tab nearby.
 */
export function TabsTrigger({ className, ...props }: ComponentProps<typeof TabsPrimitive.Tab>): ReactElement {
  return (
    <TabsPrimitive.Tab
      data-slot="tabs-trigger"
      className={mergeClassName(className, tabsTriggerClass)}
      {...props}
    />
  );
}

/** The panel a tab shows. */
export function TabsContent({
  className,
  ...props
}: ComponentProps<typeof TabsPrimitive.Panel>): ReactElement {
  // Base UI keeps a closing panel shown until its exit transition ends, and for one painted frame
  // when there is none, so both panels would stack and the content below would jump. Tabs have no exit
  // transition: the closing panel hides on the render that closes it.
  return (
    <TabsPrimitive.Panel
      data-slot="tabs-content"
      className={mergeClassName(className, tabsContentClass)}
      {...props}
    />
  );
}

TabsRoot.displayName = "Tabs.Root";
TabsList.displayName = "Tabs.List";
TabsTrigger.displayName = "Tabs.Trigger";
TabsContent.displayName = "Tabs.Content";
