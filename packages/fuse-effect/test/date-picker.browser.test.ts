import * as DateTime from "effect/DateTime";
import * as Schema from "effect/Schema";
import * as BrowserHost from "effect/ui/html/BrowserHost";
import * as Html from "effect/ui/html/Html";
import { TimeOfDay } from "effect/ui/kit";
import * as UiSchema from "effect/ui/UiSchema";
import { describe, expect, it, onTestFinished } from "vitest";
import { page, userEvent } from "vitest/browser";

import { assertNoAxeViolations } from "../../fuse/test/axe.ts";
import "../dist/styles.css";
import "../dist/themes.css";
import { DatePicker } from "../src/date-picker";
import { FieldSet } from "../src/field";
import { LocaleProvider, SupportedLocaleSchema } from "../src/locale-provider";
import { datePickerView } from "./date-picker-view";
import { mountEffect } from "./mount";
import { byText } from "./shadow-root";

// React Fuse's DatePicker suite is the oracle for the names, open and close, focus return, the
// calendar inside, the bounds and unavailable days, Field wiring, forms and presets. Its segment
// cases, its Temporal value kinds and zones, its held-day transaction and its preset keys have no
// counterpart: the kit draws one text input over a civil-day `DateTime`, the model owns the value
// and the open state, and a preset is the consumer's radio. The module's decided differences record
// each. Today is June 15, 2030, outside every month a case shows, as in Fuse's Calendar suite.

const FixtureProps = Schema.Struct({
  provider: Schema.NullOr(SupportedLocaleSchema),
  value: Schema.NullOr(Schema.String),
  min: Schema.NullOr(Schema.String),
  max: Schema.NullOr(Schema.String),
  unavailable: Schema.Array(Schema.String),
  required: Schema.Boolean,
  disabled: Schema.Boolean,
  readOnly: Schema.Boolean,
  setDisabled: Schema.Boolean,
  presets: Schema.Boolean,
  withTime: Schema.Boolean,
  saveButton: Schema.Boolean,
  disableOnPick: Schema.Boolean,
});

type FixtureOptions = typeof FixtureProps.Type;

const DEFAULTS: FixtureOptions = {
  provider: null,
  value: "2021-10-14",
  min: null,
  max: null,
  unavailable: [],
  required: false,
  disabled: false,
  readOnly: false,
  setDisabled: false,
  presets: false,
  withTime: false,
  saveButton: false,
  disableOnPick: false,
};

const Message = UiSchema.TaggedEnum({
  Picked: { date: Schema.NullOr(Schema.DateTimeUtc) },
  RequestedOpen: { reason: Schema.String },
  RequestedClose: { reason: Schema.String },
  RequestedMonth: { month: Schema.DateTimeUtc },
  CommittedTime: { time: Schema.NullOr(TimeOfDay) },
  Submitted: {},
});

const day = (iso: string): DateTime.Utc => DateTime.makeUnsafe(`${iso}T00:00:00Z`);
const firstOf = (iso: string | null) => day(`${(iso ?? "2021-10-01").slice(0, 7)}-01`);

