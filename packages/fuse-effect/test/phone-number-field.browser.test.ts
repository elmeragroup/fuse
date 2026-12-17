import * as Effect from "effect/Effect";
import * as HtmlHydrate from "effect/ui/html/HtmlHydrate";
import * as HtmlServer from "effect/ui/html/HtmlServer";
import { describe, expect, it, onTestFinished, vi } from "vitest";
import { commands, page, userEvent } from "vitest/browser";

import { assertNoAxeViolations } from "../../fuse/test/axe.ts";
import { waitForPopupSettled } from "../../fuse/test/popup-settled.ts";
import "../dist/styles.css";
import "../dist/themes.css";
import { serveAndHydrate } from "./hydrate";
import {
  countrySearch,
  events,
  mountPhone,
  PHONE_DEFAULTS,
  PhoneFixture,
  openPicker,
  pastePhoneText,
  phoneInput,
  roleNamed,
  selectCountry,
  submission,
} from "./phone-number-field-fixture";

// Expectations come from React Fuse's phone-number-field, phone-form, phone-reset and
// phone-state.clipboard browser suites. The phone editor's own rules, #1337, #1349 and #1350
// among them, run in fuse-core's unit suites, which both renderers share; the cases at the end
// drive those three through this component.
//
// React Fuse cases with no counterpart here, each for a reason the compatibility record gives:
// - an uncontrolled number, its `defaultValue` and its native form reset: the number is always
//   the consumer's;
// - `Suspense`, `Activity`, `StrictMode` and hydration: React's boundaries and server rendering;
// - `Form` errors under `name` and a surrounding `Field.Root`: the kit's Field reads no `Form`
//   errors by name, so the consumer passes `invalid` and `errorMessage`;
// - names resolved only for the selected country until the first open: the kit filters by every
//   item's label.

const SELECT_COUNTRY_COPY = {
  "nb-NO": "Velg land",
  "sv-SE": "Välj land",
  "en-US": "Select country",
  "fi-FI": "Valitse maa",
} as const;

const NORWAY = { "nb-NO": "Norge", "sv-SE": "Norge", "en-US": "Norway", "fi-FI": "Norja" } as const;

const SEARCH_COUNTRIES_COPY = {
  "nb-NO": "Søk etter land",
  "sv-SE": "Sök efter länder",
  "en-US": "Search countries",
  "fi-FI": "Hae maita",
} as const;

const NO_COUNTRIES_COPY = {
  "nb-NO": "Ingen land funnet.",
  "sv-SE": "Inga länder hittades.",
  "en-US": "No countries found.",
  "fi-FI": "Maita ei löytynyt.",
} as const;

const LOCALES = ["nb-NO", "sv-SE", "en-US", "fi-FI"] as const;

/** The field box around the number input. */
const fieldBox = (name = "Mobile"): HTMLElement => {
  const group = phoneInput(name).closest('[role="group"]');
  if (!(group instanceof HTMLElement)) throw new Error(`expected the field box around ${name}`);
  return group;
};

/** The flag codes of the open list's rows, in order. */
const optionFlagCodes = (): ReadonlyArray<string> =>
  page
    .getByRole("option")
    .elements()
    .map(
      (option) => /\/([A-Z]{2})\.svg/.exec(option.querySelector("img")?.getAttribute("src") ?? "")?.[1] ?? ""
    );

/** The flag code of the row the search box's `aria-activedescendant` points at. */
const highlightedFlagCode = (search: string): string | undefined => {
  const id = countrySearch(search).getAttribute("aria-activedescendant");
  const src =
    id === null ? null : (document.getElementById(id)?.querySelector("img")?.getAttribute("src") ?? null);
  return src === null ? undefined : /\/([A-Z]{2})\.svg/.exec(src)?.[1];
};

/**
 * Appends a host inset 40px from the viewport's edges, so the popup's collision padding does not
 * move the popup, and removes it when the test ends.
 */
const insetHost = (width?: string): HTMLElement => {
  const inset = document.createElement("div");
  inset.style.padding = "0 40px";
  if (width !== undefined) inset.style.width = width;
  document.body.append(inset);
  onTestFinished(() => inset.remove());
  return inset;
};

