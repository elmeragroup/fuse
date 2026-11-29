import { describe, expect, it } from "vitest";

import { changedChecks } from "../src/rescore.ts";

// Unit under test: how a rescore compares a cell's new checks with the ones its pass recorded.
// Oracle: the checks the test writes, compared by hand, id by id.

const check = (id: string, passed: boolean) => ({ id, passed });

describe("changedChecks", () => {
  it("names two checks that swap results, though the passing count stays the same", () => {
    // The second review's case: the rescore failed `document` and passed `uses-toggle-group`.
    const before = [check("build", true), check("document", true), check("uses-toggle-group", false)];
    const after = [check("build", true), check("document", false), check("uses-toggle-group", true)];
    expect(changedChecks(before, after)).toEqual([
      { id: "document", before: "pass", after: "fail" },
      { id: "uses-toggle-group", before: "fail", after: "pass" },
    ]);
  });

  it("names a check the rescore added or dropped", () => {
    expect(changedChecks([check("build", true)], [check("bootstrap-before-entry", true)])).toEqual([
      { id: "build", before: "pass", after: "absent" },
      { id: "bootstrap-before-entry", before: "absent", after: "pass" },
    ]);
  });

  it("names nothing when every check keeps its result", () => {
    expect(changedChecks([check("build", false)], [check("build", false)])).toEqual([]);
  });
});
