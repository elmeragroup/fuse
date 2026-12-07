import { useEffect, useLayoutEffect, useState } from "react";
import type { ReactElement, ReactNode } from "react";

/**
 * The orders table the data table filter's browser suites drive: six handwritten rows, a field per
 * kind, and a 3,000-option Product field for the cap. Suites write their expected rows, counts and
 * summaries out by hand from these rows, never through the filter.
 */
import {
  columnFacetingFeature,
  columnFilteringFeature,
  createColumnHelper,
  createFacetedMinMaxValues,
  createFacetedRowModel,
  createFacetedUniqueValues,
  createFilteredRowModel,
  tableFeatures,
  useTable,
} from "@tanstack/react-table";
import { functionalUpdate } from "@tanstack/react-table";
import type { ColumnFiltersState, Updater } from "@tanstack/react-table";
import { expect } from "vitest";
import { cdp, page, userEvent } from "vitest/browser";

import { createDataTableFilterFn } from "@elmeragroup/fuse-core/components/data-table-filter/filter-fn";

import { DataTableFilter } from "../src/components/data-table-filter";
import type { DataTableFilterRootProps } from "../src/components/data-table-filter/data-table-filter";
import { useDataTableFilter } from "../src/components/data-table-filter/data-table-filter-context";
import type { DataTableFilterContextValue } from "../src/components/data-table-filter/data-table-filter-context";
import { defineFilterFields } from "../src/components/data-table-filter/filter-fields";
import type { FilterFacets, FilterFieldMap } from "../src/components/data-table-filter/filter-fields";
import { definedProps } from "../src/internal/defined-props";
import type { SupportedLocale } from "../src/intl/locale-context";
import { nextFrames } from "./animation-frames";
import { pointHeld } from "./clock-neutral-input";
import { withLocale } from "./locale-matrix";
import { whilePointerPressed } from "./pointer-press";
import { renderThemed, roleNamed } from "./themed-browser-render";
import type { Finger } from "./touch-input";
import { withTouchscreen } from "./touch-input";

type Status = "draft" | "pending" | "paid" | "overdue" | "canceled";
type Tag = "priority" | "export" | "manual";

/** One fixture row. */
export type Order = {
  readonly id: string;
  readonly customer: string;
  readonly status: Status;
  readonly tags: readonly Tag[];
  readonly product: string;
  readonly amount: number;
  readonly created: Date;
  /** Missing on order 5, which is then neither rush nor standard. */
  readonly rush: boolean | null;
};

/** Noon UTC, so the calendar day is the same in every zone the suites use. */
function day(iso: string): Date {
  return new Date(`${iso}T12:00:00Z`);
}

/** The six rows. */
export const ORDERS: readonly Order[] = [
  {
    id: "1",
    customer: "Aurora Bakeri",
    status: "paid",
    tags: ["priority"],
    product: "stone-box-200",
    amount: 120,
    created: day("2026-10-02"),
    rush: true,
  },
  {
    id: "2",
    customer: "Fjellstue AS",
    status: "pending",
    tags: ["export"],
    product: "glass-vase-30",
    amount: 480,
    created: day("2026-10-05"),
    rush: false,
  },
  {
    id: "3",
    customer: "Havbris Sjømat",
    status: "paid",
    tags: ["priority", "export"],
    product: "stone-box-200",
    amount: 950,
    created: day("2026-10-12"),
    rush: true,
  },
  {
    id: "4",
    customer: "Nordlys Kafé",
    status: "overdue",
    tags: [],
    product: "glass-vase-30",
    amount: 60,
    created: day("2026-09-28"),
    rush: false,
  },
  {
    id: "5",
    customer: "Café Nord",
    status: "draft",
    tags: ["manual"],
    product: "stone-box-200",
    amount: 300,
    created: day("2026-10-19"),
    rush: null,
  },
  {
    id: "6",
    customer: "Bryggen Bokhandel",
    status: "pending",
    tags: ["priority"],
    product: "oak-shelf-20",
    amount: 780,
    created: day("2026-10-20"),
    rush: true,
  },
];

const defineOrderFields = defineFilterFields<Order>();

/** A field per kind, in this order: Status, Tags, Customer, Amount, Created. */
export const FIELDS = defineOrderFields({
  status: {
    kind: "option",
    label: "Status",
    options: [
      { value: "draft", label: "Draft" },
      { value: "pending", label: "Pending" },
      { value: "paid", label: "Paid" },
      { value: "overdue", label: "Overdue" },
      { value: "canceled", label: "Canceled" },
    ],
  },
  tags: {
    kind: "multiOption",
    label: "Tags",
    options: [
      { value: "priority", label: "Priority" },
      { value: "export", label: "Export" },
      { value: "manual", label: "Manual review" },
    ],
  },
  customer: { kind: "text", label: "Customer" },
  amount: { kind: "number", label: "Amount", step: 10 },
  created: { kind: "date", label: "Created" },
});

