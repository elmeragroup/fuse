/**
 * The class strings of Frame's parts, shared by React Fuse and fuse-effect. Each renderer merges a
 * consumer's class after the part's own. They are package-private: the `@elmeragroup/fuse/frame`
 * entry does not export them.
 */
import { cn } from "@elmeragroup/fuse-core/styles/cn";

import { framePanelShellClass, frameShellClass } from "../../styles/inner-corner/frame";

/**
 * The Frame root, the muted band behind a 1px border, with each layout's rules for its items. It
 * takes `min-w-0`, so as a grid or flex item it can shrink below its content's width. Content of a
 * fixed width, such as a canvas, needs `min-w-min` on the root.
 */
export const frameRootClass = cn(
  frameShellClass,
  "relative flex min-w-0 flex-col bg-muted/72 bg-clip-padding",
  // Each layout keys on `data-layout` and reaches the Frame's items through the `frame-*`
  // variants in `frame-variants.css`, as `inner-corner/frame.ts` defines them. The gutter
  // layout sets adjacent panels 4px apart.
  "data-[layout=gutter]:frame-seam-lower:mt-1",
  // The stacked and flush layouts join adjacent panels: the shell squares the corners that
  // meet, the lower panel drops the border they would share, and the upper one hides the
  // highlight that would darken it.
  "not-data-[layout=gutter]:frame-seam-upper:before:hidden not-data-[layout=gutter]:frame-seam-lower:border-t-0",
  // A Collapsible.Content clips its overflow for its height transition, which would cut off
  // a panel's shadow. In a Frame it clips with a clip-path instead, which follows the
  // animating height and reaches past the box as far as the shadow the root publishes, plus
  // the overhang of a flush item: the blur to the sides, the offset and the blur below, and
  // the blur less the offset above, or the overhang where a section starts a flush Frame.
  // `flow-root` keeps the block formatting context the clip gave it, so a child's margin
  // stays inside.
  "frame-section:flow-root frame-section:overflow-visible frame-section:[clip-path:inset(calc(-1*max(var(--frame-overhang),var(--frame-shadow-blur)-var(--frame-shadow-y)))_calc(-1*(var(--frame-shadow-blur)+var(--frame-overhang)))_calc(-1*(var(--frame-shadow-y)+var(--frame-shadow-blur)+var(--frame-overhang))))]",
  // Flush items pull over the root's border by the overhang at its sides, and at its top and
  // bottom when they start or end it, so their own border draws the Frame's edge there.
  // Their highlight would darken that edge, so it hides. A Table container's full width
  // would stop its end short of the border, so it sizes to its margins instead.
  "data-[layout=flush]:frame-item:-mx-(--frame-overhang) data-[layout=flush]:frame-panel-item:before:hidden data-[layout=flush]:frame-table-item:w-auto data-[layout=flush]:frame-first-item:-mt-(--frame-overhang) data-[layout=flush]:frame-last-item:-mb-(--frame-overhang)"
);

/**
 * A panel: the Frame's corner or `rounded-xl`, the `panel` fill and its text, and the fill stated as
 * `--surface`. Its bare text takes `wrap-anywhere`, so a word wider than the panel, such as an ID,
 * breaks inside it. Its element children take `wrap-break-word` at zero specificity, as a menu
 * row's do, so a nested component keeps its words whole unless one is wider than its line. The
 * panel takes `min-w-0`, so outside a Frame, as a grid or flex item, it can shrink below its
 * content's width.
 */
export const framePanelClass = cn(
  framePanelShellClass,
  "min-w-0 wrap-anywhere [:where(&>*)]:wrap-break-word",
  "before:shadow-[0_1px_--theme(--color-black/6%)] relative bg-panel bg-clip-padding text-panel-foreground shadow-[shadow:0_var(--frame-shadow-y,1px)_var(--frame-shadow-blur,2px)_0_black]/5 [--surface-muted-foreground:--theme(--color-muted-foreground)] [--surface:--theme(--color-panel)] before:pointer-events-none before:absolute before:inset-0"
);

/**
 * The header and footer bars' padding. The inline padding is the Frame's bar inset, or the large
 * surface tier outside a Frame, and the block padding is half that tier.
 */
const barPaddingClass = cn(
  "px-[var(--frame-bar-inset,var(--surface-pad-lg))] py-[calc(var(--surface-pad-lg)/2)]"
);

/** The header band, with the layout of a `Collapsible.Trigger` that is its direct child. */
export const frameHeaderClass = cn(
  "flex flex-col has-[>[data-slot=collapsible-trigger]]:p-0",
  barPaddingClass,
  // The trigger pads as `barPaddingClass` does, and takes the title's type.
  "frame-header-trigger:font-semibold frame-header-trigger:text-sm frame-header-trigger:flex frame-header-trigger:w-full frame-header-trigger:cursor-pointer frame-header-trigger:items-center frame-header-trigger:justify-between frame-header-trigger:gap-2 frame-header-trigger:rounded-inner frame-header-trigger:px-[var(--frame-bar-inset,var(--surface-pad-lg))] frame-header-trigger:py-[calc(var(--surface-pad-lg)/2)] frame-header-trigger:text-start",
  // oxlint-disable-next-line elmera/no-local-focus-ring -- the shared self ring, drawn inset
  "frame-header-trigger:focus-visible:ring-inset",
  "frame-header-trigger:*:[svg]:size-4 frame-header-trigger:*:[svg]:shrink-0 frame-header-trigger:*:[svg]:text-muted-foreground frame-header-trigger:*:[svg]:transition-transform frame-header-trigger:*:[svg]:duration-200 frame-header-trigger:data-panel-open:*:[svg]:rotate-180"
);

/** The header's title, in the small semibold type. */
export const frameTitleClass = cn("text-sm font-semibold wrap-anywhere");

/** The header's description, in the small muted type. */
export const frameDescriptionClass = cn("text-sm wrap-anywhere text-muted-foreground");

/** The footer band, padded as the header is. It breaks text as the panel does. */
export const frameFooterClass = cn(
  "flex flex-col gap-1 wrap-anywhere [:where(&>*)]:wrap-break-word",
  barPaddingClass
);
