import { describe, expect, it } from "vitest";
import { page, userEvent } from "vitest/browser";

import "../dist/styles.css";
import "../dist/themes.css";
import {
  after,
  dayButton,
  dialog,
  endInput,
  events,
  form,
  formFields,
  mount,
  presetGroup,
  startInput,
  trigger,
  typeInto,
} from "./date-range-picker-fixture";

// Unit under test: the DateRangePicker's typed draft, its presets, its calendar's range in
// progress and its form fields. Oracles: React Fuse's DateRangePicker, which blocks a submit while
// its ends make no valid range, drops a draft once the consumer's value replaces it, keeps the
// selection when a preset fails, starts each popup with no range in progress, and submits its time
// fields whether the popup is open or not; and the HTML form's own constraint validation.

/**
 * Presses a key on After, in the form, without moving focus, as a consumer's own update would land.
 * The kit's input takes its own keys, so the press starts outside it.
 */
const press = async (key: string) => {
  after().element().focus();
  await userEvent.keyboard(`{${key}}`);
};

describe("DateRangePicker typed draft", () => {
  it("blocks a submit while the typed ends make no valid range, and keeps them shown", async () => {
    mount({ saveButton: true });
    await typeInto(endInput(), "10/01/2026");
    await expect.poll(() => events().element().textContent).toBe("cleared");

    await userEvent.click(page.getByRole("button", { name: "Save" }));

    expect(events().element().textContent).toBe("cleared");
    expect(form().checkValidity()).toBe(false);
    await expect.element(startInput()).toHaveValue("10/05/2026");
    await expect.element(endInput()).toHaveValue("10/01/2026");

    await typeInto(endInput(), "10/12/2026");
    await userEvent.click(page.getByRole("button", { name: "Save" }));
    await expect
      .poll(() => events().element().textContent)
      .toBe("cleared,picked 2026-10-05..2026-10-12,submit from=2026-10-05&to=2026-10-12");
  });

  it("shows nothing once the consumer clears a range it took from a typed end", async () => {
    mount();
    await typeInto(endInput(), "10/12/2026");
    await expect.poll(() => events().element().textContent).toBe("picked 2026-10-05..2026-10-12");

    await press("F4");

    await expect.element(startInput()).toHaveValue("");
    await expect.element(endInput()).toHaveValue("");
    expect(formFields()).toBe("from=&to=");
  });

  it("drops typed ends the consumer cleared once it sets another range, and shows nothing after a later clear", async () => {
    mount();
    await typeInto(endInput(), "10/01/2026");
    await expect.element(endInput()).toHaveValue("10/01/2026");

    await press("F8");
    await expect.element(startInput()).toHaveValue("10/26/2026");
    await press("F4");

    await expect.element(startInput()).toHaveValue("");
    await expect.element(endInput()).toHaveValue("");
  });

  it("shows nothing once the consumer clears a range after it refused the typed ends' Picked", async () => {
    mount({ declinePick: true });
    await typeInto(endInput(), "10/12/2026");
    await expect.poll(() => events().element().textContent).toBe("picked 2026-10-05..2026-10-12");

    await press("F4");

    await expect.element(startInput()).toHaveValue("");
    await expect.element(endInput()).toHaveValue("");
    expect(formFields()).toBe("from=&to=");
  });

  it("shows the range the consumer restores after it took the typed ends' clear", async () => {
    mount();
    await typeInto(endInput(), "10/01/2026");
    await expect.poll(() => events().element().textContent).toBe("cleared");
    await expect.element(endInput()).toHaveValue("10/01/2026");

    await press("F7");

    await expect.element(endInput()).toHaveValue("10/09/2026");
    expect(formFields()).toBe("from=2026-10-05&to=2026-10-09");
    expect(form().checkValidity()).toBe(true);
  });

  it("keeps a half-typed range while a locale option replaces the provider's default", async () => {
    mount({ start: null, end: null });
    await typeInto(startInput(), "10/05/2026");

    await press("F9");
    await typeInto(endInput(), "10/09/2026");

    await expect.poll(() => events().element().textContent).toBe("picked 2026-10-05..2026-10-09");
  });
});