/** A Fuse DatePicker in a form, its value, month and open state in the model, and its events printed. */
const Fixture = Html.component({
  name: "DatePickerFixture",
  props: FixtureProps,
  model: Schema.Struct({
    date: Schema.NullOr(Schema.DateTimeUtc),
    month: Schema.DateTimeUtc,
    open: Schema.Boolean,
    time: Schema.NullOr(TimeOfDay),
    /** Whether a `Picked` disabled the fieldset, with `disableOnPick`. */
    fenced: Schema.Boolean,
    events: Schema.Array(Schema.String),
  }),
  message: Message,
}).make({
  init: ({ props }) => ({
    date: props.value === null ? null : day(props.value),
    month: firstOf(props.value),
    open: false,
    time: TimeOfDay.make("14:30"),
    fenced: false,
    events: [],
  }),
  update: {
    Picked: ($, { date }) =>
      $.evolve({
        date,
        fenced: $.model.fenced || $.props.disableOnPick,
        events: (events) => [...events, `picked ${date === null ? "null" : DateTime.formatIsoDateUtc(date)}`],
      }),
    RequestedOpen: ($, { reason }) =>
      $.evolve({ open: true, events: (events) => [...events, `open ${reason}`] }),
    RequestedClose: ($, { reason }) =>
      $.evolve({ open: false, events: (events) => [...events, `close ${reason}`] }),
    RequestedMonth: ($, { month }) => $.evolve({ month }),
    CommittedTime: ($, { time }) =>
      $.evolve({ time, events: (events) => [...events, `time ${time ?? "null"}`] }),
    Submitted: ($) => $.evolve({ events: (events) => [...events, "submit"] }),
  },
  view: (h, model) => {
    const p = h.props;
    const unavailable = new Set(p.unavailable);
    const picker = DatePicker(h, {
      label: "Moving date",
      description: "The day the boxes arrive.",
      isDateUnavailable: (date) => unavailable.has(DateTime.formatIsoDateUtc(date)),
      props: {
        value: model.date,
        open: model.open,
        month: model.month,
        today: day("2030-06-15"),
        min: p.min === null ? undefined : day(p.min),
        max: p.max === null ? undefined : day(p.max),
        name: "moving",
        required: p.required,
        disabled: p.disabled,
        readOnly: p.readOnly,
      },
      time: p.withTime
        ? {
            props: { value: model.time },
            onEmit: { Committed: ({ time }) => Message.CommittedTime({ time }) },
          }
        : undefined,
      onEmit: {
        Picked: ({ date }) => Message.Picked({ date }),
        RequestedOpen: ({ reason }) => Message.RequestedOpen({ reason }),
        RequestedClose: ({ reason }) => Message.RequestedClose({ reason }),
        RequestedMonth: ({ month }) => Message.RequestedMonth({ month }),
      },
      view: (parts) =>
        datePickerView(
          h,
          parts,
          p.presets
            ? parts.presets(h.div).children(
                ...(
                  [
                    ["2021-10-01", "First of the month"],
                    ["2021-10-31", "Last of the month"],
                    ["2021-11-15", "Mid November"],
                  ] as const
                ).map(([iso, text]) =>
                  parts
                    .preset({ element: h.label, date: day(iso) })
                    .key(iso)
                    .children(parts.presetInput({ element: h.input, date: day(iso) }), text)
                )
              )
            : null
        ),
    });
    const body = h.form
      .attr("aria-label", "Move")
      .on("submit", () => (p.saveButton ? Message.Submitted() : undefined), { preventDefault: true })
      .children(
        FieldSet(h, {
          props: { disabled: p.setDisabled || model.fenced ? true : undefined },
          view: (set) => set.root(h.fieldset).children(set.legend(h.div).children("Plans"), picker),
        }),
        h.button.attr("type", "button").children("After"),
        // A submit button lets Enter in the form submit it, which a preset's Enter must not.
        p.saveButton ? h.button.attr("type", "submit").children("Save") : null,
        h.output.attr("aria-label", "Events").children(model.events.join(","))
      );
    return p.provider === null
      ? body
      : LocaleProvider(h, { props: { locale: p.provider }, view: () => body });
  },
});

const mount = (options: Partial<FixtureOptions> = {}, parent?: ParentNode) =>
  mountEffect(
    (container, key) => BrowserHost.mount(Fixture, { ...DEFAULTS, ...options }, container, { key }),
    parent
  );

const input = () => page.getByRole("textbox", { name: "Moving date", exact: true });
const trigger = () => page.getByRole("button", { name: "Calendar Moving date" });
const dialog = () => page.getByRole("dialog", { name: "Calendar Moving date" });
const events = () => page.getByRole("status", { name: "Events" });
const after = () => page.getByRole("button", { name: "After" });
const dayButton = (name: string) => page.getByRole("button", { name });
const form = (host: Element) => host.querySelector("form") ?? undefined;

describe("DatePicker names", () => {
  it("names the input by its label and the trigger and popup as Calendar and the label", async () => {
    const { host } = mount();

    await expect.element(input()).toHaveValue("10/14/2021");
    await expect.element(input()).toHaveAccessibleDescription("The day the boxes arrive.");
    await expect.element(trigger()).toHaveAttribute("aria-haspopup", "dialog");
    await expect.element(trigger()).toHaveAttribute("aria-expanded", "false");
    expect(trigger().element().querySelector("svg")).not.toBeNull();
    await assertNoAxeViolations(host);

    await userEvent.click(trigger());
    await expect.element(dialog()).toBeVisible();
    await expect.element(trigger()).toHaveAttribute("aria-expanded", "true");
    await assertNoAxeViolations(host);
  });
});

