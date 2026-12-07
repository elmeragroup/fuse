import * as DateTime from "effect/DateTime";
import type * as Html from "effect/ui/html/Html";
import type * as View from "effect/ui/View";

import { ActionBar } from "../src/action-bar";
import { AlertDialog } from "../src/alert-dialog";
import { Autocomplete } from "../src/autocomplete";
import { Breadcrumb } from "../src/breadcrumb";
import { Calendar } from "../src/calendar";
import { CheckboxItem } from "../src/checkbox";
import { Combobox } from "../src/combobox";
import { Command, CommandDialog } from "../src/command";
import { DateField } from "../src/date-field";
import { DatePicker } from "../src/date-picker";
import { DateRangePicker } from "../src/date-range-picker";
import { Dialog } from "../src/dialog";
import { Item } from "../src/item";
import { Loader } from "../src/loader";
import { Meter } from "../src/meter";
import { NumberField } from "../src/number-field";
import { Pagination } from "../src/pagination";
import { PhoneNumberField } from "../src/phone-number-field";
import { PopoverInfoButton } from "../src/popover-info-button";
import { RangeCalendar } from "../src/range-calendar";
import { SearchField } from "../src/search-field";
import { SelectionItem } from "../src/selection-item";
import { Sidebar } from "../src/sidebar";
import { SkeletonReveal } from "../src/skeleton";
import { Slider } from "../src/slider";
import { TimeField } from "../src/time-field";
import { TimelineList } from "../src/timeline-list";
import { Toast } from "../src/toast";
import { calendarView } from "./calendar-view";
import { datePickerView } from "./date-picker-view";
import { dateRangePickerView } from "./date-range-picker-view";

const day = (iso: string): DateTime.Utc => DateTime.makeUnsafe(`${iso}T00:00:00Z`);

const FRUITS = [
  { value: "apple", label: "Apple" },
  { value: "pear", label: "Pear" },
];

const OVERLAY = { RequestedOpen: () => undefined, RequestedClose: () => undefined, Settled: () => undefined };

/**
 * One unkeyed instance of every family that draws a reader in the consumer's own view, each in a
 * `<section>` named after it. Before each family had a reader of its own, two of them in one view
 * shared a child path, and Effect UI failed the whole view.
 *
 * @param h - The view helper.
 * @returns The families, side by side.
 */
