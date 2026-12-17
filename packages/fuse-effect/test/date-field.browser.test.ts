import * as DateTime from "effect/DateTime";
import * as Effect from "effect/Effect";
import * as Schema from "effect/Schema";
import * as Component from "effect/ui/Component";
import * as BrowserHost from "effect/ui/html/BrowserHost";
import * as Html from "effect/ui/html/Html";
import { TimeOfDay } from "effect/ui/kit";
import * as Mount from "effect/ui/Mount";
import * as UiSchema from "effect/ui/UiSchema";
import { describe, expect, it } from "vitest";
import { page, userEvent } from "vitest/browser";

import { assertNoAxeViolations } from "../../fuse/test/axe.ts";
import "../dist/styles.css";
import "../dist/themes.css";
import { DateField } from "../src/date-field";
import { FieldSet } from "../src/field";
import { LocaleProvider, SupportedLocaleSchema } from "../src/locale-provider";
import { mountEffect } from "./mount";

// React Fuse's DateField suite is the oracle. Its segment cases (per-unit typing, stepping, paging,
// Backspace across units, the segments' scrolling) and its Temporal cases (value kinds, zones,
// granularity, ISO text past the types) have no counterpart: the kit draws one text input over a
// civil-day `DateTime`, as the module's decided differences record. The cases that still apply are
// ported here: the name, the committed value, clearing, the bound and unavailable messages, the
// consumer's error copy, the description, the form value, the required state, the locales, the
// disabled and read-only states, the box's focus ring, and time entry.

const FixtureProps = Schema.Struct({
  provider: Schema.NullOr(SupportedLocaleSchema),
  value: Schema.NullOr(Schema.String),
  min: Schema.NullOr(Schema.String),
  max: Schema.NullOr(Schema.String),
  unavailable: Schema.Array(Schema.String),
  errorMessage: Schema.NullOr(Schema.String),
  invalid: Schema.Boolean,
  required: Schema.Boolean,
  disabled: Schema.Boolean,
  readOnly: Schema.Boolean,
  setDisabled: Schema.Boolean,
  withTime: Schema.Boolean,
  /** The placeholder the consumer sets on the date input, or none. */
  placeholder: Schema.NullOr(Schema.String),
});

type FixtureOptions = typeof FixtureProps.Type;

const DEFAULTS: FixtureOptions = {
  provider: null,
  value: "2021-10-14",
  min: null,
  max: null,
  unavailable: [],
  errorMessage: null,
  invalid: false,
  required: false,
  disabled: false,
  readOnly: false,
  setDisabled: false,
  withTime: false,
  placeholder: null,
};

const Message = UiSchema.TaggedEnum({
  Committed: { date: Schema.NullOr(Schema.DateTimeUtc) },
  CommittedTime: { time: Schema.NullOr(TimeOfDay) },
  NamedLocale: {},
  SwitchedLocale: {},
});

const day = (iso: string): DateTime.Utc => DateTime.makeUnsafe(`${iso}T00:00:00Z`);