/** The same fields plus Rush, a boolean field with a Yes and No list. */
export const FIELDS_WITH_RUSH = defineOrderFields({ ...FIELDS, rush: { kind: "boolean", label: "Rush" } });

/** The same fields plus Rush only, a toggle. */
export const FIELDS_WITH_RUSH_TOGGLE = defineOrderFields({
  ...FIELDS,
  rush: { kind: "boolean", label: "Rush only", toggle: true },
});

const dataTableFilter = createDataTableFilterFn({ timeZone: "UTC" });

const features = tableFeatures({
  columnFilteringFeature,
  columnFacetingFeature,
  filteredRowModel: createFilteredRowModel(),
  facetedRowModel: createFacetedRowModel(),
  facetedUniqueValues: createFacetedUniqueValues(),
  facetedMinMaxValues: createFacetedMinMaxValues(),
  filterFns: { dataTableFilter },
});

const columns = createColumnHelper<typeof features, Order>();
const COLUMNS = columns.columns([
  columns.accessor("customer", { header: "Customer" }),
  columns.accessor("status", { header: "Status" }),
  columns.accessor("tags", { header: "Tags", getUniqueValues: (order) => [...order.tags] }),
  columns.accessor("product", { header: "Product" }),
  columns.accessor("amount", { header: "Amount" }),
  columns.accessor("created", { header: "Created" }),
  columns.accessor("rush", { header: "Rush" }),
]);

/** Status is paid, pending or overdue. */
export const STATUS_THREE: ColumnFiltersState = [
  { id: "status", value: { kind: "option", operator: "isAnyOf", values: ["paid", "pending", "overdue"] } },
];

/** The customer contains "nord". */
export const CUSTOMER_NORD: ColumnFiltersState = [
  { id: "customer", value: { kind: "text", operator: "contains", values: ["nord"] } },
];

/** The fixture's props. */
export type OrdersProps = {
  readonly initial: ColumnFiltersState;
  readonly manual?: boolean;
  readonly facets?: FilterFacets<FilterFieldMap>;
  /** Replaces the fields, for a field config one test needs. */
  readonly fields?: FilterFieldMap;
  /**
   * Controls `columnFilters` and hears every `onColumnFiltersChange` call TanStack makes, one per
   * write the filter sends.
   */
  readonly onColumnFiltersChange?: () => void;
  /**
   * With `onColumnFiltersChange`, republishes the controlled filters as deep copies at this
   * interval in ms, as a host does that parses them from the URL on every change. A status line
   * counts the republishes.
   */
  readonly republishEvery?: number;
  readonly onActiveFieldChange?: (fieldId: string | null) => void;
  readonly formatOperator?: DataTableFilterRootProps<typeof FIELDS>["formatOperator"];
  readonly children?: ReactNode;
};

/**
 * The filter over the fixture table, with the visible order ids in a status line and the raw
 * `columnFilters` state, as TanStack holds it, in another.
 */
export function Orders({
  initial,
  manual = false,
  facets,
  fields,
  onActiveFieldChange,
  onColumnFiltersChange,
  republishEvery,
  formatOperator,
  children,
}: OrdersProps): ReactElement {
  const [controlled, setControlled] = useState(initial);
  const [republishes, setRepublishes] = useState(0);
  useEffect(() => {
    if (republishEvery === undefined) {
      return undefined;
    }
    const timer = setInterval(() => {
      setControlled((previous) => structuredClone(previous));
      setRepublishes((count) => count + 1);
    }, republishEvery);
    return () => {
      clearInterval(timer);
    };
  }, [republishEvery]);
  const table = useTable({
    features,
    columns: COLUMNS,
    data: ORDERS,
    defaultColumn: { filterFn: "dataTableFilter" },
    initialState: { columnFilters: initial },
    manualFiltering: manual,
    ...definedProps({
      state: onColumnFiltersChange === undefined ? undefined : { columnFilters: controlled },
      onColumnFiltersChange:
        onColumnFiltersChange === undefined
          ? undefined
          : (updater: Updater<ColumnFiltersState>) => {
              onColumnFiltersChange();
              setControlled((previous) => functionalUpdate(updater, previous));
            },
    }),
  });
  const ids = table.getRowModel().rows.map((row) => row.original.id);
  const body = (
    <>
      {children ?? (
        <>
          <DataTableFilter.Bar />
          <DataTableFilter.Content />
          <DataTableFilter.ValueContent />
        </>
      )}
      <output aria-label="Visible orders">{ids.join(" ")}</output>
      {republishEvery === undefined ? null : <output aria-label="Republishes">{republishes}</output>}
      {/* Out of the layout, so layout and scroll checks see the page they always saw. */}
      <output
        aria-label="Column filters"
        style={{ position: "absolute", width: 1, height: 1, overflow: "hidden", clipPath: "inset(50%)" }}>
        {JSON.stringify(table.atoms.columnFilters.get())}
      </output>
      <button type="button">After the bar</button>
    </>
  );
  return (
    <DataTableFilter.Root
      table={table}
      fields={fields ?? FIELDS}
      timeZone="UTC"
      facets={facets}
      onActiveFieldChange={onActiveFieldChange}
      formatOperator={formatOperator}>
      {body}
    </DataTableFilter.Root>
  );
}

