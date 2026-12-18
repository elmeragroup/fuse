// React Fuse's browser suites' orders and their page helpers: six handwritten rows and a field per
// kind, as `packages/fuse/test/data-table-filter-fixture.tsx` writes them, and the queries, presses
// and taps the suites share.
import * as Schema from "effect/Schema";
import * as BrowserHost from "effect/ui/html/BrowserHost";
import * as Html from "effect/ui/html/Html";
import * as UiSchema from "effect/ui/UiSchema";
import { expect } from "vitest";
import { page, userEvent } from "vitest/browser";

import { nextFrames, pollFrames } from "../../fuse/test/animation-frames";
import { pointHeld } from "../../fuse/test/clock-neutral-input.ts";
import { finishMotion } from "../../fuse/test/document-motion.ts";
import { whilePointerPressed } from "../../fuse/test/pointer-press.ts";
import { roleNamed } from "../../fuse/test/role-named.ts";
import { withTouchscreen } from "../../fuse/test/touch-input.ts";
import type { Finger } from "../../fuse/test/touch-input.ts";
import * as DataTableFilter from "../src/data-table-filter";
import { Circle, User } from "../src/icons";
import { mountEffect } from "./mount-core.ts";

type OrderStatus = "draft" | "pending" | "paid" | "overdue" | "canceled";

/** One row of React Fuse's browser suites. */
export type SuiteOrder = {
  readonly id: string;
  readonly customer: string;
  readonly status: OrderStatus;
  readonly tags: ReadonlyArray<"priority" | "export" | "manual">;
  readonly amount: number;
  readonly created: Date;
  /** Missing on order 5, which is then neither rush nor standard. */
  readonly rush: boolean | null;
};

/** Noon UTC, so the calendar day is the same in every zone the suites use. */
const noon = (iso: string): Date => new Date(`${iso}T12:00:00Z`);

/** The six rows. */
export const SUITE_ORDERS: ReadonlyArray<SuiteOrder> = [
  {
    id: "1",
    customer: "Aurora Bakeri",
    status: "paid",
    tags: ["priority"],
    amount: 120,
    created: noon("2026-10-02"),
    rush: true,
  },
  {
    id: "2",
    customer: "Fjellstue AS",
    status: "pending",
    tags: ["export"],
    amount: 480,
    created: noon("2026-10-05"),
    rush: false,
  },
  {
    id: "3",
    customer: "Havbris Sjømat",
    status: "paid",
    tags: ["priority", "export"],
    amount: 950,
    created: noon("2026-10-12"),
    rush: true,
  },
  {
    id: "4",
    customer: "Nordlys Kafé",
    status: "overdue",
    tags: [],
    amount: 60,
    created: noon("2026-09-28"),
    rush: false,
  },
  {
    id: "5",
    customer: "Café Nord",
    status: "draft",
    tags: ["manual"],
    amount: 300,
    created: noon("2026-10-19"),
    rush: null,
  },
  {
    id: "6",
    customer: "Bryggen Bokhandel",
    status: "pending",
    tags: ["priority"],
    amount: 780,
    created: noon("2026-10-20"),
    rush: true,
  },
];

const SUITE_BASE = {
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
  created: { kind: "date", label: "Created", timeZone: "UTC" },
} as const;