export const localeReadersView = <Msg>(h: Html.H<Msg>) => {
  const family = <R>(name: string, content: View.Content<Msg, R>) =>
    h.section.attr("data-family", name).children(content);
  return [
    family(
      "ActionBar",
      ActionBar(h, {
        count: 2,
        items: [{ value: "clear" }],
        view: (bar) =>
          bar.root(h.div).children(bar.count(h.span), bar.clear({ value: "clear", onPress: undefined })),
      })
    ),
    family(
      "AlertDialog",
      // The kit draws its AlertDialog as its own Dialog component, so this one key is the kit's rule
      // for two dialogs in one view, not a reader's.
      AlertDialog(h, {
        key: "alert",
        props: { open: false },
        onEmit: OVERLAY,
        view: (alert) => h.div.children(alert.trigger(h.button).children("Cancel contract")),
      })
    ),
    family(
      "Autocomplete",
      Autocomplete(h, {
        props: { open: false, value: "", items: FRUITS },
        onEmit: { ...OVERLAY, Updated: () => undefined, Highlighted: () => undefined },
        view: (parts) =>
          h.div.children(parts.inputWithButtons(h.input.attr("aria-label", "Fruit"), { showClear: true })),
      })
    ),
    family(
      "Breadcrumb",
      Breadcrumb(h, {
        view: (crumb) =>
          crumb
            .root(h.nav)
            .children(
              crumb.list(h.ol).children(crumb.item(h.li).children(crumb.page(h.span).children("Orders")))
            ),
      })
    ),
    family(
      "Calendar",
      Calendar(h, {
        props: { value: null, month: day("2030-06-01"), today: day("2030-06-15") },
        onEmit: { Picked: () => undefined, RequestedMonth: () => undefined },
        view: (parts) => calendarView(h, parts),
      })
    ),
    family("CheckboxItem", CheckboxItem(h, { props: { checked: false }, children: "Terms" })),
    family(
      "Combobox",
      Combobox(h, {
        props: { open: false, value: null, inputValue: "", items: FRUITS },
        onEmit: {
          ...OVERLAY,
          Picked: () => undefined,
          RequestedInputValue: () => undefined,
          Highlighted: () => undefined,
        },
        view: (parts) => h.div.children(parts.input(h.input.attr("aria-label", "Fruit"))),
      })
    ),
    family(
      "Command",
      Command(h, {
        props: { value: "", items: FRUITS },
        onEmit: { Updated: () => undefined, Picked: () => undefined, Highlighted: () => undefined },
        view: (command) => h.div.children(command.searchInput(), command.list(h.div)),
      })
    ),
    family(
      "CommandDialog",
      CommandDialog(h, {
        props: { open: false },
        onEmit: OVERLAY,
        view: (dialog) => h.div.children(dialog.trigger(h.button).children("Open palette")),
      })
    ),
    family(
      "DateField",
      DateField(h, {
        label: "Moving date",
        props: { value: null },
        onEmit: { Committed: () => undefined },
        view: (parts) => parts.box(h.div).children(parts.input(h.input)),
      })
    ),
    family(
      "DatePicker",
      DatePicker(h, {
        label: "Moving date",
        props: { value: null, open: false, month: day("2030-06-01"), today: day("2030-06-15") },
        onEmit: {
          Picked: () => undefined,
          RequestedOpen: () => undefined,
          RequestedClose: () => undefined,
          RequestedMonth: () => undefined,
        },
        view: (parts) => datePickerView(h, parts),
      })
    ),
    family(
      "DateRangePicker",
      DateRangePicker(h, {
        label: "Nights",
        props: { value: null, open: false, month: day("2030-06-01"), today: day("2030-06-15") },
        onEmit: {
          Picked: () => undefined,
          Cleared: () => undefined,
          RequestedOpen: () => undefined,
          RequestedClose: () => undefined,
          RequestedMonth: () => undefined,
        },
        view: (parts) => dateRangePickerView(h, parts),
      })
    ),
    family(
      "Dialog",
      Dialog(h, {
        props: { open: false },
        onEmit: OVERLAY,
        view: (dialog) => h.div.children(dialog.trigger(h.button).children("Open dialog")),
      })
    ),
    family(
      "Item",
      h.div.children(Item.Root(h, { children: Item.Title(h.div).children("Row") }), Item.Separator(h))
    ),
    family("Loader", Loader(h)),
    family(
      "Meter",
      Meter(h, {
        props: { value: 40 },
        view: (parts) =>
          parts
            .root(h.div)
            .children(
              parts.label(h.span).children("Storage"),
              parts.track(h.div).children(parts.indicator(h.div))
            ),
      })
    ),
    family(
      "NumberField",
      NumberField(h, {
        props: { value: 1 },
        onEmit: { Updated: () => undefined, Committed: () => undefined },
        label: "Quantity",
        view: (parts) => parts.root(h.div).children(parts.group(h.div).children(parts.input(h.input))),
      })
    ),
    family(
      "Pagination",
      Pagination(h, {
        props: { page: 1 },
        onPageChange: () => undefined,
        view: (pagination) =>
          pagination
            .root(h.nav)
            .children(
              pagination
                .content(h.ul)
                .children(
                  pagination.item(h.li).children(pagination.previous({ element: h.a.attr("href", "#p") }))
                )
            ),
      })
    ),
    family(
      "PhoneNumberField",
      PhoneNumberField(h, {
        props: { value: "", open: false },
        onEmit: {
          Updated: () => undefined,
          UpdatedCountry: () => undefined,
          RequestedOpen: () => undefined,
          RequestedClose: () => undefined,
        },
        input: h.input.attr("aria-label", "Phone"),
      })
    ),
    family(
      "PopoverInfoButton",
      PopoverInfoButton(h, {
        props: { open: false },
        onEmit: OVERLAY,
        view: (parts) => parts.description(h.p).children("Grid rent is the price of the wires."),
      })
    ),
    family(
      "RangeCalendar",
      RangeCalendar(h, {
        props: { value: null, month: day("2030-06-01"), today: day("2030-06-15") },
        onEmit: { Picked: () => undefined, RequestedMonth: () => undefined },
        view: (parts) => calendarView(h, parts),
      })
    ),
    family(
      "SearchField",
      SearchField(h, { props: { value: "" }, onUpdate: () => undefined, label: "Search" })
    ),
    family(
      "SelectionItem",
      SelectionItem.Shell(h, {
        slot: "selection-item",
        control: h.input.attr("type", "radio"),
        children: "Plan",
      })
    ),
    family(
      "Sidebar",
      Sidebar(h, {
        props: { open: true, openMobile: false },
        onEmit: { Toggled: () => undefined, ToggledMobile: () => undefined },
        view: (sidebar) => sidebar.provider(h.div).children(sidebar.trigger()),
      })
    ),
    family(
      "SkeletonReveal",
      SkeletonReveal(h, { props: { loading: false, reveal: "together" }, content: h.p.children("Loaded") })
    ),
    family(
      "Slider",
      Slider(h, {
        props: { value: [40] },
        label: "Volume",
        onEmit: { Moved: () => undefined, Committed: () => undefined },
        view: (parts) => parts.root(h.div).children(parts.value(h.output)),
      })
    ),
    family(
      "TimeField",
      TimeField(h, {
        props: { value: null },
        onEmit: { Committed: () => undefined },
        view: (timeField) => timeField.input(h.input.attr("aria-label", "Start")),
      })
    ),
    family(
      "TimelineList",
      TimelineList(h, {
        view: (list) =>
          list
            .root(h.ol.attr("aria-label", "Order"))
            .children(
              list
                .item(h.li, { status: "complete" })
                .children(
                  list.indicator(h.div),
                  list.content(h.div).children(list.title(h.h3).children("Ordered"))
                )
            ),
      })
    ),
    family(
      "Toast",
      Toast(h, {
        props: { timeout: 0 },
        onEmit: { Dismissed: () => undefined },
        view: () => h.div.children("Notices"),
      })
    ),
  ];
};
