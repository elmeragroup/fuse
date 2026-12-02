/**
 * Unit under test: the layer `appliedOf` builds for a child whose user-agent rule writes
 * `white-space: pre-wrap` and then `text-wrap-mode: wrap`, below a parent that sets
 * `text-wrap-mode: nowrap`. The capture records the explicit `wrap` among the child's initial-valued
 * winners and the shorthand winning only `white-space-collapse`, and lists the two by name (#1266).
 * Oracle: CSS Cascade 5 §6.1, under which the later `text-wrap-mode: wrap` wins the child's
 * `text-wrap-mode`, so Chromium wraps the child's text whatever its parent sets, and CSS Text 4 §3,
 * under which `pre-wrap` sets `white-space-collapse: preserve`.
 */
import { describe, expect, it } from "vitest";

import type { BuildContext } from "../components/component-spec.ts";
import type { RecordedRow } from "../components/coverage.ts";
import { makeVariableIndex } from "../components/css-values.ts";
import { CellLedger, inheritance, LayerStyle } from "../components/layer-style.ts";
import type { CapturedDeclaration, CapturedElement } from "./capture-format.ts";
import { appliedOf } from "./cell-read.ts";
import type { CellRead, Placed } from "./cell-read.ts";

const context: BuildContext = {
  compiled: { themeValues: new Map(), registeredProperties: new Map() },
  variables: makeVariableIndex([]),
};

function declaration(
  property: string,
  value: string,
  longhands: readonly string[],
  source: CapturedDeclaration["source"],
  className: string
): CapturedDeclaration {
  return {
    property,
    value,
    important: false,
    longhands,
    source,
    layer: "",
    selector: "",
    className,
    owner: 0,
  };
}

function element(declarations: readonly number[], initial: readonly number[]): CapturedElement {
  return {
    tag: "div",
    attributes: {},
    classes: [],
    text: "",
    declarations,
    initial,
    pseudo: {},
    variables: {},
    unmatched: [],
    children: [],
  };
}

/**
 * The child's style and the rows its cascade records, for a parent that holds `declarations[0]` and
 * a child that holds the rest, `initial` naming the child's initial-valued winners.
 */
function childStyle(declarations: readonly CapturedDeclaration[], initial: readonly number[]) {
  const rows: RecordedRow[] = [];
  const origin = { record: (row: RecordedRow) => rows.push(row) };
  const parent = element([0], []);
  const child = element(
    declarations.slice(1).map((_, index) => index + 1),
    initial
  );
  const read: CellRead = {
    declarations: [...declarations],
    declarationCount: declarations.length,
    context,
    captureOf: () => undefined,
    drawn: new Map(),
    inner: new Map(),
    innerOwn: new Map(),
    claims: new Map(),
    replaced: new Map(),
    rootOf: new Map(),
    anchorWidth: { _tag: "unresolved" },
    instancedIn: new Set(),
    places: new Map([
      [parent, "0"],
      [child, "0.0"],
    ]),
    cell: "cell",
    instances: [],
  };
  const path: Placed[] = [
    { element: parent, name: "root", origin, holders: [] },
    { element: child, name: "text", origin, holders: [] },
  ];
  const ledger = new CellLedger({ context, origin, record: origin.record, cell: {}, inPlace: undefined });
  const above = ledger.add(
    new Map(),
    appliedOf(read, parent.declarations, path.slice(0, 1), () => true),
    undefined
  );
  const below = ledger.add(
    inheritance(above, context),
    appliedOf(read, child.declarations, path, () => true),
    above
  );
  return { style: new LayerStyle(ledger, below, []), rows, settle: () => ledger.settle() };
}

describe("appliedOf", () => {
  it("keeps a user-agent reset that stops a child inheriting its parent's value, with no row", () => {
    // The capture lists the child's two user-agent winners by name: `text-wrap-mode` first.
    const { style, rows, settle } = childStyle(
      [
        declaration("text-wrap-mode", "nowrap", ["text-wrap-mode"], "fuse", "text-nowrap"),
        declaration("text-wrap-mode", "wrap", ["text-wrap-mode"], "user-agent", "user agent"),
        declaration("white-space", "pre-wrap", ["white-space-collapse"], "user-agent", "user agent"),
      ],
      [1]
    );

    expect([style.resolved("text-wrap-mode"), style.resolved("white-space-collapse")]).toEqual([
      "wrap",
      "preserve",
    ]);
    settle();
    expect(rows.filter((row) => row.property === "text-wrap-mode" && row.value === "wrap")).toEqual([]);
  });

  // Oracle: CSS Cascade 5 §7.3.1, under which `initial` computes to the property's initial value, and
  // CSS Text 4 §3, whose initial `text-wrap-mode` is `wrap`, the value the parent also sets. A reset
  // written as a CSS-wide keyword stays out of the cascade, so the child keeps the parent's `wrap`
  // rather than a literal `initial` that no reader maps.
  it("leaves a base reset written as `initial` out, so the child keeps its parent's value", () => {
    const { style } = childStyle(
      [
        declaration("text-wrap-mode", "wrap", ["text-wrap-mode"], "fuse", "text-wrap"),
        declaration("text-wrap-mode", "initial", ["text-wrap-mode"], "preflight", "preflight"),
      ],
      [1]
    );

    expect(style.resolved("text-wrap-mode")).toBe("wrap");
  });
});