/** A Fuse DateField in a form, its value in the model and every commit printed. */
const Fixture = Html.component({
  name: "DateFieldFixture",
  props: FixtureProps,
  model: Schema.Struct({
    date: Schema.NullOr(Schema.DateTimeUtc),
    time: Schema.NullOr(TimeOfDay),
    commits: Schema.Array(Schema.String),
    /** Whether `props.locale` names the provider's locale. */
    namedLocale: Schema.Boolean,
    /** Whether `props.locale` names en-US. */
    switchedLocale: Schema.Boolean,
  }),
  message: Message,
}).make({
  init: ({ props }) => ({
    date: props.value === null ? null : day(props.value),
    time: TimeOfDay.make("14:30"),
    commits: [],
    namedLocale: false,
    switchedLocale: false,
  }),
  update: {
    Committed: ($, { date }) =>
      $.evolve({
        date,
        commits: (commits) => [...commits, date === null ? "null" : DateTime.formatIsoDateUtc(date)],
      }),
    CommittedTime: ($, { time }) => $.evolve({ time, commits: (commits) => [...commits, time ?? "null"] }),
    NamedLocale: ($) => $.evolve({ namedLocale: true }),
    SwitchedLocale: ($) => $.evolve({ switchedLocale: true }),
  },
  view: (h, model) => {
    const p = h.props;
    const unavailable = new Set(p.unavailable);
    const field = DateField(h, {
      label: "Moving date",
      description: "The day the boxes arrive.",
      errorMessage: p.errorMessage ?? undefined,
      invalid: p.invalid,
      min: p.min === null ? undefined : day(p.min),
      max: p.max === null ? undefined : day(p.max),
      isDateUnavailable: (date) => unavailable.has(DateTime.formatIsoDateUtc(date)),
      props: {
        value: model.date,
        locale: model.switchedLocale ? "en-US" : model.namedLocale ? (p.provider ?? undefined) : undefined,
        name: "moving",
        required: p.required,
        disabled: p.disabled,
        readOnly: p.readOnly,
      },
      time: p.withTime
        ? {
            props: { value: model.time, name: "moving-time" },
            onEmit: { Committed: ({ time }) => Message.CommittedTime({ time }) },
          }
        : undefined,
      onEmit: { Committed: ({ date }) => Message.Committed({ date }) },
      view: (parts) =>
        parts
          .box(h.div)
          .children(
            parts.input(p.placeholder === null ? h.input : h.input.attr("placeholder", p.placeholder)),
            parts.timeField(h.input)
          ),
    });
    // The form never navigates, so Enter's implicit submission keeps the page.
    const body = h.form
      .attr("aria-label", "Move")
      .on("submit", () => undefined, { preventDefault: true })
      .children(
        FieldSet(h, {
          props: { disabled: p.setDisabled ? true : undefined },
          view: (set) => set.root(h.fieldset).children(set.legend(h.div).children("Plans"), field),
        }),
        h.button.attr("type", "button").children("After"),
        h.button
          .attr("type", "button")
          .on("click", Message.NamedLocale())
          .children(model.namedLocale ? "Locale named" : "Name the locale"),
        h.button
          .attr("type", "button")
          .on("click", Message.SwitchedLocale())
          .children(model.switchedLocale ? "Switched to en-US" : "Switch to en-US"),
        h.output.attr("aria-label", "Commits").children(model.commits.join(","))
      );
    return p.provider === null
      ? body
      : LocaleProvider(h, { props: { locale: p.provider }, view: () => body });
  },
});

const mount = (options: Partial<FixtureOptions> = {}) =>
  mountEffect((container, key) =>
    BrowserHost.mount(Fixture, { ...DEFAULTS, ...options }, container, { key })
  );

const input = () => page.getByRole("textbox", { name: "Moving date", exact: true });
const commits = () => page.getByRole("status", { name: "Commits" });
const after = () => page.getByRole("button", { name: "After" });
const form = (host: Element) => host.querySelector("form") ?? undefined;

describe("DateField names and value", () => {
  it("names the one input by its label and shows the value in en-US order", async () => {
    const { host } = mount();

    await expect.element(input()).toHaveValue("10/14/2021");
    await assertNoAxeViolations(host);
  });

  it("is described by its description", async () => {
    mount();

    await expect.element(input()).toHaveAccessibleDescription("The day the boxes arrive.");
  });

  it("commits the typed date on Enter and on blur, and reverts text that is no date", async () => {
    mount();

    await userEvent.fill(input(), "03/15/2008");
    await userEvent.keyboard("{Enter}");
    await expect.element(commits()).toHaveTextContent("2008-03-15");

    await userEvent.fill(input(), "2026-07-01");
    await userEvent.click(after());
    await expect.element(commits()).toHaveTextContent("2008-03-15,2026-07-01");
    await expect.element(input()).toHaveValue("07/01/2026");

    // February 30 does not exist, so the kit reverts it on blur. React Fuse constrains it to the
    // month's last day, which the decided single input does not do.
    await userEvent.fill(input(), "02/30/2026");
    await userEvent.click(after());
    await expect.element(input()).toHaveValue("07/01/2026");
    await expect.element(commits()).toHaveTextContent("2008-03-15,2026-07-01");
  });

  it("commits null once the text is cleared", async () => {
    mount();

    await userEvent.clear(input());
    await userEvent.click(after());
    await expect.element(commits()).toHaveTextContent("null");
    await expect.element(input()).toHaveValue("");
  });
});