describe("DatePicker opening and closing", () => {
  it("moves focus to the selected day on open and back to the trigger on Escape", async () => {
    mount();

    await userEvent.click(trigger());
    await expect.element(dayButton("Thursday, October 14, 2021 selected")).toHaveFocus();
    await userEvent.keyboard("{Escape}");
    await expect.element(dialog()).not.toBeInTheDocument();
    await expect.element(trigger()).toHaveFocus();
    await expect.element(events()).toHaveTextContent("open trigger-press,close escape-key");
  });

  it("commits a day chosen with Enter and closes, focus back on the trigger", async () => {
    const { host } = mount();

    await userEvent.click(trigger());
    await expect.element(dayButton("Thursday, October 14, 2021 selected")).toHaveFocus();
    await userEvent.keyboard("{ArrowRight}{Enter}");
    await expect.element(events()).toHaveTextContent("open trigger-press,picked 2021-10-15,close day-press");
    await expect.element(dialog()).not.toBeInTheDocument();
    await expect.element(input()).toHaveValue("10/15/2021");
    await expect.element(trigger()).toHaveFocus();
    expect(new FormData(form(host)).get("moving")).toBe("2021-10-15");
  });

  it("closes on a press outside and on a second press of the trigger", async () => {
    mount();

    await userEvent.click(trigger());
    await expect.element(dialog()).toBeVisible();
    await userEvent.click(after());
    await expect.element(dialog()).not.toBeInTheDocument();
    await userEvent.click(trigger());
    await expect.element(dialog()).toBeVisible();
    await userEvent.click(trigger());
    await expect.element(dialog()).not.toBeInTheDocument();
    await expect
      .element(events())
      .toHaveTextContent("open trigger-press,close outside-press,open trigger-press,close trigger-press");
  });

  it("disables the trigger of a read-only picker, whose input stays focusable", async () => {
    mount({ readOnly: true });

    await expect.element(trigger()).toBeDisabled();
    await userEvent.click(input());
    await expect.element(input()).toHaveFocus();
  });

  it("shows the month the calendar pages to, and the value's month again on the next open", async () => {
    mount();

    await userEvent.click(trigger());
    await userEvent.click(page.getByRole("button", { name: "Next" }));
    await expect.element(dialog().getByRole("heading", { name: "November 2021" })).toBeVisible();
    await userEvent.keyboard("{Escape}");
    await expect.element(dialog()).not.toBeInTheDocument();
    await userEvent.click(trigger());

    await expect.element(dialog().getByRole("heading", { name: "October 2021" })).toBeVisible();
    await expect.element(dayButton("Thursday, October 14, 2021 selected")).toHaveFocus();
  });

  it("opens again on the month of a day picked after paging", async () => {
    mount();
    await userEvent.click(trigger());
    await userEvent.click(page.getByRole("button", { name: "Next" }));
    await userEvent.click(dayButton("Wednesday, November 3, 2021"));
    await expect.element(input()).toHaveValue("11/03/2021");

    await userEvent.click(trigger());

    await expect.element(dialog().getByRole("heading", { name: "November 2021" })).toBeVisible();
    await expect.element(dayButton("Wednesday, November 3, 2021 selected")).toHaveFocus();
  });
});

describe("DatePicker focus ring", () => {
  it("rings the box while the input has keyboard focus, and not for the trigger", async () => {
    const { host } = mount();
    const box = host.querySelector<HTMLElement>('[data-slot="field-group"]');
    if (box === null) throw new Error("Expected the box");
    const resting = getComputedStyle(box).boxShadow;

    await userEvent.click(after());
    await userEvent.keyboard("{Shift>}{Tab}{Tab}{/Shift}");
    await expect.element(input()).toHaveFocus();
    // The ring may ease in and out, so each read waits for the shadow to settle.
    await expect.poll(() => getComputedStyle(box).boxShadow).not.toBe(resting);
    await userEvent.keyboard("{Tab}");
    await expect.element(trigger()).toHaveFocus();
    await expect.poll(() => getComputedStyle(box).boxShadow).toBe(resting);
  });
});

