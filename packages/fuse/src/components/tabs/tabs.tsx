"use client";

import { useLayoutEffect, useRef, useState } from "react";
import type { ComponentProps, ReactElement } from "react";

import { Tabs as TabsPrimitive } from "@base-ui/react/tabs";
import type { VariantProps } from "tailwind-variants";

import {
  tabsContentClass,
  tabsRootClass,
  tabsTriggerClass,
} from "@elmeragroup/fuse-core/components/tabs/tabs-classes";
import { tabsListVariants } from "@elmeragroup/fuse-core/components/tabs/tabs-variants";
import { watchTabList } from "@elmeragroup/fuse-core/dom/tabs/tab-list";
import { mergeClassName } from "@elmeragroup/fuse-core/styles/merge-class-name";

import { useMergedRefs } from "../../hooks/use-merged-refs";

type TabsListPrimitiveProps = ComponentProps<typeof TabsPrimitive.List>;

type TabsRootPrimitiveProps = ComponentProps<typeof TabsPrimitive.Root>;

type TabsRootProps = Omit<TabsRootPrimitiveProps, "className" | "defaultValue"> & {
  /**
   * Classes for the Root, or a function of its state that returns them. Stretched across a block, a
   * flex column or a grid track, or as a flex row's item, the Root stays inside its container, and a
   * horizontal list wider than that scrolls. A flex row's item or grid item that wraps the Root,
   * such as a `Card`, needs its own `min-w-0`. A `min-w-*` class on the Root sets a least width
   * that wins over the Root's zero. A Root that does not stretch, under `items-start` or
   * `justify-items-start`, is as wide as its tabs. Add `w-full` to it there.
   */
  className?: TabsRootPrimitiveProps["className"];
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
export function TabsRoot({
  className,
  orientation = "horizontal",
  onValueChange,
  onPointerDownCapture,
  ...props
}: TabsRootProps): ReactElement {
  // A mouse press focuses its tab, which reports the tab under `activateOnFocus`. Base UI reports
  // it again on the click while the value has not changed, because the app updates late or refuses.
  // The ref holds the tab the focus reported, until the click that ends the press or the next press.
  const focusReport = useRef<{ readonly value: unknown } | null>(null);
  return (
    <TabsPrimitive.Root
      data-slot="tabs"
      data-orientation={orientation}
      orientation={orientation}
      className={mergeClassName(className, tabsRootClass)}
      onPointerDownCapture={(event) => {
        focusReport.current = null;
        onPointerDownCapture?.(event);
      }}
      onValueChange={(value, details) => {
        const { event } = details;
        if (event.type === "focusin") {
          focusReport.current = { value };
        } else if (event.type === "click") {
          const reported = focusReport.current;
          focusReport.current = null;
          // A key or a script clicks with a `detail` of 0, and asks for the tab on its own.
          if (reported?.value === value && "detail" in event && event.detail !== 0) {
            details.cancel();
            return;
          }
        }
        onValueChange?.(value, details);
      }}
      {...props}
    />
  );
}

/**
 * The strip of tabs. The default list publishes `--inner-corner` for its triggers, its corner
 * less its 4px padding. The `line` list publishes none.
 *
 * A horizontal list is as wide as its tabs, up to its container's width. Past that it scrolls
 * sideways in its own box and shows the browser's scrollbar, the pointer path to a hidden tab. A
 * scrollbar that takes room adds its height to the list. The list scrolls the selected tab into
 * view at mount and when another tab is selected, and a tab into view as it takes focus. When the
 * list or a tab resizes, it scrolls the tab it last scrolled into view back into view, until the
 * user scrolls the list. It never scrolls the page. A horizontal tab is at least as tall as the
 * list's floor less its padding and 1px, and the list grows with a taller tab. In a taller list,
 * the default list centers its tabs vertically and the `line` list sets them on its bottom edge, so
 * the underline stays there. The list clips what a tab draws past the list's padding, such as a
 * badge pinned above the tab.
 *
 * A vertical list wraps its labels, so the panel keeps the rest of the Root. Its width is at most
 * the larger of 128px and half the Root's width.
 */
export function TabsList({
  className,
  variant = "default",
  activateOnFocus = true,
  ref,
  ...props
}: Omit<TabsListPrimitiveProps, "activateOnFocus" | "className"> & {
  /**
   * Classes for the list, or a function of its state that returns them. Size a horizontal list's
   * track with a `min-h-*` class, not `h-*`, so the list can grow to fit a scrollbar that takes
   * room. A fixed height can leave it too little, and the scrollbar then clips the tabs.
   */
  className?: TabsListPrimitiveProps["className"];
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
  // The element in state, so a consumer's ref that changes on every render, such as an inline
  // callback, attaches again without starting the watch again.
  const [list, setList] = useState<HTMLDivElement | null>(null);
  const mergedRef = useMergedRefs(ref, setList);
  useLayoutEffect(() => (list === null ? undefined : watchTabList(list)), [list]);
  return (
    <TabsPrimitive.List
      ref={mergedRef}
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