/** The suites' field sets: the five kinds, and the same with Rush as a Yes and No list or a toggle. */
export const SUITE_FIELDS = {
  base: DataTableFilter.fields<SuiteOrder>()(SUITE_BASE),
  rush: DataTableFilter.fields<SuiteOrder>()({ ...SUITE_BASE, rush: { kind: "boolean", label: "Rush" } }),
  rushToggle: DataTableFilter.fields<SuiteOrder>()({
    ...SUITE_BASE,
    rush: { kind: "boolean", label: "Rush only", toggle: true },
  }),
  /** Status single-select, and Rush as a Yes and No list. */
  single: DataTableFilter.fields<SuiteOrder>()({
    ...SUITE_BASE,
    status: { ...SUITE_BASE.status, operators: ["is", "isNot"] },
    rush: { kind: "boolean", label: "Rush" },
  }),
  /** Status ordered by its counts. */
  byCount: DataTableFilter.fields<SuiteOrder>()({
    ...SUITE_BASE,
    status: { ...SUITE_BASE.status, order: "count" },
  }),
  /**
   * Status renamed, with two values: org-unit names too long for one line of the menu's fixed
   * width, which differ only at their end.
   */
  longLabels: DataTableFilter.fields<SuiteOrder>()({
    ...SUITE_BASE,
    status: {
      ...SUITE_BASE.status,
      label: "Customer segment (enterprise onboarding cohort) 5",
      icon: User,
      options: [
        {
          value: "paid",
          label: "Vestland fylkeskommune – samferdselsavdelingen, kostnadssted 4010",
          icon: Circle,
        },
        { value: "pending", label: "Vestland fylkeskommune – samferdselsavdelingen, kostnadssted 4020" },
      ],
    },
  }),
  /** Field ids that hold a colon, beside one that is the first one's prefix. */
  colons: DataTableFilter.fields<SuiteOrder>()({
    order: {
      kind: "option",
      label: "Order",
      accessor: (row) => row.id,
      options: [{ value: "1", label: "First" }],
    },
    "order:status": { ...SUITE_BASE.status, label: "Order status", accessor: (row) => row.status },
    "meta:customer": { kind: "text", label: "Meta customer", accessor: (row) => row.customer },
  }),
};

/**
 * The base fields with Status's options in reverse and Canceled spelled "Cancelled", as an app that
 * sends its options again in another order.
 */
const REVERSED_STATUS = DataTableFilter.fields<SuiteOrder>()({
  ...SUITE_BASE,
  status: {
    ...SUITE_BASE.status,
    options: [...SUITE_BASE.status.options]
      .reverse()
      .map((option) => (option.value === "canceled" ? { ...option, label: "Cancelled" } : option)),
  },
});

/** A suite's field set. */
export const SuiteFields = Schema.Literals([
  "base",
  "rush",
  "rushToggle",
  "single",
  "colons",
  "byCount",
  "longLabels",
]);

/** The fields the app passes: its field set, or the base set with Status reversed once code sends it. */
const suiteFields = (fields: typeof SuiteFields.Type, reversed: boolean) =>
  reversed ? REVERSED_STATUS : SUITE_FIELDS[fields];

const SuiteProps = Schema.Struct({
  fields: SuiteFields,
  /** The first filters, as JSON. */
  initial: Schema.String,
  /** Whether each value list shows the values footer. */
  footer: Schema.Boolean,
  /** Whether the server sends Status's counts, `SERVER_STATUS_COUNTS`, which win over the client's. */
  serverFacets: Schema.Boolean,
  /** Whether the view gets the client's facets, which a server-filtered table leaves out. */
  clientFacets: Schema.Boolean,
  /** Whether the bar is disabled as it mounts. `disableFromCode` disables it later. */
  disabled: Schema.Boolean,
  /**
   * The chip template: every segment, React Fuse's composed Subject and Remove, every segment but
   * the Operator, which the template builds and leaves out, with Remove in its own element, or every
   * segment with Remove in another component's slot.
   */
  chips: Schema.Literals(["full", "subjectRemove", "noOperator", "slottedRemove"]),
  /**
   * Whether the date editor's body is the app's own, an editable "Custom range" text box, beside the
   * presets, and a "Clear range" button after it. The text box's own handler cancels Tab, which the
   * "Held Tabs" status counts.
   */
  customDate: Schema.Boolean,
  /** Whether the filter stands in a form, whose submits the "Submits" status counts. */
  form: Schema.Boolean,
  /** Whether the filter stands in a group named "Order filters". */
  grouped: Schema.Boolean,
});

/** An ordinary component that draws what its parent passes for `body` inside a `<span>` of its own. */
const SlotFrame = Html.component({
  name: "DataTableFilterSlotFrame",
  model: Schema.Struct({}),
  message: Schema.Never,
  slots: ["body"],
}).make({
  init: () => ({}),
  update: ($) => $.model,
  view: (h) => h.span.attr("data-testid", "slot-frame").class("contents").children(h.slots.body),
});

