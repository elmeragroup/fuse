"use client";

/**
 * The SVG paint servers a Bar's looks need, drawn from core's descriptions in
 * `fuse-core/components/chart/chart-bar-fills`.
 */
import type { ReactElement } from "react";

import { fillId, fillServer, listDirections } from "@elmeragroup/fuse-core/components/chart/chart-bar-fills";
import type { FillKind, FillPlot } from "@elmeragroup/fuse-core/components/chart/chart-bar-fills";

/** One server of one kind for one paint, drawn from core's description. */
function Fill({
  id,
  kind,
  paint,
  plot,
}: {
  readonly id: string;
  readonly kind: FillKind;
  readonly paint: string;
  readonly plot: FillPlot;
}): ReactElement {
  const { attributes, stops } = fillServer(kind, paint, plot);
  return (
    <linearGradient id={id} {...Object.fromEntries(attributes)}>
      {stops.map(({ offset, paint: stop, opacity }, index) => (
        <stop
          // A server's stops never reorder, so the position is the stop's identity.
          key={index}
          offset={offset}
          style={
            opacity === undefined
              ? { "--chart-stop": stop }
              : { "--chart-stop": stop, "--chart-stop-opacity": opacity }
          }
        />
      ))}
    </linearGradient>
  );
}

/**
 * The paint servers of one series.
 *
 * @param props - The id prefix, each kind's distinct paints in index order, and the plot.
 * @returns The servers, for a `defs` element.
 */
export function BarFills({
  prefix,
  needs,
  plot,
}: {
  readonly prefix: string;
  readonly needs: ReadonlyMap<FillKind, ReadonlySet<string>>;
  readonly plot: FillPlot;
}): ReactElement {
  return (
    <>
      {[...needs].flatMap(([kind, paints]) =>
        [...paints].map((paint) => (
          <Fill
            key={fillId(prefix, kind, paint)}
            id={fillId(prefix, kind, paint)}
            kind={kind}
            paint={paint}
            plot={plot}
          />
        ))
      )}
    </>
  );
}

/**
 * The two role-list gradients of a series, from the bar's tip, the list's first role, to its base.
 * A negative bar's tip is its far end below zero, so it takes the reversed one.
 *
 * @param props - The id prefix, the color stops and the orientation.
 * @returns The gradients, for a `defs` element.
 */
export function ListFills({
  prefix,
  stops,
  orientation,
}: {
  readonly prefix: string;
  readonly stops: readonly string[];
  readonly orientation: "vertical" | "horizontal";
}): ReactElement {
  return (
    <>
      {listDirections(orientation).map(([sign, [x1, y1, x2, y2]]) => (
        <linearGradient key={sign} id={`${prefix}-list-${sign}`} x1={x1} y1={y1} x2={x2} y2={y2}>
          {stops.map((stop, index) => (
            <stop
              // The roles never reorder, so the position is the stop's identity.
              key={index}
              offset={stops.length === 1 ? 0 : index / (stops.length - 1)}
              style={{ "--chart-stop": stop }}
            />
          ))}
        </linearGradient>
      ))}
    </>
  );
}

Object.assign(BarFills, { displayName: "Chart.Bar.Fills" });
Object.assign(ListFills, { displayName: "Chart.Bar.ListFills" });
