/**
 * Fuse's Frame for Effect UI: a muted band behind a 1px border that lays out a header, panels,
 * Tables and a footer, drawn from Fuse's frame classes.
 *
 * **Compatibility with React Fuse**
 *
 * - Kit shape: no kit module. `Frame` holds one view function per part, as the kit's `Separator`
 *   is one: each takes the consumer's `h` and an optional `element` of the part's tag, and returns
 *   the builder, so the consumer chains classes, attributes and children on it. The Frame keeps no
 *   state.
 * - Parts: `frame` with `data-layout`, `frame-panel` with `data-sole-table`, `frame-panel-header`,
 *   `frame-panel-title`, `frame-panel-description` and `frame-panel-footer`, as React Fuse writes
 *   them.
 * - Layout: the Frame lays out its own items through CSS, as in React Fuse: the panels and Tables
 *   that are its direct children, and those in the `collapsible-content` of a `collapsible` that is
 *   its direct child.
 * - Sole table: a panel whose only child, blank text aside, is a `TableRoot` or a
 *   `VerticalTableBody` writes `data-sole-table="true"` and drops its padding. The panel reads its
 *   children when it is built. React Fuse compares the child's component, so a consumer's own
 *   component that renders a table keeps the padding there; here the panel sees only elements, so
 *   any element drawn with the `table-container` or `vertical-table` slot counts.
 */
import type * as Html from "effect/ui/html/Html";
import type * as View from "effect/ui/View";

import {
  frameDescriptionClass,
  frameFooterClass,
  frameHeaderClass,
  framePanelClass,
  frameRootClass,
  frameTitleClass,
} from "@elmeragroup/fuse-core/components/frame/frame-classes";

import { styled } from "./internal/styled";
import type { TagBuilder } from "./internal/styled";

/**
 * How a Frame lays out its panels.
 *
 * - `gutter`: the Frame pads its panels with the small surface tier and keeps a 4px muted gutter
 *   between adjacent panels, each a card of its own.
 * - `stacked`: adjacent panels fuse into one card that shares their radii and hairline.
 * - `flush`: the Frame drops its padding, its header and footer sit in its muted band, and its
 *   panels and Tables run to its edges and round with its own corner. Adjacent panels fuse as in
 *   `stacked`.
 */
export type FrameLayout = "gutter" | "stacked" | "flush";

/** The slots of the elements a panel drops its padding for, `TableRoot`'s and `VerticalTableBody`'s. */
const TABLE_SLOTS: ReadonlySet<string> = new Set(["table-container", "vertical-table"]);

/** Whether a panel's only child, blank text aside, is a Table's outermost element. */
const holdsOnlyTable = (content: ReadonlyArray<View.Node<unknown, unknown>> | undefined): boolean => {
  const nodes = (content ?? []).filter((node) => !(node._tag === "Text" && node.text.trim() === ""));
  const [only] = nodes;
  return nodes.length === 1 && only?._tag === "Element" && TABLE_SLOTS.has(only.attrs["data-slot"] ?? "");
};

/**
 * The Frame surface: an optional `Frame.Header`, then panels and Tables, then an optional
 * `Frame.Footer`. Each item takes the Frame's corner, the layout's gutter, seams and flush edges, and
 * the Frame's text inset. A panel inside any other wrapper, such as a `div`, is a plain panel that
 * rounds with `rounded-xl`. The Frame takes `min-w-0`, so as a grid or flex item it can shrink below
 * its content's width. Content of a fixed width, such as a canvas or a chart, then overflows the
 * Frame, so chain `min-w-min` on a Frame that holds it. A long word breaks inside `Frame.Panel`,
 * `Frame.Title`, `Frame.Description` and `Frame.Footer`, and not in text set straight in
 * `Frame.Header`.
 *
 * @template Msg - The message the Frame's children send.
 * @template R - The element's requirements.
 * @param h - The consumer's view helper.
 * @param options - `element`, the consumer's `h.div`, and `layout`, `gutter` when left out.
 * @returns The `<div>` builder.
 */
const Root = <Msg, R = never>(
  h: Html.H<Msg>,
  options: {
    readonly element?: TagBuilder<Msg, R, "div"> | undefined;
    readonly layout?: FrameLayout | undefined;
  } = {}
): TagBuilder<Msg, R, "div"> =>
  styled(options.element ?? h.div, frameRootClass, {
    "data-slot": "frame",
    "data-layout": options.layout ?? "gutter",
  });