const SuiteMessage = UiSchema.TaggedEnum({
  Filter: { intent: DataTableFilter.Intent },
  DisabledBar: {},
  DroppedPaid: {},
  Submitted: {},
  HeldTab: {},
  Restored: { customer: Schema.String },
  ReversedStatus: {},
  SwitchedLocale: {},
});

/** A Customer filter the app restores from code, as from a URL. */
const customerFilter = <const Text extends string>(text: Text) =>
  [{ id: "customer", value: { kind: "text", operator: "contains", values: [text] } }] as const;

/** The Customer filter the app restores from code, as from a URL. */
export const CUSTOMER_BOLT = customerFilter("bolt");

/** The counts a server sends for Status, which differ from the six rows' own. */
export const SERVER_STATUS_COUNTS = { paid: 9, pending: 4 };

/** The first filters, from the JSON the harness takes as a prop. */
const decodeFilters = (json: string) =>
  Schema.decodeUnknownSync(Schema.Array(DataTableFilter.FilterEntry))(JSON.parse(json));

/**
 * React Fuse's suites' `Orders`: the filter over the six rows, the visible order ids and the raw
 * filters in status lines, and a button after the bar.
 */
const SuiteOrders = Html.component({
  name: "DataTableFilterSuiteOrders",
  props: SuiteProps,
  model: Schema.Struct({
    filter: DataTableFilter.State,
    disabled: Schema.Boolean,
    dropPaid: Schema.Boolean,
    submits: Schema.Int,
    heldTabs: Schema.Int,
    reversed: Schema.Boolean,
    locale: Schema.Literals(["en-US", "nb-NO"]),
  }),
  message: SuiteMessage,
}).make({
  init: ({ props }) => ({
    filter: DataTableFilter.makeState(SUITE_FIELDS[props.fields], decodeFilters(props.initial)),
    disabled: props.disabled,
    dropPaid: false,
    submits: 0,
    heldTabs: 0,
    reversed: false,
    locale: "en-US" as const,
  }),
  update: {
    Filter: ($, { intent }) =>
      $.evolve({
        filter: DataTableFilter.update(suiteFields($.props.fields, $.model.reversed), $.model.filter, intent)
          .state,
      }),
    DisabledBar: ($) => $.evolve({ disabled: true }),
    DroppedPaid: ($) => $.evolve({ dropPaid: true }),
    Submitted: ($) => $.evolve({ submits: $.model.submits + 1 }),
    HeldTab: ($) => $.evolve({ heldTabs: $.model.heldTabs + 1 }),
    // The filters change outside `update`, and the open overlay stays.
    Restored: ($, { customer }) =>
      $.evolve({
        filter: {
          ...$.model.filter,
          filters: decodeFilters(
            JSON.stringify(customer === "status" ? STATUS_THREE : customerFilter(customer))
          ),
        },
      }),
    ReversedStatus: ($) => $.evolve({ reversed: true }),
    SwitchedLocale: ($) => $.evolve({ locale: "nb-NO" as const }),
  },
  view: (h, model) => {
    const map = suiteFields(h.props.fields, model.reversed);
    const orders = model.dropPaid ? SUITE_ORDERS.filter((order) => order.status !== "paid") : SUITE_ORDERS;
    const { rows, facets } = DataTableFilter.derive(map, orders, model.filter);
    // A form with a submit handler, whose submits the host cancels and the status line counts.
    const root = h.props.form ? h.form.on("submit", SuiteMessage.Submitted()) : h.div;
    const filter = DataTableFilter.view(
      h,
      {
        fields: map,
        state: model.filter,
        facets: h.props.clientFacets ? facets : undefined,
        locale: model.locale,
        toMsg: (intent) => SuiteMessage.Filter({ intent }),
        valuesFooter: h.props.footer ? {} : undefined,
        serverFacets: h.props.serverFacets ? { status: { counts: SERVER_STATUS_COUNTS } } : undefined,
        dateEditor: h.props.customDate
          ? (hh) =>
              hh.div.class("contents").children(
                hh.span
                  .attrs({ contenteditable: "true", role: "textbox", "aria-label": "Custom range" })
                  .on(
                    "keydown",
                    ({ key, shift }) => (key === "Tab" && !shift ? SuiteMessage.HeldTab() : undefined),
                    { preventDefault: true }
                  )
                  .children("Custom range"),
                hh.button.attr("type", "button").children("Clear range")
              )
          : undefined,
      },
      (parts) =>
        parts.bar({
          disabled: model.disabled,
          children:
            h.props.chips === "full"
              ? undefined
              : (bar) => [
                  bar.trigger(),
                  bar.chips({
                    chip: (chip) => {
                      if (h.props.chips === "subjectRemove") return [chip.subject(), chip.remove()];
                      if (h.props.chips === "slottedRemove") {
                        return [
                          chip.subject(),
                          chip.operator(),
                          chip.value(),
                          SlotFrame(h, { key: chip.chip.id, slots: { body: chip.remove() } }),
                        ];
                      }
                      // The template builds the Operator and leaves it out, and draws Remove in its
                      // own element.
                      const operator = chip.operator();
                      return [
                        chip.subject(),
                        chip.value(),
                        h.span.class("contents").children(chip.remove()),
                        h.props.chips === "full" ? operator : null,
                      ];
                    },
                  }),
                  bar.clear(),
                ],
        })
    );
    return root.children(
      h.props.grouped
        ? h.div.attrs({ role: "group", "aria-label": "Order filters" }).children(filter)
        : filter,
      h.output.attr("aria-label", "Visible orders").children(rows.map((row) => row.id).join(" ")),
      h.output
        .attr("aria-label", "Column filters")
        .attr("style", "position:absolute;width:1px;height:1px;overflow:hidden;clip-path:inset(50%)")
        .children(JSON.stringify(model.filter.filters)),
      h.output.attr("aria-label", "Submits").children(String(model.submits)),
      h.output.attr("aria-label", "Held Tabs").children(String(model.heldTabs)),
      h.button.attr("type", "button").children("After the bar"),
      // The app opens a field's editor from code, as React Fuse's `actions.edit` does. `editFromCode`
      // sends a `change` event here, which no overlay reads as a press outside it, as a click is.
      ...(["amount", "status"] as const).map((fieldId) =>
        h.input
          .attr("type", "hidden")
          .attr("data-code-edit", fieldId)
          .on("change", SuiteMessage.Filter({ intent: DataTableFilter.Intent.EditRequested({ fieldId }) }))
      ),
      h.input.attr("type", "hidden").attr("data-code-disable", "").on("change", SuiteMessage.DisabledBar()),
      // The app restores another Customer filter, or Status's alone, from code, as from a URL, while
      // an editor is open.
      ...(["bolt", "nord", "status"] as const).map((customer) =>
        h.input
          .attr("type", "hidden")
          .attr("data-code-restore", customer)
          .on("change", SuiteMessage.Restored({ customer }))
      ),
      // The app switches the filter's locale to nb-NO, as a language picker does.
      h.input.attr("type", "hidden").attr("data-code-locale", "").on("change", SuiteMessage.SwitchedLocale()),
      // The app sends Status's options again in reverse, as live config does.
      h.input
        .attr("type", "hidden")
        .attr("data-code-reverse", "")
        .on("change", SuiteMessage.ReversedStatus()),
      // The app's rows change while a list is open, as live data does.
      h.input.attr("type", "hidden").attr("data-code-drop-paid", "").on("change", SuiteMessage.DroppedPaid())
    );
  },
});

