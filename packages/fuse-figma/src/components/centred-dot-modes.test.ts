/**
 * Unit under test: where the build places a dot that centers itself on the frame above its parent
 * (`planCentring` in `absolute-placement.ts`) when a synced variable's mode changes a length it rests
 * on, on hand-built captures of one-cell `chip` sets (`test/capture-fixtures.ts`).
 * Oracle: CSS 2.1 §10.3.7 and §10.6.4 center the dot on its containing block in every mode, and a
 * Figma instance keeps the origin its main component's lengths give a layer placed by its center. So a
 * `centre` offset holds only where no mode changes the dot's size or the block's, and the build
 * leaves the place unmapped elsewhere. Each case checks the lengths the kit draws: a dot whose size
 * binds the variable, and a dot and a circle the kit draws at one literal length while a `min-*` that
 * reads the variable changes it in CSS, which only the capture's `oneLength` and the declaration show.
 */
import { describe, expect, it } from "vitest";

import { buildCaptured, chip, notesOf, part, rest } from "../../test/capture-fixtures.ts";
import type { MeasuredFacts } from "../capture/capture-format.ts";
import { makeVariableIndex, pinnedIndex } from "./css-values.ts";
import type { BoxSpec, ChildLayerSpec, VariableRef } from "./kit-spec.ts";

/** Radio's circle, `shrink-0` as Radio's is, so no row around it can resize it. */
const CIRCLE = "relative flex size-[16px] shrink-0 box-border border-[1px] border-solid border-[#000000]";
const BOX = "flex size-[16px] items-center justify-center";
const DOT = "absolute top-1/2 left-1/2 size-[8px] -translate-x-1/2 -translate-y-1/2 bg-[#000000]";

/** A synced variable of the Density collection. */
const density = (name: string): VariableRef => ({ collection: "Density", name });

/**
 * Build the radio with one Density variable that holds a value in each of two modes.
 *
 * @param classes - The circle's and the dot's classes, and the axes the capture measured the dot one
 *   length on in every mode.
 * @param variable - The variable's name and its value in each mode.
 */
function radio(
  classes: { readonly circle: string; readonly dot: string; readonly dotMeasured: MeasuredFacts },
  variable: { readonly name: string; readonly values: readonly [number, number] }
) {
  const variables = makeVariableIndex([
    {
      ref: density(variable.name),
      webSyntax: `var(--${variable.name})`,
      minimum: Math.min(...variable.values),
      maximum: Math.max(...variable.values),
    },
  ]);
  const modes = (["Regular", "Compact"] as const).map((mode, index) => ({
    name: `Density / ${mode}`,
    collection: "Density",
    variables: pinnedIndex(variables, (at) => {
      const value = at.name === variable.name ? variable.values[index] : undefined;
      return value === undefined ? undefined : { minimum: value, maximum: value };
    }),
  }));
  return buildCaptured(
    chip({ parts: [part({ key: "box", slot: "box", parts: [part({ key: "dot", slot: "dot" })] })] }),
    rest({
      slot: "chip",
      classes: classes.circle,
      children: [
        {
          slot: "box",
          classes: BOX,
          children: [{ slot: "dot", classes: classes.dot, measured: classes.dotMeasured }],
        },
      ],
    }),
    { variables, modes }
  );
}

/** The layer the key names, among a box's layers or inside a frame among them. */
function layerOf(box: BoxSpec, key: string): ChildLayerSpec | undefined {
  for (const child of box.children) {
    const found = child.key === key ? child : child.kind === "frame" ? layerOf(child, key) : undefined;
    if (found !== undefined) {
      return found;
    }
  }
  return undefined;
}

/** A field bound to the Density variable of the name. */
const bound = (name: string) => ({ kind: "variable", variable: density(name) });

describe("a dot centred on the frame above its parent where a mode changes a length", () => {
  // A dot 16px in one mode and 8px in the other: an instance in the other mode keeps the origin the
  // main's 16px gave the layer. The capture measured it one length on neither axis.
  it("leaves the place unmapped where the dot's size binds a variable", async () => {
    const { variant, coverage } = await radio(
      { circle: CIRCLE, dot: DOT.replace("size-[8px]", "size-(--dot)"), dotMeasured: {} },
      { name: "dot", values: [16, 8] }
    );
    const dot = variant === undefined ? undefined : layerOf(variant.root, "dot");
    expect(dot).toMatchObject({
      kind: "frame",
      sizing: {
        horizontal: { kind: "fixed", length: bound("dot") },
        vertical: { kind: "fixed", length: bound("dot") },
      },
    });
    expect(dot).not.toHaveProperty("placement");
    expect(notesOf(coverage, "absolute")).toEqual([
      ["position", "unmapped", expect.stringContaining("one length in every mode")],
    ]);
  });

  // An 8px dot with a `min-width` of 8px in one mode and 16px in the other is 16px wide there, so
  // the capture measured it one length down only, though the kit draws it 8px wide in both.
  it("leaves the place unmapped where the dot's minimum width reads a variable", async () => {
    const { variant, coverage } = await radio(
      { circle: CIRCLE, dot: `${DOT} min-w-(--least)`, dotMeasured: { oneLength: ["vertical"] } },
      { name: "least", values: [8, 16] }
    );
    const dot = variant === undefined ? undefined : layerOf(variant.root, "dot");
    // The kit draws the dot 8px square, so its own lengths look the same in every mode.
    expect(dot).toMatchObject({
      kind: "frame",
      sizing: {
        horizontal: { kind: "fixed", length: { kind: "literal", value: 8 } },
        vertical: { kind: "fixed", length: { kind: "literal", value: 8 } },
      },
    });
    expect(dot).not.toHaveProperty("placement");
    expect(notesOf(coverage, "absolute")).toEqual([
      ["position", "unmapped", expect.stringContaining("one length in every mode")],
    ]);
  });

  // A circle with a `min-height` of 16px in one mode and 24px in the other is 24px tall there, and
  // CSS centers the dot 4px lower, where the kit keeps the circle 16px tall and the dot where that
  // height puts it.
  it("leaves the place unmapped where the circle's minimum height reads a variable", async () => {
    const { variant, coverage } = await radio(
      {
        circle: `${CIRCLE} min-h-(--tall)`,
        dot: DOT,
        dotMeasured: { oneLength: ["horizontal", "vertical"] },
      },
      { name: "tall", values: [16, 24] }
    );
    // The kit draws the circle 16px tall in every mode, where CSS makes it 24px tall in one.
    expect(variant?.root.sizing.vertical).toEqual({ kind: "fixed", length: { kind: "literal", value: 16 } });
    expect(notesOf(coverage, "min-h-(--tall)")).toEqual([["min-height", "unmapped", expect.any(String)]]);
    const dot = variant === undefined ? undefined : layerOf(variant.root, "dot");
    expect(dot).toMatchObject({ kind: "frame" });
    expect(dot).not.toHaveProperty("placement");
    expect(notesOf(coverage, "absolute")).toEqual([
      ["position", "unmapped", expect.stringContaining("no `min-*` or `max-*`")],
    ]);
  });
});