describe("DatePicker values", () => {
  it("commits a date typed into an empty picker, and opens on its month", async () => {
    mount({ value: null });

    await userEvent.fill(input(), "03/15/2022");
    await userEvent.keyboard("{Enter}");
    await expect.element(events()).toHaveTextContent("picked 2022-03-15");
    await userEvent.click(trigger());
    await expect.element(dayButton("Tuesday, March 15, 2022 selected")).toHaveFocus();
  });
});

describe("DatePicker bounds and unavailable days", () => {
  it("disables the days outside the bounds and marks an unavailable day unpickable", async () => {
    mount({ min: "2021-10-10", max: "2021-10-20", unavailable: ["2021-10-15"] });

    await userEvent.click(trigger());
    await expect.element(dayButton("Saturday, October 9, 2021")).toBeDisabled();
    await expect.element(dayButton("Thursday, October 21, 2021")).toBeDisabled();
    const unavailable = dayButton("Friday, October 15, 2021");
    await expect.element(unavailable).toHaveAttribute("aria-disabled", "true");
    // Playwright waits for an `aria-disabled` button to enable, so the press is forced.
    await userEvent.click(unavailable, { force: true });
    await expect.element(dialog()).toBeVisible();
    await expect.element(events()).toHaveTextContent("open trigger-press");
  });

  it("refuses a typed date past the bound and shows the value again", async () => {
    mount({ max: "2021-10-20" });

    await userEvent.fill(input(), "10/25/2021");
    await userEvent.click(after());
    await expect.element(input()).toHaveValue("10/14/2021");
    await expect.element(events()).toHaveTextContent("");
  });

  it("shows an unavailable value invalid with React Aria's copy, its day on the invalid face", async () => {
    const { host } = mount({ value: "2021-10-15", unavailable: ["2021-10-15"] });

    await expect.element(page.getByRole("alert")).toHaveTextContent("Selected date unavailable.");
    await expect.element(input()).toHaveAttribute("aria-invalid", "true");
    expect(host.querySelector('[data-slot="field-group"]')?.getAttribute("data-invalid")).toBe("true");
    await userEvent.click(trigger());
    await expect
      .element(dayButton("Friday, October 15, 2021 selected"))
      .toHaveAttribute("aria-invalid", "true");
  });
});