/**
 * Mounts the suites' orders.
 *
 * @param options - The field set, the first filters, whether the lists show the footer, and where
 *   the harness goes.
 * @returns The container and `stop`.
 */
export const mountSuiteOrders = (
  options: {
    readonly fields?: typeof SuiteFields.Type;
    readonly initial?: ReadonlyArray<unknown>;
    readonly footer?: boolean;
    readonly serverFacets?: boolean;
    readonly clientFacets?: boolean;
    readonly disabled?: boolean;
    readonly chips?: "full" | "subjectRemove" | "noOperator" | "slottedRemove";
    readonly customDate?: boolean;
    readonly form?: boolean;
    readonly grouped?: boolean;
    /** Where the harness goes, the page's body when left out. */
    readonly parent?: ParentNode;
  } = {}
) =>
  mountEffect(
    (container, key) =>
      BrowserHost.mount(
        SuiteOrders,
        {
          fields: options.fields ?? "base",
          initial: JSON.stringify(options.initial ?? []),
          footer: options.footer ?? false,
          serverFacets: options.serverFacets ?? false,
          clientFacets: options.clientFacets ?? true,
          disabled: options.disabled ?? false,
          chips: options.chips ?? "full",
          customDate: options.customDate ?? false,
          form: options.form ?? false,
          grouped: options.grouped ?? false,
        },
        container,
        { key }
      ),
    options.parent
  );

