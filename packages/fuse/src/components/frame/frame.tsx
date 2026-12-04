import type { ComponentProps, ReactElement, ReactNode } from "react";
import { Children, Fragment, isValidElement } from "react";

import { cn } from "@elmeragroup/fuse-core/styles/cn";

import { isTextValueNode } from "../../internal/is-text-node";
import { framePanelShellClass, frameShellClass } from "../../styles/inner-corner/frame";
import { Table, VerticalTable } from "../table/table";

export type FrameRootProps = ComponentProps<"div"> & {
  /**
   * How the Frame lays out its panels.
   *
   * - `"gutter"`: the Frame pads its panels with the small surface tier and keeps a 4px muted
   *   gutter between adjacent panels, each a card of its own.
   * - `"stacked"`: adjacent panels fuse into one card that shares their radii and hairline.
   * - `"flush"`: the Frame drops its padding, its header and footer sit in its muted band, and
   *   its panels and Tables run to its edges and round with its own corner. Adjacent panels fuse
   *   as in `"stacked"`.
   *
   * @defaultValue "gutter"
   */
  layout?: "gutter" | "stacked" | "flush";
  /**
   * The Frame's parts: an optional `Frame.Header`, then panels and Tables, then an optional
   * `Frame.Footer`. The Frame lays out its own items, the panels and Tables that are its direct
   * children and those in the `Collapsible.Content` of a `Collapsible.Root` that is its direct
   * child. Each item takes the Frame's corner, the layout's gutter, seams and flush edges, and the
   * Frame's text inset, so the header, the panels, a Table's first and last columns and the
   * footer start their text on one line. A panel inside any other wrapper, such as a `div`, is a
   * plain panel that rounds with `rounded-xl`. To make a panel collapsible, wrap a `Frame.Header`
   * and a `Collapsible.Content` holding the panel in a `Collapsible.Root`.
   */
  children?: ComponentProps<"div">["children"];
};

/** A Frame's `layout`, the way it lays out its panels. */
export type FrameLayout = NonNullable<FrameRootProps["layout"]>;
/** Props for `Frame.Panel`, a native `div`'s props. */
export type FramePanelProps = ComponentProps<"div"> & {
  /**
   * The panel's content. A Table inside a panel is a plain table. When the only child is a
   * `Table.Root` or `VerticalTable.Body` element, written directly here, the panel drops its
   * padding. The table then runs to the panel's edges and clips to its corners, and its first and
   * last columns pad, so their text stays on the panel's inset. Anything else keeps the padding,
   * including text beside the table and a consumer's own component that renders a table.
   */
  children?: ComponentProps<"div">["children"];
  /**
   * Extra classes, merged after the panel's own. A `bg-*` class that changes the fill should set
   * `--surface` and `--surface-muted-foreground` to match, so a chart inside cuts its seams out
   * of the new fill.
   */
  className?: ComponentProps<"div">["className"];
};
/** Props for `Frame.Header`, a native `header`'s props. */
export type FrameHeaderProps = ComponentProps<"header"> & {
  /**
   * The header's content, usually a `Frame.Title` and a `Frame.Description`. A
   * `Collapsible.Trigger` as its direct child takes the whole band and turns a trailing icon,
   * such as `CaretDown`, half a turn while its panel is open.
   */
  children?: ComponentProps<"header">["children"];
};
export type FrameTitleProps = ComponentProps<"div">;
export type FrameDescriptionProps = ComponentProps<"div">;
export type FrameFooterProps = ComponentProps<"footer">;

/**
 * The Frame surface, a muted band behind a 1px border that holds a header, panels, Tables and a
 * footer. It hands its panels and Tables the corner they take, concentric with its `rounded-xl`.
 */
function FrameRoot({ className, layout = "gutter", ...props }: FrameRootProps): ReactElement {
  return (
    <div
      data-slot="frame"
      data-layout={layout}
      className={cn(
        frameShellClass,
        "relative flex flex-col bg-muted/72 bg-clip-padding",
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
        "data-[layout=flush]:frame-item:-mx-(--frame-overhang) data-[layout=flush]:frame-panel-item:before:hidden data-[layout=flush]:frame-table-item:w-auto data-[layout=flush]:frame-first-item:-mt-(--frame-overhang) data-[layout=flush]:frame-last-item:-mb-(--frame-overhang)",
        className
      )}
      {...props}
    />
  );
}

/**
 * The panel's content as far as the panel can see it without rendering its children, with
 * Fragments flattened and blank text dropped.
 */
function contentNodes(children: ReactNode): ReactNode[] {
  return Children.toArray(children).flatMap((child) => {
    if (isValidElement<{ children?: ReactNode }>(child) && child.type === Fragment) {
      return contentNodes(child.props.children);
    }
    return isTextValueNode(child) && String(child).trim() === "" ? [] : [child];
  });
}

/**
 * Whether a panel's only content is a `Table.Root` or `VerticalTable.Body` element. The panel
 * decides it here, at the React boundary, because CSS cannot see text nodes. A component child
 * that renders text beside a Table leaves one element in the DOM, but it is not a Table element.
 */