/** The open list's row for `country` and the name inside it, the row's last span. */
const countryRow = (country: string) => {
  const row = page.getByRole("option", { name: country, exact: false }).element();
  const name = row.querySelector("span:last-of-type");
  if (!(row instanceof HTMLElement) || !(name instanceof HTMLElement)) {
    throw new Error(`expected the ${country} row's name`);
  }
  return { row, name };
};

const closePicker = async () => {
  await userEvent.keyboard("{Escape}");
  await vi.waitFor(() => {
    expect(page.getByRole("listbox").query()).toBeNull();
  });
};

const pressSteer = (label: string) => userEvent.click(roleNamed("button", label));

describe("PhoneNumberField", () => {
  it("names the country trigger independently of the field label", () => {
    mountPhone();
    expect(roleNamed("button", "+47 Norway").getAttribute("data-slot")).toBe(
      "phone-number-field-country-trigger"
    );
    expect(page.getByRole("button", { name: "Mobile", exact: true }).query()).toBeNull();
    expect(phoneInput()).toHaveProperty("inputMode", "tel");
  });

  it.each([
    { source: "the field label", options: {} },
    { source: "aria-label without a label", options: { label: null, ariaLabel: "Mobile" } },
    { source: "aria-labelledby without a label", options: { label: null, labelledBy: true } },
  ])("names the group around the country picker and the number from $source", ({ options }) => {
    mountPhone(options);
    expect(roleNamed("group", "Mobile")).toBe(fieldBox());
    expect(roleNamed("group", "Mobile").contains(roleNamed("button", "+47 Norway"))).toBe(true);
  });

  it("describes the number input with the description", async () => {
    mountPhone({ description: "Used for delivery updates." });
    await expect.element(phoneInput()).toHaveAccessibleDescription("Used for delivery updates.");
  });

  it("puts no aria-readonly on the read-only trigger, which the button role does not support", async () => {
    const { host } = mountPhone({ readOnly: true });
    expect(roleNamed("button", "+47 Norway").hasAttribute("aria-readonly")).toBe(false);
    await assertNoAxeViolations(host);
  });

  it("selects a country from the keyboard, closes, updates the dial code, and focuses the number input", async () => {
    mountPhone();
    expect(roleNamed("button", "+47 Norway").textContent).toContain("+47");
    await selectCountry("Sweden");
    await vi.waitFor(() => {
      expect(roleNamed("button", "+46 Sweden").textContent).toContain("+46");
    });
    await expect.element(page.getByRole("textbox", { name: "Mobile", exact: true })).toHaveFocus();
    expect(events()).toEqual(["country:SE"]);
  });

  it("returns the highlight to a country when the pointer moves within its row after an arrow key", async () => {
    mountPhone({ countries: ["DK", "NO", "SE"], defaultCountryCode: "DK" });
    await openPicker("+45 Denmark");
    await commands.movePointerTo(1, 1);
    const sweden = page.getByRole("option", { name: "Sweden", exact: false });
    await userEvent.hover(sweden);
    await expect.element(sweden).toHaveAttribute("data-highlighted");
    await userEvent.keyboard("{ArrowUp}");
    const norway = page.getByRole("option", { name: "Norway", exact: false });
    await expect.element(norway).toHaveAttribute("data-highlighted");

    const row = sweden.element().getBoundingClientRect();
    await commands.movePointerTo(row.left + row.width / 2 + 5, row.top + row.height / 2);
    await userEvent.keyboard("{Enter}");
    await vi.waitFor(() => expect(page.getByRole("listbox").query()).toBeNull());
    expect(events()).toEqual(["country:SE"]);
  });

  it("opens the popup under the field box, at its start and width", async () => {
    mountPhone({}, insetHost());
    await openPicker();
    // The positioner holds the popup's place; the popup itself scales in from it as it opens.
    const positioner = roleNamed("dialog", "Select country").parentElement;
    if (positioner === null) throw new Error("expected the popup's positioner");
    const box = fieldBox().getBoundingClientRect();
    const placed = positioner.getBoundingClientRect();
    // React Fuse's ComboboxContent: anchored to the field box, `align="start"`, below it, and as
    // wide as its anchor.
    expect(placed.left).toBeCloseTo(box.left, 0);
    expect(placed.width).toBeCloseTo(box.width, 0);
    expect(placed.top).toBeGreaterThan(box.bottom);
  });

  // At 9rem the room beside the flag and dial code is narrower than "Grenadines".
  it.each([
    ["at the default width", undefined, false],
    ["in a 9rem field", "9rem", true],
  ])("shows a long country name in full inside its row %s", async (_, width, wraps) => {
    // Norway stays selected, so the two rows measured here end with their names.
    mountPhone({ countries: ["NO", "SE", "VC"] }, insetHost(width));
    await openPicker();
    await waitForPopupSettled();
    const vincent = countryRow("St. Vincent & Grenadines");
    const row = vincent.row.getBoundingClientRect();
    const contentEnd = row.right - Number.parseFloat(getComputedStyle(vincent.row).paddingRight);
    expect(vincent.name.scrollWidth).toBeLessThanOrEqual(vincent.name.clientWidth);
    expect(vincent.name.getBoundingClientRect().right).toBeLessThanOrEqual(contentEnd + 1);
    // A name that fits stays on one line, so its row is as tall as Sweden's.
    expect(row.height > countryRow("Sweden").row.getBoundingClientRect().height).toBe(wraps);
  });

  it("ends its container as the last child, so last:, space-y-* and divide-y treat it as a field", () => {
    mountPhone();
    const root = phoneInput().closest('[data-slot="field"]');
    expect(root?.matches(":last-child")).toBe(true);
  });

  it("keeps the country search box focused and the picker open through a click on its icon", async () => {
    mountPhone();
    await openPicker();
    const search = countrySearch("Search countries");
    const addon = search
      .closest('[data-slot="input-group"]')
      ?.querySelector('[data-slot="input-group-addon"]');
    if (!(addon instanceof HTMLElement)) throw new Error("expected the search box's addon");
    await expect.element(search).toHaveFocus();
    await userEvent.click(addon);
    await expect.element(search).toHaveFocus();
    expect(page.getByRole("listbox").query()).not.toBeNull();
  });

  it("submits E.164 from the hidden input and keeps the formatted display name", async () => {
    mountPhone();
    await userEvent.fill(phoneInput(), "41234567");
    await vi.waitFor(() => {
      expect(submission().get("phone")).toBe("+4741234567");
    });
    expect(phoneInput()).toHaveProperty("name", "phone-display-value");
    expect(submission().get("phone-display-value")).toBe("41234567");
    expect(events()).toEqual(["value:+4741234567"]);
  });

  it("does not submit the phone form on Enter with no matching country", async () => {
    const { host } = mountPhone({ value: "+4741234567", required: true });
    const form = host.querySelector("form");
    if (form === null) throw new Error("Expected the phone form");
    const submitted = vi.fn((event: SubmitEvent) => event.preventDefault());
    form.addEventListener("submit", submitted);
    await openPicker();
    await userEvent.fill(countrySearch("Search countries"), "zzzz");
    await expect.element(page.getByText("No countries found.")).toBeVisible();
    await userEvent.keyboard("{Enter}");
    expect(submitted).toHaveBeenCalledTimes(0);
  });

  it.each([
    ["an attribute on its builder", false],
    ["a forward hook", true],
  ])(
    "posts the canonical number to the same external form as the visible input, named by %s",
    (_, formForward) => {
      const form = document.createElement("form");
      form.id = "external-phone-form";
      document.body.append(form);
      onTestFinished(() => form.remove());
      mountPhone({ formId: form.id, formForward, value: "+4741234567" });
      expect(phoneInput().form).toBe(form);
      const data = new FormData(form);
      expect(data.get("phone-display-value")).toBe("41234567");
      expect(data.get("phone")).toBe("+4741234567");
    }
  );

  it("blocks an empty required submit, focuses the number input, and allows it once filled", async () => {
    mountPhone({ required: true });
    const form = page.getByRole("form", { name: "Phone form" }).element();
    if (!(form instanceof HTMLFormElement)) throw new Error("expected the form");
    expect(phoneInput()).toHaveProperty("required", true);
    expect(form.checkValidity()).toBe(false);
    await userEvent.click(roleNamed("button", "Save"));
    await expect.element(page.getByRole("textbox", { name: "Mobile", exact: true })).toHaveFocus();
    await userEvent.fill(phoneInput(), "41234567");
    await vi.waitFor(() => {
      expect(form.checkValidity()).toBe(true);
    });
  });

  it("submits no key when name is unset", async () => {
    mountPhone({ name: null });
    await userEvent.fill(phoneInput(), "41234567");
    await vi.waitFor(() => {
      expect(phoneInput().value).toBe("41234567");
    });
    expect([...submission().keys()]).toEqual([]);
  });

  it("shows an invalid field's error as an alert and marks the field box", () => {
    mountPhone({ invalid: true, error: "Enter a mobile number." });
    expect(page.getByRole("alert").element().textContent).toBe("Enter a mobile number.");
    expect(fieldBox().getAttribute("aria-invalid")).toBe("true");
    expect(phoneInput().getAttribute("aria-invalid")).toBe("true");
  });

  it("disables the trigger and the input of a disabled field, and submits nothing", () => {
    mountPhone({ disabled: true, value: "+4741234567" });
    expect(phoneInput()).toHaveProperty("disabled", true);
    expect(roleNamed("button", "+47 Norway")).toHaveProperty("disabled", true);
    expect([...submission().keys()]).toEqual([]);
  });

  it("disables the picker with a disabled FieldSet around the field", () => {
    mountPhone({ fieldDisabled: true });
    expect(phoneInput()).toHaveProperty("disabled", true);
    expect(roleNamed("button", "+47 Norway")).toHaveProperty("disabled", true);
  });

  it("keeps a read-only field focusable and its number unchanged", async () => {
    mountPhone({ readOnly: true, value: "41234567" });
    const locked = phoneInput();
    expect(locked).toHaveProperty("readOnly", true);
    locked.focus();
    expect(document.activeElement).toBe(locked);
    await userEvent.keyboard("9");
    expect(locked).toHaveProperty("value", "41234567");
    pastePhoneText("+46701234567");
    expect(locked).toHaveProperty("value", "41234567");
    expect(events()).toEqual([]);
  });

  it("ignores a paste while read-only or disabled and takes one again once editable", async () => {
    mountPhone({
      value: "41234567",
      steers: [
        { label: "Lock", readOnly: true },
        { label: "Disable", readOnly: false, disabled: true },
        { label: "Unlock", readOnly: false, disabled: false },
      ],
    });
    await pressSteer("Lock");
    pastePhoneText("+46701234567");
    expect(phoneInput().value).toBe("41234567");
    await pressSteer("Disable");
    pastePhoneText("+46701234567");
    expect(phoneInput().value).toBe("41234567");
    expect(submission().has("phone")).toBe(false);
    await pressSteer("Unlock");
    pastePhoneText("+46701234567");
    await vi.waitFor(() => {
      expect(phoneInput().value).toBe("701234567");
    });
    expect(submission().get("phone")).toBe("+46701234567");
    // The proposal tells its number at once and the country the field then shows, as React Fuse
    // calls `onChange` from the proposal and `onCountryChange` from the commit.
    expect(events()).toEqual(["value:+46701234567", "country:SE"]);
  });

  it.each(LOCALES)(
    "draws the %s dictionary's strings and names the trigger's country in it",
    async (locale) => {
      mountPhone({ provider: locale });
      const trigger = `+47 ${NORWAY[locale]}`;
      await expect
        .element(roleNamed("button", trigger))
        .toHaveAccessibleDescription(SELECT_COUNTRY_COPY[locale]);
      await openPicker(trigger);
      expect(roleNamed("dialog", SELECT_COUNTRY_COPY[locale])).toBeTruthy();
      await userEvent.fill(countrySearch(SEARCH_COUNTRIES_COPY[locale]), "zzzz");
      await vi.waitFor(() => {
        expect(page.getByText(NO_COUNTRIES_COPY[locale], { exact: true }).query()).not.toBeNull();
      });
    }
  );

  it("lets override labels win over the dictionary", async () => {
    mountPhone({
      provider: "nb-NO",
      selectCountryLabel: "Pick a country",
      searchCountriesLabel: "Filter countries",
      noCountriesFoundText: "Nothing here.",
    });
    await expect.element(roleNamed("button", "+47 Norge")).toHaveAccessibleDescription("Pick a country");
    await openPicker("+47 Norge");
    expect(roleNamed("dialog", "Pick a country")).toBeTruthy();
    await userEvent.fill(countrySearch("Filter countries"), "zzzz");
    await vi.waitFor(() => {
      expect(page.getByText("Nothing here.", { exact: true }).query()).not.toBeNull();
    });
  });
});