describe("DateField validation", () => {
  it("shows React Fuse's words for a date before minValue, in the bound's two-digit form", async () => {
    mount({ value: null, min: "2026-07-01" });

    await expect.element(input()).not.toHaveAttribute("aria-invalid");
    await userEvent.fill(input(), "06/30/2026");
    await userEvent.click(after());
    await expect.element(input()).toHaveAttribute("aria-invalid", "true");
    await expect
      .element(input())
      .toHaveAccessibleDescription("The day the boxes arrive. Value must be 07/01/2026 or later.");
  });

  it("shows React Fuse's words for a date after maxValue", async () => {
    mount({ value: "2026-08-01", max: "2026-07-31" });

    await expect.element(page.getByText("Value must be 07/31/2026 or earlier.")).toBeVisible();
  });

  it("reports an unavailable date with React Aria's copy", async () => {
    mount({ value: "2021-10-15", unavailable: ["2021-10-15"] });

    await expect.element(page.getByRole("alert")).toHaveTextContent("Selected date unavailable.");
    await expect.element(input()).toHaveAttribute("aria-invalid", "true");
  });

  it("shows an explicit errorMessage in place of the built-in copy only once validation fails", async () => {
    mount({ value: "2021-10-14", min: "2021-10-01", errorMessage: "Pick a later day." });

    await expect.element(input()).not.toHaveAttribute("aria-invalid");
    expect(page.getByText("Pick a later day.").query()).toBeNull();
    await userEvent.fill(input(), "09/30/2021");
    await userEvent.click(after());
    await expect.element(page.getByRole("alert")).toHaveTextContent("Pick a later day.");
  });

  it("marks the box invalid with the consumer's copy when invalid is passed", async () => {
    const { host } = mount({ invalid: true, errorMessage: "Choose another date." });

    await expect.element(input()).toHaveAttribute("aria-invalid", "true");
    await expect.element(page.getByRole("alert")).toHaveTextContent("Choose another date.");
    expect(host.querySelector('[data-slot="field-group"]')?.getAttribute("data-invalid")).toBe("true");
  });
});

