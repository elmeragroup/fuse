import * as DateTime from "effect/DateTime";
import * as Schema from "effect/Schema";
import * as BrowserHost from "effect/ui/html/BrowserHost";
import * as Html from "effect/ui/html/Html";
import { TimeOfDay } from "effect/ui/kit";
import * as UiSchema from "effect/ui/UiSchema";
import { afterEach, describe, expect, it } from "vitest";
import { page, userEvent } from "vitest/browser";

import { remToPx } from "@elmeragroup/fuse-core/theme/css-values";
import { DENSITIES } from "@elmeragroup/fuse-core/theme/density";
import { DENSITY_METRICS } from "@elmeragroup/fuse-core/theme/tokens/density-metrics";

import { assertNoAxeViolations } from "../../fuse/test/axe.ts";
import { expectTargetBoxes } from "../../fuse/test/target-size.ts";
import "../dist/styles.css";
import "../dist/themes.css";
import { DateRangePicker } from "../src/date-range-picker";
import { FieldSet } from "../src/field";
import { dateRangePickerView } from "./date-range-picker-view";
import { mountEffect } from "./mount";

// React Fuse's DateRangePicker suite is the oracle for the names, the half-filled range, an end
// before its start, the merged error, the required message, the calendar in the popup, presets,
// forms, Field wiring, the disabled picker and the narrow box. Its segment cases (typing across
// the ends, the press layout under a blur-time error), its Temporal kinds, zones and held times,
// its cancelable details, its native form reset and its `onBlur` boundary have no counterpart:
// each end is the kit's one text input over a civil day, the model owns the range and the open
// state, and a typed end shows its message on commit. The module's decided differences record
// each. Today is June 15, 2030, outside every month a case shows, as in Fuse's Calendar suite.

const FixtureProps = Schema.Struct({
  start: Schema.NullOr(Schema.String),
  end: Schema.NullOr(Schema.String),
  min: Schema.NullOr(Schema.String),
  label: Schema.NullOr(Schema.String),
  months: Schema.Finite,
  required: Schema.Boolean,
  readOnly: Schema.Boolean,
  setDisabled: Schema.Boolean,
  invalid: Schema.Boolean,
  errorMessage: Schema.NullOr(Schema.String),
  presets: Schema.Boolean,
  withTime: Schema.Boolean,
  saveButton: Schema.Boolean,
  requiredMessage: Schema.NullOr(Schema.String),
  width: Schema.NullOr(Schema.Finite),
  disableOnPick: Schema.Boolean,
  requiredLink: Schema.Boolean,
  minOnF2: Schema.NullOr(Schema.String),
  largeText: Schema.Boolean,
});

type FixtureOptions = typeof FixtureProps.Type;

const DEFAULTS: FixtureOptions = {
  start: "2026-10-05",
  end: "2026-10-09",
  min: null,
  label: "Stay",
  months: 1,
  required: false,
  readOnly: false,
  setDisabled: false,
  invalid: false,
  errorMessage: null,
  presets: false,
  withTime: false,
  saveButton: false,
  requiredMessage: null,
  width: null,
  disableOnPick: false,
  requiredLink: false,
  minOnF2: null,
  largeText: false,
};

const Message = UiSchema.TaggedEnum({
  Picked: { start: Schema.DateTimeUtc, end: Schema.DateTimeUtc },
  Cleared: {},
  RequestedOpen: { reason: Schema.String },
  RequestedClose: { reason: Schema.String },
  RequestedMonth: { month: Schema.DateTimeUtc },
  CommittedTime: { time: Schema.NullOr(TimeOfDay) },
  Submitted: { fields: Schema.String },
  PressedF2: {},
});

const day = (iso: string): DateTime.Utc => DateTime.makeUnsafe(`${iso}T00:00:00Z`);
const iso = (date: DateTime.Utc) => DateTime.formatIsoDateUtc(date);

const PRESETS = [
  ["This week", "2026-10-05", "2026-10-11"],
  ["Autumn break", "2026-10-19", "2026-10-23"],
] as const;