describe("PhoneNumberField country order", () => {
  it("lists rows by localized name from the first open, keeps an open picker's order, and re-sorts at the next open", async () => {
    mountPhone({
      provider: "sv-SE",
      metadata: "three",
      defaultCountryCode: "AT",
      steers: [
        { label: "Norwegian", provider: "nb-NO" },
        { label: "Add Germany", metadata: "withGermany" },
      ],
    });
    await openPicker("+43 Österrike");
    // Sydafrika, Åland, Österrike
    expect(optionFlagCodes()).toEqual(["ZA", "AX", "AT"]);
    expect(page.getByRole("option", { selected: true }).element().textContent).toContain("Österrike");
    await expect.poll(() => highlightedFlagCode(SEARCH_COUNTRIES_COPY["sv-SE"])).toBe("AT");
    await closePicker();
    await pressSteer("Norwegian");
    await openPicker("+43 Østerrike");
    // Sør-Afrika, Østerrike, Åland
    expect(optionFlagCodes()).toEqual(["ZA", "AT", "AX"]);
    await expect.poll(() => highlightedFlagCode(SEARCH_COUNTRIES_COPY["nb-NO"])).toBe("AT");
    await closePicker();
    await pressSteer("Add Germany");
    await openPicker("+43 Østerrike");
    // Sør-Afrika, Tyskland, Østerrike, Åland
    expect(optionFlagCodes()).toEqual(["ZA", "DE", "AT", "AX"]);
    await expect.poll(() => highlightedFlagCode(SEARCH_COUNTRIES_COPY["nb-NO"])).toBe("AT");
    expect(events()).toEqual([]);
  });

  it("selects the sorted row the keyboard lands on", async () => {
    mountPhone({ provider: "sv-SE", metadata: "three", defaultCountryCode: "AT" });
    await openPicker("+43 Österrike");
    // From Österrike, the last row, ArrowUp lands on Åland.
    await userEvent.keyboard("{ArrowUp}{Enter}");
    await vi.waitFor(() => {
      expect(page.getByRole("listbox").query()).toBeNull();
    });
    expect(events()).toEqual(["country:AX"]);
  });

  it("offers only the listed countries and falls back from a default outside them", async () => {
    mountPhone({ countries: ["SE", "NO", "FI"], defaultCountryCode: "DK" });
    expect(roleNamed("button", "+47 Norway").textContent).toContain("+47");
    await openPicker();
    // Finland, Norway, Sweden: name order, not the list's.
    expect(optionFlagCodes()).toEqual(["FI", "NO", "SE"]);
  });

  it("shows one country's flag and dial code as plain context, with no picker", () => {
    mountPhone({ countries: ["SE"] });
    expect(page.getByRole("button", { name: "+46 Sweden" }).query()).toBeNull();
    const addon = fieldBox().querySelector('[data-slot="input-group-addon"]');
    expect(addon?.textContent).toBe("+46Sweden");
  });
});

