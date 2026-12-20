import { describe, expect, it } from "vitest";

import { coarsestAxisStep } from "./axis-step";

describe("room for a YAxis coarser than the series", () => {
  it("names the coarsest step, or 0 with no axis", () => {
    expect(coarsestAxisStep([])).toBe(0);
    expect(coarsestAxisStep([0.1, 1, 0.01])).toBe(1);
  });
});