/** A Fuse DateRangePicker in a form, its range, month and open state in the model, and its events printed. */
const Fixture = Html.component({
  name: "DateRangePickerFixture",
  props: FixtureProps,
  model: Schema.Struct({
    range: Schema.NullOr(Schema.Struct({ start: Schema.DateTimeUtc, end: Schema.DateTimeUtc })),
    month: Schema.DateTimeUtc,
    open: Schema.Boolean,
    /** Whether a `Picked` disabled the fieldset, with `disableOnPick`. */
    fenced: Schema.Boolean,
    /** The bound F2 set, with `minOnF2`. */
    lateMin: Schema.NullOr(Schema.String),
    events: Schema.Array(Schema.String),
  }),
  message: Message,
}).make({
  init: ({ props }) => ({
    range:
      props.start === null || props.end === null ? null : { start: day(props.start), end: day(props.end) },
    month: day(`${(props.start ?? "2026-10-01").slice(0, 7)}-01`),
    open: false,
    fenced: false,
    lateMin: null,
    events: [],
  }),
  update: {
    Picked: ($, { start, end }) =>
      $.evolve({
        range: { start, end },
        fenced: $.model.fenced || $.props.disableOnPick,
        events: (events) => [...events, `picked ${iso(start)}..${iso(end)}`],
      }),
    Cleared: ($) => $.evolve({ range: null, events: (events) => [...events, "cleared"] }),
    RequestedOpen: ($, { reason }) =>
      $.evolve({ open: true, events: (events) => [...events, `open ${reason}`] }),
    RequestedClose: ($, { reason }) =>
      $.evolve({ open: false, events: (events) => [...events, `close ${reason}`] }),
    RequestedMonth: ($, { month }) => $.evolve({ month }),
    CommittedTime: ($, { time }) => $.evolve({ events: (events) => [...events, `time ${time ?? "null"}`] }),
    Submitted: ($, { fields }) => $.evolve({ events: (events) => [...events, `submit ${fields}`] }),
    PressedF2: ($) => $.evolve({ lateMin: $.props.minOnF2 }),
  },
  view: (h, model) => {
    const p = h.props;
    const time = (value: string) =>
      p.withTime
        ? {
            props: { value: TimeOfDay.make(value) },
            onEmit: {
              Committed: ({ time: next }: { readonly time: TimeOfDay | null }) =>
                Message.CommittedTime({ time: next }),
            },
          }
        : undefined;
    const picker = DateRangePicker(h, {
      label: p.label ?? undefined,
      description: "Nights at the cabin",
      errorMessage: p.errorMessage ?? undefined,
      requiredMessage: p.requiredLink
        ? ["Pick your nights. ", h.a.attr("href", "#nights").children("Read more")]
        : (p.requiredMessage ?? undefined),
      invalid: p.invalid,
      props: {
        value: model.range,
        open: model.open,
        month: model.month,
        months: p.months,
        today: day("2030-06-15"),
        min: (model.lateMin ?? p.min) === null ? undefined : day(model.lateMin ?? p.min ?? ""),
        startName: "from",
        endName: "to",
        required: p.required,
        readOnly: p.readOnly,
      },
      startTime: time("14:00"),
      endTime: time("11:00"),
      onEmit: {
        Picked: ({ start, end }) => Message.Picked({ start, end }),
        Cleared: () => Message.Cleared(),
        RequestedOpen: ({ reason }) => Message.RequestedOpen({ reason }),
        RequestedClose: ({ reason }) => Message.RequestedClose({ reason }),
        RequestedMonth: ({ month }) => Message.RequestedMonth({ month }),
      },
      view: (parts) =>
        dateRangePickerView(
          h,
          parts,
          p.presets
            ? parts.presets(h.div).children(
                ...PRESETS.map(([text, start, end]) => {
                  const range = { start: day(start), end: day(end) };
                  return parts
                    .preset({ element: h.label, range })
                    .key(text)
                    .children(parts.presetInput({ element: h.input, range }), text);
                })
              )
            : null
        ),
    });
    const body = h.form
      .attr("aria-label", "Booking")
      // F2 changes the bound without moving focus, as a consumer's update would.
      .on("keydown", ({ key }) => (key === "F2" ? Message.PressedF2() : undefined))
      .on(
        "submit",
        ({ fields }) =>
          p.saveButton ? Message.Submitted({ fields: new URLSearchParams(fields).toString() }) : undefined,
        { preventDefault: true }
      )
      .children(
        FieldSet(h, {
          props: { disabled: p.setDisabled || model.fenced ? true : undefined },
          view: (set) =>
            set
              .root(h.fieldset)
              .children(
                set.legend(h.div).children("Plans"),
                p.width === null
                  ? picker
                  : h.div
                      .attr(
                        "style",
                        `width: ${String(p.width)}px${p.largeText ? "; --control-text: 32px" : ""}`
                      )
                      .children(picker)
              ),
        }),
        h.button.attr("type", "button").children("After"),
        // A submit button lets Enter in the form submit it, which a preset's Enter must not.
        p.saveButton ? h.button.attr("type", "submit").children("Save") : null,
        h.output.attr("aria-label", "Events").children(model.events.join(","))
      );
    return body;
  },
});