function holdsOnlyTable(children: ReactNode): boolean {
  const nodes = contentNodes(children);
  const [only] = nodes;
  return (
    nodes.length === 1 &&
    isValidElement(only) &&
    (only.type === Table.Root || only.type === VerticalTable.Body)
  );
}

/**
 * A panel. As a Frame's item it rounds with the corner the Frame hands it, and elsewhere with
 * `rounded-xl`. It pads with the large surface tier, `--surface-pad-lg`, and publishes
 * `--inner-corner` for its content, its corner less its border and padding. A Table in it renders
 * as a plain table.
 *
 * It fills with the `panel` role, white like a Card in light themes and the page in dark ones, sets
 * its text in `panel-foreground`, and states the fill as `--surface`, the color of the fill an
 * element sits on, so a chart in it cuts its rings and seams out of the panel, with its muted text
 * as `--surface-muted-foreground`.
 *
 * A panel whose only child is a `Table.Root` or `VerticalTable.Body` element writes
 * `data-sole-table="true"` and drops its padding.
 */
function FramePanel({ className, ...props }: FramePanelProps): ReactElement {
  return (
    <div
      data-slot="frame-panel"
      data-sole-table={holdsOnlyTable(props.children)}
      className={cn(
        framePanelShellClass,
        "before:shadow-[0_1px_--theme(--color-black/6%)] relative bg-panel bg-clip-padding text-panel-foreground shadow-[shadow:0_var(--frame-shadow-y,1px)_var(--frame-shadow-blur,2px)_0_black]/5 [--surface-muted-foreground:--theme(--color-muted-foreground)] [--surface:--theme(--color-panel)] before:pointer-events-none before:absolute before:inset-0",
        className
      )}
      {...props}
    />
  );
}

/**
 * The header and footer bars' padding. The inline padding is the Frame's bar inset, or the large
 * surface tier outside a Frame, and the block padding is half that tier.
 */
const barPaddingClass = cn(
  "px-[var(--frame-bar-inset,var(--surface-pad-lg))] py-[calc(var(--surface-pad-lg)/2)]"
);

/**
 * A header band in the Frame's muted surface. In a Frame its inline padding starts its text on
 * the Frame's text inset, where a panel's text starts, and outside one it is the large surface
 * tier. Its block padding is half that tier, so it reads as chrome above the panels. A
 * `Collapsible.Trigger` that is its direct child carries the band's padding and title type and
 * draws the shared focus ring inside its edges.
 */
function FrameHeader({ className, ...props }: FrameHeaderProps): ReactElement {
  return (
    <header
      data-slot="frame-panel-header"
      className={cn(
        "flex flex-col has-[>[data-slot=collapsible-trigger]]:p-0",
        barPaddingClass,
        // The trigger pads as `barPaddingClass` does, and takes the title's type.
        "frame-header-trigger:font-semibold frame-header-trigger:text-sm frame-header-trigger:flex frame-header-trigger:w-full frame-header-trigger:cursor-pointer frame-header-trigger:items-center frame-header-trigger:justify-between frame-header-trigger:gap-2 frame-header-trigger:rounded-inner frame-header-trigger:px-[var(--frame-bar-inset,var(--surface-pad-lg))] frame-header-trigger:py-[calc(var(--surface-pad-lg)/2)] frame-header-trigger:text-start",
        // oxlint-disable-next-line elmera/no-local-focus-ring -- the shared self ring, drawn inset
        "frame-header-trigger:focus-visible:ring-inset",
        "frame-header-trigger:*:[svg]:size-4 frame-header-trigger:*:[svg]:shrink-0 frame-header-trigger:*:[svg]:text-muted-foreground frame-header-trigger:*:[svg]:transition-transform frame-header-trigger:*:[svg]:duration-200 frame-header-trigger:data-panel-open:*:[svg]:rotate-180",
        className
      )}
      {...props}
    />
  );
}

/** The header's title, in the small semibold type. */
function FrameTitle({ className, ...props }: FrameTitleProps): ReactElement {
  return <div data-slot="frame-panel-title" className={cn("text-sm font-semibold", className)} {...props} />;
}

/** The header's description, in the small muted type. */
function FrameDescription({ className, ...props }: FrameDescriptionProps): ReactElement {
  return (
    <div
      data-slot="frame-panel-description"
      className={cn("text-sm text-muted-foreground", className)}
      {...props}
    />
  );
}

/** A footer band in the Frame's muted surface, padded as the header is, so its text lines up too. */
function FrameFooter({ className, ...props }: FrameFooterProps): ReactElement {
  return (
    <footer
      data-slot="frame-panel-footer"
      className={cn("flex flex-col gap-1", barPaddingClass, className)}
      {...props}
    />
  );
}

FrameRoot.displayName = "Frame.Root";
FramePanel.displayName = "Frame.Panel";
FrameHeader.displayName = "Frame.Header";
FrameTitle.displayName = "Frame.Title";
FrameDescription.displayName = "Frame.Description";
FrameFooter.displayName = "Frame.Footer";

export const Frame = {
  Root: FrameRoot,
  Panel: FramePanel,
  Header: FrameHeader,
  Title: FrameTitle,
  Description: FrameDescription,
  Footer: FrameFooter,
};
