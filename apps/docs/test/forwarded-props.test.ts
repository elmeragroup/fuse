import { describe, expect, it } from "vitest";

import type { ApiProp } from "../src/lib/docs-model";
import { forwardedPropsNote } from "../src/lib/forwarded-props";

const row: ApiProp = {
  name: "label",
  origin: "declared",
  type: "string",
  shortType: null,
  defaultValue: null,
  description: "Visible text.",
  required: true,
};

describe("the note on a part's inherited props", () => {
  it("counts the props without rows and points at the rows and the page", () => {
    expect(
      forwardedPropsNote({
        name: "Dialog.Trigger",
        props: [row],
        forwardedCount: 284,
        forwardedFrom: ["@base-ui/react", "@types/react"],
      })
    ).toBe(
      "`Dialog.Trigger` also accepts 284 props inherited from `@base-ui/react` and `@types/react`, which have no rows here. The rows above and this page say which ones Fuse reads or overrides."
    );
  });

  it("says once that a part with an empty table has no props of its own", () => {
    expect(
      forwardedPropsNote({
        name: "Combobox.Collection",
        props: [],
        forwardedCount: 1,
        forwardedFrom: ["@base-ui/react"],
      })
    ).toBe(
      "`Combobox.Collection` has no props of its own. It accepts 1 prop inherited from `@base-ui/react`, and this page says which ones Fuse reads or overrides."
    );
  });

  it("prints nothing for a part whose rows are all it accepts", () => {
    expect(
      forwardedPropsNote({ name: "Chart.Bar", props: [row], forwardedCount: 0, forwardedFrom: [] })
    ).toBeUndefined();
  });
});