/**
 * The raw `columnFilters` state.
 *
 * @returns The parsed JSON of the state line.
 */
// oxlint-disable-next-line anti-slop/no-unknown-returns -- raw TanStack state, which the tests parse
export function columnFilters(): unknown {
  return JSON.parse(roleNamed("status", "Column filters").textContent);
}

/**
 * Renders the fixture in a locale.
 *
 * @param props - The fixture's props.
 * @param locale - The locale, en-US by default.
 * @returns The render result.
 */
export function renderOrders(props: OrdersProps, locale: SupportedLocale = "en-US") {
  return renderThemed(withLocale(locale, <Orders {...props} />));
}

/** The writes TanStack has heard so far, and the render's controls. */
export type CountedRender = {
  readonly writes: () => number;
  /** Renders the next tree, handing it the same counting `onColumnFiltersChange`. */
  readonly rerender: (orders: (onColumnFiltersChange: () => void) => ReactElement) => void;
  readonly unmount: () => void;
};

/**
 * Renders a tree that holds the fixture, in en-US, and counts the writes it sends. `orders` hands
 * the given `onColumnFiltersChange` to the fixture, which then controls `columnFilters` and hears
 * one call per write.
 *
 * @param orders - Builds the tree from the counting `onColumnFiltersChange`.
 * @returns The write count and the render's controls.
 */
export function renderCounted(orders: (onColumnFiltersChange: () => void) => ReactElement): CountedRender {
  let count = 0;
  const onColumnFiltersChange = () => {
    count += 1;
  };
  const view = renderThemed(withLocale("en-US", orders(onColumnFiltersChange)));
  return {
    writes: () => count,
    rerender: (next) => {
      view.rerender(withLocale("en-US", next(onColumnFiltersChange)));
    },
    unmount: () => {
      view.unmount();
    },
  };
}

/** The filter's actions, read from inside a Root, for a test that drives them from code. */
type CapturedActions = {
  /** Renders nothing. Place it inside the Root whose actions `act` returns. */
  readonly Capture: () => null;
  /** The actions of the last render. Throws before `Capture` has rendered. */
  readonly act: () => DataTableFilterContextValue["actions"];
};

/**
 * Captures a Root's actions. Call it once per describe, so `Capture` keeps one identity.
 *
 * @returns The capturing part and the reader.
 */
export function captureActions(): CapturedActions {
  let captured: DataTableFilterContextValue["actions"] | null = null;
  function Capture(): null {
    const { actions } = useDataTableFilter();
    useLayoutEffect(() => {
      captured = actions;
    });
    return null;
  }
  return {
    Capture,
    act: () => {
      if (captured === null) {
        throw new Error("expected the filter's actions");
      }
      return captured;
    },
  };
}

/**
 * The visible order ids, space-separated.
 *
 * @returns The ids.
 */
export function visibleOrders(): string {
  return roleNamed("status", "Visible orders").textContent;
}

/**
 * The focused element.
 *
 * @returns The active element.
 */
export function active(): Element | null {
  return document.activeElement;
}

/**
 * Whether the element with this role and exact name has focus. Polled, since the element may
 * not exist yet while an overlay opens.
 *
 * @param role - The ARIA role.
 * @param name - The exact accessible name.
 * @returns Whether that element is the active element.
 */
export function focusIs(role: Parameters<typeof page.getByRole>[0], name: string): boolean {
  const element = page.getByRole(role, { name, exact: true }).query();
  return element !== null && element === document.activeElement;
}