const mount = (options: Partial<FixtureOptions> = {}) =>
  mountEffect((container, key) =>
    BrowserHost.mount(Fixture, { ...DEFAULTS, ...options }, container, { key })
  );

const startInput = (label = "Stay") =>
  page.getByRole("textbox", { name: `Start Date, ${label}`, exact: true });
const endInput = (label = "Stay") => page.getByRole("textbox", { name: `End Date, ${label}`, exact: true });
const group = () => page.getByRole("group", { name: "Stay", exact: true });
const trigger = () => page.getByRole("button", { name: "Calendar Stay" });
const dialog = () => page.getByRole("dialog", { name: "Calendar Stay" });
const events = () => page.getByRole("status", { name: "Events" });
const after = () => page.getByRole("button", { name: "After" });
const dayButton = (name: string) => page.getByRole("button", { name, exact: true });
const presetGroup = () => page.getByRole("radiogroup", { name: "Date presets" });
const REVERSED = "Start date must be before end date.";

/** Types `text` into an input in place of its text, and commits it by leaving for After. */
const typeInto = async (input: ReturnType<typeof startInput>, text: string) => {
  await userEvent.fill(input, text);
  await userEvent.click(after());
};

describe("DateRangePicker wiring", () => {
  it("focuses the start input on a label press", async () => {
    mount();
    await userEvent.click(page.getByText("Stay", { exact: true }));
    await expect.element(startInput()).toHaveFocus();
  });

  it("names the group and both inputs by the shared label and describes them by the description", async () => {
    mount();
    const description = page.getByText("Nights at the cabin", { exact: true }).element();

    expect(group().element().getAttribute("aria-describedby")).toBe(description.id);
    expect(startInput().element().getAttribute("aria-describedby")?.split(" ")).toContain(description.id);
    expect(endInput().element().getAttribute("aria-describedby")?.split(" ")).toContain(description.id);
    await expect.element(trigger()).toHaveAttribute("aria-haspopup", "dialog");
    await expect.element(startInput()).toHaveValue("10/05/2026");
    await expect.element(endInput()).toHaveValue("10/09/2026");
  });

  it("holds a half-filled range and emits it once both ends hold a day", async () => {
    mount({ start: null, end: null });
    await typeInto(startInput(), "10/05/2026");
    await expect.element(startInput()).toHaveValue("10/05/2026");
    expect(events().element().textContent).toBe("");

    await typeInto(endInput(), "10/09/2026");
    await expect.element(events()).toHaveTextContent("picked 2026-10-05..2026-10-09");
  });

  it("shows an end typed before its start invalid on the end, in the picker's error, and clears the range", async () => {
    mount();
    await typeInto(endInput(), "10/01/2026");

    await expect.element(events()).toHaveTextContent("cleared");
    await expect.element(endInput()).toHaveValue("10/01/2026");
    await expect.element(group()).toHaveAttribute("data-invalid", "true");
    const error = page.getByText(REVERSED, { exact: true });
    await expect.element(error).toBeVisible();
    expect(group().element().getAttribute("aria-describedby")?.split(" ")).toContain(error.element().id);
    await expect.element(endInput()).toHaveAttribute("aria-invalid", "true");
    await expect.element(startInput()).not.toHaveAttribute("aria-invalid");
  });

  it("shows a start typed past its end invalid on the end", async () => {
    mount();
    await typeInto(startInput(), "10/20/2026");

    await expect.element(page.getByText(REVERSED, { exact: true })).toBeVisible();
    await expect.element(endInput()).toHaveAttribute("aria-invalid", "true");
    expect(events().element().textContent).toBe("cleared");
  });

  it("keeps its own messages when errorMessage draws nothing", async () => {
    mount({ errorMessage: "" });
    await typeInto(endInput(), "10/01/2026");

    await expect.element(page.getByText(REVERSED, { exact: true })).toBeVisible();
  });

  it("clears an end-before-start error once the start moves back, and emits the range", async () => {
    mount();
    await typeInto(endInput(), "10/01/2026");
    await expect.element(page.getByText(REVERSED, { exact: true })).toBeVisible();

    await typeInto(startInput(), "09/28/2026");
    await expect.element(page.getByText(REVERSED, { exact: true })).not.toBeInTheDocument();
    await expect.element(group()).not.toHaveAttribute("data-invalid");
    await expect.element(events()).toHaveTextContent("cleared,picked 2026-09-28..2026-10-01");
  });

  it("shows an end before min invalid with React Aria's copy", async () => {
    mount({ min: "2026-10-03" });
    await typeInto(startInput(), "10/01/2026");

    await expect.element(page.getByText("Value must be 10/03/2026 or later.", { exact: true })).toBeVisible();
    await expect.element(startInput()).toHaveAttribute("aria-invalid", "true");
  });
});

