"use client";

/**
 * The readout port: what every Root that has a readout provides to the parts every family shares,
 * the Tooltip's and the Legend's parts, Empty, Swatch, SeriesLabel, SeriesIcon and `useChartPoint`.
 * A shared part reads its Root through this port alone, so a family ships its own model and pick
 * and never another family's. Each Root memoizes its port on its own context, which changes with
 * data, config and the effective window and never with the pointer, so a pointer move commits no
 * shared part that reads only the port.
 *
 * Two capabilities come with a family's own part instead, so a route that renders neither ships
 * neither: the Tooltip part hands the shared tooltip body its `TooltipPlacer`, and the Table part
 * hands the shared table body its `ChartTableModel`.
 *
 * An index names what the readout steps through: a slot on a cartesian Root, an item such as a
 * slice or a ring on a pie or radial Root. A key names a config key, a series or a category.
 */
import { createContext } from "react";
import type { ReactNode, RefObject } from "react";

import type { FormattedText } from "@elmeragroup/fuse-core/components/chart/format/formatted-text";
import type { WarnOnce } from "@elmeragroup/fuse-core/components/chart/layout/errors";
import type { SlotWindow } from "@elmeragroup/fuse-core/components/chart/layout/slot-window";
import type { ChartFollowers } from "@elmeragroup/fuse-core/dom/chart/chart-followers";
import type { PointerSlot } from "@elmeragroup/fuse-core/dom/chart/chart-pick";
import type { AnchorMeasure, ClientPoint } from "@elmeragroup/fuse-core/dom/chart/chart-tooltip-anchor";
import type { SupportedLocale } from "@elmeragroup/fuse-core/intl/supported-locale";

import type { ChartStore } from "./chart-store";
import type {
  ChartFallback,
  ChartPoint,
  ChartSelectionChangeReason,
  ChartThresholdSide,
  ValueFormat,
  XFormat,
} from "./chart-types";

/** One legend entry or tooltip row's subject: a series on a cartesian Root, a category on a polar one. */
export type ReadoutItem = {
  /**
   * Its position among the Root's items, which `data-series` carries, or undefined for a config key
   * that draws no item, such as a pie's folded key or a radar's key past its series cap.
   */
  readonly index: number | undefined;
  /** Its name in both forms. */
  readonly label: FormattedText;
  /** Its config `icon`, or undefined. */
  readonly icon: ReactNode;
  /** Whether the default LegendToggleGroup lists a toggle for it. */
  readonly selectable: boolean;
  /**
   * The two sides of a threshold color, above first as the value axis reads, each with its own
   * legend entry, or null for every other color, which has one entry with no side.
   */
  readonly sides: readonly [ChartThresholdSide, ChartThresholdSide] | null;
};

/**
 * The virtual anchor Base UI positions the popup against. It measures at position time and names
 * the plot surface as its context element, so Base UI follows the scroll containers around it.
 */
export type TooltipVirtualAnchor = {
  readonly getBoundingClientRect: () => DOMRect;
  readonly contextElement: Element | undefined;
  /** The anchor's last measure, or a fresh one before Base UI asked for any. */
  readonly placed: () => AnchorMeasure;
};

/** What the tooltip hands its Root's anchor on every render. */
export type AnchorInput = {
  /** The active index inside the effective window, or null while the tooltip is closed. */
  readonly active: number | null;
  /** The tooltip's positioner, whose size the anchor reads and on which it writes. */
  readonly positioner: RefObject<HTMLDivElement | null>;
  /** A count the tooltip raises to ask Base UI to place the popup again over a fresh measure. */
  readonly measures: number;
};

/** How a family places its tooltip: the anchor, its side, and what the anchor remembers. */
export type TooltipAnchor = {
  /** Base UI's anchor, or null while nothing is active or the plot is unmeasured. */
  readonly virtual: TooltipVirtualAnchor | null;
  /** The side the popup prefers. */
  readonly side: "top" | "bottom" | "left" | "right";
  /** Whether the popup carries the bridge a pointer crosses from the plot to a popup resting above it. */
  readonly bridge: boolean;
  /**
   * What the anchor measures against: a new value, as after a data update or a resize, moves the
   * popup at once instead of gliding it there.
   */
  readonly revision: object;
  /**
   * Forgets what the anchor read. "moved" forgets what it read of the marks, as the popup opens or
   * the revision changes, and "closed" also forgets where the popup rested.
   */
  readonly forget: (reason: "moved" | "closed") => void;
  /**
   * Watches the marks while the popup shows, and calls `again` when they draw something the anchor
   * should measure afresh. It returns the watch's teardown, and a new function stands for a new
   * revision, so the tooltip watches again after one.
   */
  readonly watch: (again: () => void) => (() => void) | undefined;
  /**
   * Whether a pointer that entered the popup at `to`, from `from` on the plot, moved straight toward
   * it from the active datum, which holds the active index while it crosses the popup.
   */
  readonly freezes: (from: ClientPoint, to: ClientPoint, side: string | null) => boolean;
  /**
   * How far the popup sits from its anchor on the side Base UI tries, in CSS pixels, negative to
   * reach over it.
   */
  readonly sideOffset: (side: string, size: { readonly width: number; readonly height: number }) => number;
  /** How far the popup moves along that side, in the positioner's own pixels. */
  readonly alignOffset: (side: string, positioner: HTMLElement) => number;
};