describe("PhoneNumberField caret", () => {
  it("keeps the caret where a mid-number edit leaves it while formatOnType reformats", async () => {
    mountPhone({ formatOnType: true });
    const input = phoneInput();
    input.focus();
    for (const key of "91234567") await userEvent.keyboard(key);
    await expect.element(input).toHaveValue("91 23 45 67");

    // Backspace after "91 2" removes the 2; formatting regroups the rest, and the caret stays
    // after "91", not at the end where a rewritten value would leave it.
    input.setSelectionRange(4, 4);
    await userEvent.keyboard("{Backspace}");
    await expect.element(input).toHaveValue("91 34 56 7");
    expect([input.selectionStart, input.selectionEnd]).toEqual([2, 2]);
    await userEvent.keyboard("5");
    await expect.element(input).toHaveValue("91 53 45 67");
    // The 5 went in after "91 ", so the caret sits after it: offset 4.
    expect([input.selectionStart, input.selectionEnd]).toEqual([4, 4]);
    expect(submission().get("phone")).toBe("+4791534567");
  });

  it("puts an edit's caret back once, and leaves the caret where the user moves it on later renders", async () => {
    mountPhone({ formatOnType: true });
    const input = phoneInput();
    input.focus();
    for (const key of "91234567") await userEvent.keyboard(key);
    input.setSelectionRange(4, 4);
    await userEvent.keyboard("{Backspace}");
    await expect.element(input).toHaveValue("91 34 56 7");
    expect([input.selectionStart, input.selectionEnd]).toEqual([2, 2]);

    input.setSelectionRange(0, 0);
    await userEvent.keyboard("{Shift}");
    await expect.element(page.getByText("Commits 1")).toBeInTheDocument();
    expect(input.value).toBe("91 34 56 7");
    expect([input.selectionStart, input.selectionEnd]).toEqual([0, 0]);
  });
});