describe("DateRangePicker merged error", () => {
  it("shows a message both ends share once", async () => {
    mount({ min: "2026-10-03" });
    await typeInto(endInput(), "10/02/2026");
    await typeInto(startInput(), "10/01/2026");

    const message = page.getByText("Value must be 10/03/2026 or later.", { exact: true });
    await expect.element(message).toBeVisible();
    await expect.element(startInput()).toHaveAttribute("aria-invalid", "true");
    await expect.element(endInput()).toHaveAttribute("aria-invalid", "true");
  });
});

describe("DateRangePicker calendar", () => {
  it("opens on the month of a range typed outside the shown month", async () => {
    mount();
    await typeInto(startInput(), "12/01/2026");
    await typeInto(endInput(), "12/04/2026");
    await userEvent.click(trigger());

    await expect.element(page.getByRole("grid", { name: "December 2026" })).toBeVisible();
  });

  it("opens on the range's start, picks a range in two presses, closes, and returns focus to the trigger", async () => {
    mount();
    await userEvent.click(trigger());
    await expect.element(dialog()).toBeVisible();
    await expect.element(page.getByRole("grid", { name: "October 2026" })).toBeVisible();

    await userEvent.click(dayButton("Monday, October 12, 2026"));
    await userEvent.click(dayButton("Wednesday, October 14, 2026"));

    await expect
      .element(events())
      .toHaveTextContent("open trigger-press,picked 2026-10-12..2026-10-14,close day-press");
    await expect.element(dialog()).not.toBeInTheDocument();
    await expect.element(trigger()).toHaveFocus();
    await expect.element(startInput()).toHaveValue("10/12/2026");
  });

  it("closes on Escape with focus back on the trigger", async () => {
    mount();
    await userEvent.click(trigger());
    await expect.element(dialog()).toBeVisible();
    await userEvent.keyboard("{Escape}");

    await expect.element(dialog()).not.toBeInTheDocument();
    await expect.element(trigger()).toHaveFocus();
  });

  it("shows two months side by side with months", async () => {
    mount({ months: 2 });
    await userEvent.click(trigger());

    await expect.element(page.getByRole("grid", { name: "October 2026" })).toBeVisible();
    await expect.element(page.getByRole("grid", { name: "November 2026" })).toBeVisible();
  });

  it("opens on Alt+ArrowDown in an input, focuses the range's start, and returns focus to the trigger on Escape", async () => {
    mount();
    await userEvent.click(endInput());
    await userEvent.keyboard("{Alt>}{ArrowDown}{/Alt}");

    await expect.element(dialog()).toBeVisible();
    await expect
      .element(
        dayButton(
          "Selected Range: Monday, October 5 to Friday, October 9, 2026, Monday, October 5, 2026 selected"
        )
      )
      .toHaveFocus();
    await userEvent.keyboard("{Escape}");
    await expect.element(dialog()).not.toBeInTheDocument();
    await expect.element(trigger()).toHaveFocus();
    expect(events().element().textContent).toBe("open keyboard,close escape-key");
  });

  it("leaves a read-only picker closed on Alt+ArrowDown, its trigger disabled", async () => {
    mount({ readOnly: true });
    await userEvent.click(startInput());
    await userEvent.keyboard("{Alt>}{ArrowDown}{/Alt}");

    expect(events().element().textContent).toBe("");
    await expect.element(trigger()).toBeDisabled();
  });

  it("passes axe with the popup open", async () => {
    mount({ presets: true });
    await userEvent.click(trigger());
    await expect.element(dialog()).toBeVisible();
    await assertNoAxeViolations(document.body);
  });
});