// The suites' filters, as React Fuse's fixture names them.

export const STATUS_THREE = [
  { id: "status", value: { kind: "option", operator: "isAnyOf", values: ["paid", "pending", "overdue"] } },
] as const;
export const CUSTOMER_NORD = [
  { id: "customer", value: { kind: "text", operator: "contains", values: ["nord"] } },
] as const;
export const STATUS_PAID = [
  { id: "status", value: { kind: "option", operator: "is", values: ["paid"] } },
] as const;
export const STATUS_DRAFT = [
  { id: "status", value: { kind: "option", operator: "is", values: ["draft"] } },
] as const;
export const AMOUNT_OVER_500 = [
  { id: "amount", value: { kind: "number", operator: "isGreaterThan", values: [500] } },
] as const;
/** Customer, then Amount, the chips the strip presses use. */
export const PEEKING_FILTERS = [...CUSTOMER_NORD, ...AMOUNT_OVER_500] as const;

// The suites' page queries.

/** `element` as an `HTMLElement`, or a thrown error naming `what`. */
export const htmlElement = (element: Element | null, what: string): HTMLElement => {
  if (!(element instanceof HTMLElement)) throw new Error(`expected ${what}`);
  return element;
};

export const active = () => document.activeElement;

/** Whether the element with this role and exact name has focus. */
export const focusIs = (role: Parameters<typeof page.getByRole>[0], name: string): boolean => {
  const element = page.getByRole(role, { name, exact: true }).query();
  return element !== null && element === document.activeElement;
};

export const visibleOrders = () => page.getByRole("status", { name: "Visible orders" }).element().textContent;

// oxlint-disable-next-line anti-slop/no-unknown-returns -- the raw filters, which the tests compare with handwritten lists
export const columnFilters = (): unknown =>
  JSON.parse(page.getByRole("status", { name: "Column filters" }).element().textContent);

export const menuOpen = () => page.getByRole("dialog", { name: "Add filter" }).query() !== null;

export const popoverOpen = (name: string) => page.getByRole("dialog", { name }).query() !== null;

/** Opens `fieldId`'s editor from code, without a press or a focus change. */
export const editFromCode = (fieldId: "amount" | "status") => {
  htmlElement(
    document.querySelector(`[data-code-edit="${fieldId}"]`),
    `${fieldId}'s code edit`
  ).dispatchEvent(new Event("change", { bubbles: true }));
};

/** Disables the bar from code, without a press or a focus change. */
export const disableFromCode = () => {
  htmlElement(document.querySelector("[data-code-disable]"), "the code disable").dispatchEvent(
    new Event("change", { bubbles: true })
  );
};

/**
 * Restores the app's filters from code, without a press or a focus change: `CUSTOMER_BOLT`,
 * `CUSTOMER_NORD` with `"nord"`, or `STATUS_THREE` with `"status"`.
 */
export const restoreFromCode = (customer: "bolt" | "nord" | "status" = "bolt") => {
  htmlElement(
    document.querySelector(`[data-code-restore="${customer}"]`),
    `the code restore of ${customer}`
  ).dispatchEvent(new Event("change", { bubbles: true }));
};

/** Switches the filter's locale to nb-NO from code, without a press or a focus change. */
export const switchLocaleFromCode = () => {
  htmlElement(document.querySelector("[data-code-locale]"), "the code locale switch").dispatchEvent(
    new Event("change", { bubbles: true })
  );
};

/** Sends Status's options again in reverse from code, without a press or a focus change. */
export const reverseStatusFromCode = () => {
  htmlElement(document.querySelector("[data-code-reverse]"), "the code reverse").dispatchEvent(
    new Event("change", { bubbles: true })
  );
};

