/**
 * Unit under test: the border longhands a cascade sets from captured border shorthands that
 * `withBorderLonghands` splits, where a later declaration of the same rule took some of a shorthand's
 * longhands and the capture lists that declaration first, as it orders one user-agent rule's winners
 * by name (#1266). Oracle: CSS Cascade 5 §6.1, under which the later declaration of a longhand in one
 * rule wins it, so `border-top: 2px solid red` then `border-style: none` leaves the top border
 * unstyled.
 */
import { describe, expect, it } from "vitest";

import type { BuildContext } from "../components/component-spec.ts";
import { makeVariableIndex } from "../components/css-values.ts";
import { CellLedger, LayerStyle } from "../components/layer-style.ts";
import { withBorderLonghands } from "./pseudo-elements.ts";

const SIDES = ["top", "right", "bottom", "left"];

describe("withBorderLonghands", () => {
  it("leaves a side's style that a later border-style took with that declaration", () => {
    const context: BuildContext = {
      compiled: { themeValues: new Map(), registeredProperties: new Map() },
      variables: makeVariableIndex([]),
    };
    const origin = { record: () => undefined };
    const cell = new CellLedger({ context, origin, record: origin.record, cell: {}, inPlace: undefined });
    const captured = [
      ["border-style", "none", SIDES.map((side) => `border-${side}-style`)],
      ["border-top", "2px solid red", ["border-top-width", "border-top-color"]],
    ] as const;
    const applied = withBorderLonghands(
      captured.map(([property, value, wins], order) => ({
        part: "root",
        className: "user agent",
        origin,
        rank: 0,
        order,
        at: undefined,
        declarations: [{ property, value }],
        wins,
      })),
      () => undefined
    );
    const style = new LayerStyle(cell, cell.add(new Map(), applied, undefined), []);
    expect(["width", "style", "color"].map((part) => style.resolved(`border-top-${part}`))).toEqual([
      "2px",
      "none",
      "red",
    ]);
  });
});