describe("DateRangePicker presets", () => {
  it("sets a preset's range, replacing a half-typed range", async () => {
    mount({ start: null, end: null, presets: true });
    await typeInto(startInput(), "11/02/2026");
    await userEvent.click(trigger());

    await userEvent.click(presetGroup().getByText("Autumn break"));

    await expect.element(events()).toHaveTextContent("open trigger-press,picked 2026-10-19..2026-10-23");
    await expect.element(startInput()).toHaveValue("10/19/2026");
    await expect.element(endInput()).toHaveValue("10/23/2026");
  });

  it("applies the checked preset again on a pointer press and on Space, and unchecks it for a picked range", async () => {
    mount({ end: "2026-10-11", presets: true });
    await userEvent.click(trigger());
    const week = presetGroup().getByRole("radio", { name: "This week" });
    await expect.element(week).toBeChecked();

    await userEvent.click(presetGroup().getByText("This week"));
    await expect.element(events()).toHaveTextContent("open trigger-press,picked 2026-10-05..2026-10-11");
    week.element().focus();
    await userEvent.keyboard(" ");
    await userEvent.click(dayButton("Monday, October 12, 2026"));
    await userEvent.click(dayButton("Wednesday, October 14, 2026"));

    await expect
      .element(events())
      .toHaveTextContent(
        "open trigger-press,picked 2026-10-05..2026-10-11,picked 2026-10-05..2026-10-11,picked 2026-10-12..2026-10-14,close day-press"
      );
    await userEvent.click(trigger());
    await expect.element(presetGroup().getByRole("radio", { name: "This week" })).not.toBeChecked();
  });

  it("applies a preset on Enter, without submitting the form", async () => {
    mount({ presets: true, saveButton: true });
    await userEvent.click(trigger());
    presetGroup().getByRole("radio", { name: "Autumn break" }).element().focus();

    await userEvent.keyboard("{Enter}");
    await userEvent.keyboard("{Enter}");

    await expect
      .element(events())
      .toHaveTextContent("open trigger-press,picked 2026-10-19..2026-10-23,picked 2026-10-19..2026-10-23");
    expect(events().element().textContent).not.toContain("submit");
  });
});

describe("DateRangePicker forms", () => {
  it("submits both ends under their names", async () => {
    mount({ saveButton: true });
    await userEvent.click(page.getByRole("button", { name: "Save" }));

    await expect.element(events()).toHaveTextContent("submit from=2026-10-05&to=2026-10-09");
  });

  it("blocks a submit with a required empty end", async () => {
    mount({ end: null, required: true, saveButton: true });
    await userEvent.click(page.getByRole("button", { name: "Save" }));

    expect(events().element().textContent).toBe("");
    const form = page.getByRole("form", { name: "Booking" }).element();
    expect(form instanceof HTMLFormElement && form.checkValidity()).toBe(false);
  });
});

describe("DateRangePicker naming and state", () => {
  it("names both ends and the trigger by the locale's words without a label", async () => {
    mount({ label: null });
    await expect.element(page.getByRole("textbox", { name: "Start Date", exact: true })).toBeVisible();
    await expect.element(page.getByRole("textbox", { name: "End Date", exact: true })).toBeVisible();
    await expect.element(page.getByRole("button", { name: "Calendar", exact: true })).toBeVisible();
  });

  it("describes the group and both ends by an explicit error shown with invalid", async () => {
    mount({ invalid: true, errorMessage: "Pick other nights." });
    const error = page.getByText("Pick other nights.", { exact: true });
    await expect.element(error).toBeVisible();
    const id = error.element().id;

    expect(group().element().getAttribute("aria-describedby")?.split(" ")).toContain(id);
    expect(startInput().element().getAttribute("aria-describedby")?.split(" ")).toContain(id);
    expect(endInput().element().getAttribute("aria-describedby")?.split(" ")).toContain(id);
    await expect.element(group()).toHaveAttribute("data-invalid", "true");
  });

  it("is disabled whole inside a disabled FieldSet: both inputs and the trigger", async () => {
    mount({ setDisabled: true });
    await expect.element(startInput()).toBeDisabled();
    await expect.element(endInput()).toBeDisabled();
    await expect.element(trigger()).toBeDisabled();
    await expect.element(group()).toHaveAttribute("data-disabled", "");
  });

  it("rings the box while either input has keyboard focus, and not for the trigger", async () => {
    const { host } = mount();
    const box = host.querySelector<HTMLElement>('[data-slot="field-group"]');
    if (box === null) throw new Error("Expected the box");
    const resting = getComputedStyle(box).boxShadow;
    const shadow = () => getComputedStyle(box).boxShadow;

    await userEvent.click(after());
    await userEvent.keyboard("{Shift>}{Tab}{Tab}{/Shift}");
    await expect.element(endInput()).toHaveFocus();
    // The ring may ease in and out, so each read waits for the shadow to settle.
    await expect.poll(shadow).not.toBe(resting);
    await userEvent.keyboard("{Shift>}{Tab}{/Shift}");
    await expect.element(startInput()).toHaveFocus();
    await expect.poll(shadow).not.toBe(resting);
    await userEvent.keyboard("{Tab}{Tab}");
    await expect.element(trigger()).toHaveFocus();
    await expect.poll(shadow).toBe(resting);
  });
});

