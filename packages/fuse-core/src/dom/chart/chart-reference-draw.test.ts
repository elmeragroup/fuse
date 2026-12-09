// Unit under test: what a cartesian reference draws from its tweened, unsnapped numbers. Oracles:
// coordinates worked by hand on a 400 × 200 px plot at one device pixel per CSS pixel, four 100 px
// slot bands across it and the value domain 0 to 100 down its height, so a value's coordinate is
// its distance from 100 in 2 px steps and every whole coordinate is already on the pixel grid.
import { describe, expect, it } from "vitest";

import { plotFrame } from "../../components/chart/layout/plot-frame";
import { bandAttributes, bandDrawn, lineDrawn, plotCoordinate } from "./chart-reference-draw";

const frame = plotFrame({ width: 400, height: 200, dpr: 1, left: 0, top: 0 }, "vertical", 4, [0, 100]);

describe("reference drawing", () => {
  it("places a value share from the top and a slot share across the slot bands", () => {
    // 25 % down from the maximum is the value 75, 50 px below the top.
    expect(plotCoordinate(frame, "value", 25)).toBe(50);
    // The second slot's center, 37.5 % across four equal bands, is 150 px from the left.
    expect(plotCoordinate(frame, "slot", 37.5)).toBe(150);
  });

  it("shows a value line inside the plot and hides one past either edge", () => {
    expect(lineDrawn(frame, "value", 50, 1)).toEqual({
      outside: false,
      clipped: false,
      span: [50, 50],
      guide: [50, 50],
    });
    expect(lineDrawn(frame, "value", 201, 1)).toMatchObject({ outside: true, guide: null });
    expect(lineDrawn(frame, "value", -1, 1)).toMatchObject({ outside: true, guide: null });
  });

  it("hides a slot line past the run the slot bands take", () => {
    expect(lineDrawn(frame, "slot", 401, 1)).toMatchObject({ outside: true, guide: null });
    expect(lineDrawn(frame, "slot", 150, 1).outside).toBe(false);
  });

  it("clips a value band that runs past the plot's top and keeps its cut edge for the label", () => {
    // From the value 110 (20 px above the top) down to 75 (50 px below it).
    expect(bandDrawn(frame, "value", -20, 50)).toEqual({
      outside: false,
      clipped: true,
      span: [0, 50],
      guide: [-20, 50],
    });
    expect(bandAttributes(frame, "value", [0, 50])).toEqual({ x: 0, width: 400, y: 0, height: 50 });
  });

  it("hides a band wholly outside the plot", () => {
    expect(bandDrawn(frame, "value", 210, 260)).toMatchObject({ outside: true, guide: null });
  });

  it("draws a slot band over its slots' bands, the full plot height", () => {
    const drawn = bandDrawn(frame, "slot", 100, 300);
    expect(drawn).toEqual({ outside: false, clipped: false, span: [100, 300], guide: [100, 300] });
    expect(bandAttributes(frame, "slot", drawn.span)).toEqual({ x: 100, width: 200, y: 0, height: 200 });
  });
});
