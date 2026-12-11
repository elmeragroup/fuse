import { describe, expect, it } from "vitest";

import { rollingOf } from "./chart-slot-label-roll";

describe("rollingOf", () => {
  it("splits each label into runs of letters or digits and runs of anything else", () => {
    expect(rollingOf(["30. sep.", "1. okt."]).stacks).toEqual([["30", "1"], [". "], ["sep", "okt"], ["."]]);
  });

  it("keeps a part's place while its value repeats, and stacks a value again once it returns", () => {
    const rolling = rollingOf(["Jan 1", "Jan 2", "Feb 2", "Jan 2"]);
    expect(rolling.stacks).toEqual([["Jan", "Feb", "Jan"], [" "], ["1", "2"]]);
    expect(rolling.at).toEqual([
      [0, 0, 0],
      [0, 0, 1],
      [1, 0, 1],
      [2, 0, 1],
    ]);
  });

  it("gives a label with fewer parts an empty value in each part it lacks", () => {
    expect(rollingOf(["Q1", "Q1 2025"]).stacks).toEqual([["Q1"], ["", " "], ["", "2025"]]);
  });

  it("draws no part for no labels", () => {
    expect(rollingOf([])).toEqual({ stacks: [], at: [] });
  });
});