describe("DatePicker Field wiring", () => {
  it("keeps the field untouched while focus moves into the popup, and touched once it leaves", async () => {
    const { host } = mount();
    const root = () => host.querySelector('[data-slot="field"]');

    await userEvent.click(input());
    await userEvent.click(trigger());
    await expect.element(dayButton("Thursday, October 14, 2021 selected")).toHaveFocus();
    expect(root()?.hasAttribute("data-touched")).toBe(false);
    expect(root()?.hasAttribute("data-focused")).toBe(true);
    await userEvent.keyboard("{Escape}");
    await userEvent.click(after());
    await expect.poll(() => root()?.hasAttribute("data-touched")).toBe(true);
  });

  it("disables the open calendar and presets when an enclosing FieldSet becomes disabled", async () => {
    mount({ presets: true, disableOnPick: true });
    await userEvent.click(trigger());
    const presets = page.getByRole("radiogroup", { name: "Date presets" });
    const first = presets.getByRole("radio", { name: "First of the month" });
    await expect.element(first).not.toBeDisabled();

    // The pick disables the fieldset around the picker, and a preset leaves the popup open.
    await userEvent.click(presets.getByText("Last of the month"));
    await expect.element(first).toBeDisabled();
    await expect.element(dialog()).toBeVisible();
    await expect.element(dayButton("Tuesday, October 12, 2021")).toHaveAttribute("data-disabled");
    await expect.element(trigger()).toBeDisabled();
    await userEvent.click(dayButton("Tuesday, October 12, 2021"), { force: true });

    expect(events().element().textContent).toBe("open trigger-press,picked 2021-10-31");
  });

  // React Fuse's popover takes Escape, an outside press and focus leaving it whatever the picker's
  // state, so a picker disabled while open still closes. The disabled preset drops focus to the body.
  it.each([
    ["escape-key", () => userEvent.keyboard("{Escape}")],
    ["outside-press", () => userEvent.click(after())],
    [
      "focus-out",
      () => {
        after().element().focus();
        return Promise.resolve();
      },
    ],
  ] as const)(
    "closes on %s after an enclosing FieldSet disables the open picker",
    async (reason, dismiss) => {
      mount({ presets: true, disableOnPick: true });
      await userEvent.click(trigger());
      await userEvent.click(
        page.getByRole("radiogroup", { name: "Date presets" }).getByText("Last of the month")
      );
      await expect.element(trigger()).toBeDisabled();

      await dismiss();

      await expect
        .poll(() => events().element().textContent)
        .toBe(`open trigger-press,picked 2021-10-31,close ${reason}`);
      await expect.element(dialog()).not.toBeInTheDocument();
    }
  );

  // A host app may embed the picker in a web component, where a listener outside the shadow root
  // sees the host as the target of every event inside it.
  it.each(["open", "closed"] as const)(
    "closes once on Escape inside the popup, and stays open while focus moves inside it, in a %s shadow root",
    async (mode) => {
      const outer = document.createElement("div");
      document.body.append(outer);
      onTestFinished(() => {
        outer.remove();
      });
      const shadow = outer.attachShadow({ mode });
      const styles = new CSSStyleSheet();
      styles.replaceSync(
        [...document.styleSheets]
          .flatMap((sheet) => [...sheet.cssRules].map((rule) => rule.cssText))
          .join("\n")
      );
      shadow.adoptedStyleSheets = [styles];
      mount({ presets: true, disableOnPick: true }, shadow);
      const inShadow = (selector: string): HTMLElement => {
        const element = shadow.querySelector<HTMLElement>(selector);
        if (element === null) throw new Error(`Expected ${selector}`);
        return element;
      };
      const log = () => inShadow("output").textContent;
      // Playwright reaches no element in a closed shadow root, so the presses are the elements' own.
      inShadow("[data-slot=date-picker-trigger]").click();
      await expect.poll(() => shadow.querySelector("[role=dialog]")).not.toBeNull();
      byText(shadow, "label", "Last of the month").click();
      await expect
        .poll(() => inShadow("[data-slot=date-picker-trigger]").hasAttribute("disabled"))
        .toBe(true);

      // The disabled fieldset disables every button in the popup, which leaves its focusable group.
      const group = inShadow("[role=dialog] [tabindex='-1']");
      group.focus();
      expect(shadow.activeElement).toBe(group);
      expect(log()).toBe("open trigger-press,picked 2021-10-31");
      await userEvent.keyboard("{Escape}");

      await expect.poll(log).toBe("open trigger-press,picked 2021-10-31,close escape-key");
      // The kit's popup stays in the page while closed, hidden.
      await expect.poll(() => inShadow("[role=dialog]").checkVisibility()).toBe(false);
    }
  );

  it("is disabled whole inside a disabled FieldSet: input and trigger", async () => {
    const { host } = mount({ setDisabled: true });

    await expect.element(input()).toBeDisabled();
    await expect.element(trigger()).toBeDisabled();
    expect(new FormData(form(host)).get("moving")).toBeNull();
  });

  it("blocks a submit with a required empty picker", async () => {
    const { host } = mount({ value: null, required: true });

    await expect.element(input()).toBeRequired();
    expect(form(host)?.checkValidity()).toBe(false);
  });

  it("names the trigger in the provider's words", async () => {
    mount({ provider: "nb-NO" });

    await expect.element(input()).toHaveValue("14.10.2021");
    await expect.element(page.getByRole("button", { name: "Kalender Moving date" })).toBeVisible();
  });
});

describe("DatePicker presets", () => {
  it("checks the preset on the value's day and picks a preset's day on change", async () => {
    mount({ value: "2021-10-01", presets: true });

    await userEvent.click(trigger());
    const group = page.getByRole("radiogroup", { name: "Date presets" });
    await expect.element(group.getByRole("radio", { name: "First of the month" })).toBeChecked();
    await userEvent.click(group.getByText("Last of the month"));
    await expect.element(events()).toHaveTextContent("open trigger-press,picked 2021-10-31");
    await expect.element(group.getByRole("radio", { name: "Last of the month" })).toBeChecked();
    await expect.element(input()).toHaveValue("10/31/2021");
  });
});