describe("DateField in forms", () => {
  it("keeps the custom validity the consumer's own mount gives the input while the date is valid", async () => {
    const Booked = Mount.make("Test.Booked", {}, (element: HTMLInputElement) =>
      Effect.sync(() => {
        element.setCustomValidity("That date is already booked.");
        element.setAttribute("data-booked", "");
        return Component.noop;
      })
    );
    const App = Html.component({
      name: "BookedDateField",
      model: Schema.Struct({}),
      message: Schema.Never,
    }).make({
      init: () => ({}),
      update: ($) => $.model,
      view: (h) =>
        h.form.children(
          DateField(h, {
            label: "Booking",
            props: { value: day("2021-10-14"), name: "booking" },
            view: (field) => field.input(h.input.onMount(Booked())),
          })
        ),
    });
    const { host } = mountEffect((container, key) => BrowserHost.mount(App, {}, container, { key }));
    const booking = page.getByRole("textbox", { name: "Booking", exact: true });
    await expect.element(booking).toHaveAttribute("data-booked", "");

    expect(host.querySelector("form")?.checkValidity()).toBe(false);
    expect(booking.element()).toHaveProperty("validationMessage", "That date is already booked.");
  });

  // A disabled or read-only input shows no message, so a bound that lifts while it is locked leaves
  // Fuse unable to tell its message from one the consumer wrote in the meantime until it unlocks.
  it.each([
    {
      outcome: "keeps the message the consumer wrote",
      lock: "disabled",
      booked: "That date is already booked.",
      expected: { message: "That date is already booked.", valid: false },
    },
    {
      outcome: "clears its own message",
      lock: "disabled",
      booked: null,
      expected: { message: "", valid: true },
    },
    {
      outcome: "clears its own message",
      lock: "readonly",
      booked: null,
      expected: { message: "", valid: true },
    },
  ] as const)(
    "$outcome when the bound lifts while the field is $lock",
    async ({ lock, booked, expected }) => {
      const Stage = Schema.Literals(["bounded", "locked", "unbounded", "unlocked"]);
      const App = Html.component({ name: "LockedBoundDateField", model: Stage, message: Stage }).make({
        init: () => "bounded",
        update: (_$, stage) => stage,
        view: (h, stage) => {
          const locked = stage === "locked" || stage === "unbounded";
          return h.form.children(
            DateField(h, {
              label: "Booking",
              props: {
                value: day("2021-10-14"),
                name: "booking",
                disabled: lock === "disabled" && locked,
                readOnly: lock === "readonly" && locked,
              },
              min: stage === "bounded" || stage === "locked" ? day("2021-10-15") : undefined,
              view: (field) => field.input(h.input),
            }),
            h.button.attr("type", "button").on("click", "locked").children("Lock"),
            h.button.attr("type", "button").on("click", "unbounded").children("Lift the bound"),
            h.button.attr("type", "button").on("click", "unlocked").children("Unlock")
          );
        },
      });
      const { host } = mountEffect((container, key) => BrowserHost.mount(App, {}, container, { key }));
      const booking = page.getByRole("textbox", { name: "Booking", exact: true });
      await expect.element(booking).toHaveProperty("validationMessage", "Value must be 10/15/2021 or later.");
      const element = booking.element();
      if (!(element instanceof HTMLInputElement)) throw new Error("Expected the booking input");

      await userEvent.click(page.getByRole("button", { name: "Lock" }));
      await expect.element(booking).toHaveAttribute(lock);
      if (booked !== null) element.setCustomValidity(booked);
      await userEvent.click(page.getByRole("button", { name: "Lift the bound" }));
      await expect.element(booking).not.toHaveAttribute("aria-invalid");
      await userEvent.click(page.getByRole("button", { name: "Unlock" }));
      await expect.element(booking).not.toHaveAttribute(lock);

      expect({ message: element.validationMessage, valid: form(host)?.checkValidity() }).toEqual(expected);
    }
  );

  it("submits the ISO value under its name", async () => {
    const { host } = mount();

    await expect.element(input()).toHaveValue("10/14/2021");
    expect(new FormData(form(host)).get("moving")).toBe("2021-10-14");
    await userEvent.fill(input(), "11/02/2021");
    await userEvent.click(after());
    await expect.element(commits()).toHaveTextContent("2021-11-02");
    expect(new FormData(form(host)).get("moving")).toBe("2021-11-02");
  });

  it("blocks a submit with a date before the minimum until a valid date commits", async () => {
    const { host } = mount({ value: "2021-10-14", min: "2021-10-15" });
    await expect.element(input()).toHaveAttribute("aria-invalid", "true");
    expect(form(host)?.checkValidity()).toBe(false);

    await userEvent.fill(input(), "10/20/2021");
    await userEvent.click(after());
    await expect.element(commits()).toHaveTextContent("2021-10-20");

    expect(form(host)?.checkValidity()).toBe(true);
  });

  it("blocks a submit with a required empty field", async () => {
    const { host } = mount({ value: null, required: true });

    await expect.element(input()).toBeRequired();
    expect(form(host)?.checkValidity()).toBe(false);
  });

  it("shows the locale's missing-value message for a required, invalid, empty field", async () => {
    mount({ value: null, required: true, invalid: true });

    await expect.element(page.getByRole("alert")).toHaveTextContent("Fill out this field.");
  });
});

