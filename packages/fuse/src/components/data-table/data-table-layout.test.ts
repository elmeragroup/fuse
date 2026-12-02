// Unit under test: `tableLayoutOf`, the column layout every sized DataTable part renders from.
// Oracle: the CSS `fr` arithmetic, computed by hand in each case from the column definitions.
import { describe, expect, it } from "vitest";

import { createLayoutCache, tableLayoutOf } from "./data-table-layout";

/** One leaf column as a TanStack header carries it. */
type ColumnSpec = {
  readonly id: string;
  readonly size: number;
  readonly minSize?: number;
  readonly maxSize?: number;
  readonly canResize?: boolean;
};

/** A table whose one header group holds `columns`, with `stored` as its `columnSizing` state. */
function tableOf(columns: ReadonlyArray<ColumnSpec>, stored: Readonly<Record<string, number>> = {}) {
  return {
    getHeaderGroups: () => [
      {
        id: "leaves",
        headers: columns.map((column) => ({
          id: column.id,
          colSpan: 1,
          isPlaceholder: false,
          getSize: () => stored[column.id] ?? column.size,
          column: {
            id: column.id,
            getCanResize: () => column.canResize ?? false,
            columnDef: { minSize: column.minSize ?? 20, maxSize: column.maxSize ?? Number.MAX_SAFE_INTEGER },
          },
        })),
      },
    ],
    atoms: { columnSizing: { get: () => stored } },
  };
}

const ticket = { id: "ticket", size: 80 };
const subject = { id: "subject", size: 160, minSize: 120, canResize: true };
const status = { id: "status", size: 100, canResize: true };

describe("tableLayoutOf", () => {
  it("shares the width beside the px columns by weight, and bounds the table by the weighted minimums", () => {
    expect(tableLayoutOf(tableOf([ticket, subject, status]), { subject: 12, status: 3 })).toEqual({
      _tag: "weighted",
      tracks: [
        { _tag: "pixels", id: "ticket", px: 80 },
        { _tag: "share", id: "subject", percent: 80, minSize: 120, maxSize: Number.MAX_SAFE_INTEGER },
        { _tag: "share", id: "status", percent: 20, minSize: 32, maxSize: Number.MAX_SAFE_INTEGER },
      ],
      // Subject reaches 120px at 150px of share space and Status its 32px handle floor at 160px.
      minWidth: 80 + 160,
      maxWidth: undefined,
    });
  });

  it("stops the fill where the first weighted column reaches its maxSize", () => {
    const capped = { ...status, maxSize: 200 };
    // Status reaches 200px at 1000px of share space, before Subject's maximum.
    expect(tableLayoutOf(tableOf([ticket, subject, capped]), { subject: 12, status: 3 })).toMatchObject({
      minWidth: 240,
      maxWidth: 80 + 1000,
    });
  });

  it("keeps the minimum when a maximum falls below it", () => {
    const wide = { id: "wide", size: 300, minSize: 300 };
    const narrow = { id: "narrow", size: 50, maxSize: 100 };
    // `wide` needs 600px of share space at 1:1, and `narrow` would stop the table at 200px.
    expect(tableLayoutOf(tableOf([wide, narrow]), { wide: 1, narrow: 1 })).toMatchObject({
      minWidth: 600,
      maxWidth: 600,
    });
  });

  it("lets a stored width win over a weight, and shares among the remaining weights", () => {
    expect(
      tableLayoutOf(tableOf([ticket, subject, status], { subject: 240 }), { subject: 12, status: 3 })
    ).toEqual({
      _tag: "weighted",
      tracks: [
        { _tag: "pixels", id: "ticket", px: 80 },
        { _tag: "pixels", id: "subject", px: 240 },
        { _tag: "share", id: "status", percent: 100, minSize: 32, maxSize: Number.MAX_SAFE_INTEGER },
      ],
      minWidth: 80 + 240 + 32,
      maxWidth: undefined,
    });
  });

  // Oracle: the shares by hand. 1.2e308 to 6e307 is 2:1, and two equal weights split 1:1, however
  // large, though their sum is past `Number.MAX_VALUE`.
  it.each([
    [{ a: 1.2e308, b: 6e307 }, [(2 / 3) * 100, (1 / 3) * 100], 3 * 32],
    [{ a: Number.MAX_VALUE, b: Number.MAX_VALUE }, [50, 50], 2 * 32],
  ])("shares by weights whose sum overflows, %o", (weights, percents, minWidth) => {
    const a = { id: "a", size: 100, canResize: true };
    const b = { id: "b", size: 100, canResize: true };
    const layout = tableLayoutOf(tableOf([a, b]), weights);
    expect(layout).toMatchObject({ _tag: "weighted", minWidth, maxWidth: undefined });
    const shares = layout?.tracks.map((track) => (track._tag === "share" ? track.percent : Number.NaN));
    expect(shares?.[0]).toBeCloseTo(percents[0] ?? Number.NaN, 10);
    expect(shares?.[1]).toBeCloseTo(percents[1] ?? Number.NaN, 10);
  });

  it("keeps a column that cannot resize at its own minSize, without the handle's floor", () => {
    const fixed = { id: "fixed", size: 100, minSize: 20 };
    expect(tableLayoutOf(tableOf([fixed]), { fixed: 1 })).toMatchObject({ minWidth: 20 });
  });

  it("renders px for weights that are not positive and finite, and for a weight with no visible column", () => {
    const weights = {
      ticket: 0,
      subject: Number.NaN,
      status: Number.POSITIVE_INFINITY,
      hidden: 4,
    };
    expect(tableLayoutOf(tableOf([ticket, subject, { ...status, size: 90 }]), weights)).toEqual({
      _tag: "pixels",
      tracks: [
        { _tag: "pixels", id: "ticket", px: 80 },
        { _tag: "pixels", id: "subject", px: 160 },
        { _tag: "pixels", id: "status", px: 90 },
      ],
    });
    expect(tableLayoutOf(tableOf([status]), { status: -3 })).toMatchObject({ _tag: "pixels" });
  });
});

// Unit under test: `createLayoutCache`. Oracle: the width each header reports, written by hand.
describe("createLayoutCache", () => {
  it("reads a new width from an adapter without a sizing atom that keeps its header groups", () => {
    let ticketWidth = 160;
    const groups = [
      {
        id: "leaves",
        headers: [
          {
            id: "ticket",
            colSpan: 1,
            isPlaceholder: false,
            getSize: () => ticketWidth,
            column: { id: "ticket" },
          },
        ],
      },
    ];
    const adapter = { getHeaderGroups: () => groups };
    const cache = createLayoutCache();
    expect(cache(adapter, undefined)?.tracks).toEqual([{ _tag: "pixels", id: "ticket", px: 160 }]);
    ticketWidth = 170;
    expect(cache(adapter, undefined)?.tracks).toEqual([{ _tag: "pixels", id: "ticket", px: 170 }]);
  });

  it("keeps one layout for an adapter whose header reports a NaN width", () => {
    const groups = [
      {
        id: "leaves",
        headers: [
          {
            id: "ticket",
            colSpan: 1,
            isPlaceholder: false,
            getSize: () => Number.NaN,
            column: { id: "ticket" },
          },
        ],
      },
    ];
    const adapter = { getHeaderGroups: () => groups };
    const cache = createLayoutCache();
    expect(cache(adapter, undefined)).toBe(cache(adapter, undefined));
  });
});