/** Drops the paid orders from the app's rows, without a press or a focus change. */
export const dropPaidFromCode = () => {
  htmlElement(document.querySelector("[data-code-drop-paid]"), "the code row change").dispatchEvent(
    new Event("change", { bubbles: true })
  );
};

/**
 * Waits until the overlay that just opened rests where it stays. It holds its starting style for a
 * few frames and then moves and grows into place, so a press before then lands where a control
 * was, beside it or on its parent. Call it once the overlay is in the page, since before that no
 * starting style is there to wait for, and with real animation frames, since it waits on them.
 */
export const settleOpen = async () => {
  await pollFrames(() => document.querySelector("[data-starting-style]") === null, true);
  await finishMotion();
};

/** Opens the add menu with a press, with focus in its search, and waits for it to rest. */
export const openMenu = async () => {
  await userEvent.click(roleNamed("button", "Filter"));
  await expect.poll(() => focusIs("searchbox", "Search fields")).toBe(true);
  await settleOpen();
};

/** A chip's Value: its one button that is neither its Operator nor its Remove. */
export const chipValue = (field: string): HTMLElement => {
  const [value] = page
    .getByRole("group", { name: `${field} filter` })
    .getByRole("button")
    .elements()
    .filter((button) => button.getAttribute("aria-label") !== `Remove ${field} filter`);
  return htmlElement(value ?? null, `${field}'s Value`);
};

/** The bar's chip strip. */
export const chipStrip = (): HTMLElement =>
  htmlElement(document.querySelector('[data-slot="data-table-filter-chips"]'), "the chip strip");

/** Whether `element` lies inside the strip's box. */
export const insideStrip = (strip: Element, element: Element): boolean => {
  const outer = strip.getBoundingClientRect();
  const inner = element.getBoundingClientRect();
  return inner.left >= outer.left - 0.5 && inner.right <= outer.right + 0.5;
};

/** The point 4px in from `element`'s left edge and halfway down, where it shows at the strip's end. */
export const shownStart = (element: Element): Finger => {
  const rect = element.getBoundingClientRect();
  return { x: rect.left + 4, y: rect.top + rect.height / 2 };
};

/**
 * Presses where `element` shows at the strip's end, past which it hides, without the scroll into
 * view `userEvent.click` makes first.
 *
 * @param element - The element to press.
 * @param read - Runs while the button is down, by default for one frame.
 */
export const pressShownStart = async (
  element: Element,
  read: () => Promise<number | void> = () => nextFrames(1)
): Promise<void> => {
  const at = shownStart(element);
  await pointHeld(at.x, at.y);
  await whilePointerPressed(read);
};

/** Taps one finger at `element`'s center, and lifts it three frames later. */
export const tapCenter = async (element: Element): Promise<void> => {
  const rect = element.getBoundingClientRect();
  await withTouchscreen(async (screen) => {
    await screen.place([{ x: rect.left + rect.width / 2, y: rect.top + rect.height / 2 }]);
    await nextFrames(3);
    await screen.lift();
  });
};

/** Taps one finger where `element` shows at the strip's end, and lifts it three frames later. */
export const tapShownStart = async (element: Element): Promise<void> => {
  const at = shownStart(element);
  await withTouchscreen(async (screen) => {
    await screen.place([at]);
    await nextFrames(3);
    await screen.lift();
  });
};

/**
 * Sizes the page so Amount's `peeking` segment, its Value by default, shows only its first 12px at
 * the strip's end, with Customer's chip, the first, still in view.
 *
 * @param peeking - Finds the segment to clip.
 * @returns The strip and the clipped segment.
 */
export const sizeAmountPeeking = async (peeking: () => HTMLElement = () => roleNamed("button", "500")) => {
  const strip = chipStrip();
  const segment = peeking();
  const stripInset = window.innerWidth - strip.getBoundingClientRect().right;
  await page.viewport(Math.round(segment.getBoundingClientRect().left + 12 + stripInset), 896);
  expect(strip.getBoundingClientRect().right).toBeLessThan(segment.getBoundingClientRect().right);
  return { strip, segment };
};