describe("DatePicker preset form and month", () => {
  it("adds no preset to the form's fields while closed", () => {
    // The value is the first preset's day, so its radio is checked.
    const { host } = mount({ value: "2021-10-01", presets: true });

    expect([...new FormData(form(host)).keys()]).toEqual(["moving"]);
    expect(new FormData(form(host)).get("moving")).toBe("2021-10-01");
  });

  it("shows the month of a preset's day outside the shown month", async () => {
    mount({ presets: true });
    await userEvent.click(trigger());

    await userEvent.click(page.getByRole("radiogroup", { name: "Date presets" }).getByText("Mid November"));

    await expect.element(dialog().getByRole("heading", { name: "November 2021" })).toBeVisible();
    await expect.element(dayButton("Monday, November 15, 2021 selected")).toBeVisible();
    expect(events().element().textContent).toBe("open trigger-press,picked 2021-11-15");
  });
});

describe("DatePicker preset presses", () => {
  // React Fuse's "re-applies a checked preset pressed again", "re-applies a checked preset by a
  // pointer press after Space re-applied it" and "applies a preset by Enter, unchecked or already
  // checked": every press applies the preset, and Enter never submits the form around the picker.
  const group = () => page.getByRole("radiogroup", { name: "Date presets" });

  it("applies the checked preset again on a pointer press and on Space", async () => {
    mount({ value: "2021-10-01", presets: true });
    await userEvent.click(trigger());
    await expect.element(group().getByRole("radio", { name: "First of the month" })).toBeChecked();

    await userEvent.click(group().getByText("First of the month"));
    await expect.element(events()).toHaveTextContent("open trigger-press,picked 2021-10-01");
    group().getByRole("radio", { name: "First of the month" }).element().focus();
    await userEvent.keyboard(" ");

    await expect
      .element(events())
      .toHaveTextContent("open trigger-press,picked 2021-10-01,picked 2021-10-01");
  });

  it("applies a preset on Enter, checked or not, and does not submit the form", async () => {
    mount({ value: "2021-10-14", presets: true, saveButton: true });
    await userEvent.click(trigger());
    group().getByRole("radio", { name: "Last of the month" }).element().focus();

    await userEvent.keyboard("{Enter}");
    await expect.element(group().getByRole("radio", { name: "Last of the month" })).toBeChecked();
    await userEvent.keyboard("{Enter}");

    await expect
      .element(events())
      .toHaveTextContent("open trigger-press,picked 2021-10-31,picked 2021-10-31");
    expect(events().element().textContent).not.toContain("submit");
  });

  it("moves to the next preset with an arrow key and applies it once", async () => {
    mount({ value: "2021-10-01", presets: true });
    await userEvent.click(trigger());
    group().getByRole("radio", { name: "First of the month" }).element().focus();

    await userEvent.keyboard("{ArrowDown}");

    await expect.element(group().getByRole("radio", { name: "Last of the month" })).toBeChecked();
    expect(events().element().textContent).toBe("open trigger-press,picked 2021-10-31");
  });
});

describe("DatePicker Alt+ArrowDown", () => {
  // React Fuse's "opens the popup on Alt+ArrowDown in the field": React Aria's shortcut, taken only
  // while the popup is closed and the picker takes input.
  it("opens the popup from the input, moves focus into it, and leaves an open popup open", async () => {
    mount();
    await userEvent.click(input());

    await userEvent.keyboard("{Alt>}{ArrowDown}{/Alt}");
    await expect.element(dialog()).toBeVisible();
    await expect.element(dayButton("Thursday, October 14, 2021 selected")).toHaveFocus();
    input().element().focus();
    await userEvent.keyboard("{Alt>}{ArrowDown}{/Alt}");

    expect(events().element().textContent).toBe("open keyboard");
  });

  it("does not open a read-only or disabled picker", async () => {
    mount({ readOnly: true });
    await userEvent.click(input());
    await userEvent.keyboard("{Alt>}{ArrowDown}{/Alt}");
    await userEvent.keyboard("{ArrowDown}");

    expect(events().element().textContent).toBe("");
    expect(dialog().query()).toBeNull();
  });
});

describe("DatePicker time entry", () => {
  it("draws the time input under the calendar, named by the locale's word and the label", async () => {
    mount({ withTime: true });

    await userEvent.click(trigger());
    const time = dialog().getByRole("textbox", { name: "Time, Moving date" });
    await expect.element(time).toHaveValue("2:30 PM");
    await userEvent.fill(time, "09:15");
    await userEvent.keyboard("{Enter}");
    await expect.element(events()).toHaveTextContent("open trigger-press,time 09:15");
  });
});
