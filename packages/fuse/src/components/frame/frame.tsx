import type { ComponentProps, ReactElement, ReactNode } from "react";
import { Children, Fragment, isValidElement } from "react";

import {
  frameDescriptionClass,
  frameFooterClass,
  frameHeaderClass,
  framePanelClass,
  frameRootClass,
  frameTitleClass,
} from "@elmeragroup/fuse-core/components/frame/frame-classes";
import { cn } from "@elmeragroup/fuse-core/styles/cn";

import { isTextValueNode } from "../../internal/is-text-node";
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
  /**
   * Extra classes, merged after the Frame's own. The Frame takes `min-w-0`, so as a grid or flex
   * item it can shrink below its content's width. Content of a fixed width, such as a canvas or a
   * chart, then overflows the Frame, so add `min-w-min` to a Frame that holds it. A long word
   * breaks inside `Frame.Panel`, `Frame.Title`, `Frame.Description` and `Frame.Footer`, and not in
   * text set straight in `Frame.Header`.
   */
  className?: ComponentProps<"div">["className"];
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
   * of the new fill. The panel takes `min-w-0`, so outside a Frame, as a grid or flex item, it can
   * shrink below its content's width. Add `min-w-min` to a panel outside a Frame that holds
   * content of a fixed width, such as a canvas or a chart, and to the Frame around a panel inside
   * one.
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
  return <div data-slot="frame" data-layout={layout} className={cn(frameRootClass, className)} {...props} />;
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
 *
 * A word in the panel's text wider than the panel, such as an ID or a URL, breaks inside it, as one
 * in `Frame.Title`, `Frame.Description` or `Frame.Footer` does. Bare text breaks anywhere, and an
 * element child keeps its words whole unless one is wider than its line, so add `wrap-anywhere`
 * to a child that should break anywhere.
 */
function FramePanel({ className, ...props }: FramePanelProps): ReactElement {
  return (
    <div
      data-slot="frame-panel"
      data-sole-table={holdsOnlyTable(props.children)}
      className={cn(framePanelClass, className)}
      {...props}
    />
  );
}

/**
 * A header band in the Frame's muted surface. In a Frame its inline padding starts its text on
 * the Frame's text inset, where a panel's text starts, and outside one it is the large surface
 * tier. Its block padding is half that tier, so it reads as chrome above the panels. A
 * `Collapsible.Trigger` that is its direct child carries the band's padding and title type and
 * draws the shared focus ring inside its edges.
 */
function FrameHeader({ className, ...props }: FrameHeaderProps): ReactElement {
  return <header data-slot="frame-panel-header" className={cn(frameHeaderClass, className)} {...props} />;
}

/** The header's title, in the small semibold type. */
function FrameTitle({ className, ...props }: FrameTitleProps): ReactElement {
  return <div data-slot="frame-panel-title" className={cn(frameTitleClass, className)} {...props} />;
}

/** The header's description, in the small muted type. */
function FrameDescription({ className, ...props }: FrameDescriptionProps): ReactElement {
  return (
    <div data-slot="frame-panel-description" className={cn(frameDescriptionClass, className)} {...props} />
  );
}

/** A footer band in the Frame's muted surface, padded as the header is, so its text lines up too. */
function FrameFooter({ className, ...props }: FrameFooterProps): ReactElement {
  return <footer data-slot="frame-panel-footer" className={cn(frameFooterClass, className)} {...props} />;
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
