import { describe, expect, it } from "vitest";

import { forwardedPropsNote } from "../src/lib/forwarded-props";

describe("the note on a part's props without rows", () => {
  it("counts the props the part's type includes without a row", () => {
    expect(forwardedPropsNote({ name: "Button", forwardedCount: 283 })).toBe(
      "`Button`'s TypeScript type includes 283 props without API rows."
    );
  });

  it("names a single prop in the singular", () => {
    expect(forwardedPropsNote({ name: "Combobox.Collection", forwardedCount: 1 })).toBe(
      "`Combobox.Collection`'s TypeScript type includes 1 prop without an API row."
    );
  });

  it("prints nothing for a part whose rows are all it accepts", () => {
    expect(forwardedPropsNote({ name: "Chart.Bar", forwardedCount: 0 })).toBeUndefined();
  });
});
