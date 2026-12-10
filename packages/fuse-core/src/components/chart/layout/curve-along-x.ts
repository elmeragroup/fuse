/**
 * The d3-shape curve of each scatter curve. It sits apart from `scatter-frame.ts` and
 * `chart-types.ts`, so the declarations a public type reaches name no d3-shape type, and a consumer
 * type-checks without `@types/d3-shape`.
 */
import {
  curveBasis,
  curveBumpX,
  curveLinear,
  curveMonotoneX,
  curveNatural,
  curveStep,
  curveStepAfter,
  curveStepBefore,
} from "d3-shape";
import type { CurveFactory } from "d3-shape";

import type { ScatterCurve } from "../chart-types";

/**
 * The d3 curve of a scatter curve, along x, which a scatter Line and a live line draw through.
 *
 * @param curve - The curve.
 * @returns The d3-shape curve factory.
 */
export function curveAlongX(curve: ScatterCurve): CurveFactory {
  switch (curve) {
    case "linear":
      return curveLinear;
    case "monotone":
      return curveMonotoneX;
    case "natural":
      return curveNatural;
    case "step":
      return curveStep;
    case "step-before":
      return curveStepBefore;
    case "step-after":
      return curveStepAfter;
    case "bump":
      return curveBumpX;
    case "basis":
      return curveBasis;
  }
}