describe("DateField locales", () => {
  it("keeps the focused text when the props name the provider's locale", async () => {
    mount({ provider: "nb-NO" });
    await userEvent.fill(input(), "20.10.2021");

    // The element's own click leaves focus in the input.
    const naming = page.getByRole("button", { name: "Name the locale" }).element();
    if (!(naming instanceof HTMLButtonElement)) throw new Error("Expected the locale button");
    naming.click();
    await expect.element(page.getByRole("button", { name: "Locale named" })).toBeInTheDocument();

    expect(input().element()).toHaveValue("20.10.2021");
    expect(input().element()).toHaveFocus();
  });

  it("drops a draft rather than reading it in a locale that arrives before blur", async () => {
    // nb-NO reads 10.12.2021 as 10 December, where en-US reads it as 12 October.
    mount({ provider: "nb-NO" });
    await userEvent.fill(input(), "10.12.2021");
    // The element's own click leaves focus in the input.
    const switching = page.getByRole("button", { name: "Switch to en-US" }).element();
    if (!(switching instanceof HTMLButtonElement)) throw new Error("Expected the switch button");
    switching.click();
    await expect.element(page.getByRole("button", { name: "Switched to en-US" })).toBeInTheDocument();
    input().element().blur();
    // The new locale remounts the input, which shows the model's date in en-US.
    await expect.element(input()).toHaveValue("10/14/2021");
    expect(commits().element().textContent).toBe("");
  });

  it.each([
    ["nb-NO", "14.10.2021"],
    ["sv-SE", "2021-10-14"],
    ["fi-FI", "14.10.2021"],
  ] as const)("writes the %s date order", async (provider, text) => {
    mount({ provider });

    await expect.element(input()).toHaveValue(text);
  });

  // React Fuse's empty segments read these letters, React Aria's per language.
  it.each([
    ["en-US", "mm/dd/yyyy"],
    ["nb-NO", "dd.mm.åååå"],
    ["sv-SE", "åååå-mm-dd"],
    ["fi-FI", "pp.kk.vvvv"],
  ] as const)("hints the %s date format in an empty input", async (provider, hint) => {
    mount({ provider, value: null });

    await expect.element(input()).toHaveAttribute("placeholder", hint);
  });

  it("shows the consumer's placeholder in place of the format hint", async () => {
    mount({ provider: "fi-FI", value: null, placeholder: "Pick a day" });

    await expect.element(input()).toHaveAttribute("placeholder", "Pick a day");
  });

  it("writes the bound message in the provider's words", async () => {
    mount({ provider: "nb-NO", value: "2021-09-30", min: "2021-10-01" });

    await expect.element(input()).toHaveAttribute("aria-invalid", "true");
    await expect
      .element(page.getByRole("alert"))
      .toHaveTextContent("Verdien må være 01.10.2021 eller senere.");
  });
});

describe("DateField states", () => {
  it("is disabled with nothing submitted, alone or inside a disabled FieldSet", async () => {
    const disabled = mount({ disabled: true });
    await expect.element(input()).toBeDisabled();
    expect(new FormData(form(disabled.host)).get("moving")).toBeNull();
    expect(disabled.host.querySelector('[data-slot="field-group"]')?.hasAttribute("data-disabled")).toBe(
      true
    );
    await disabled.stop();

    mount({ setDisabled: true });
    await expect.element(input()).toBeDisabled();
  });

  it("keeps a read-only input focusable and commits nothing", async () => {
    const { host } = mount({ readOnly: true });

    await userEvent.click(input());
    await expect.element(input()).toHaveFocus();
    await userEvent.keyboard("{Backspace}{Enter}");
    await userEvent.click(after());
    await expect.element(input()).toHaveValue("10/14/2021");
    expect(host.querySelector('[data-slot="field-group"]')?.hasAttribute("data-readonly")).toBe(true);
    await expect.element(commits()).toHaveTextContent("");
  });

  it("rings the box while the input has keyboard focus", async () => {
    const { host } = mount();
    const box = host.querySelector<HTMLElement>('[data-slot="field-group"]');
    if (box === null) throw new Error("Expected the box");
    const resting = getComputedStyle(box).boxShadow;

    await userEvent.click(after());
    await userEvent.keyboard("{Shift>}{Tab}{/Shift}");
    await expect.element(input()).toHaveFocus();
    expect(getComputedStyle(box).boxShadow).not.toBe(resting);
  });
});

describe("DateField time entry", () => {
  it("names the time input by the locale's word and the label, and commits its TimeOfDay", async () => {
    const { host } = mount({ withTime: true });
    const time = page.getByRole("textbox", { name: "Time, Moving date" });

    await expect.element(time).toHaveValue("2:30 PM");
    expect(host.querySelector('[data-slot="field-group"]')?.contains(time.element())).toBe(true);
    await userEvent.fill(time, "09:15");
    await userEvent.click(after());
    await expect.element(commits()).toHaveTextContent("09:15");
    expect(new FormData(form(host)).get("moving-time")).toBe("09:15");
    await assertNoAxeViolations(host);
  });
});
