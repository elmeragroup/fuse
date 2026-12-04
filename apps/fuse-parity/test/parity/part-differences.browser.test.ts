import { describe, expect, it } from "vitest";

import { describeParts, partDifferences } from "./part-differences";

// Unit under test: row F's differences for a component with two parts of one slot. Oracle: the lines
// written out by hand for which of the two triggers differs. A reviewed difference on one trigger
// must not hide the same difference arriving on the other.

const SLOTS = new Set(["tabs-list", "tabs-trigger"]);

/** A tab list with two triggers, each with the given `aria-selected`. */
function tabs(first: string, second: string): Element {
  const list = document.createElement("div");
  list.dataset.slot = "tabs-list";
  for (const selected of [first, second]) {
    const trigger = document.createElement("button");
    trigger.dataset.slot = "tabs-trigger";
    trigger.setAttribute("aria-selected", selected);
    list.append(trigger);
  }
  return list;
}

const differencesOf = (react: Element, effect: Element) =>
  partDifferences(describeParts([react], SLOTS), describeParts([effect], SLOTS)).map(({ line }) => line);

describe("partDifferences", () => {
  it("names the second of two same-slot parts when only it differs", () => {
    expect(differencesOf(tabs("true", "false"), tabs("true", "true"))).toEqual([
      'tabs-trigger #2: aria-selected="false" (React) / "true" (Effect)',
    ]);
  });

  it("reports each of two same-slot parts that differ the same way", () => {
    expect(differencesOf(tabs("true", "true"), tabs("false", "false"))).toEqual([
      'tabs-trigger #1: aria-selected="true" (React) / "false" (Effect)',
      'tabs-trigger #2: aria-selected="true" (React) / "false" (Effect)',
    ]);
  });

  it("keeps a part that has no same-slot sibling unnumbered", () => {
    const react = tabs("true", "false");
    const effect = tabs("true", "false");
    effect.setAttribute("aria-orientation", "horizontal");
    expect(differencesOf(react, effect)).toEqual(['tabs-list: aria-orientation="horizontal" only in Effect']);
  });
});
