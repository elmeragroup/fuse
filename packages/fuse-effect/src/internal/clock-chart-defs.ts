// The paint servers, masks and clips the clock's marks draw in their `defs`.
import type { ClockDrawing, ClockSeries } from "@elmeragroup/fuse-core/components/chart/chart-polar-model";
import { NOMINAL_RADIUS } from "@elmeragroup/fuse-core/components/chart/clock-chart-part";

import { svg } from "./chart-svg";
import type { ClockChartAreaOptions } from "./clock-chart-types";

/** A role list's stops as a gradient's, each painting `--_stop`. */
export const roleStops = (stops: readonly string[]) =>
  // A role list may name a role twice, so a stop's place keys it.
  stops.map((stop, index) =>
    svg("stop")
      .key(String(index))
      .attrs({ offset: String(stops.length < 2 ? 0 : index / (stops.length - 1)), style: `--_stop:${stop}` })
  );

/** The radial gradient a series painted by value strokes or fills with, hard at each step's radius. */
export const stepGradient = (id: string, series: ClockSeries) => {
  const { steps } = series;
  if (steps === null) return null;
  return svg("radialGradient")
    .key("steps")
    .attrs({ id, gradientUnits: "userSpaceOnUse", cx: "0", cy: "0", r: "1", "data-steps": "" })
    .children(
      ...steps.flatMap(({ paint, from }, index) => {
        const to = steps[index + 1]?.from ?? 1;
        return [
          svg("stop")
            .key(`${String(index)}-from`)
            .attrs({ offset: String(Math.min(1, from)), style: `--_stop:${paint}` }),
          svg("stop")
            .key(`${String(index)}-to`)
            .attrs({ offset: String(Math.min(1, to)), style: `--_stop:${paint}` }),
        ];
      })
    );
};

/** A mask over the whole dial box, as each clock mask covers it. */
export const dialMask = (id: string, fill: string, ...defs: ReadonlyArray<ReturnType<typeof svg>>) =>
  svg("mask")
    .key(id)
    .attrs({ id, maskUnits: "userSpaceOnUse", x: "-1.5", y: "-1.5", width: "3", height: "3" })
    .children(...defs, svg("rect").attrs({ x: "-1.5", y: "-1.5", width: "3", height: "3", fill }));

/** A ramp along the radius, from `ends` at the hole and the rim to `middle` at zero. */
export const zeroRamp = (id: string, clock: ClockDrawing, ends: string, middle: string) =>
  svg("radialGradient")
    .attrs({ id, gradientUnits: "userSpaceOnUse", cx: "0", cy: "0", r: "1" })
    .children(
      svg("stop").attrs({ offset: String(clock.inner), "data-part": ends }),
      // Zero sits at its own radius on the scale, clamped to the dial: the hole's edge when every
      // reading is positive, the rim when every reading is negative, and between them otherwise.
      svg("stop").attrs({
        offset: String(Math.min(1, Math.max(clock.inner, clock.radius(0)))),
        "data-part": middle,
      }),
      svg("stop").attrs({ offset: "1", "data-part": ends })
    );

/** An Area's look as a mask over its fill: a ramp along the radius or a texture. */
export const areaMask = (
  id: string,
  variant: NonNullable<ClockChartAreaOptions<never, never>["variant"]>,
  clock: ClockDrawing
) => {
  if (variant === "solid") return null;
  if (variant === "gradient" || variant === "gradient-reverse") {
    // "near" is clear and "far" solid. "gradient" fades from the value toward zero, and
    // "gradient-reverse" the other way, so both signs stay visible either way.
    const [ends, middle] = variant === "gradient" ? ["far", "near"] : ["near", "far"];
    return dialMask(id, `url(#${id}-ramp)`, zeroRamp(`${id}-ramp`, clock, ends, middle));
  }
  // Textures in the dial's units: 5 px on a dial of the nominal radius.
  const stride = 5 / NOMINAL_RADIUS;
  return dialMask(
    id,
    `url(#${id}-texture)`,
    svg("pattern")
      .attrs({
        id: `${id}-texture`,
        patternUnits: "userSpaceOnUse",
        width: String(stride),
        height: String(stride),
        patternTransform: variant === "hatched" ? "rotate(45)" : undefined,
      })
      .children(
        variant === "dotted"
          ? svg("circle").attrs({ cx: String(stride / 2), cy: String(stride / 2), r: String(stride / 5) })
          : svg("rect").attrs({ width: String(stride / 3), height: String(stride) })
      )
  );
};

/** The open wedge the entrance clips a mark to. */
export const revealClip = (id: string) =>
  svg("clipPath")
    .key("reveal")
    .attr("id", id)
    .children(svg("path").attrs({ "data-part": "reveal", d: "" }));
