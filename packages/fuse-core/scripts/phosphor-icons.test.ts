import { NodeServices } from "@effect/platform-node";
import * as Effect from "effect/Effect";
import * as Result from "effect/Result";
import { describe, expect, it } from "vitest";

import { checkPhosphorIcons, phosphorGlyph } from "./phosphor-icons.ts";

// Unit under test: core's committed Phosphor modules. Oracle: the pinned `@phosphor-icons/react`
// defs, read as data. A module the roster needs and the folder lacks, one whose paths differ from
// the defs, and one no roster icon needs each fail.
it("holds one module per roster icon, with the pinned defs' path data", async () => {
  const drift = await Effect.runPromise(checkPhosphorIcons.pipe(Effect.provide(NodeServices.layer)));
  expect(drift).toEqual({ missing: [], changed: [], obsolete: [] });
});

// Unit under test: how one def's Map becomes a glyph. Oracle: the def shape written out here, React
// elements as data: a fragment of `<path d>` elements per weight, and nothing else.
describe("phosphorGlyph", () => {
  const fragment = (...children: unknown[]) => ({ type: Symbol.for("react.fragment"), props: { children } });
  const path = (d: string, extra: Record<string, string> = {}) => ({ type: "path", props: { d, ...extra } });
  // oxlint-disable-next-line anti-slop/no-unknown-parameters -- the bold weight is the def data under test, malformed on purpose
  const defs = (bold: unknown) =>
    new Map<unknown, unknown>([
      ["regular", fragment(path("M1"))],
      ["bold", bold],
      ["fill", fragment(path("M3"), path("M4"))],
    ]);
  const run = (map: ReadonlyMap<unknown, unknown>) =>
    Effect.runPromise(Effect.result(phosphorGlyph("Probe", map)));

  it("reads every weight's paths in order", async () => {
    const result = await run(defs(fragment(path("M2"))));
    expect(result).toEqual(Result.succeed({ regular: ["M1"], bold: ["M2"], fill: ["M3", "M4"] }));
  });

  it.each([
    [
      "a <g transform> around the paths",
      fragment({ type: "g", props: { transform: "scale(2)", children: path("M2") } }),
    ],
    ["a <g transform> as the weight", { type: "g", props: { transform: "scale(2)", children: path("M2") } }],
    ["a bare <g> as the weight", { type: "g", props: { children: path("M2") } }],
    ["a path with another prop", fragment(path("M2", { opacity: "0.2" }))],
    ["a bare path, no fragment", path("M2")],
    ["a missing weight", undefined],
  ])("fails on %s", async (_name, bold) => {
    const result = await run(defs(bold));
    expect(Result.isFailure(result)).toBe(true);
  });
});
