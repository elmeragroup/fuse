/**
 * The class strings of Collapsible. It adds no styles except the trigger's focus ring and the
 * shared height transition on the panel, from `styles/panel-height.ts`.
 */
import { cn } from "@elmeragroup/fuse-core/styles/cn";
import { panelHeightTransition } from "@elmeragroup/fuse-core/styles/panel-height";
import { selfFocusRingClass } from "@elmeragroup/fuse-core/styles/utils";

/** The trigger: the shared keyboard focus ring. */
export const collapsibleTriggerClass = cn(selfFocusRingClass);

/**
 * The panel: the shared height transition, to and from `--collapsible-panel-height`, which clips
 * what reaches past its settled box.
 */
export const collapsibleContentClass = cn(panelHeightTransition, "h-(--collapsible-panel-height)");