/**
 * A panel in the `panel` fill. As a Frame's item it rounds with the corner the Frame hands it, and
 * elsewhere with `rounded-xl`. A panel whose only child is a `TableRoot` or a `VerticalTableBody`
 * drops its padding, and the table runs to its edges. A `bg-*` class that changes the fill should
 * set `--surface` and `--surface-muted-foreground` to match. A word in the panel's text wider than
 * the panel, such as an ID or a URL, breaks inside it, as one in `Frame.Title`, `Frame.Description`
 * or `Frame.Footer` does. Bare text breaks anywhere, and an element child keeps its words whole
 * unless one is wider than its line, so chain `wrap-anywhere` on a child that should break
 * anywhere. The panel takes `min-w-0`, so outside a Frame, as a grid or flex item, it
 * can shrink below its content's width. Chain `min-w-min` on a panel outside a Frame that holds
 * content of a fixed width, such as a canvas or a chart, and on the Frame around a panel inside one.
 *
 * @template Msg - The message the panel's children send.
 * @template R - The element's requirements.
 * @param h - The consumer's view helper.
 * @param options - `element`, the consumer's `h.div`.
 * @returns The `<div>` builder.
 */
const Panel = <Msg, R = never>(
  h: Html.H<Msg>,
  options: { readonly element?: TagBuilder<Msg, R, "div"> | undefined } = {}
): TagBuilder<Msg, R, "div"> =>
  styled(
    // Set before the class hook, so it runs last and reads every child the consumer chained.
    (options.element ?? h.div).forward((node) =>
      node.attr("data-sole-table", String(holdsOnlyTable(node.content)))
    ),
    framePanelClass,
    { "data-slot": "frame-panel" }
  );

/**
 * A header band in the Frame's muted surface, usually holding a `Frame.Title` and a
 * `Frame.Description`. A Collapsible trigger as its direct child takes the whole band and turns a
 * trailing icon half a turn while its panel is open.
 *
 * @template Msg - The message the header's children send.
 * @template R - The element's requirements.
 * @param h - The consumer's view helper.
 * @param options - `element`, the consumer's `h.header`.
 * @returns The `<header>` builder.
 */
const Header = <Msg, R = never>(
  h: Html.H<Msg>,
  options: { readonly element?: TagBuilder<Msg, R, "header"> | undefined } = {}
): TagBuilder<Msg, R, "header"> =>
  styled(options.element ?? h.header, frameHeaderClass, { "data-slot": "frame-panel-header" });

/**
 * The header's title, in the small semibold type.
 *
 * @template Msg - The message the title's children send.
 * @template R - The element's requirements.
 * @param h - The consumer's view helper.
 * @param options - `element`, the consumer's `h.div`.
 * @returns The `<div>` builder.
 */
const Title = <Msg, R = never>(
  h: Html.H<Msg>,
  options: { readonly element?: TagBuilder<Msg, R, "div"> | undefined } = {}
): TagBuilder<Msg, R, "div"> =>
  styled(options.element ?? h.div, frameTitleClass, { "data-slot": "frame-panel-title" });

/**
 * The header's description, in the small muted type.
 *
 * @template Msg - The message the description's children send.
 * @template R - The element's requirements.
 * @param h - The consumer's view helper.
 * @param options - `element`, the consumer's `h.div`.
 * @returns The `<div>` builder.
 */
const Description = <Msg, R = never>(
  h: Html.H<Msg>,
  options: { readonly element?: TagBuilder<Msg, R, "div"> | undefined } = {}
): TagBuilder<Msg, R, "div"> =>
  styled(options.element ?? h.div, frameDescriptionClass, { "data-slot": "frame-panel-description" });

/**
 * A footer band in the Frame's muted surface, padded as the header is, so its text lines up too.
 *
 * @template Msg - The message the footer's children send.
 * @template R - The element's requirements.
 * @param h - The consumer's view helper.
 * @param options - `element`, the consumer's `h.footer`.
 * @returns The `<footer>` builder.
 */
const Footer = <Msg, R = never>(
  h: Html.H<Msg>,
  options: { readonly element?: TagBuilder<Msg, R, "footer"> | undefined } = {}
): TagBuilder<Msg, R, "footer"> =>
  styled(options.element ?? h.footer, frameFooterClass, { "data-slot": "frame-panel-footer" });

/** The Frame and its parts. */
export const Frame = { Root, Panel, Header, Title, Description, Footer };
