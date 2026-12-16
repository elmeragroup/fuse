/**
 * Fuse's Collapsible for Effect UI: the kit's `Collapsible`, a section that a button shows and
 * hides, with Fuse's focus ring on the trigger and the shared height transition on the panel.
 *
 * **Compatibility with React Fuse**
 *
 * - Kit shape: a headless component. The consumer owns `open` and stores what `Toggled` asks for.
 *   The call returns the kit call's own result, and the parts keep the kit's names and signatures:
 *   `root`, `trigger` and `panel`, where React Fuse names them `Root`, `Trigger` and `Content`.
 * - Parts and their `data-slot`: `collapsible`, `collapsible-trigger` and `collapsible-content`, as
 *   React Fuse writes them. The kit writes `aria-expanded`, `aria-controls` while the panel is
 *   open, `data-panel-open` on the trigger, and `data-open` or `data-closed`,
 *   `data-starting-style` and `data-ending-style` on the root and the panel, the attributes the
 *   height transition selects, as Base UI does. The panel's `--collapsible-panel-height` is the
 *   kit's, under the name Base UI gives it.
 * - Forms: the trigger is `type="button"` and submits nothing.
 * - Focus: the trigger is a native button, so Enter and Space press it, and it carries Fuse's
 *   self focus ring. The open panel follows the trigger in the tab order.
 * - Disabled: `disabled` gives the trigger the native `disabled` and `data-disabled`, and a press
 *   asks nothing, as in React Fuse.
 * - Find in page: Fuse takes `hidden` back off a panel the kit hides again after a find-in-page open
 *   has rendered (#1538).
 * - Classes: a consumer class chained on a part's builder, before or after the call, wins over a
 *   conflicting Fuse class, as React Fuse's `className` does. To turn off the panel's clipping and
 *   transition, chain `h-auto data-starting-style:h-auto data-ending-style:h-auto overflow-visible
 *   transition-none` on the panel.
 *
 * **Decided differences from React Fuse**
 *
 * - No `defaultOpen` and no `onOpenChange`: the consumer's model owns `open`, and `Toggled` stands
 *   for `onOpenChange`. `Settled`, the kit's
 *   report of a finished transition, has no React Fuse counterpart.
 * - `hiddenUntilFound` opens the panel through the consumer: a find-in-page match emits `Toggled`
 *   with the reason `"find-in-page"`, and the panel opens when the consumer stores it.
 */
import type * as Component from "effect/ui/Component";
import type * as Html from "effect/ui/html/Html";
import { Collapsible as KitCollapsible } from "effect/ui/kit";

import {
  collapsibleContentClass,
  collapsibleTriggerClass,
} from "@elmeragroup/fuse-core/components/collapsible/collapsible-classes";

import { failureBoundary } from "./internal/failure-boundary";
import { FoundPanel } from "./internal/found-panel";
import { attributed, styled } from "./internal/styled";

/** The parts a Fuse collapsible gives its `view`: the kit's, under its names and signatures. */
export type CollapsibleParts = Component.Headless.Parts<typeof KitCollapsible>;

/**
 * Fuse's Collapsible drawn on the kit's collapsible. Call it as the kit's: the consumer's `h`, the
 * `props` with `open`, `onEmit` for `Toggled` and `Settled`, and a `view` over the parts.
 *
 * @template Msg - The message the consumer's view sends.
 * @template RV - What the view requires.
 * @template RF - What the fallback requires.
 * @param h - The consumer's view helper.
 * @param options - The kit's options.
 * @returns The kit call's own result.
 */
export const Collapsible = <Msg, RV = never, RF = never>(
  h: Html.H<Msg>,
  options: Parameters<typeof KitCollapsible<Msg, RV, RF>>[1]
): ReturnType<typeof KitCollapsible<Msg, RV, RF>> => {
  const { view, ...kit } = options;
  return KitCollapsible(h, {
    ...kit,
    view: (collapsible) =>
      FoundPanel(h, {
        ...failureBoundary(kit),
        view: (found) => {
          const root: CollapsibleParts["root"] = (element) =>
            collapsible.root(attributed(element, { "data-slot": "collapsible" }));
          const trigger: CollapsibleParts["trigger"] = (element) =>
            collapsible.trigger(
              styled(element, collapsibleTriggerClass, { "data-slot": "collapsible-trigger" })
            );
          const panel: CollapsibleParts["panel"] = (element) =>
            collapsible.panel(
              styled(found.root(element, collapsible.open), collapsibleContentClass, {
                "data-slot": "collapsible-content",
              })
            );
          return view({ ...collapsible, root, trigger, panel });
        },
      }),
  });
};
