import { describe, expect, it } from "vitest";

import { shownToastCount } from "./toast-count";

/** A toast as both stores hold it: the field the count reads beside the exit state it ignores. */
type Toast = {
  readonly limited?: boolean | undefined;
  readonly transitionStatus?: "starting" | "ending" | undefined;
};

// Expectations are counted by hand from the stack each row describes: every toast that is not
// waiting behind the `limit` is shown, a closing one included until the store removes it, and an
// empty stack still splits the window once.

describe("shownToastCount", () => {
  it.each<readonly [string, ReadonlyArray<Toast>, number]>([
    ["an empty stack", [], 1],
    ["one toast", [{}], 1],
    ["three toasts, one arriving", [{ transitionStatus: "starting" }, {}, {}], 3],
    ["three toasts, the front one closing", [{ transitionStatus: "ending" }, {}, {}], 3],
    ["one toast closing alone", [{ transitionStatus: "ending" }], 1],
    ["three shown and two waiting", [{}, {}, {}, { limited: true }, { limited: true }], 3],
    [
      "a closing toast while a waiting one is shown in its place",
      [{ transitionStatus: "ending" }, {}, {}, { limited: false }],
      4,
    ],
    ["only waiting toasts", [{ limited: true }, { limited: true }], 1],
    ["a kit toast with `limited: false`", [{ limited: false }, { limited: false }], 2],
  ])("counts %s", (_name, toasts, count) => {
    expect(shownToastCount(toasts)).toBe(count);
  });
});
