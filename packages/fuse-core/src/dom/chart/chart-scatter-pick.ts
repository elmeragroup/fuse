// The scatter chart's point pick, which both renderers' plot surface and tooltip popup run.
import type { ScatterDomains } from "../../components/chart/layout/domain-glide";
import { buildPointIndex, nearestPoint } from "../../components/chart/layout/point-index";
import type { PointIndex } from "../../components/chart/layout/point-index";
import { pointShares } from "../../components/chart/layout/scatter-model";
import type { ScatterModel } from "../../components/chart/layout/scatter-model";
import { afterNextPaint } from "./chart-after-paint";

/**
 * The hit radius in CSS pixels around the pointer, inside which the nearest point becomes active:
 * 24 px for a mouse, and 32 px for a finger or a pen, whose contact point is coarse.
 * Both catchments, 48 px and 64 px across, are wider than the 24 px target floor.
 */
const HIT_RADIUS = { fine: 24, coarse: 32 } as const;

/**
 * Each model's spatial index, built right after the paint that first draws the model, or on the
 * first pointer move when that comes sooner.
 */
const indexes = new WeakMap<ScatterModel, PointIndex>();

/** A model's spatial index, built once per model over shares of its own domains. */
function indexOf(model: ScatterModel): PointIndex {
  const known = indexes.get(model);
  if (known !== undefined) return known;
  const index = buildPointIndex(pointShares(model));
  indexes.set(model, index);
  return index;
}

/**
 * Builds a model's index in the task after the next paint. A data update's frame then draws without
 * the build, and the first pointer move only reads the index. At 100,000 points the build costs
 * about 7 ms, and a move reads a few hundred points. An idle callback is missing in WebKit, and it
 * may wait out a running entrance or glide, whose frames leave little idle time.
 *
 * @param model - The model the surface now draws.
 * @returns A cleanup that cancels a build not yet run.
 */
export function buildScatterIndexAfterPaint(model: ScatterModel): () => void {
  return afterNextPaint(() => {
    indexOf(model);
  });
}

/** A domain's span, or 1 for an empty one, as `pointShares` divides by. */
function spanOf(domain: readonly [number, number]): number {
  return domain[1] - domain[0] || 1;
}

/** A pointer's client point and type. */
export type ScatterPointer = {
  readonly clientX: number;
  readonly clientY: number;
  readonly pointerType: string;
};

/**
 * The point under a client point, wherever the pointer is, the one query the plot's surface and the
 * tooltip popup share. The pointer maps through the domains the marks draw under now, which glide
 * on a data update, into shares of the model's domains, which the index holds, and the hit radius
 * measures in the pixels the marks draw at, so a point is found where it shows.
 *
 * @param model - The model the chart draws.
 * @param drawn - The domains the marks draw under now.
 * @param surface - The plot's surface, whose client box spans the plot, or null before it mounts.
 * @param event - The pointer's client point and type.
 * @returns The point id, or -1 when none lies within the hit radius.
 */
export function pickScatterPoint(
  model: ScatterModel,
  drawn: ScatterDomains,
  surface: Element | null,
  event: ScatterPointer
): number {
  if (surface === null || model.empty) return -1;
  const box = surface.getBoundingClientRect();
  if (box.width <= 0 || box.height <= 0) return -1;
  const [mx0, mx1] = model.x.domain;
  const [my0, my1] = model.y.domain;
  const dataX = drawn.x[0] + ((event.clientX - box.left) / box.width) * spanOf(drawn.x);
  const dataY = drawn.y[0] + (1 - (event.clientY - box.top) / box.height) * spanOf(drawn.y);
  const coarse = event.pointerType === "touch" || event.pointerType === "pen";
  return nearestPoint(
    indexOf(model),
    {
      x: (dataX - mx0) / spanOf([mx0, mx1]),
      y: (dataY - my0) / spanOf([my0, my1]),
      // A share of the model's domain spans this many drawn pixels.
      width: (box.width * spanOf([mx0, mx1])) / spanOf(drawn.x),
      height: (box.height * spanOf([my0, my1])) / spanOf(drawn.y),
    },
    coarse ? HIT_RADIUS.coarse : HIT_RADIUS.fine
  );
}
