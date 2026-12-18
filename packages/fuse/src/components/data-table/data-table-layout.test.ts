// Unit under test: `tableLayoutOf`, the column layout every sized DataTable part renders from.
// Oracle: the CSS `fr` arithmetic with per-column bounds, computed by hand in each case from the
// column definitions, against each weighted column's width at a viewport width.
import fc from "fast-check";
import { describe, expect, it } from "vitest";

import { trackWidth } from "@elmeragroup/fuse-core/components/data-table/data-table-layout";
import type { ShareTrack, TableLayout } from "@elmeragroup/fuse-core/components/data-table/data-table-layout";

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

/**
 * A weighted track's width in px in a viewport `viewport` px wide, read from its stretches: `fr`
 * grows over each stretch by the px of viewport past its start over its summed weight, up to its
 * length. The CSS that `shareWidthCss` writes from the same numbers is proven in the browser.
 */
function shareWidthAt({ base, weight, stretches }: ShareTrack, viewport: number): number {
  return stretches.reduce(
    (width, stretch) =>
      width + weight * Math.min(Math.max(0, (viewport - stretch.from) / stretch.weight), stretch.length),
    base
  );
}

/** Each column's width in px in a viewport `viewport` px wide. */
function widthsAt(layout: TableLayout | undefined, viewport: number): number[] {
  return (layout?.tracks ?? []).map((track) =>
    track._tag === "pixels" ? track.px : shareWidthAt(track, viewport)
  );
}

/** Each width rounded to a millionth of a px, so float error reads as the hand value. */
function rounded(widths: ReadonlyArray<number>): number[] {
  return widths.map((width) => Math.round(width * 1e6) / 1e6);
}

const ticket = { id: "ticket", size: 80 };
const subject = { id: "subject", size: 160, minSize: 120, canResize: true };
const status = { id: "status", size: 100, canResize: true };

