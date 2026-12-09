// The DataTableFilter docs demos, written on Fuse for Effect UI with the React demos' data: the
// default demo, Server filtering with facets, 3,000 options, Toggle filter, Composed bar, Values
// footer and Date editor. The data is renderer-free. `filterDemos` takes the renderer's modules,
// so the browser tests mount the demos from `src` and fuse-parity's fixtures from the package's
// public subpaths.
import * as DateTime from "effect/DateTime";
import * as Schema from "effect/Schema";
import * as BrowserHost from "effect/ui/html/BrowserHost";
import * as Html from "effect/ui/html/Html";
import * as UiSchema from "effect/ui/UiSchema";
import type * as View from "effect/ui/View";

import { matchesFilter } from "@elmeragroup/fuse-core/components/data-table-filter/filter-match";
import { parseColumnFilters } from "@elmeragroup/fuse-core/components/data-table-filter/filter-parse";

import type { Calendar as CalendarComponent, CalendarParts } from "../src/calendar";
import type * as DTF from "../src/data-table-filter";
import type * as IconModule from "../src/icons";
import type { RangeCalendar as RangeCalendarComponent, RangeCalendarParts } from "../src/range-calendar";
import { mountEffect } from "./mount-core.ts";

// The default demo.

type Status = "draft" | "pending" | "paid" | "overdue";
type Tag = "priority" | "recurring" | "export";

/** One order of the default demo. */
export type Order = {
  readonly id: string;
  readonly customer: string;
  readonly status: Status;
  readonly tags: ReadonlyArray<Tag>;
  readonly amount: number;
  readonly created: Date;
  readonly invoiced: boolean;
};

const STATUS_OPTIONS = [
  { value: "draft", label: "Draft" },
  { value: "pending", label: "Pending" },
  { value: "paid", label: "Paid" },
  { value: "overdue", label: "Overdue" },
] as const;

const TAG_OPTIONS = [
  { value: "priority", label: "Priority" },
  { value: "recurring", label: "Recurring" },
  { value: "export", label: "Export" },
] as const;

const NOK = { style: "currency", currency: "NOK", maximumFractionDigits: 0 } as const;

const CUSTOMERS = ["Aurora Bakeri", "Fjellstue AS", "Havbris Sjømat", "Nordlys Kafé", "Bryggen Bokhandel"];
const STATUSES: ReadonlyArray<Status> = ["paid", "pending", "paid", "overdue", "draft", "paid", "pending"];
const TAGS: ReadonlyArray<Tag> = ["priority", "recurring", "export"];

/** The default demo's 40 orders. */
export const ORDERS: ReadonlyArray<Order> = Array.from({ length: 40 }, (_, index) => ({
  id: `ORD-${String(1001 + index)}`,
  customer: CUSTOMERS[(index * 3) % CUSTOMERS.length] ?? "Aurora Bakeri",
  status: STATUSES[index % STATUSES.length] ?? "paid",
  tags: TAGS.filter((_, tag) => (index + tag) % (tag + 3) === 0),
  amount: 250 + ((index * 3779) % 24_000),
  created: new Date(Date.UTC(2026, 6 + (index % 4), 1 + ((index * 7) % 28), 12)),
  invoiced: index % 3 !== 1,
}));

// Server filtering with facets.

/** One order of the server demo. */
export type ServerOrder = {
  readonly id: string;
  readonly customer: string;
  readonly status: Status;
  readonly amount: number;
};

/** The server demo's fields as the server reads them, without the icons the bar draws. */
const SERVER_FILTER_FIELDS = {
  customer: { kind: "text", label: "Customer" },
  status: { kind: "option", label: "Status", options: STATUS_OPTIONS },
  amount: { kind: "number", label: "Amount", format: NOK, step: 100 },
  large: { kind: "boolean", label: "Large orders only", toggle: true },
} as const;

/** The server demo's 120 orders. */
export const SERVER_ORDERS: ReadonlyArray<ServerOrder> = Array.from({ length: 120 }, (_, index) => ({
  id: `ORD-${String(2001 + index)}`,
  customer: CUSTOMERS[(index * 3) % CUSTOMERS.length] ?? "Aurora Bakeri",
  status: STATUSES[index % STATUSES.length] ?? "paid",
  amount: 250 + ((index * 3779) % 24_000),
}));

const cellOf = (order: ServerOrder, columnId: string): string | number | boolean | undefined => {
  switch (columnId) {
    case "customer":
      return order.customer;
    case "status":
      return order.status;
    case "amount":
      return order.amount;
    case "large":
      return order.amount >= 10_000;
    default:
      return undefined;
  }
};