describe("DateRangePicker time entry", () => {
  it("draws the start and end time inputs under the calendar, named by the locale's words and the label", async () => {
    mount({ withTime: true });
    await userEvent.click(trigger());
    await expect.element(dialog()).toBeVisible();

    await expect.element(dialog().getByRole("textbox", { name: "Start time, Stay" })).toHaveValue("2:00 PM");
    const end = dialog().getByRole("textbox", { name: "End time, Stay" });
    await expect.element(end).toHaveValue("11:00 AM");
    await userEvent.fill(end, "10:30");
    await userEvent.keyboard("{Enter}");
    await expect.element(events()).toHaveTextContent("open trigger-press,time 10:30");
  });
});

describe("DateRangePicker with the popup open", () => {
  it("stays open while focus or a press moves to an end, and closes on Escape there", async () => {
    mount();
    await userEvent.click(trigger());
    await expect.element(dialog()).toBeVisible();

    await userEvent.click(endInput());
    await expect.element(endInput()).toHaveFocus();
    await userEvent.keyboard("{Shift>}{Tab}{/Shift}");
    await expect.element(startInput()).toHaveFocus();
    await userEvent.fill(startInput(), "10/06/2026");
    await userEvent.keyboard("{Enter}");

    await expect.element(events()).toHaveTextContent("open trigger-press,picked 2026-10-06..2026-10-09");
    await expect.element(dialog()).toBeVisible();
    // Focus was outside the popup, so it stays on the end.
    await userEvent.keyboard("{Escape}");
    await expect.element(dialog()).not.toBeInTheDocument();
    await expect.element(startInput()).toHaveFocus();
    expect(events().element().textContent).toBe(
      "open trigger-press,picked 2026-10-06..2026-10-09,close escape-key"
    );
  });

  it("closes once focus leaves the field box for the page", async () => {
    mount();
    await userEvent.click(trigger());
    await userEvent.click(startInput());
    await expect.element(dialog()).toBeVisible();

    // The kit's dialog asks to close at the focus move, before the press's click.
    await userEvent.click(after());
    await expect.element(dialog()).not.toBeInTheDocument();
    expect(events().element().textContent).toBe("open trigger-press,close focus-out");
  });
});

describe("DateRangePicker Field wiring", () => {
  it("keeps the field untouched while focus moves into the popup, and touched once it leaves", async () => {
    const { host } = mount();
    const root = () => host.querySelector('[data-slot="field"]');

    await userEvent.click(startInput());
    await userEvent.click(trigger());
    await expect
      .element(
        dayButton(
          "Selected Range: Monday, October 5 to Friday, October 9, 2026, Monday, October 5, 2026 selected"
        )
      )
      .toHaveFocus();
    expect(root()?.hasAttribute("data-touched")).toBe(false);
    expect(root()?.hasAttribute("data-focused")).toBe(true);
    await userEvent.keyboard("{Escape}");
    await userEvent.click(after());
    await expect.poll(() => root()?.hasAttribute("data-touched")).toBe(true);
  });

  it("disables the open calendar and presets when an enclosing FieldSet becomes disabled", async () => {
    mount({ presets: true, disableOnPick: true });
    await userEvent.click(trigger());
    const week = presetGroup().getByRole("radio", { name: "This week" });
    await expect.element(week).not.toBeDisabled();

    // The pick disables the fieldset around the picker, and a preset leaves the popup open.
    await userEvent.click(presetGroup().getByText("Autumn break"));
    await expect.element(week).toBeDisabled();
    await expect.element(dialog()).toBeVisible();
    await expect.element(dayButton("Monday, October 12, 2026")).toHaveAttribute("data-disabled");
    await expect.element(trigger()).toBeDisabled();
    await userEvent.click(dayButton("Monday, October 12, 2026"), { force: true });
    await userEvent.click(dayButton("Wednesday, October 14, 2026"), { force: true });

    expect(events().element().textContent).toBe("open trigger-press,picked 2026-10-19..2026-10-23");
  });
});

