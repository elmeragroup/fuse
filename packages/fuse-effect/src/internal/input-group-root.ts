import type * as View from "effect/ui/View";

import { inputGroupRootVariants } from "@elmeragroup/fuse-core/components/input-group/input-group-variants";
import { isElement } from "@elmeragroup/fuse-core/dom/dom-node";
import { OWN_CLICK_SELECTOR } from "@elmeragroup/fuse-core/dom/own-click";

import type { InputGroupSize } from "../input-group";
import { elementMount, mountPart } from "./element-mount";
import { styled } from "./styled";

/**
 * The empty attribute on the group's own control. The Root finds the control by it rather than by
 * `data-slot`, which a consumer may give the control as a styling hook.
 */
export const INPUT_GROUP_CONTROL_ATTRIBUTE = "data-input-group-control";

/**
 * Draws a builder as InputGroup's field box: a `group` with `data-size` and `data-skeleton-part`,
 * from the Root's recipe. It adds no behavior; `AddonFocus`'s `root` adds the addons' click.
 *
 * @param element - The builder.
 * @param size - The control size, written as `data-size`.
 * @returns The builder, styled.
 */
export const drawInputGroupRoot = <B extends View.PartTarget<string>>(
  element: B,
  size: InputGroupSize = "default"
): ReturnType<B["attr"]> =>
  styled(element, inputGroupRootVariants({ size }), {
    "data-slot": "input-group",
    role: "group",
    "data-size": size,
    "data-skeleton-part": "input-group",
  });

/**
 * Focuses the group's own control from a click on an addon's chrome: a direct child of the Root
 * with `data-align`, which every addon writes and the Root's recipe reads. A click inside an element
 * of the addon that keeps its own click, such as a button, a label or a nested field, is left
 * alone, and so is a click on any other child, the control included.
 */
const FocusControlFromAddon = elementMount("Fuse.InputGroup.FocusControlFromAddon", (root) => {
  const focus = (event: MouseEvent) => {
    const target = event.target;
    if (!isElement(target)) return;
    const addon = [...root.children].find((child) => child.contains(target));
    if (addon === undefined || !addon.hasAttribute("data-align")) return;
    if (addon.contains(target.closest(OWN_CLICK_SELECTOR))) return;
    root.querySelector<HTMLElement>(`:scope > [${INPUT_GROUP_CONTROL_ATTRIBUTE}]`)?.focus();
  };
  root.addEventListener("click", focus);
  return () => root.removeEventListener("click", focus);
});

/**
 * The addons' click as a headless part, as the kit draws its own behavior: `root` adds the click's
 * mount to a field box in a layer of its own, so a consumer's `onMount` on the same builder keeps
 * its slot and both run. One owner's `root` can mark several field boxes, each with its own click.
 */
export const AddonFocus = mountPart("FuseInputGroupAddonFocus", FocusControlFromAddon);