/** The filters a request sends: TanStack's `columnFilters` as either renderer writes them. */
type ServerFilterRequest = ReadonlyArray<{ readonly id: string; readonly value: unknown }>;

/**
 * Stands in for the demo's API route: it parses the filters as untrusted input, counts the matching
 * rows, and computes each field's facets with every other filter applied. It answers at once, where
 * the demo's waits 300ms.
 */
export const fetchServerOrders = (filters: ServerFilterRequest) => {
  // The request's filters, parsed as the server parses untrusted input.
  const parsed = parseColumnFilters(filters, SERVER_FILTER_FIELDS);
  const passes = (order: ServerOrder, skip?: string) =>
    parsed.every(({ id, value }) => id === skip || matchesFilter(value, cellOf(order, id)));
  const counts: Record<string, number> = {};
  for (const order of SERVER_ORDERS.filter((candidate) => passes(candidate, "status"))) {
    counts[order.status] = (counts[order.status] ?? 0) + 1;
  }
  const amounts = SERVER_ORDERS.filter((order) => passes(order, "amount")).map((order) => order.amount);
  const large = {
    counts: {
      true: SERVER_ORDERS.filter((order) => passes(order, "large") && cellOf(order, "large") === true).length,
    },
  };
  // An absent entry means unknown: with no amounts left, the number editor shows no slider.
  const facets: DTF.Facets =
    amounts.length === 0
      ? { status: { counts }, large }
      : { status: { counts }, large, amount: { range: [Math.min(...amounts), Math.max(...amounts)] } };
  return { total: SERVER_ORDERS.filter((order) => passes(order)).length, of: SERVER_ORDERS.length, facets };
};

// 3,000 options.

/** One order of the 3,000-option demo. */
export type Product = { readonly id: string; readonly customer: string; readonly product: string };

const MATERIALS = [
  "Oak",
  "Pine",
  "Birch",
  "Ash",
  "Walnut",
  "Steel",
  "Brass",
  "Linen",
  "Wool",
  "Cotton",
  "Glass",
  "Stone",
];
const ITEMS = [
  "shelf",
  "chair",
  "table",
  "lamp",
  "rug",
  "mirror",
  "stool",
  "bench",
  "desk",
  "cabinet",
  "vase",
  "bowl",
];
const ITEMS_MORE = [
  "tray",
  "basket",
  "hook",
  "rail",
  "frame",
  "clock",
  "throw",
  "cushion",
  "blanket",
  "planter",
  "candle",
  "holder",
  "box",
];
const SIZES = [20, 30, 40, 50, 60, 80, 100, 120, 160, 200];

/** 12 materials, 25 items and 10 sizes: 3,000 products. */
export const PRODUCT_OPTIONS = MATERIALS.flatMap((material) =>
  [...ITEMS, ...ITEMS_MORE].flatMap((item) =>
    SIZES.map((size) => ({
      value: `${material.toLowerCase()}-${item}-${String(size)}`,
      label: `${material} ${item} ${String(size)} cm`,
    }))
  )
);

/** The 3,000-option demo's 200 orders. */
export const PRODUCTS: ReadonlyArray<Product> = Array.from({ length: 200 }, (_, index) => ({
  id: `ORD-${String(3001 + index)}`,
  customer: CUSTOMERS[index % CUSTOMERS.length] ?? "Aurora Bakeri",
  product: PRODUCT_OPTIONS[(index * 389) % PRODUCT_OPTIONS.length]?.value ?? "oak-shelf-20",
}));

// Toggle filter, Composed bar, Values footer and Date editor share their orders.

/** One order of the Toggle, Composed bar, Values footer and Date editor demos. */
export type Ticket = {
  readonly id: string;
  readonly status: "pending" | "paid" | "overdue";
  readonly created: Date;
  readonly mine: boolean;
};

const SHORT_STATUS_OPTIONS = [
  { value: "pending", label: "Pending" },
  { value: "paid", label: "Paid" },
  { value: "overdue", label: "Overdue" },
] as const;

const TICKET_STATUSES = ["paid", "pending", "overdue"] as const;

/** The Toggle, Composed bar, Values footer and Date editor demos' 12 orders. */
export const TICKETS: ReadonlyArray<Ticket> = Array.from({ length: 12 }, (_, index) => ({
  id: `ORD-${String(4001 + index)}`,
  status: TICKET_STATUSES[index % TICKET_STATUSES.length] ?? "paid",
  created: new Date(Date.UTC(2026, 9, 1 + index * 2, 12)),
  mine: index % 3 === 0,
}));