/**
 * Waits for every running animation and transition, such as an overlay's open zoom. A canceled
 * one, such as a transition a newer one replaced, counts as settled. A scroll-linked animation,
 * such as the chip strip's fades, follows its scroll position and never finishes, so only
 * animations on a document's clock count.
 */
export async function settled(): Promise<void> {
  await Promise.allSettled(
    document
      .getAnimations()
      .filter((animation) => animation.timeline instanceof DocumentTimeline)
      .map((animation) => animation.finished)
  );
}

/**
 * Ends every running animation and transition on the document's clock at once, such as an
 * overlay's open zoom or a stretched exit, and repeats for any the ends start. Base UI unmounts a
 * closed popup when its animations' `finished` promises resolve, so a finished exit runs the same
 * path as one waited out. Use {@link settled} instead where a test samples the motion itself.
 */
export async function finishMotion(): Promise<void> {
  for (let round = 0; round < 5; round += 1) {
    await nextFrames(2);
    const running = document
      .getAnimations()
      .filter(
        (animation) =>
          animation.timeline instanceof DocumentTimeline &&
          animation.playState !== "finished" &&
          animation.effect?.getComputedTiming().endTime !== Infinity
      );
    if (running.length === 0) {
      return;
    }
    for (const animation of running) {
      animation.finish();
    }
    await settled();
  }
}
/**
 * Picks an option of an operator Select once its popup has rendered the option and finished its
 * open zoom. Base UI opens a Select on the trigger's mousedown in the next animation frame, then
 * React renders the popup, so the popup is not in the page when `userEvent.click` on the trigger
 * resolves, and a synchronous query after it reads a frame late on a loaded runner.
 *
 * @param name - The option's exact accessible name.
 */
export async function pickOption(name: string): Promise<void> {
  await expect.poll(() => page.getByRole("option", { name, exact: true }).query()).not.toBeNull();
  await finishMotion();
  await userEvent.click(roleNamed("option", name));
}

/**
 * Whether a field's value popover is open.
 *
 * @param name - The field's label, which names the popover's dialog.
 * @returns Whether that dialog is in the page.
 */
export function popoverOpen(name: string): boolean {
  return page.getByRole("dialog", { name }).query() !== null;
}

/**
 * Whether the add menu is open.
 *
 * @returns Whether a dialog named "Add filter" is in the page.
 */
export function menuOpen(): boolean {
  return page.getByRole("dialog", { name: "Add filter" }).query() !== null;
}

/**
 * The chip strip.
 *
 * @returns The strip's element.
 */
export function chipStrip(): HTMLElement {
  const strip = document.querySelector<HTMLElement>("[data-slot=data-table-filter-chips]");
  if (strip === null) {
    throw new Error("expected the chip strip");
  }
  return strip;
}

/**
 * A bar whose chip template renders `value` as its Value, and the value popover.
 *
 * @param value - The template's Value.
 * @returns The bar and the popover.
 */
export function barWithValue(value: ReactElement): ReactElement {
  return (
    <>
      <DataTableFilter.Bar>
        <DataTableFilter.Trigger />
        <DataTableFilter.Chips>
          <DataTableFilter.Chip>
            <DataTableFilter.Subject />
            <DataTableFilter.Operator />
            {value}
            <DataTableFilter.Remove />
          </DataTableFilter.Chip>
        </DataTableFilter.Chips>
      </DataTableFilter.Bar>
      <DataTableFilter.ValueContent />
    </>
  );
}

/** The amount is over 500. */
export const AMOUNT_OVER_500: ColumnFiltersState = [
  { id: "amount", value: { kind: "number", operator: "isGreaterThan", values: [500] } },
];

/** A Customer and an Amount filter, in that order. */
export const PEEKING_FILTERS: ColumnFiltersState = [...CUSTOMER_NORD, ...AMOUNT_OVER_500];

/** The strip, and the Amount segment that shows only its start at the strip's end. */
export type AmountPeeking = { readonly strip: HTMLElement; readonly segment: HTMLElement };

/**
 * Sizes the page so Amount's `peeking` segment, its Value by default, shows only its first 12px at
 * the strip's end, with Customer's chip, the first, still in view. The strip ends a fixed distance
 * before the page's.
 *
 * @param peeking - Finds the segment to clip.
 * @returns The strip and the clipped segment.
 */