describe("PhoneNumberField Updated", () => {
  /** Puts the caret after "41 " in "41 23 45 67" and deletes the separator before it. */
  const deleteFirstSeparator = async (input: HTMLInputElement) => {
    input.setSelectionRange(3, 3);
    await userEvent.keyboard("{Backspace}");
  };

  it("emits nothing when deleting a separator keeps the number, and keeps the caret", async () => {
    mountPhone({ formatOnType: true });
    const input = phoneInput();
    input.focus();
    for (const key of "41234567") await userEvent.keyboard(key);
    await expect.element(input).toHaveValue("41 23 45 67");
    expect(events().at(-1)).toBe("value:+4741234567");
    const before = events().length;

    await deleteFirstSeparator(input);
    await expect.element(input).toHaveValue("41 23 45 67");
    expect([input.selectionStart, input.selectionEnd]).toEqual([2, 2]);
    expect(events()).toHaveLength(before);
  });

  it("still tells a parent that stores national digits when an edit keeps the number", async () => {
    mountPhone({ formatOnType: true, value: "41234567", storesNational: true });
    const input = phoneInput();
    await expect.element(input).toHaveValue("41 23 45 67");
    input.focus();
    await deleteFirstSeparator(input);
    await expect.element(input).toHaveValue("41 23 45 67");
    expect([input.selectionStart, input.selectionEnd]).toEqual([2, 2]);
    expect(events()).toEqual(["value:+4741234567"]);
  });

  it("keeps the number a parent that refuses an edit holds", async () => {
    mountPhone({ value: "+4741234567", acceptsValue: false });
    await userEvent.fill(phoneInput(), "99887766");
    await vi.waitFor(() => {
      expect(phoneInput().value).toBe("41234567");
    });
    expect(submission().get("phone")).toBe("+4741234567");
    expect(events()).toEqual(["value:+4799887766"]);
  });

  it("keeps the parent's number through a native form reset until the parent sets another", async () => {
    mountPhone({ steers: [{ label: "Clear", value: "" }] });
    await userEvent.fill(phoneInput(), "41234567");
    await vi.waitFor(() => {
      expect(submission().get("phone")).toBe("+4741234567");
    });
    const heard = events().length;
    await userEvent.click(roleNamed("button", "Reset"));
    await expect.poll(() => submission().get("phone")).toBe("+4741234567");
    expect(phoneInput().value).toBe("41234567");
    expect(events()).toHaveLength(heard);
    await pressSteer("Clear");
    await expect.poll(() => phoneInput().value).toBe("");
    expect(submission().get("phone")).toBe("");
  });
});