/** What a Root's readout gives the shared parts. */
export type ChartReadout = {
  /** The id prefix every generated id of the Root starts with. */
  readonly id: string;
  readonly locale: SupportedLocale;
  /** The Root's figure once it has mounted. */
  readonly root: () => HTMLElement | null;
  readonly store: ChartStore;
  readonly followers: ChartFollowers;
  /** The indexes the readout steps through, or null when there are none. */
  readonly window: SlotWindow | null;
  /** Whether no datum draws, which Empty shows. */
  readonly empty: boolean;
  /** The legend's keys in legend order. */
  readonly legendKeys: readonly string[];
  /**
   * The LegendToggleGroup's default name: the series word, or the category word where the toggles
   * list a pie's or a radial chart's categories.
   */
  readonly toggleGroupName: string;
  /** A key's item, or undefined for a key the Root lacks. */
  readonly item: (key: string) => ReadoutItem | undefined;
  /**
   * Checks a key a part names explicitly.
   *
   * @throws {ChartCompositionError} `unknown-key` for a key the config lacks.
   */
  readonly assertKey: (part: string, key: string) => void;
  /**
   * The key a readout part without its own prints at the active point: the nearest or focused
   * series, or the active item, and null under "all series" or with nothing active.
   */
  readonly pointKey: (active: number | null, near: number | null) => string | null;
  /** Whether TooltipItems renders a row per active item, so it follows the active index. */
  readonly itemsFollowActive: boolean;
  /** The keys TooltipItems renders a row for. */
  readonly tooltipKeys: (active: number | null) => readonly string[];
  /** The active index's label. */
  readonly activeLabel: (active: number, format: XFormat | undefined) => string;
  /** A key's reading at an index, as a tooltip row or a legend value prints it. */
  readonly valueText: (key: string, at: number, format: ValueFormat | undefined) => string;
  /** A key's share in percent at an index, or null for a zero denominator. */
  readonly share: (key: string, at: number, digits: number) => number | null;
  /** The index a LegendValue prints: the active one, else the one its fallback keyword selects. */
  readonly legendAt: (key: string, active: number | null, fallback: ChartFallback) => number | null;
  /** A key's legend share in percent, or null for a zero denominator. */
  readonly legendShare: (key: string, digits: number) => number | null;
  /** A key's swatch paint at an index, or over everything at null, and the look its marks draw in. */
  readonly swatch: (
    key: string,
    at: number | null
  ) => { readonly paint: string; readonly look: string | undefined };
  /** The active point `useChartPoint` reports. */
  readonly point: (active: number, near: number | null) => ChartPoint;
  /** Selects a key, or clears the selection with null, and announces it. */
  readonly select: (key: string | null, reason: ChartSelectionChangeReason, event: Event | undefined) => void;
  /** A LegendToggleGroup registers while it is mounted, and the returned function unregisters it. */
  readonly registerToggleGroup: () => () => void;
  /** Highlights a key through Root's attributes with no React render, or clears it with null. */
  readonly highlight: (key: string | null) => void;
  /** Warns once per Root for each rule and subject. */
  readonly warnOnce: WarnOnce;
  /**
   * The pick a pointer over the plot or the tooltip makes. It is a hook with the same calls for the
   * Root's whole life.
   */
  readonly usePick: () => (clientX: number, clientY: number) => PointerSlot | null;
};

/**
 * A family's tooltip placement, which its Tooltip part hands the shared tooltip body. It comes with
 * the Tooltip part instead of the Root's readout, so a route that renders no Tooltip ships no
 * anchor.
 */
export type TooltipPlacer = {
  /** The tooltip's anchor. It is a hook with the same calls for the Tooltip's whole life. */
  readonly useAnchor: (input: AnchorInput) => TooltipAnchor;
  /**
   * "lane" keeps the popup on the side its anchor names and inside the Root's figure, shifting it
   * along that side only, and never glides it between steps, since the anchor moves it itself.
   * "viewport", the default, flips and shifts it against the viewport and glides it.
   */
  readonly keeps?: "lane" | "viewport";
};

/** The enclosing Root's readout, or null outside every Root that has one. */
export const ChartReadoutContext = createContext<ChartReadout | null>(null);

/**
 * Root's selected config key, or null. It lives apart from the readout, so a selection renders the
 * legend, the tooltip and the surface that show it, and no mark.
 */
export const ChartSelectionContext = createContext<string | null>(null);
