import { describe, expect, it, onTestFinished } from "vitest";

import { describeParts, partDifferences } from "./part-differences";

// Unit under test: row F's differences for a component with two parts of one slot. Oracle: the lines
// written out by hand for which of the two triggers differs. A reviewed difference on one trigger
// must not hide the same difference arriving on the other, a reference to one of two panels
// must not match a reference to the other, a reference to an element without a slot names the part
// it sits in, and a reference to an element outside the fixture says so. An element without a slot
// or an id takes no place among the elements a reference can name, and an attribute outside the
// vocabulary's id references compares as text.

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

const MONTH_SLOTS = new Set(["calendar-month-heading", "calendar-day-grid"]);

/**
 * Two months whose headings hold a span with an id under `prefix`, the second grid named by the
 * month at `labelledBy`. With `decorated`, the second heading opens with a span that has no id.
 */
function months(prefix: string, labelledBy: number, decorated = false): Element {
  const root = document.body.appendChild(document.createElement("div"));
  for (const place of [1, 2]) {
    const heading = root.appendChild(document.createElement("div"));
    heading.dataset.slot = "calendar-month-heading";
    if (decorated && place === 2) heading.appendChild(document.createElement("span")).ariaHidden = "true";
    heading.appendChild(document.createElement("span")).id = `${prefix}-${String(place)}`;
    const grid = root.appendChild(document.createElement("table"));
    grid.dataset.slot = "calendar-day-grid";
    grid.setAttribute("aria-labelledby", `${prefix}-${String(place === 2 ? labelledBy : place)}`);
  }
  onTestFinished(() => root.remove());
  return root;
}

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

  it("tells a reference to the second of two same-slot parts from one to the first", () => {
    const slots = new Set(["tabs-trigger", "tabs-content"]);
    /** A tab whose `aria-controls` names the panel at `controls`, of two panels with ids under `prefix`. */
    const tablist = (prefix: string, controls: number): Element => {
      const root = document.body.appendChild(document.createElement("div"));
      const trigger = root.appendChild(document.createElement("button"));
      trigger.dataset.slot = "tabs-trigger";
      trigger.setAttribute("aria-controls", `${prefix}-${String(controls)}`);
      for (const place of [1, 2]) {
        const panel = root.appendChild(document.createElement("div"));
        panel.dataset.slot = "tabs-content";
        panel.id = `${prefix}-${String(place)}`;
      }
      onTestFinished(() => root.remove());
      return root;
    };
    expect(
      partDifferences(
        describeParts([tablist("react", 2)], slots),
        describeParts([tablist("effect", 1)], slots)
      )
    ).toEqual([
      {
        line: 'tabs-trigger: aria-controls="→tabs-content #2" (React) / "→tabs-content #1" (Effect)',
        gated: true,
      },
    ]);
  });

  it("tells a reference to an element without a slot in the second of two parts from one in the first", () => {
    expect(
      partDifferences(
        describeParts([months("react", 2)], MONTH_SLOTS),
        describeParts([months("effect", 1)], MONTH_SLOTS)
      )
    ).toEqual([
      {
        line: 'calendar-day-grid #2: aria-labelledby="→calendar-month-heading #2 > span" (React) / "→calendar-month-heading #1 > span" (Effect)',
        gated: true,
      },
    ]);
  });

  it("keeps a reference's line when a span without an id joins the element it names", () => {
    expect(
      partDifferences(
        describeParts([months("react", 2, true)], MONTH_SLOTS),
        describeParts([months("effect", 1, true)], MONTH_SLOTS)
      )
    ).toEqual([
      {
        line: 'calendar-day-grid #2: aria-labelledby="→calendar-month-heading #2 > span" (React) / "→calendar-month-heading #1 > span" (Effect)',
        gated: true,
      },
    ]);
  });

  it("compares an attribute outside the id references as text when an element has its value as id", () => {
    const react = document.body.appendChild(document.createElement("div"));
    react.id = "tabs-list";
    react.append(tabs("true", "true"));
    onTestFinished(() => react.remove());
    expect(differencesOf(react, tabs("true", "true"))).toEqual([]);
  });

  it("marks a reference to an element outside the fixture", () => {
    const slots = new Set(["tabs-trigger", "tabs-content"]);
    /** A tab whose `aria-controls` names a panel, drawn inside the tab's root or elsewhere in the page. */
    const tablist = (prefix: string, panelInside: boolean): Element => {
      const root = document.body.appendChild(document.createElement("div"));
      const trigger = root.appendChild(document.createElement("button"));
      trigger.dataset.slot = "tabs-trigger";
      trigger.setAttribute("aria-controls", `${prefix}-panel`);
      const panel = (panelInside ? root : document.body).appendChild(document.createElement("div"));
      panel.dataset.slot = "tabs-content";
      panel.id = `${prefix}-panel`;
      onTestFinished(() => {
        root.remove();
        panel.remove();
      });
      return root;
    };
    expect(
      partDifferences(
        describeParts([tablist("react", true)], slots),
        describeParts([tablist("effect", false)], slots)
      )
    ).toEqual([
      { line: "tabs-content: 1 in React, 0 in Effect", gated: true },
      {
        line: 'tabs-trigger: aria-controls="→tabs-content" (React) / "→tabs-content (outside the fixture)" (Effect)',
        gated: true,
      },
    ]);
  });
});