// React Fuse's Form validates a required range on submit; here the consumer's `invalid` stands for
// that validation, as Fuse's FieldFrame shows `requiredMessage` for an invalid, required, empty field.
describe("DateRangePicker required message", () => {
  const errorText = () => page.getByRole("alert").element().textContent;
  const BEFORE_MIN = "Value must be 11/09/2026 or later.";
  const required = { start: null, end: null, required: true, min: "2026-11-09" } as const;

  it.for([
    ["requiredMessage", "Pick your nights."],
    ["the locale's message", null],
  ] as const)("keeps an end's own message beside %s for the empty end", async ([, requiredMessage]) => {
    const missing = requiredMessage ?? "Fill out this field.";
    mount({ ...required, invalid: true, requiredMessage });
    await expect.poll(errorText).toBe(missing);

    // The start before min keeps its own message, and the empty end shows the missing value's.
    await typeInto(startInput(), "10/10/2026");
    await expect.poll(errorText).toBe(`${BEFORE_MIN} ${missing}`);

    await typeInto(endInput(), "12/10/2026");
    await expect.poll(errorText).toBe(BEFORE_MIN);
    expect(events().element().textContent).toBe("");
  });

  it("puts the empty start's requiredMessage before the end's own message", async () => {
    mount({ ...required, invalid: true, requiredMessage: "Pick your nights." });
    await typeInto(endInput(), "10/10/2026");

    await expect.poll(errorText).toBe(`Pick your nights. ${BEFORE_MIN}`);
  });

  it("keeps focus on a link in requiredMessage when a message shows before it", async () => {
    mount({ ...required, min: null, invalid: true, requiredLink: true, minOnF2: "2026-11-09" });
    await typeInto(startInput(), "10/10/2026");
    await expect.poll(errorText).toBe("Pick your nights. Read more");
    const link = page.getByRole("link", { name: "Read more" });
    link.element().focus();

    await userEvent.keyboard("{F2}");

    await expect.poll(errorText).toBe(`${BEFORE_MIN} Pick your nights. Read more`);
    await expect.element(link).toHaveFocus();
  });

  it("shows only an end's own message while the consumer has not marked the picker invalid", async () => {
    mount({ ...required, requiredMessage: "Pick your nights." });
    await typeInto(startInput(), "10/10/2026");

    await expect.poll(errorText).toBe(BEFORE_MIN);
  });
});

/** The field box's parts, measured. */
const boxParts = (host: HTMLElement) => {
  const box = host.querySelector<HTMLElement>('[data-slot="field-group"]');
  const [start, end] = host.querySelectorAll<HTMLElement>('[data-slot="date-picker-input"]');
  const separator = host.querySelector<HTMLElement>('[data-slot="date-range-picker-separator"]');
  const button = host.querySelector<HTMLElement>('[data-slot="date-picker-trigger"]');
  if (box === null || start === undefined || end === undefined || separator === null || button === null)
    throw new Error("Expected the box, both ends, the separator and the trigger");
  return { box, start, end, separator, button };
};

/** Whether `inner`'s vertical center lies between `outer`'s top and bottom. */
const onLineOf = (inner: DOMRect, outer: DOMRect): boolean => {
  const center = inner.top + inner.height / 2;
  return center >= outer.top && center <= outer.bottom;
};