export async function sizeAmountPeeking(
  peeking: () => HTMLElement = () => roleNamed("button", "500")
): Promise<AmountPeeking> {
  const strip = chipStrip();
  const segment = peeking();
  const stripInset = window.innerWidth - strip.getBoundingClientRect().right;
  await page.viewport(Math.round(segment.getBoundingClientRect().left + 12 + stripInset), 896);
  expect(strip.getBoundingClientRect().right).toBeLessThan(segment.getBoundingClientRect().right);
  return { strip, segment };
}

/**
 * Renders a Customer and an Amount chip, and sizes the page with {@link sizeAmountPeeking}.
 *
 * @param children - The filter's children, or the default bar.
 * @param peeking - Finds the segment to clip.
 * @returns The strip and the clipped segment.
 */
export async function renderAmountPeeking(
  children?: ReactNode,
  peeking?: () => HTMLElement
): Promise<AmountPeeking> {
  renderOrders({ initial: PEEKING_FILTERS, children });
  return sizeAmountPeeking(peeking);
}

/**
 * The point 4px in from `element`'s left edge and halfway down, where it shows at the strip's end.
 *
 * @param element - The element to point at.
 * @returns The point, in the test frame's viewport.
 */
export function shownStart(element: Element): Finger {
  const rect = element.getBoundingClientRect();
  return { x: rect.left + 4, y: rect.top + rect.height / 2 };
}

/**
 * Presses where `element` shows at the strip's end, past which it hides. `userEvent.click` would
 * scroll the element into view before it pressed. The pointer moves with the clock-neutral helper,
 * so a test's fake clock stays where the test put it.
 *
 * @param element - The element to press.
 * @param read - Runs while the button is down, by default for one frame.
 */
export async function pressShownStart(
  element: Element,
  read: () => Promise<number | void> = () => nextFrames(1)
): Promise<void> {
  const at = shownStart(element);
  await pointHeld(at.x, at.y);
  await whilePointerPressed(read);
}

/**
 * Taps one finger where `element` shows at the strip's end, and lifts it three frames later.
 * Chromium only.
 *
 * @param element - The element to tap.
 */
export async function tapShownStart(element: Element): Promise<void> {
  const at = shownStart(element);
  await withTouchscreen(async (screen) => {
    await screen.place([at]);
    await nextFrames(3);
    await screen.lift();
  });
}

/**
 * Whether `element` lies inside the strip's box.
 *
 * @param strip - The chip strip.
 * @param element - An element in the strip.
 * @returns Whether the element shows in full.
 */
export function insideStrip(strip: Element, element: Element): boolean {
  const outer = strip.getBoundingClientRect();
  const inner = element.getBoundingClientRect();
  return inner.left >= outer.left - 0.5 && inner.right <= outer.right + 0.5;
}

const PRESS_END_TYPES: ReadonlySet<string> = new Set([
  "pointerup",
  "pointercancel",
  "mouseup",
  "pointermove",
  "pointerout",
]);

/**
 * The test document's live listeners for the events that end a press, as Chromium's DevTools
 * protocol lists them. Vitest renders the test document in a frame, so the frame carries a marker
 * while the top page looks it up.
 */
async function livePressEndListeners(): Promise<number> {
  const frame = window.frameElement;
  if (frame === null) {
    throw new Error("expected the test document in a frame");
  }
  const session = cdp();
  frame.setAttribute("data-press-end-listeners", "");
  try {
    const { result } = await session.send("Runtime.evaluate", {
      expression: 'document.querySelector("[data-press-end-listeners]").contentDocument',
    });
    if (result.objectId === undefined) {
      throw new Error("expected the test document's remote object");
    }
    // The document belongs to another frame than the top page's context, and Chromium lists its
    // listeners only with `pierce`. `depth: 0` leaves out its descendants' listeners.
    const { listeners } = await session.send("DOMDebugger.getEventListeners", {
      objectId: result.objectId,
      depth: 0,
      pierce: true,
    });
    await session.send("Runtime.releaseObject", { objectId: result.objectId });
    return listeners.filter((listener) => PRESS_END_TYPES.has(listener.type)).length;
  } finally {
    frame.removeAttribute("data-press-end-listeners");
  }
}

/**
 * Starts counting the test document's listeners for `pointerup`, `pointercancel`, `mouseup`, `pointermove` and `pointerout`
 * above the ones live now. Chromium only.
 *
 * @returns Reads how many more such listeners are live than at the call.
 */
export async function watchPressEndListeners(): Promise<() => Promise<number>> {
  const baseline = await livePressEndListeners();
  return async () => (await livePressEndListeners()) - baseline;
}