// The harness.

/** Each demo, by name. */
export const Demo = Schema.Literals([
  "default",
  "server",
  "high",
  "toggle",
  "composed",
  "footer",
  "calendar",
]);

/** A demo's name. */
export type Demo = typeof Demo.Type;

/** A demo's first filters, as each React demo starts. */
export const initialFilters = (demo: Demo): ReadonlyArray<DTF.State["filters"][number]> => {
  switch (demo) {
    case "toggle":
      return [{ id: "mine", value: { kind: "boolean", operator: "is", values: [true] } }];
    case "composed":
      return [{ id: "status", value: { kind: "option", operator: "is", values: ["paid"] } }];
    case "high": {
      const [first, second, third] = PRODUCTS;
      return first === undefined || second === undefined || third === undefined
        ? []
        : [
            {
              id: "product",
              value: {
                kind: "option",
                operator: "isAnyOf",
                values: [first.product, second.product, third.product],
              },
            },
          ];
    }
    case "default":
    case "server":
    case "footer":
    case "calendar":
      return [];
  }
};

/** The props the harness takes: the demo, and its locale. */
const HarnessProps = Schema.Struct({ demo: Demo });

/** Draws a calendar's parts as React Fuse's demo composes its Calendar and RangeCalendar. */
const drawCalendar = <Msg>(h: Html.H<Msg>, calendar: CalendarParts | RangeCalendarParts) =>
  calendar.root(h.div).children(
    calendar
      .header(h.div)
      .children(calendar.previous(h.button), calendar.visibleRangeHeading(h.h2), calendar.next(h.button)),
    calendar.monthList(h.div).children(
      ...calendar.months.map((month) =>
        month
          .root(h.div)
          .key(month.title)
          .children(
            month.heading(h.div).children(month.title),
            month
              .grid(h.table)
              .children(
                month
                  .gridHeader(h.thead)
                  .children(
                    month
                      .gridHeaderRow(h.tr)
                      .children(
                        ...calendar.weekdays.map((_, index) => calendar.weekday({ element: h.th, index }))
                      )
                  ),
                month
                  .gridBody(h.tbody)
                  .children(
                    ...month.weeks.map((week) =>
                      month
                        .gridRow(h.tr)
                        .children(
                          ...week.map((date) =>
                            month
                              .cell({ element: h.td, date })
                              .children(month.day({ element: h.button, date }))
                          )
                        )
                    )
                  )
              )
          )
      )
    )
  );

const utcDay = (iso: string): DateTime.Utc => DateTime.makeUnsafe(`${iso}T00:00:00Z`);

/** The modules a renderer's demos draw with: the filter, both calendars and the icons. */
export type FilterRenderer = {
  readonly DataTableFilter: typeof DTF;
  readonly Calendar: typeof CalendarComponent;
  readonly RangeCalendar: typeof RangeCalendarComponent;
  readonly icons: Pick<
    typeof IconModule,
    | "CalendarBlank"
    | "Circle"
    | "CurrencyCircleDollar"
    | "ListChecks"
    | "Money"
    | "Package"
    | "Receipt"
    | "User"
  >;
};

/**
 * The demos on a renderer's modules.
 *
 * @param renderer - The filter, the calendars and the icons, from `src` or the package's subpaths.
 * @returns `mountFilterDemo`, which mounts one demo.
 */