describe("PhoneNumberField countryCode", () => {
  it("returns to the parent's country and number when it rejects a pick, which it proposes once", async () => {
    // React Fuse's case holds the number itself, so a rejected pick reports no number. Here the
    // parent holds it, hears the pick's cleared number with its country, and keeps both.
    mountPhone({ countryCode: "NO", value: "+4741234567", acceptsValue: false, acceptsCountry: false });
    await expect.element(phoneInput()).toHaveValue("41234567");

    await selectCountry("Sweden");
    await expect.element(page.getByRole("button", { name: "+47 Norway", exact: true })).toBeInTheDocument();
    await expect.element(phoneInput()).toHaveValue("41234567");
    expect(submission().get("phone")).toBe("+4741234567");
    expect(events()).toEqual(["country:SE", "value:"]);
  });

  it("shows a pick the parent echoes, reports its cleared number once, and emits nothing for the code it set", async () => {
    mountPhone({ countryCode: "NO" });
    const input = phoneInput();
    input.focus();
    for (const key of "41234567") await userEvent.keyboard(key);
    const typed = events().length;

    await selectCountry("Sweden");
    await expect.element(page.getByRole("button", { name: "+46 Sweden", exact: true })).toBeInTheDocument();
    await expect.element(input).toHaveValue("");
    expect(events().slice(typed)).toEqual(["country:SE", "value:"]);
  });

  it.each([
    { action: "a pick", act: () => selectCountry("Sweden"), heard: ["country:SE", "value:"], shows: "" },
    {
      action: "a paste",
      act: () => Promise.resolve(pastePhoneText("+46701234567")),
      heard: ["country:SE", "value:701234567"],
      shows: "701234567",
    },
  ])(
    "tells a parent that takes both the country of $action first, then its number once",
    async ({ act, heard, shows }) => {
      mountPhone({ countryCode: "NO", value: "41234567", outputFormat: "raw" });
      await expect.element(phoneInput()).toHaveValue("41234567");
      await act();
      await expect.element(page.getByRole("button", { name: "+46 Sweden", exact: true })).toBeInTheDocument();
      await expect.element(phoneInput()).toHaveValue(shows);
      expect(events()).toEqual(heard);
    }
  );

  it.each([
    { action: "a pick", act: () => selectCountry("Sweden"), heard: ["country:SE", "value:"] },
    {
      action: "a paste",
      act: () => Promise.resolve(pastePhoneText("+46701234567")),
      heard: ["country:SE", "value:701234567"],
    },
  ])(
    "tells a parent that takes the country of $action with a formatting change its number once",
    async ({ act, heard }) => {
      mountPhone({ countryCode: "NO", value: "41234567", outputFormat: "raw", formatsOnSweden: true });
      await expect.element(phoneInput()).toHaveValue("41234567");
      await act();
      await expect.element(page.getByRole("button", { name: "+46 Sweden", exact: true })).toBeInTheDocument();
      expect(events()).toEqual(heard);
    }
  );

  it("tells a parent nothing of a number it already set as it took the country", async () => {
    mountPhone({ countryCode: "NO", value: "41234567", outputFormat: "raw", clearsOnSweden: true });
    await expect.element(phoneInput()).toHaveValue("41234567");
    await selectCountry("Sweden");
    await expect.element(page.getByRole("button", { name: "+46 Sweden", exact: true })).toBeInTheDocument();
    await expect.element(phoneInput()).toHaveValue("");
    expect(events()).toEqual(["country:SE"]);
  });

  it("lets a parent steer the country of an empty field without telling it back", async () => {
    mountPhone({ countryCode: "NO", steers: [{ label: "Use Sweden", countryCode: "SE" }] });
    await expect.element(page.getByRole("button", { name: "+47 Norway", exact: true })).toBeInTheDocument();
    await pressSteer("Use Sweden");
    await expect.element(page.getByRole("button", { name: "+46 Sweden", exact: true })).toBeInTheDocument();
    expect(events()).toEqual([]);
  });

  it("proposes the number a parent's new country clears, once", async () => {
    // A national number, which names no country of its own, so the new code moves it.
    mountPhone({
      countryCode: "NO",
      value: "41234567",
      steers: [{ label: "Use Sweden", countryCode: "SE" }],
    });
    await expect.element(phoneInput()).toHaveValue("41234567");
    await pressSteer("Use Sweden");
    await expect.element(page.getByRole("button", { name: "+46 Sweden", exact: true })).toBeInTheDocument();
    await expect.element(phoneInput()).toHaveValue("");
    expect(events()).toEqual(["value:"]);
  });
});

