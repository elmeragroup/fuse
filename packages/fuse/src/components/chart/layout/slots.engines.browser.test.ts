// Unit under test: the time axis's slot lists in each engine's own zone data. Oracle: the zoneinfo
// slot lists of format/fixtures/slots.json, through the same judges the Node test runs.
import { describe, expect, it } from "vitest";

import { mismatches } from "@elmeragroup/fuse-core/components/chart/format/fixtures/judgement";
import { slotJudgements } from "@elmeragroup/fuse-core/components/chart/layout/fixtures/slot-judges";

describe("time-axis slots in this engine", () => {
  it("lists every zoneinfo day, month and year", () => {
    expect(mismatches(slotJudgements())).toEqual([]);
  });
});