export const filterDemos = (renderer: FilterRenderer) => {
  const { DataTableFilter, Calendar, RangeCalendar } = renderer;
  const { CalendarBlank, Circle, CurrencyCircleDollar, ListChecks, Money, Package, Receipt, User } =
    renderer.icons;

  /** The default demo's fields. */
  const ORDER_FIELDS = DataTableFilter.fields<Order>()({
    customer: { kind: "text", label: "Customer", icon: User },
    status: { kind: "option", label: "Status", icon: Circle, options: STATUS_OPTIONS, order: "count" },
    tags: { kind: "multiOption", label: "Tags", icon: ListChecks, options: TAG_OPTIONS },
    amount: { kind: "number", label: "Amount", icon: Money, format: NOK, step: 100 },
    created: { kind: "date", label: "Created", icon: CalendarBlank, timeZone: "Europe/Oslo" },
    invoiced: { kind: "boolean", label: "Invoiced", icon: Receipt },
  });

  /** The server demo's fields: a toggle whose id is no row key, since the server gives it meaning. */
  const SERVER_FIELDS = DataTableFilter.fields<ServerOrder>()({
    customer: { ...SERVER_FILTER_FIELDS.customer, icon: User },
    status: { ...SERVER_FILTER_FIELDS.status, icon: Circle },
    amount: { ...SERVER_FILTER_FIELDS.amount, icon: Money },
    large: { ...SERVER_FILTER_FIELDS.large, icon: CurrencyCircleDollar },
  });

  /** The 3,000-option demo's fields. */
  const PRODUCT_FIELDS = DataTableFilter.fields<Product>()({
    customer: { kind: "text", label: "Customer", icon: User },
    product: { kind: "option", label: "Product", icon: Package, options: PRODUCT_OPTIONS, order: "count" },
  });

  const CREATED = {
    kind: "date",
    label: "Created",
    icon: CalendarBlank,
    timeZone: "Europe/Oslo",
    presets: ["today", "yesterday", "thisWeek", "lastWeek", "thisMonth", "lastMonth"],
  } as const;

  /** The Toggle demo's fields. */
  const TOGGLE_FIELDS = DataTableFilter.fields<Ticket>()({
    mine: { kind: "boolean", label: "My orders", icon: User, toggle: true },
    status: { kind: "option", label: "Status", icon: Circle, options: SHORT_STATUS_OPTIONS },
    created: CREATED,
  });

  /** The Composed bar, Values footer and Date editor demos' fields. */
  const TICKET_FIELDS = DataTableFilter.fields<Ticket>()({
    status: { kind: "option", label: "Status", icon: Circle, options: SHORT_STATUS_OPTIONS },
    created: CREATED,
  });

  /** Each demo's fields, as the update reads them. */
  const fieldsOf = (demo: Demo): DTF.Fields<unknown> => {
    switch (demo) {
      case "default":
        return ORDER_FIELDS;
      case "server":
        return SERVER_FIELDS;
      case "high":
        return PRODUCT_FIELDS;
      case "toggle":
        return TOGGLE_FIELDS;
      case "composed":
      case "footer":
      case "calendar":
        return TICKET_FIELDS;
    }
  };

  const FilterMessage = UiSchema.TaggedEnum({
    Filter: { intent: DataTableFilter.Intent },
    RequestedMonth: { month: Schema.DateTimeUtc },
  });

  /** The harness: one demo, its filter in the model, and the count of orders its filters keep. */
  const DataTableFilterDemo = Html.component({
    name: "DataTableFilterDemo",
    props: HarnessProps,
    model: Schema.Struct({ filter: DataTableFilter.State, month: Schema.NullOr(Schema.DateTimeUtc) }),
    message: FilterMessage,
  }).make({
    init: ({ props }) => ({
      filter: DataTableFilter.makeState(fieldsOf(props.demo), initialFilters(props.demo)),
      month: null,
    }),
    update: {
      Filter: ($, { intent }) =>
        $.evolve({ filter: DataTableFilter.update(fieldsOf($.props.demo), $.model.filter, intent).state }),
      RequestedMonth: ($, { month }) => $.evolve({ month: () => month }),
    },
    view: (h, model) => {
      const demo = h.props.demo;
      const toMsg = (intent: DTF.Intent) => FilterMessage.Filter({ intent });
      const output = (text: string) =>
        h.output
          .attr("aria-label", "Orders shown")
          .class("text-sm text-muted-foreground tabular-nums")
          .children(text);
      const frame = (...children: ReadonlyArray<View.Input<typeof FilterMessage.Type>>) =>
        h.div.class("flex w-full min-w-0 flex-col gap-4").children(...children);
      const footer = (field: string): DTF.ValuesFooterOptions => ({ fields: [field] });
      switch (demo) {
        case "default": {
          const { rows, facets } = DataTableFilter.derive(ORDER_FIELDS, ORDERS, model.filter);
          return DataTableFilter.view(
            h,
            { fields: ORDER_FIELDS, state: model.filter, facets, toMsg },
            (parts) =>
              frame(
                parts.bar({ label: "Order filters" }),
                h.div
                  .class("flex items-center gap-3")
                  .children(
                    output(`${String(rows.length)} of ${String(ORDERS.length)} orders`),
                    rows.length === 0 ? parts.clear() : null
                  )
              )
          );
        }
        case "server": {
          const result = fetchServerOrders(model.filter.filters);
          return DataTableFilter.view(
            h,
            { fields: SERVER_FIELDS, state: model.filter, serverFacets: result.facets, toMsg },
            (parts) =>
              frame(
                parts.bar({ label: "Order filters" }),
                output(`${String(result.total)} of ${String(result.of)} orders`)
              )
          );
        }
        case "high": {
          const { rows, facets } = DataTableFilter.derive(PRODUCT_FIELDS, PRODUCTS, model.filter);
          return DataTableFilter.view(
            h,
            { fields: PRODUCT_FIELDS, state: model.filter, facets, toMsg, valuesFooter: footer("product") },
            (parts) =>
              frame(
                parts.bar({ label: "Order filters" }),
                output(`${String(rows.length)} of ${String(PRODUCTS.length)} orders`)
              )
          );
        }
        case "toggle": {
          const { rows, facets } = DataTableFilter.derive(TOGGLE_FIELDS, TICKETS, model.filter);
          return DataTableFilter.view(
            h,
            { fields: TOGGLE_FIELDS, state: model.filter, facets, toMsg },
            (parts) =>
              frame(
                parts.bar({ label: "Order filters" }),
                output(`${String(rows.length)} of ${String(TICKETS.length)} orders`)
              )
          );
        }
        case "composed":
        case "footer":
        case "calendar": {
          const { rows, facets } = DataTableFilter.derive(TICKET_FIELDS, TICKETS, model.filter);
          const count = output(`${String(rows.length)} of ${String(TICKETS.length)} orders`);
          if (demo === "composed") {
            return DataTableFilter.view(
              h,
              { fields: TICKET_FIELDS, state: model.filter, facets, toMsg },
              (parts) =>
                frame(
                  // The bar written out, with a chip template that leaves out the Operator.
                  parts.bar({
                    label: "Order filters",
                    children: (bar) => [
                      bar.trigger(),
                      bar.chips({ chip: (chip) => [chip.subject(), chip.value(), chip.remove()] }),
                      bar.clear(),
                    ],
                  }),
                  count
                )
            );
          }
          if (demo === "footer") {
            return DataTableFilter.view(
              h,
              { fields: TICKET_FIELDS, state: model.filter, facets, toMsg, valuesFooter: footer("status") },
              (parts) => frame(parts.bar({ label: "Order filters" }), count)
            );
          }
          return DataTableFilter.view(
            h,
            {
              fields: TICKET_FIELDS,
              state: model.filter,
              facets,
              toMsg,
              // App code: a calendar in the date editor's slot. The editor's values are ISO dates.
              dateEditor: (hh, editor) => {
                const [start, end] = editor.values;
                // The month of the value, else today's, as React Fuse's calendar opens.
                const month = model.month ?? utcDay(`${(start ?? new Date().toISOString()).slice(0, 7)}-01`);
                const onMonth = ({ month: next }: { readonly month: DateTime.Utc }) =>
                  FilterMessage.RequestedMonth({ month: next });
                return editor.target === "range"
                  ? RangeCalendar(hh, {
                      props: {
                        month,
                        locale: editor.locale,
                        value:
                          start !== undefined && end !== undefined
                            ? { start: utcDay(start), end: utcDay(end) }
                            : null,
                      },
                      onEmit: {
                        Picked: ({ start: from, end: to }) =>
                          editor.change([DateTime.formatIsoDateUtc(from), DateTime.formatIsoDateUtc(to)]),
                        RequestedMonth: onMonth,
                      },
                      view: (parts) => drawCalendar(hh, parts).attr("aria-label", editor.field.label),
                    })
                  : Calendar(hh, {
                      props: {
                        month,
                        locale: editor.locale,
                        value: start === undefined ? null : utcDay(start),
                      },
                      onEmit: {
                        Picked: ({ date }) => editor.change([DateTime.formatIsoDateUtc(date)]),
                        RequestedMonth: onMonth,
                      },
                      view: (parts) => drawCalendar(hh, parts).attr("aria-label", editor.field.label),
                    });
              },
            },
            (parts) => frame(parts.bar({ label: "Order filters" }), count)
          );
        }
      }
    },
  });

  /**
   * Mounts a demo.
   *
   * @param demo - The demo.
   * @param parent - Where the container goes, the body when left out.
   * @returns The container and `stop`.
   */
  const mountFilterDemo = (demo: Demo, parent?: Element) =>
    mountEffect(
      (container, key) => BrowserHost.mount(DataTableFilterDemo, { demo }, container, { key }),
      parent
    );

  return { mountFilterDemo };
};
