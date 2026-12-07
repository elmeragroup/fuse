import { expect, it } from "vitest";

import { collectParity, differenceCase } from "./parity-module";
import type { ParityModule } from "./parity-module";

// Unit under test: row F's registry, which compares each case with the shared vocabulary and its own
// module's attributes. Oracle: the gate written out by hand, where an attribute one module declares
// gates that module's cases and no other's.

const SLOTS = new Set(["probe"]);

/** A part whose `data-pressed` is on in React and off in Effect. */
function pressed(on: boolean): Element {
  const part = document.createElement("div");
  part.dataset.slot = "probe";
  if (on) part.setAttribute("data-pressed", "");
  return part;
}

/** A module with one case whose parts differ in `data-pressed`, gating the given attributes. */
const module = (name: string, gatedData: ReadonlyArray<string>): ParityModule => ({
  order: 0,
  cases: [
    differenceCase(name, name, (compare) =>
      Promise.resolve(
        compare.differences(
          compare.describe([pressed(true)], SLOTS),
          compare.describe([pressed(false)], SLOTS)
        )
      )
    ),
  ],
  expected: {},
  recorded: {},
  idReferences: [],
  gatedData,
});

it("gates an attribute in the cases of the module that declares it and in no other module's", async () => {
  const { cases } = collectParity({
    "gating.ts": { parity: module("gating", ["data-pressed"]) },
    "other.ts": { parity: module("other", []) },
  });
  const gated = await Promise.all(
    cases.map(async (entry) =>
      entry._tag === "differences" ? [entry.name, (await entry.differences()).map((d) => d.gated)] : []
    )
  );
  expect(gated).toEqual([
    ["gating", [true]],
    ["other", [false]],
  ]);
});