// Flex lines break where the next item would not fit (CSS Flexbox 1 §9.3). Measured in a wide box,
// the ends, the separator and the trigger give three widths: all four fit, the ends fit and the
// trigger does not, or the end does not fit beside the start, as React Fuse's suite measures its
// segment rows. Each end is one input as wide as its date. Below the box's 208px floor the box keeps
// its width and draws past its parent, as React Fuse's box does. Whether both ends fit that floor
// depends on the platform's text metrics: at the dense density they fit it on macOS and outgrow it
// on Linux. So the wide box decides whether the end wraps under the start in the narrowest room,
// and the comfortable ends outgrow the floor everywhere, so each run checks the wrap.
describe("DateRangePicker in a narrow box", () => {
  const FLOOR = 208;

  afterEach(() => {
    document.documentElement.removeAttribute("data-density");
  });

  it("places the ends and the trigger by the room the box leaves them, inside the box", async () => {
    for (const density of DENSITIES) {
      document.documentElement.setAttribute("data-density", density);
      const wide = mount({ width: 1000 });
      const measured = boxParts(wide.host);
      const chrome = measured.box.offsetWidth - measured.box.clientWidth;
      const rows =
        measured.start.getBoundingClientRect().width +
        measured.separator.getBoundingClientRect().width +
        measured.end.getBoundingClientRect().width;
      const trigger = measured.button.getBoundingClientRect().width;
      await wide.stop();
      const wraps = rows + chrome > FLOOR;
      if (density === "comfortable") expect(wraps, `${density}: the ends outgrow the floor`).toBe(true);
      for (const [placement, room] of [
        ["one line", rows + trigger + 8],
        ["trigger under the ends", rows + trigger / 2],
        [wraps ? "end under the start" : "floor", rows - 8],
      ] as const) {
        const label = `${density} ${placement}`;
        const width = Math.ceil(room + chrome);
        const { host, stop } = mount({ width });
        const { box, start, end, button } = boxParts(host);
        const startBox = start.getBoundingClientRect();
        const endBox = end.getBoundingClientRect();
        const triggerBox = button.getBoundingClientRect();
        if (placement === "end under the start") {
          expect(endBox.top, `${label}: the end`).toBeGreaterThanOrEqual(startBox.bottom - 0.5);
          expect(onLineOf(triggerBox, endBox), `${label}: the trigger beside the end`).toBe(true);
        } else {
          expect(endBox.top, `${label}: the end`).toBeCloseTo(startBox.top, 1);
          expect(onLineOf(triggerBox, startBox), `${label}: the trigger beside the ends`).toBe(
            placement === "one line"
          );
        }
        if (width < FLOOR) expect(box.offsetWidth, `${label}: the box`).toBe(FLOOR);
        expect(box.scrollHeight, `${label}: the box holds every line`).toBeLessThanOrEqual(box.clientHeight);
        expect(box.scrollWidth, `${label}: nothing reaches past the box`).toBeLessThanOrEqual(
          box.clientWidth
        );
        if (placement === "one line") {
          expect(box.getBoundingClientRect().height, `${label}: the field height`).toBe(
            remToPx(DENSITY_METRICS["control-h-md"][density])
          );
        }
        expectTargetBoxes([button], label);
        await stop();
      }
    }
  });

  // At 384px with 32px field text the trigger of a date-only range wraps under the ends, and the
  // box grows with its lines.
  it("at 384px, grows the box to hold the ends and the trigger in 32px field text", async () => {
    for (const density of DENSITIES) {
      document.documentElement.setAttribute("data-density", density);
      const { host, stop } = mount({ width: 384, largeText: true });
      const { box, start, button } = boxParts(host);
      expect(getComputedStyle(start).fontSize, `${density}: the field text`).toBe("32px");
      expect(button.getBoundingClientRect().top, `${density}: the trigger wraps`).toBeGreaterThanOrEqual(
        start.getBoundingClientRect().bottom - 0.5
      );
      expect(box.scrollHeight, `${density}: the box holds every line`).toBeLessThanOrEqual(box.clientHeight);
      await stop();
    }
  });

  it("keeps the trigger inside the box at its 208px floor and opens the calendar from a press on it", async () => {
    for (const density of DENSITIES) {
      document.documentElement.setAttribute("data-density", density);
      const { host, stop } = mount({ width: 208 });
      const { box, button } = boxParts(host);
      const outer = box.getBoundingClientRect();
      const inner = button.getBoundingClientRect();
      expect(inner.right, `${density}: the trigger ends inside the box`).toBeLessThanOrEqual(
        outer.right + 0.5
      );
      expect(inner.bottom, `${density}: the trigger ends above the box's bottom`).toBeLessThanOrEqual(
        outer.bottom + 0.5
      );
      await userEvent.click(trigger());
      await expect.element(dialog(), { timeout: 2000 }).toBeVisible();
      await userEvent.keyboard("{Escape}");
      await stop();
    }
  });
});