describe("DateRangePicker locale", () => {
  it("drops a typed end rather than reading it in a locale that arrives before blur", async () => {
    // nb-NO reads 10.12.2026 as 10 December, where en-US reads it as 12 October.
    mount({ provider: "nb-NO" });
    await userEvent.fill(page.getByRole("textbox", { name: "Sluttdato, Stay", exact: true }), "10.12.2026");
    // F9 on the form passes the en-US locale while the end input keeps focus.
    form().dispatchEvent(new KeyboardEvent("keydown", { key: "F9", bubbles: true }));
    await expect
      .element(page.getByRole("textbox", { name: "End Date, Stay", exact: true }))
      .toBeInTheDocument();
    await userEvent.click(after());
    // The new locale remounts the end, which shows the consumer's range in en-US.
    await expect.element(endInput()).toHaveValue("10/09/2026");
    expect(events().element().textContent).toBe("");
  });
});

describe("DateRangePicker presets", () => {
  it("leaves the range alone when a preset's range is invalid", async () => {
    mount({ start: "2026-10-19", end: "2026-10-23", min: "2026-10-12", presets: true });
    await userEvent.click(trigger());

    await userEvent.click(presetGroup().getByText("This week"));

    expect(events().element().textContent).toBe("open trigger-press");
    await expect.element(startInput()).toHaveValue("10/19/2026");
    await expect.element(endInput()).toHaveValue("10/23/2026");
  });

  it("leaves a half-typed range alone when a preset's range is invalid", async () => {
    mount({ start: null, end: null, min: "2026-10-12", presets: true });
    await typeInto(startInput(), "10/14/2026");
    await userEvent.click(trigger());

    await userEvent.click(presetGroup().getByText("This week"));

    expect(events().element().textContent).toBe("open trigger-press");
    await expect.element(startInput()).toHaveValue("10/14/2026");
  });

  it("leaves the range alone when a preset lists its end before its start", async () => {
    mount({ presets: true, reversedPreset: true });
    await userEvent.click(trigger());

    await userEvent.click(presetGroup().getByText("This week"));

    expect(events().element().textContent).toBe("open trigger-press");
    expect(formFields()).toBe("from=2026-10-05&to=2026-10-09");
  });

  it("adds no preset to the form's fields", async () => {
    // The range is This week's, so its radio is checked.
    mount({ end: "2026-10-11", presets: true });
    await userEvent.click(trigger());
    await expect.element(presetGroup().getByRole("radio", { name: "This week" })).toBeChecked();

    expect(formFields()).toBe("from=2026-10-05&to=2026-10-11");
  });

  it("moves between presets with the arrow keys", async () => {
    mount({ presets: true });
    await userEvent.click(trigger());
    presetGroup().getByRole("radio", { name: "This week" }).element().focus();

    await userEvent.keyboard("{ArrowDown}");

    await expect.element(presetGroup().getByRole("radio", { name: "Autumn break" })).toHaveFocus();
    await expect
      .poll(() => events().element().textContent)
      .toBe("open trigger-press,picked 2026-10-19..2026-10-23");
  });
});

