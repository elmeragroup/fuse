// The radar's series model. Unit under test: radarModel's radius domain under the first series'
// format. Oracle: the domain and ticks worked by hand for each series' format, where the second
// series' tenths would step the radius by 0.2 and the first series' whole kWh steps it by 1.
import { expect, it } from "vitest";

import { radarModel } from "./chart-polar-series";
import { buildCartesianModel } from "./layout/cartesian-model";
import { sweepOf } from "./layout/polar-angle";

it("steps the radius by the first series' format", () => {
  const whole = { preset: "energy", unit: "kWh", maximumFractionDigits: 0 } as const;
  const config = {
    use: { label: "Use", color: "chart-1", format: whole },
    share: { label: "Share", color: "chart-2", format: { maximumFractionDigits: 1 } },
  } as const;
  const rows = [
    { name: "a", use: 0.2, share: 0.3 },
    { name: "b", use: 0.5, share: 0.6 },
    { name: "c", use: 0.8, share: 0.7 },
  ];
  const model = buildCartesianModel({
    rows,
    series: [
      ["use", {}],
      ["share", {}],
    ],
    xKey: "name",
    stackOffset: "diverging",
    baseline: "zero",
    include: [],
  });
  const { drawing } = radarModel({
    model,
    config,
    known: config,
    rows,
    locale: "en-US",
    sweep: sweepOf(0, 360),
    max: undefined,
    name: undefined,
    issues: [],
  });
  if (drawing.kind !== "radar") throw new Error("A radar model draws a radar.");
  expect(drawing.radar).toMatchObject({ domain: [0, 1], ticks: [0, 1], format: whole });
});