describe("PhoneNumberField proposals across new props", () => {
  // #1337: a draft typed in Sweden with its calling code and no + keeps its digits when the
  // metadata changes. Typing the same digits under the new metadata is the oracle.
  it("keeps a draft typed with its calling code and no + through a metadata change", async () => {
    mountPhone({
      defaultCountryCode: "SE",
      outputFormat: "raw",
      steers: [{ label: "Max metadata", metadata: "max" }],
    });
    await userEvent.fill(phoneInput(), "46701234567");
    await vi.waitFor(() => {
      expect(submission().get("phone")).toBe("46701234567");
    });
    await pressSteer("Max metadata");
    await expect.element(page.getByRole("button", { name: "+46 Sweden", exact: true })).toBeInTheDocument();
    expect(submission().get("phone")).toBe("46701234567");
    expect(phoneInput().value).toBe("46701234567");
  });

  // #1349: a parent echoes a pick with its + only after two format changes, in the render that
  // replaces the metadata.
  it("submits a picked country's number with its + when the echo arrives after two format changes", async () => {
    mountPhone({
      value: "401234567",
      countryCode: "NZ",
      countries: ["AU", "NZ"],
      outputFormat: "e164",
      preserveOnCountryChange: true,
      autoDetectCountry: false,
      acceptsValue: false,
      acceptsCountry: false,
      steers: [
        { label: "National", countryCode: "AU", outputFormat: "national" },
        { label: "Echo", countryCode: "AU", value: "+61401234567", outputFormat: "raw", metadata: "max" },
      ],
    });
    await selectCountry("Australia", { trigger: "+64 New Zealand" });
    expect(events()).toEqual(["country:AU", "value:+61401234567"]);
    await pressSteer("National");
    await pressSteer("Echo");
    await expect
      .element(page.getByRole("button", { name: "+61 Australia", exact: true }))
      .toBeInTheDocument();
    await expect.poll(() => submission().get("phone")).toBe("+61401234567");
    expect(phoneInput().value).toBe("401234567");
  });

  // #1350: without `countryCode`, a render that answers a paste, changes the format and drops the
  // shown country reads `value` again.
  it("reads the value again when one render answers a paste, changes the format and drops the country", async () => {
    mountPhone({
      countries: ["SJ"],
      outputFormat: "national",
      autoDetectCountry: false,
      acceptsValue: false,
      steers: [{ label: "Answer", value: "040 1234567", countries: ["FI"], outputFormat: "e164" }],
    });
    pastePhoneText("+358401234567");
    await vi.waitFor(() => {
      expect(events()).toEqual(["value:040 1234567"]);
    });
    await pressSteer("Answer");
    await expect.poll(() => phoneInput().value).toBe("0401234567");
    expect(submission().get("phone")).toBe("+358401234567");
  });
});