describe("DateRangePicker calendar session", () => {
  // Escape on a day drops the first pressed day without closing, as the kit's RangeCalendar does,
  // so the popup closes here by the trigger and by a press on After, which takes focus first.
  it.each([
    ["trigger-press", () => userEvent.click(trigger())],
    ["focus-out", () => userEvent.click(after())],
  ] as const)(
    "drops the first pressed day when the popup closes on %s, and keeps the inputs mounted",
    async (reason, close) => {
      mount();
      const start = startInput().element();
      await userEvent.click(trigger());
      await userEvent.click(dayButton("Monday, October 12, 2026"));
      await close();
      await userEvent.click(trigger());

      await userEvent.click(dayButton("Wednesday, October 14, 2026"));

      expect(events().element().textContent).toBe(`open trigger-press,close ${reason},open trigger-press`);
      expect(startInput().element()).toBe(start);
    }
  );

  it("opens again on the range's month after the calendar paged away and the popup closed", async () => {
    mount();
    await userEvent.click(trigger());
    await userEvent.click(page.getByRole("button", { name: "Next" }));
    await expect.element(dialog().getByRole("heading", { name: "November 2026" })).toBeVisible();
    await userEvent.click(trigger());

    await userEvent.click(trigger());

    await expect.element(dialog().getByRole("heading", { name: "October 2026" })).toBeVisible();
    await expect
      .element(page.getByRole("button", { name: /Monday, October 5, 2026 selected$/u }))
      .toHaveFocus();
  });

  it("drops the first pressed day when the popup closes while disabled", async () => {
    mount({ fenceOnMonth: true });
    await userEvent.click(trigger());
    await userEvent.click(dayButton("Monday, October 12, 2026"));
    // The month the Next press asks for disables the picker and closes it, so the close finds the
    // first day hidden, as the kit hides it while disabled.
    await userEvent.click(page.getByRole("button", { name: "Next" }));
    await expect.element(dialog()).not.toBeInTheDocument();
    await press("F6");
    await expect.element(trigger()).toBeEnabled();
    await userEvent.click(trigger());

    // A first day still held would name the day as the preview's end, so the name is matched by its start.
    await userEvent.click(page.getByRole("button", { name: /^Wednesday, November 4, 2026/u }));

    expect(events().element().textContent).toBe("open trigger-press,open trigger-press");
  });

  it("keeps the inputs, the trigger and the popup when a preset replaces the range", async () => {
    mount({ presets: true });
    const start = startInput().element();
    const button = trigger().element();
    await userEvent.click(trigger());
    const popup = dialog().element();

    await userEvent.click(presetGroup().getByText("Autumn break"));

    expect(startInput().element()).toBe(start);
    expect(trigger().element()).toBe(button);
    expect(dialog().element()).toBe(popup);
    await expect.element(presetGroup().getByRole("radio", { name: "Autumn break" })).toHaveFocus();
  });

  it("drops the first pressed day when a preset replaces the range", async () => {
    mount({ presets: true });
    await userEvent.click(trigger());
    await userEvent.click(dayButton("Monday, October 12, 2026"));
    await userEvent.click(presetGroup().getByText("Autumn break"));

    await userEvent.click(dayButton("Wednesday, October 14, 2026"));

    expect(events().element().textContent).toBe("open trigger-press,picked 2026-10-19..2026-10-23");
  });
});

describe("DateRangePicker read-only forms", () => {
  // React Fuse's ends submit from inputs that are never read-only, so a read-only picker whose
  // range is reversed still blocks the submit.
  it("blocks a submit while a read-only picker holds a reversed range", () => {
    mount({ start: "2026-10-09", end: "2026-10-05", readOnly: true });

    expect(form().checkValidity()).toBe(false);
  });

  it("lets a read-only picker with a valid range submit", () => {
    mount({ readOnly: true });

    expect(form().checkValidity()).toBe(true);
  });

  it("blocks a submit while a read-only required picker holds no range", () => {
    mount({ start: null, end: null, readOnly: true, required: true });

    expect(form().checkValidity()).toBe(false);
  });
});

describe("DateRangePicker time fields", () => {
  it("submits the named times with the popup closed and open, once each", async () => {
    mount({ withTime: true });
    expect(formFields()).toBe("from=2026-10-05&to=2026-10-09&checkIn=14%3A00&checkOut=11%3A00");

    await userEvent.click(trigger());
    await expect.element(page.getByRole("textbox", { name: "Start time, Stay" })).toBeVisible();

    expect(new URLSearchParams(formFields()).getAll("checkIn")).toEqual(["14:00"]);
    expect(new URLSearchParams(formFields()).getAll("checkOut")).toEqual(["11:00"]);
  });

  // The picker sits after the form it names, so only `form` ties its fields to the form.
  it("blocks the named form's submit while the popup with a required empty time is open", async () => {
    mount({ withTime: true, timeRequired: true, externalForm: true });

    await userEvent.click(trigger());
    await expect.element(page.getByRole("textbox", { name: "Start time, Stay" })).toBeVisible();

    expect(form().checkValidity()).toBe(false);
    expect(new URLSearchParams(formFields()).getAll("checkIn")).toEqual([""]);
  });

  it("blocks the named form's submit while the popup is closed and a required time is empty", () => {
    mount({ withTime: true, timeRequired: true, externalForm: true });

    expect(form().checkValidity()).toBe(false);
  });

  it("checks required times that name no form against the form the picker names", async () => {
    mount({ withTime: true, timeRequired: true, externalForm: true, inheritTimeForm: true });
    expect(form().checkValidity()).toBe(false);
    expect(formFields()).toBe("from=2026-10-05&to=2026-10-09&checkIn=&checkOut=");

    await userEvent.click(trigger());
    await expect.element(page.getByRole("textbox", { name: "Start time, Stay" })).toBeVisible();

    expect(form().checkValidity()).toBe(false);
  });
});