describe("tableLayoutOf", () => {
  // Beside Ticket's 80px, 720px of an 800px viewport split 12:3 is 576 and 144. In 260px, Status's
  // 3 of 15 parts of 180px would be 36px, so it holds that, and at 236px it stops at the handle's
  // 32px floor while Subject takes the other 124px. At 232px both sit at their minimums.
  it("shares the width beside the px columns by weight, each column within its own bounds", () => {
    const layout = tableLayoutOf(tableOf([ticket, subject, status]), { subject: 12, status: 3 });
    expect(layout).toMatchObject({ _tag: "weighted", minWidth: 80 + 120 + 32, maxWidth: undefined });
    expect(layout?.tracks.map(({ _tag }) => _tag)).toEqual(["pixels", "share", "share"]);
    expect(rounded(widthsAt(layout, 800))).toEqual([80, 576, 144]);
    expect(rounded(widthsAt(layout, 260))).toEqual([80, 144, 36]);
    expect(rounded(widthsAt(layout, 236))).toEqual([80, 124, 32]);
    expect(rounded(widthsAt(layout, 232))).toEqual([80, 120, 32]);
    expect(rounded(widthsAt(layout, 200))).toEqual([80, 120, 32]);
  });

  // Status's 3 of 15 parts of 920px would be 184px, so it stops at 100px and Subject takes 820px.
  it("gives a capped column's surplus to the uncapped weighted columns", () => {
    const capped = { ...status, maxSize: 100 };
    const layout = tableLayoutOf(tableOf([ticket, subject, capped]), { subject: 12, status: 3 });
    expect(layout).toMatchObject({ minWidth: 232, maxWidth: undefined });
    expect(rounded(widthsAt(layout, 1000))).toEqual([80, 820, 100]);
  });

  // 80 + 300 + 100 = 480px, and a wider viewport leaves the columns at their maximums.
  it("stops the table at its maximums when every weighted column is capped", () => {
    const layout = tableLayoutOf(
      tableOf([ticket, { ...subject, maxSize: 300 }, { ...status, maxSize: 100 }]),
      {
        subject: 12,
        status: 3,
      }
    );
    expect(layout).toMatchObject({ minWidth: 232, maxWidth: 480 });
    expect(rounded(widthsAt(layout, 1000))).toEqual([80, 300, 100]);
  });

  // TanStack caps a width at `maxSize` after it raises it to `minSize`, so `wide` stays at its 100px
  // `maxSize` below its 300px `minSize`, and `narrow` takes the other 700px of 800.
  it("caps a column at a maximum below its minimum, as TanStack reads its width", () => {
    const wide = { id: "wide", size: 300, minSize: 300, maxSize: 100 };
    const narrow = { id: "narrow", size: 50 };
    const layout = tableLayoutOf(tableOf([wide, narrow]), { wide: 1, narrow: 1 });
    expect(layout).toMatchObject({ minWidth: 120, maxWidth: undefined });
    expect(rounded(widthsAt(layout, 800))).toEqual([100, 700]);
  });

  it("lets a stored width win over a weight, and shares among the remaining weights", () => {
    const layout = tableLayoutOf(tableOf([ticket, subject, status], { subject: 240 }), {
      subject: 12,
      status: 3,
    });
    expect(layout).toMatchObject({ _tag: "weighted", minWidth: 80 + 240 + 32, maxWidth: undefined });
    expect(layout?.tracks.slice(0, 2)).toEqual([
      { _tag: "pixels", id: "ticket", px: 80 },
      { _tag: "pixels", id: "subject", px: 240 },
    ]);
    expect(rounded(widthsAt(layout, 800))).toEqual([80, 240, 480]);
  });

  // Oracle: the shares by hand. 1.2e308 to 6e307 is 2:1, and two equal weights split 1:1, however
  // large, though their sum is past `Number.MAX_VALUE`.
  it.each([
    [{ a: 1.2e308, b: 6e307 }, [400, 200]],
    [{ a: Number.MAX_VALUE, b: Number.MAX_VALUE }, [300, 300]],
  ])("shares by weights whose sum overflows, %o", (weights, expected) => {
    const a = { id: "a", size: 100, canResize: true };
    const b = { id: "b", size: 100, canResize: true };
    const layout = tableLayoutOf(tableOf([a, b]), weights);
    expect(layout).toMatchObject({ _tag: "weighted", minWidth: 64, maxWidth: undefined });
    expect(rounded(widthsAt(layout, 600))).toEqual(expected);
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

/** A weighted column's weight and bounds in px, `max` `Infinity` for no maximum. */
type BoundedShare = { readonly weight: number; readonly min: number; readonly max: number };

/**
 * The widths of bounded weighted columns that fill `space` px, by bisection on `fr`, the width of
 * one unit of weight: each column is `clamp(min, weight × fr, max)`, and the widths sum to `space`
 * between the sum of the minimums and the sum of the maximums. Past either sum every column sits at
 * that bound.
 */
function bisectedShares(columns: ReadonlyArray<BoundedShare>, space: number): number[] {
  const widthsAtFr = (fr: number): number[] =>
    columns.map(({ weight, min, max }) => Math.min(Math.max(min, weight * fr), max));
  const total = (fr: number): number => widthsAtFr(fr).reduce((sum, width) => sum + width, 0);
  let low = 0;
  let high = 1;
  while (total(high) < space && high < 1e12) {
    high *= 2;
  }
  for (let step = 0; step < 200; step += 1) {
    const middle = (low + high) / 2;
    if (total(middle) < space) {
      low = middle;
    } else {
      high = middle;
    }
  }
  return widthsAtFr(high);
}

/** Expects `widths` to match the bisection oracle's widths for `columns` in `space` px. */
function expectBoundedShares(
  widths: ReadonlyArray<number>,
  columns: ReadonlyArray<BoundedShare>,
  space: number
): void {
  const oracle = bisectedShares(columns, space);
  expect(widths).toHaveLength(oracle.length);
  for (const [index, width] of widths.entries()) {
    expect(width).toBeCloseTo(oracle[index] ?? Number.NaN, 6);
  }
}

// Unit under test: `tableLayoutOf` with weights. Oracle: `bisectedShares`, the definition of a
// flexible length with bounds solved by bisection, at viewport widths the fixture's bounds alone
// decide.
describe("tableLayoutOf with bounded weights", () => {
  const weightedColumn = fc
    .record({
      weight: fc.integer({ min: 1, max: 20 }),
      min: fc.integer({ min: 0, max: 300 }),
      extra: fc.option(fc.integer({ min: 0, max: 400 }), { nil: undefined }),
    })
    .map(({ weight, min, extra }) => ({
      weight,
      min,
      max: extra === undefined ? Number.POSITIVE_INFINITY : min + extra,
    }));

  // Where the viewport falls, as a fraction of the way from the fixture's summed minimums to its
  // summed maximums: one of 1,000 even steps across that range, or a quarter past either end.
  const placement = fc.oneof(
    { arbitrary: fc.integer({ min: 0, max: 1000 }).map((step) => step / 1000), weight: 9 },
    { arbitrary: fc.constantFrom(-0.25, 1.25), weight: 1 }
  );

  it("gives each weighted column its bounded share of the width beside the px columns", () => {
    fc.assert(
      fc.property(
        fc.array(weightedColumn, { minLength: 1, maxLength: 5 }),
        fc.integer({ min: 0, max: 300 }),
        placement,
        (specs, pixels, at) => {
          const columns: ColumnSpec[] = [
            { id: "px", size: pixels, minSize: 0 },
            ...specs.map((spec, index) => ({
              id: `w${String(index)}`,
              size: 100,
              minSize: spec.min,
              maxSize: Number.isFinite(spec.max) ? spec.max : Number.MAX_SAFE_INTEGER,
            })),
          ];
          const weights = Object.fromEntries(specs.map((spec, index) => [`w${String(index)}`, spec.weight]));
          // The range ends at the summed maximums, or 2000px past the minimums when a column has no
          // maximum.
          const least = specs.reduce((sum, { min }) => sum + min, 0);
          const most = specs.reduce((sum, { max }) => sum + max, 0);
          const top = Number.isFinite(most) ? most : least + 2000;
          const space = least + at * (top - least);
          const [fixed, ...flexible] = widthsAt(tableLayoutOf(tableOf(columns), weights), pixels + space);
          expect(fixed).toBe(pixels);
          expectBoundedShares(flexible, specs, space);
        }
      )
    );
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

// Unit under test: `trackWidth`, the CSS width each `<col>` renders.
// Oracle: each px width at a 16px root divided by 16 by hand, so a column grows with the root font.
describe("trackWidth", () => {
  it("writes a px column's width in rem at a 16px root", () => {
    expect(trackWidth({ _tag: "pixels", id: "a", px: 96 })).toBe("6rem");
    expect(trackWidth({ _tag: "pixels", id: "b", px: 125 })).toBe("7.8125rem");
  });

  // Every length from the column's px bounds is rem, and only the growth floors stay `0px`.
  it("writes a weighted column's lengths in rem around its 100cqi growth", () => {
    const track: ShareTrack = {
      _tag: "share",
      id: "subject",
      base: 120,
      weight: 1,
      stretches: [
        { from: 232, weight: 1.25, length: 8 },
        { from: 240, weight: 1.25, length: Number.POSITIVE_INFINITY },
      ],
      maxSize: Number.MAX_SAFE_INTEGER,
    };
    expect(trackWidth(track)).toBe(
      "calc(7.5rem + 1 * (clamp(0px, (100cqi - 14.5rem) / 1.25, 0.5rem) + max(0px, (100cqi - 15rem) / 1.25)))"
    );
    expect(trackWidth({ ...track, stretches: [] })).toBe("7.5rem");
  });
});