describe("PhoneNumberField hydration", () => {
  it("renders on the server with a model the client can adopt", async () => {
    const rendered = await Effect.runPromise(
      HtmlServer.renderToHtml(PhoneFixture, PHONE_DEFAULTS, { key: "server" })
    );
    expect(rendered.failures).toEqual([]);
    expect(rendered.state["~deferred"] ?? []).toEqual([]);
  });

  it("adopts its server HTML and keeps a number typed before the client runs", async () => {
    const { rebuilt } = await serveAndHydrate(
      (key) => HtmlServer.renderToHtml(PhoneFixture, PHONE_DEFAULTS, { key }),
      (container, state) => HtmlHydrate.hydrateEffect(PhoneFixture, PHONE_DEFAULTS, container, state),
      (container) => {
        const input = container.querySelector('input[inputmode="tel"]');
        if (!(input instanceof HTMLInputElement)) throw new Error("Expected the server's number input");
        input.value = "41234567";
      }
    );
    expect(rebuilt()).toEqual([]);
    expect(phoneInput().value).toBe("41234567");
    await expect.poll(events).toEqual(["value:+4741234567"]);
  });
});

describe("PhoneNumberField and its surroundings", () => {
  it("takes no pick from a picker left open when a FieldSet around the field turns disabled", async () => {
    mountPhone({ steers: [{ label: "Lock", fieldDisabled: true }] });
    await openPicker();
    await userEvent.fill(countrySearch(), "Sweden");
    const sweden = page.getByRole("option", { name: /Sweden/ });
    await expect.element(sweden).toBeInTheDocument();
    roleNamed("button", "Lock").click();
    await expect.element(phoneInput()).toBeDisabled();
    sweden.element().dispatchEvent(new MouseEvent("click", { bubbles: true, cancelable: true }));
    // A pick sends `UpdatedCountry` within the click, so a taken pick shows by the next frame.
    await new Promise((resolve) => requestAnimationFrame(resolve));
    expect(events()).toEqual([]);
  });

  it("keeps its number input when its own locale is added or dropped", async () => {
    mountPhone({
      steers: [
        { label: "Swedish", locale: "sv-SE" },
        { label: "Provider's", locale: null },
      ],
    });
    const input = phoneInput();
    await userEvent.type(input, "412");
    roleNamed("button", "Swedish").click();
    await expect.element(page.getByRole("button", { name: "+47 Norge" })).toBeInTheDocument();
    expect(phoneInput()).toBe(input);
    roleNamed("button", "Provider's").click();
    await expect.element(page.getByRole("button", { name: "+47 Norway" })).toBeInTheDocument();
    expect(phoneInput()).toBe(input);
    expect(input.value).toBe("412");
  });
});
