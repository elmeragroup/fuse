import { Activity, Suspense, use, useEffect, useState } from "react";
import type { ReactNode } from "react";

import type { MetadataJson } from "libphonenumber-js/core";
import { flushSync } from "react-dom";
import { describe, expect, it, onTestFinished, vi } from "vitest";
import { page, userEvent } from "vitest/browser";

import { resetCountryNameCache } from "@elmeragroup/fuse-core/components/phone-number-field/country-names";
import { defaultMetadata } from "@elmeragroup/fuse-core/components/phone-number-field/phone-engine";
import { PhoneNumberField } from "@elmeragroup/fuse/phone-number-field";
import { TextField } from "@elmeragroup/fuse/text-field";

import "../../../dist/styles.css";
import { assertNoAxeViolations } from "../../../test/axe";
import { SUPPORTED_LOCALES, withLocale } from "../../../test/locale-matrix";
import {
  countryListbox,
  countrySearch,
  openPicker,
  pastePhoneText,
  phoneInput,
  phoneSubmission,
  selectCountry,
} from "../../../test/phone-browser-queries";
import {
  fieldRootFrom,
  formNamed,
  renderThemed,
  roleNamed,
  textboxNamed,
} from "../../../test/themed-browser-render";

const SELECT_COUNTRY_COPY = {
  "nb-NO": "Velg land",
  "sv-SE": "Välj land",
  "en-US": "Select country",
  "fi-FI": "Valitse maa",
} as const;

/** Norway in each locale's own words, which the default trigger names after its dial code. */
const NORWAY = {
  "nb-NO": "Norge",
  "sv-SE": "Norge",
  "en-US": "Norway",
  "fi-FI": "Norja",
} as const;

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

function renderField(node: ReactNode, locale: (typeof SUPPORTED_LOCALES)[number] = "en-US") {
  return renderThemed(withLocale(locale, node));
}

function hiddenNamed(name: string): HTMLInputElement {
  // The E.164 submit control is type=hidden, so it has no role.
  const match = document.body.querySelector(`input[type="hidden"][name="${name}"]`);
  if (!(match instanceof HTMLInputElement)) {
    throw new Error(`expected hidden input ${name}`);
  }
  return match;
}

function flagCodeFromSrc(src: string): string | undefined {
  const file = /(?:^|\/)([A-Z]{2})\.svg(?:$|\?)/.exec(src)?.[1];
  if (file) {
    return file;
  }
  try {
    return /<title>([A-Z]{2})<\/title>/i.exec(decodeURIComponent(src))?.[1];
  } catch {
    return undefined;
  }
}

function optionFlagCodes(): string[] {
  return [...countryListbox().querySelectorAll("img")].flatMap((img) => {
    const code = flagCodeFromSrc(img.getAttribute("src") ?? "");
    return code ? [code] : [];
  });
}

function inputGroupRoot(name: string): HTMLElement {
  const group = textboxNamed(name).closest('[role="group"]');
  if (!(group instanceof HTMLElement)) {
    throw new Error(`expected an input-group root around ${name}`);
  }
  return group;
}

describe("PhoneNumberField", () => {
  it("names the country trigger independently of the Field label", () => {
    renderField(<PhoneNumberField label="Mobile" />);
    expect(roleNamed("button", "+47 Norway")).toBeTruthy();
    expect(page.getByRole("button", { name: "Mobile", exact: true }).query()).toBeNull();
    expect(textboxNamed("Mobile")).toBeTruthy();
    expect(textboxNamed("Mobile")).toHaveProperty("inputMode", "tel");
  });

  it.each([
    ["the Field label", <PhoneNumberField key="label" label="Mobile" />],
    ["aria-label without a label", <PhoneNumberField key="aria-label" aria-label="Mobile" />],
    [
      "aria-labelledby without a label",
      <>
        <span id="phone-heading">Mobile</span>
        <PhoneNumberField aria-labelledby="phone-heading" />
      </>,
    ],
  ])("names the group around the country picker and the number from %s", (_source, node) => {
    renderField(node);
    expect(roleNamed("group", "Mobile")).toBe(inputGroupRoot("Mobile"));
    expect(roleNamed("group", "Mobile").contains(roleNamed("button", "+47 Norway"))).toBe(true);
  });

  it("keeps the Field label and description when a wrapper forwards id and ARIA props as undefined", async () => {
    renderField(
      <PhoneNumberField
        label="Mobile"
        description="Used for delivery updates."
        id={undefined}
        aria-label={undefined}
        aria-labelledby={undefined}
        aria-describedby={undefined}
      />
    );
    await expect.element(textboxNamed("Mobile")).toHaveAccessibleDescription("Used for delivery updates.");
  });

  it("puts no aria-readonly on the read-only trigger, which the button role does not support", async () => {
    const { host } = renderField(<PhoneNumberField label="Mobile" isReadOnly />);
    expect(roleNamed("button", "+47 Norway").hasAttribute("aria-readonly")).toBe(false);
    await assertNoAxeViolations(host);
  });

  it("names only the selected country through Intl.DisplayNames until the country popup opens", async () => {
    resetCountryNameCache();
    const ofSpy = vi.spyOn(Intl.DisplayNames.prototype, "of");
    try {
      renderField(<PhoneNumberField label="Mobile" />);
      // The trigger's name names the selected country; the rows wait for the popup.
      expect(ofSpy.mock.calls).toEqual([["NO"]]);
      await openPicker();
      expect(ofSpy.mock.calls.length).toBeGreaterThan(1);
    } finally {
      ofSpy.mockRestore();
      resetCountryNameCache();
    }
  });

  it("selects a country from the keyboard, closes, updates the dial code, and focuses the number input", async () => {
    renderField(<PhoneNumberField label="Mobile" />);
    expect(roleNamed("button", "+47 Norway").textContent).toContain("+47");
    await selectCountry("Sweden");
    expect(roleNamed("button", "+46 Sweden").textContent).toContain("+46");
    // Focus moves to the number input as the picker closes, which can land a frame later.
    await expect.element(page.getByRole("textbox", { name: "Mobile", exact: true })).toHaveFocus();
  });

  it("ends its consumer container as TextField does, so last:, space-y-* and divide-y treat both alike", () => {
    renderField(
      <>
        <div>
          <PhoneNumberField label="Work" />
          <TextField label="Email" />
        </div>
        <div>
          <TextField label="Name" />
          <PhoneNumberField label="Mobile" name="phone" />
        </div>
      </>
    );
    // TextField is the oracle: rendered last, its field root is the container's last child.
    expect(fieldRootFrom("Email").matches(":last-child")).toBe(true);
    expect(fieldRootFrom("Mobile").matches(":last-child")).toBe(true);
  });

  it("submits E.164 from the hidden input and keeps the formatted display name", async () => {
    const submitted: Array<{ phone: FormDataEntryValue | null; display: FormDataEntryValue | null }> = [];
    renderField(
      <form
        onSubmit={(event) => {
          event.preventDefault();
          const data = new FormData(event.currentTarget);
          submitted.push({
            phone: data.get("phone"),
            display: data.get("phone-display-value"),
          });
        }}>
        <PhoneNumberField label="Mobile" name="phone" />
        <button type="submit">Save</button>
      </form>
    );
    await userEvent.fill(page.getByRole("textbox", { name: "Mobile", exact: true }), "41234567");
    expect(textboxNamed("Mobile")).toHaveProperty("name", "phone-display-value");
    expect(textboxNamed("Mobile")).toHaveProperty("value", "41234567");
    await userEvent.click(page.getByRole("button", { name: "Save", exact: true }));
    expect(hiddenNamed("phone").value).toBe("+4741234567");
    expect(submitted).toEqual([{ phone: "+4741234567", display: "41234567" }]);
  });

  it("blocks an empty required submit and allows it once filled", async () => {
    renderField(
      <form aria-label="Phone form">
        <PhoneNumberField label="Mobile" name="phone" isRequired />
      </form>
    );
    expect(fieldRootFrom("Mobile").hasAttribute("data-invalid")).toBe(false);
    expect(textboxNamed("Mobile")).toHaveProperty("required", true);
    expect(formNamed("Phone form").checkValidity()).toBe(false);
    await userEvent.fill(page.getByRole("textbox", { name: "Mobile", exact: true }), "41234567");
    expect(formNamed("Phone form").checkValidity()).toBe(true);
  });

  it("submits no display-value key when name is unset", async () => {
    renderField(
      <form aria-label="Phone form">
        <PhoneNumberField label="Mobile" />
      </form>
    );
    await userEvent.fill(page.getByRole("textbox", { name: "Mobile", exact: true }), "41234567");
    expect([...new FormData(formNamed("Phone form")).keys()]).toEqual([]);
  });

  it("surfaces isInvalid as an alert, disables trigger and input, and keeps readOnly focusable", async () => {
    renderField(
      <>
        <PhoneNumberField label="Broken" isInvalid errorMessage="Enter a mobile number." />
        <PhoneNumberField label="Disabled" isDisabled />
        <PhoneNumberField label="Locked" isReadOnly value="41234567" />
      </>
    );
    const alert = page.getByRole("alert").element();
    expect(alert.textContent).toBe("Enter a mobile number.");
    expect(inputGroupRoot("Broken").getAttribute("aria-invalid")).toBe("true");

    const disabledInput = textboxNamed("Disabled");
    expect(disabledInput).toHaveProperty("disabled", true);
    const disabledTrigger = page.getByRole("button", { name: "+47 Norway" }).elements()[1];
    expect(disabledTrigger).toHaveProperty("disabled", true);

    const locked = textboxNamed("Locked");
    expect(locked).toHaveProperty("readOnly", true);
    locked.focus();
    expect(document.activeElement).toBe(locked);
    await userEvent.keyboard("9");
    expect(locked).toHaveProperty("value", "41234567");
  });

  it("renders dictionary defaults in all four locales, names the trigger's country in each, and lets override props win", async () => {
    for (const locale of SUPPORTED_LOCALES) {
      const { unmount } = renderField(<PhoneNumberField label="Mobile" />, locale);
      const trigger = `+47 ${NORWAY[locale]}`;
      await expect
        .element(roleNamed("button", trigger))
        .toHaveAccessibleDescription(SELECT_COUNTRY_COPY[locale]);
      await userEvent.click(page.getByRole("button", { name: trigger, exact: true }));
      await vi.waitFor(() => {
        expect(page.getByRole("listbox").query()).not.toBeNull();
      });
      expect(roleNamed("dialog", SELECT_COUNTRY_COPY[locale])).toBeTruthy();
      expect(countrySearch(SEARCH_COUNTRIES_COPY[locale])).toBeTruthy();
      await userEvent.fill(countrySearch(SEARCH_COUNTRIES_COPY[locale]), "zzzz");
      await vi.waitFor(() => {
        expect(page.getByText(NO_COUNTRIES_COPY[locale], { exact: true }).query(), locale).not.toBeNull();
      });
      unmount();
    }

    renderField(
      <PhoneNumberField
        label="Mobile"
        selectCountryLabel="Pick a country"
        searchCountriesLabel="Filter countries"
        noCountriesFoundText="Nothing here."
      />,
      "nb-NO"
    );
    await expect.element(roleNamed("button", "+47 Norge")).toHaveAccessibleDescription("Pick a country");
    await openPicker("+47 Norge");
    expect(roleNamed("dialog", "Pick a country")).toBeTruthy();
    expect(countrySearch("Filter countries")).toBeTruthy();
    await userEvent.fill(countrySearch("Filter countries"), "zzzz");
    await vi.waitFor(() => {
      expect(page.getByText("Nothing here.", { exact: true }).query()).not.toBeNull();
    });
  });
});

describe("PhoneNumberField country order", () => {
  // ISO order, which is the name order in neither locale below.
  const threeCountries: MetadataJson = {
    ...defaultMetadata,
    countries: {
      AT: defaultMetadata.countries.AT,
      AX: defaultMetadata.countries.AX,
      ZA: defaultMetadata.countries.ZA,
    },
    country_calling_codes: { "27": ["ZA"], "358": ["AX"], "43": ["AT"] },
  };

  /** The row the search input's aria-activedescendant points at, by its flag. */
  function highlightedFlagCode(locale: "sv-SE" | "nb-NO"): string | undefined {
    const id = countrySearch(SEARCH_COUNTRIES_COPY[locale]).getAttribute("aria-activedescendant");
    // The option's flag image is decorative, so it has no role of its own.
    const flag = id ? document.getElementById(id)?.querySelector("img") : null;
    return flagCodeFromSrc(flag?.getAttribute("src") ?? "");
  }

  async function closePicker() {
    await userEvent.keyboard("{Escape}");
    await vi.waitFor(() => {
      expect(page.getByRole("listbox").query()).toBeNull();
    });
  }

  it("lists rows by localized name from the first open, keeping the selection and highlight, and re-sorts for a new locale or catalog at the next open", async () => {
    const change = vi.fn();
    const countryChange = vi.fn();
    const field = (metadata: MetadataJson) => (
      <PhoneNumberField
        label="Mobile"
        metadata={metadata}
        defaultCountryCode="AT"
        onChange={change}
        onCountryChange={countryChange}
      />
    );
    const { rerender } = renderField(field(threeCountries), "sv-SE");
    await openPicker("+43 Österrike");
    // Sydafrika, Åland, Österrike
    expect(optionFlagCodes()).toEqual(["ZA", "AX", "AT"]);
    expect(page.getByRole("option", { selected: true }).element().textContent).toContain("Österrike");
    await expect.poll(() => highlightedFlagCode("sv-SE")).toBe("AT");

    // A locale change keeps the open picker's order, so the highlight stays on Austria.
    rerender(withLocale("nb-NO", field(threeCountries)));
    expect(optionFlagCodes()).toEqual(["ZA", "AX", "AT"]);
    await expect.poll(() => highlightedFlagCode("nb-NO")).toBe("AT");
    await closePicker();
    await openPicker("+43 Østerrike");
    // Sør-Afrika, Østerrike, Åland
    expect(optionFlagCodes()).toEqual(["ZA", "AT", "AX"]);
    await expect.poll(() => highlightedFlagCode("nb-NO")).toBe("AT");
    await closePicker();

    const withGermany: MetadataJson = {
      ...threeCountries,
      countries: { ...threeCountries.countries, DE: defaultMetadata.countries.DE },
      country_calling_codes: { ...threeCountries.country_calling_codes, "49": ["DE"] },
    };
    rerender(withLocale("nb-NO", field(withGermany)));
    await openPicker("+43 Østerrike");
    // Sør-Afrika, Tyskland, Østerrike, Åland
    expect(optionFlagCodes()).toEqual(["ZA", "DE", "AT", "AX"]);
    await expect.poll(() => highlightedFlagCode("nb-NO")).toBe("AT");
    expect(roleNamed("button", "+43 Østerrike").textContent).toContain("+43");
    expect(change).not.toHaveBeenCalled();
    expect(countryChange).not.toHaveBeenCalled();
  });

  it("highlights the selected country when the app opens the picker from an effect", async () => {
    const change = vi.fn();
    const countryChange = vi.fn();
    function Onboarding() {
      useEffect(() => roleNamed("button", "+43 Österrike").click(), []);
      return (
        <PhoneNumberField
          label="Mobile"
          metadata={threeCountries}
          defaultCountryCode="AT"
          defaultValue="+43123456789"
          onChange={change}
          onCountryChange={countryChange}
        />
      );
    }
    renderField(<Onboarding />, "sv-SE");
    await expect.element(page.getByRole("listbox")).toBeInTheDocument();
    // Sydafrika, Åland, Österrike
    expect(optionFlagCodes()).toEqual(["ZA", "AX", "AT"]);
    await expect.poll(() => highlightedFlagCode("sv-SE")).toBe("AT");

    await expect.element(countrySearch(SEARCH_COUNTRIES_COPY["sv-SE"])).toHaveFocus();
    // Enter picks the highlighted row, so it keeps the country and its number.
    await userEvent.keyboard("{Enter}");
    await vi.waitFor(() => {
      expect(page.getByRole("listbox").query()).toBeNull();
    });
    expect(countryChange).not.toHaveBeenCalled();
    expect(change).not.toHaveBeenCalled();
  });

  it("selects the sorted row the keyboard lands on", async () => {
    const countryChange = vi.fn();
    renderField(
      <PhoneNumberField
        label="Mobile"
        metadata={threeCountries}
        defaultCountryCode="AT"
        onCountryChange={countryChange}
      />,
      "sv-SE"
    );
    await openPicker("+43 Österrike");
    // From Österrike, the last row, ArrowUp lands on Åland.
    await userEvent.keyboard("{ArrowUp}{Enter}");
    await vi.waitFor(() => {
      expect(page.getByRole("listbox").query()).toBeNull();
    });
    expect(countryChange).toHaveBeenCalledExactlyOnceWith({ code: "AX", dialCode: "+358" });
  });
});

describe("PhoneNumberField countries", () => {
  it("offers only the listed countries and falls back from a default outside them", async () => {
    renderField(<PhoneNumberField label="Mobile" countries={["SE", "NO", "FI"]} defaultCountryCode="DK" />);
    // Norway, the fallback before the first country, is listed.
    expect(roleNamed("button", "+47 Norway").textContent).toContain("+47");
    await openPicker();
    // Finland, Norway, Sweden: name order, not the list's.
    expect(optionFlagCodes()).toEqual(["FI", "NO", "SE"]);
  });
});

describe("PhoneNumberField country row", () => {
  it("keeps a row's dial code on one line in a narrow popup at 200% text", async () => {
    // A 32px root font size is 200% text, since the rows size in rem.
    document.documentElement.style.fontSize = "32px";
    onTestFinished(() => {
      document.documentElement.style.removeProperty("font-size");
    });
    renderField(
      <div style={{ width: "200px" }}>
        <PhoneNumberField label="Mobile" countries={["FI", "LI"]} defaultCountryCode="FI" />
      </div>
    );
    const listbox = await openPicker("+358 Finland");
    const rows = await vi.waitFor(() => {
      const found = [...listbox.querySelectorAll("[role=option]")];
      expect(found).toHaveLength(2);
      return found;
    });
    for (const row of rows) {
      const dialCode = [...row.querySelectorAll("span")].find((span) => span.textContent.startsWith("+"));
      if (dialCode === undefined) throw new Error("expected the row's dial code");
      // Oracle: the text's line boxes. Each line the dial code breaks onto starts a new top.
      const range = document.createRange();
      range.selectNodeContents(dialCode);
      const tops = new Set([...range.getClientRects()].map((rect) => Math.round(rect.top)));
      expect(tops.size, dialCode.textContent).toBe(1);
    }
  });
});

describe("PhoneNumberField caret", () => {
  it("keeps the caret where a mid-number edit leaves it while formatOnType reformats", async () => {
    function Controlled() {
      const [value, setValue] = useState("");
      return (
        <form aria-label="Phone form">
          <PhoneNumberField label="Mobile" name="phone" value={value} onChange={setValue} formatOnType />
        </form>
      );
    }
    renderField(<Controlled />);
    const input = phoneInput();
    input.focus();
    for (const key of "91234567") await userEvent.keyboard(key);
    expect(input.value).toBe("91 23 45 67");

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
    expect(phoneSubmission().get("phone")).toBe("+4791534567");
  });

  it("puts an edit's caret back once, and leaves the caret where the user moves it on later commits", async () => {
    function Controlled() {
      const [value, setValue] = useState("");
      const [commits, setCommits] = useState(0);
      return (
        // A parent that renders again on a key the field ignores, with focus kept in the input.
        // oxlint-disable-next-line jsx-a11y/no-noninteractive-element-interactions -- the form catches Shift bubbling from the phone input
        <form
          aria-label="Phone form"
          onKeyUp={(event) => {
            if (event.key === "Shift") setCommits((count) => count + 1);
          }}>
          <PhoneNumberField label="Mobile" name="phone" value={value} onChange={setValue} formatOnType />
          <output>Commits {commits}</output>
        </form>
      );
    }
    renderField(<Controlled />);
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

  it.each(["Suspense", "Activity"] as const)(
    "leaves the caret where the user moves it when a %s boundary hides and reveals the field",
    async (boundary) => {
      function Hideable() {
        const [value, setValue] = useState("");
        const [hidden, setHidden] = useState(false);
        const field = (
          <PhoneNumberField label="Mobile" name="phone" value={value} onChange={setValue} formatOnType />
        );
        return (
          // Hides and reveals the field in one task, on a key the field ignores, so focus stays
          // in the input while React disconnects and reconnects its layout effects.
          // oxlint-disable-next-line jsx-a11y/no-noninteractive-element-interactions -- the form catches Shift bubbling from the phone input
          <form
            aria-label="Phone form"
            onKeyUp={(event) => {
              if (event.key !== "Shift") return;
              flushSync(() => setHidden(true));
              flushSync(() => setHidden(false));
            }}>
            {boundary === "Activity" ? (
              <Activity mode={hidden ? "hidden" : "visible"}>{field}</Activity>
            ) : (
              <Suspense fallback={null}>
                <SuspendWhile suspended={hidden} />
                {field}
              </Suspense>
            )}
          </form>
        );
      }
      renderField(<Hideable />);
      const input = phoneInput();
      input.focus();
      for (const key of "91234567") await userEvent.keyboard(key);
      input.setSelectionRange(4, 4);
      await userEvent.keyboard("{Backspace}");
      await expect.element(input).toHaveValue("91 34 56 7");
      expect([input.selectionStart, input.selectionEnd]).toEqual([2, 2]);

      input.setSelectionRange(0, 0);
      await userEvent.keyboard("{Shift}");
      expect(document.activeElement).toBe(input);
      expect(input.value).toBe("91 34 56 7");
      expect([input.selectionStart, input.selectionEnd]).toEqual([0, 0]);
    }
  );
});

describe("PhoneNumberField onChange", () => {
  /** Puts the caret after "41 " in "41 23 45 67" and deletes the separator before it. */
  async function deleteFirstSeparator(input: HTMLInputElement) {
    input.setSelectionRange(3, 3);
    await userEvent.keyboard("{Backspace}");
  }

  it("calls nothing when deleting a separator keeps a controlled number, and keeps the caret", async () => {
    const change = vi.fn<(value: string) => void>();
    function Controlled() {
      const [value, setValue] = useState("");
      return (
        <PhoneNumberField
          label="Mobile"
          value={value}
          onChange={(next) => {
            change(next);
            setValue(next);
          }}
          formatOnType
        />
      );
    }
    renderField(<Controlled />);
    const input = phoneInput();
    input.focus();
    for (const key of "41234567") await userEvent.keyboard(key);
    await expect.element(input).toHaveValue("41 23 45 67");
    expect(change).toHaveBeenLastCalledWith("+4741234567");
    change.mockClear();

    await deleteFirstSeparator(input);
    await expect.element(input).toHaveValue("41 23 45 67");
    expect([input.selectionStart, input.selectionEnd]).toEqual([2, 2]);
    expect(change).not.toHaveBeenCalled();
  });

  it("calls nothing when deleting a separator keeps an uncontrolled number, and keeps the caret", async () => {
    const change = vi.fn<(value: string) => void>();
    renderField(
      <form aria-label="Phone form">
        <PhoneNumberField label="Mobile" name="phone" onChange={change} formatOnType />
      </form>
    );
    const input = phoneInput();
    input.focus();
    for (const key of "41234567") await userEvent.keyboard(key);
    await expect.element(input).toHaveValue("41 23 45 67");
    change.mockClear();

    await deleteFirstSeparator(input);
    await expect.element(input).toHaveValue("41 23 45 67");
    expect([input.selectionStart, input.selectionEnd]).toEqual([2, 2]);
    expect(phoneSubmission().get("phone")).toBe("+4741234567");
    expect(change).not.toHaveBeenCalled();
  });

  it("still calls a parent that stores national digits when an edit keeps the number", async () => {
    const change = vi.fn<(value: string) => void>();
    function NationalDigits() {
      // The parent keeps the national digits, not the E.164 value the field proposes.
      const [value, setValue] = useState("41234567");
      return (
        <PhoneNumberField
          label="Mobile"
          value={value}
          onChange={(next) => {
            change(next);
            setValue(next.replace(/^\+47/, ""));
          }}
          formatOnType
        />
      );
    }
    renderField(<NationalDigits />);
    const input = phoneInput();
    await expect.element(input).toHaveValue("41 23 45 67");
    input.focus();

    await deleteFirstSeparator(input);
    await expect.element(input).toHaveValue("41 23 45 67");
    expect([input.selectionStart, input.selectionEnd]).toEqual([2, 2]);
    expect(change).toHaveBeenCalledExactlyOnceWith("+4741234567");
  });
});

describe("PhoneNumberField countryCode", () => {
  it("returns to the parent's country when it rejects a pick, proposes the pick once, and reports no number it never showed", async () => {
    const countryChange = vi.fn<(country: { code: string; dialCode: string }) => void>();
    const change = vi.fn<(value: string) => void>();
    function Rejecting() {
      // The parent hears the pick and keeps Norway.
      const [renders, setRenders] = useState(0);
      return (
        <PhoneNumberField
          label="Mobile"
          countryCode="NO"
          onChange={change}
          onCountryChange={(country) => {
            countryChange(country);
            setRenders(renders + 1);
          }}
        />
      );
    }
    renderField(<Rejecting />);
    const input = phoneInput();
    input.focus();
    for (const key of "41234567") await userEvent.keyboard(key);
    change.mockClear();

    await selectCountry("Sweden");
    await expect.element(page.getByRole("button", { name: "+47 Norway", exact: true })).toBeInTheDocument();
    await expect.element(input).toHaveValue("41234567");
    expect(countryChange).toHaveBeenCalledExactlyOnceWith({ code: "SE", dialCode: "+46" });
    expect(change).not.toHaveBeenCalled();
  });

  it("shows a pick the parent echoes, reports its cleared number once, and calls nothing for the code it set", async () => {
    const countryChange = vi.fn<(country: { code: string; dialCode: string }) => void>();
    const change = vi.fn<(value: string) => void>();
    function Echoing() {
      const [countryCode, setCountryCode] = useState<"NO" | "SE">("NO");
      return (
        <PhoneNumberField
          label="Mobile"
          countryCode={countryCode}
          onChange={change}
          onCountryChange={(country) => {
            countryChange(country);
            if (country.code === "NO" || country.code === "SE") setCountryCode(country.code);
          }}
        />
      );
    }
    renderField(<Echoing />);
    const input = phoneInput();
    input.focus();
    for (const key of "41234567") await userEvent.keyboard(key);
    change.mockClear();

    await selectCountry("Sweden");
    await expect.element(page.getByRole("button", { name: "+46 Sweden", exact: true })).toBeInTheDocument();
    await expect.element(input).toHaveValue("");
    expect(countryChange).toHaveBeenCalledExactlyOnceWith({ code: "SE", dialCode: "+46" });
    // The cleared number is reported once the field shows it.
    expect(change).toHaveBeenCalledExactlyOnceWith("");
  });

  it.each<{ action: string; act: () => Promise<void> | void; changes: string[]; shows: string }>([
    {
      action: "a pick",
      act: () => selectCountry("Sweden"),
      changes: [""],
      shows: "",
    },
    {
      action: "a paste",
      act: () => pastePhoneText("+46701234567"),
      changes: ["701234567"],
      shows: "701234567",
    },
  ])(
    "tells a parent that commits synchronously the country of $action, then its number once",
    async ({ act, changes, shows }) => {
      const heard: string[] = [];
      const change = vi.fn<(value: string) => void>();
      function Synchronous() {
        const [value, setValue] = useState("41234567");
        const [countryCode, setCountryCode] = useState<"NO" | "SE">("NO");
        return (
          <PhoneNumberField
            label="Mobile"
            outputFormat="raw"
            value={value}
            countryCode={countryCode}
            onChange={(next) => {
              heard.push(`value ${next}`);
              change(next);
              flushSync(() => setValue(next));
            }}
            onCountryChange={(country) => {
              heard.push(`country ${country.code}`);
              if (country.code === "SE") flushSync(() => setCountryCode("SE"));
            }}
          />
        );
      }
      renderField(<Synchronous />);
      await expect.element(phoneInput()).toHaveValue("41234567");
      await act();
      await expect.element(page.getByRole("button", { name: "+46 Sweden", exact: true })).toBeInTheDocument();
      await expect.element(phoneInput()).toHaveValue(shows);
      expect(change.mock.calls.map(([value]) => value)).toEqual(changes);
      expect(heard[0]).toBe("country SE");
    }
  );

  it.each<{ action: string; act: () => Promise<void> | void; changes: string[] }>([
    { action: "a pick", act: () => selectCountry("Sweden"), changes: [""] },
    {
      action: "a paste",
      act: () => pastePhoneText("+46701234567"),
      changes: ["701234567"],
    },
  ])(
    "tells a parent that takes the country of $action with a formatting change its number once",
    async ({ act, changes }) => {
      const change = vi.fn<(value: string) => void>();
      function Formatting() {
        const [value, setValue] = useState("41234567");
        const [countryCode, setCountryCode] = useState<"NO" | "SE">("NO");
        const [formatOnType, setFormatOnType] = useState(false);
        return (
          <PhoneNumberField
            label="Mobile"
            outputFormat="raw"
            value={value}
            countryCode={countryCode}
            formatOnType={formatOnType}
            onChange={(next) => {
              change(next);
              flushSync(() => setValue(next));
            }}
            onCountryChange={(country) => {
              // The parent takes the country and turns on formatting in the same handler.
              if (country.code === "SE") {
                flushSync(() => {
                  setCountryCode("SE");
                  setFormatOnType(true);
                });
              }
            }}
          />
        );
      }
      renderField(<Formatting />);
      await expect.element(phoneInput()).toHaveValue("41234567");
      await act();
      await expect.element(page.getByRole("button", { name: "+46 Sweden", exact: true })).toBeInTheDocument();
      expect(change.mock.calls.map(([value]) => value)).toEqual(changes);
    }
  );

  it("tells a parent nothing of a value it already set inside onCountryChange", async () => {
    const change = vi.fn<(value: string) => void>();
    function Ahead() {
      const [value, setValue] = useState("41234567");
      const [countryCode, setCountryCode] = useState<"NO" | "SE">("NO");
      return (
        <PhoneNumberField
          label="Mobile"
          outputFormat="raw"
          value={value}
          countryCode={countryCode}
          onChange={(next) => {
            change(next);
            flushSync(() => setValue(next));
          }}
          onCountryChange={(country) => {
            // The parent clears the number itself as it takes the country.
            if (country.code === "SE") {
              flushSync(() => {
                setCountryCode("SE");
                setValue("");
              });
            }
          }}
        />
      );
    }
    renderField(<Ahead />);
    await selectCountry("Sweden");
    await expect.element(page.getByRole("button", { name: "+46 Sweden", exact: true })).toBeInTheDocument();
    await expect.element(phoneInput()).toHaveValue("");
    expect(change).not.toHaveBeenCalled();
  });

  type Shown = {
    countryCode: "NO" | "SE";
    outputFormat: "e164" | "international" | "raw";
    value?: string;
    submits: string;
  };
  it.each<{
    proposal: string;
    defaults: { defaultValue?: string; preserveOnCountryChange?: boolean };
    // The user's proposal before the field hides, when the row has one.
    act?: () => Promise<void> | void;
    announced: { code: string; dialCode: string }[];
    initial: Shown;
    inView: Shown[];
    hidden: Shown[];
    revealed: Shown[];
    heard: string[];
  }>([
    {
      proposal: "sends onChange the number a picked country submits",
      defaults: { defaultValue: "41234567" },
      act: () => selectCountry("Sweden"),
      announced: [{ code: "SE", dialCode: "+46" }],
      initial: { countryCode: "NO", outputFormat: "international", submits: "+47 41 23 45 67" },
      inView: [],
      hidden: [
        { countryCode: "SE", outputFormat: "international", submits: "+46 412 345 67" },
        { countryCode: "SE", outputFormat: "raw", submits: "41234567" },
      ],
      revealed: [{ countryCode: "SE", outputFormat: "international", submits: "+46 412 345 67" }],
      heard: ["41234567"],
    },
    {
      proposal: "sends onChange nothing for a picked country after a format change",
      defaults: { defaultValue: "41234567" },
      act: () => selectCountry("Sweden"),
      announced: [{ code: "SE", dialCode: "+46" }],
      initial: { countryCode: "NO", outputFormat: "raw", submits: "41234567" },
      // The proposal keeps waiting through the format change, and keeps the output from before it.
      inView: [{ countryCode: "NO", outputFormat: "international", submits: "+47 41 23 45 67" }],
      hidden: [
        { countryCode: "SE", outputFormat: "international", submits: "+46 412 345 67" },
        { countryCode: "SE", outputFormat: "raw", submits: "41234567" },
      ],
      revealed: [{ countryCode: "SE", outputFormat: "international", submits: "+46 412 345 67" }],
      heard: [],
    },
    {
      proposal: "sends onChange the number a pasted country submits",
      defaults: {},
      act: () => pastePhoneText("+46701234567"),
      announced: [{ code: "SE", dialCode: "+46" }],
      initial: { countryCode: "NO", outputFormat: "e164", submits: "" },
      inView: [],
      hidden: [
        { countryCode: "SE", outputFormat: "e164", submits: "+46701234567" },
        { countryCode: "SE", outputFormat: "raw", submits: "701234567" },
      ],
      revealed: [{ countryCode: "SE", outputFormat: "e164", submits: "+46701234567" }],
      heard: ["701234567"],
    },
    {
      proposal: "sends onChange nothing for a pasted country that a value answered",
      defaults: {},
      act: () => pastePhoneText("+46701234567"),
      announced: [{ code: "SE", dialCode: "+46" }],
      initial: { countryCode: "NO", outputFormat: "e164", submits: "" },
      inView: [],
      hidden: [
        { countryCode: "SE", outputFormat: "e164", submits: "+46701234567" },
        { countryCode: "SE", outputFormat: "raw", value: "722345678", submits: "722345678" },
      ],
      revealed: [],
      heard: [],
    },
    {
      proposal: "sends onChange nothing for a controlled cleared number that a value answered",
      defaults: { preserveOnCountryChange: false },
      announced: [],
      initial: { countryCode: "NO", outputFormat: "raw", value: "41234567", submits: "41234567" },
      inView: [],
      // The new code clears the number for `onChange`, and the parent holds its value until it answers.
      // The format makes the step's commit visible in the submission.
      hidden: [
        { countryCode: "SE", outputFormat: "international", value: "41234567", submits: "+46 412 345 67" },
        { countryCode: "SE", outputFormat: "raw", value: "722345678", submits: "722345678" },
      ],
      revealed: [],
      heard: [],
    },
    {
      proposal: "sends onChange once the controlled number a kept country change proposed",
      defaults: { preserveOnCountryChange: true },
      announced: [],
      initial: { countryCode: "NO", outputFormat: "e164", value: "41234567", submits: "+4741234567" },
      inView: [],
      // The parent keeps its value, so the proposal from the e164 step stays pending through the format change.
      hidden: [
        { countryCode: "SE", outputFormat: "e164", value: "41234567", submits: "+4641234567" },
        { countryCode: "SE", outputFormat: "raw", value: "41234567", submits: "41234567" },
      ],
      revealed: [],
      heard: ["+4641234567"],
    },
  ])(
    "$proposal when a hidden Activity reveals the field",
    async ({ defaults, act, announced, initial, inView, hidden, revealed, heard }) => {
      const change = vi.fn<(value: string) => void>();
      const countryChange = vi.fn<(country: { code: string; dialCode: string }) => void>();
      const field = (mode: "hidden" | "visible", { submits: _submits, ...shown }: Shown) =>
        withLocale(
          "en-US",
          <form aria-label="Phone form">
            <Activity mode={mode}>
              <PhoneNumberField
                label="Mobile"
                name="phone"
                countries={["NO", "SE"]}
                preserveOnCountryChange
                {...defaults}
                {...shown}
                onChange={change}
                onCountryChange={countryChange}
              />
            </Activity>
          </form>
        );
      const { rerender } = renderThemed(field("visible", initial));
      await act?.();
      // The parent has not taken a proposed country, so the proposal waits out of view and reports nothing.
      expect(countryChange.mock.calls.map(([country]) => country)).toEqual(announced);
      await expect.element(page.getByRole("button", { name: "+47 Norway", exact: true })).toBeInTheDocument();
      for (const step of inView) {
        rerender(field("visible", step));
        await expect.poll(() => phoneSubmission().get("phone")).toBe(step.submits);
      }
      expect(change).not.toHaveBeenCalled();
      rerender(field("hidden", inView.at(-1) ?? initial));
      for (const step of hidden) {
        rerender(field("hidden", step));
        // A hidden Activity renders at idle priority, so each step waits for its own commit.
        await expect.poll(() => phoneSubmission().get("phone")).toBe(step.submits);
      }
      // A hidden Activity runs no effects, so nothing reaches `onChange` before the reveal.
      expect(change).not.toHaveBeenCalled();
      const last = hidden.at(-1) ?? initial;
      rerender(field("visible", last));
      await expect.element(page.getByRole("button", { name: "+46 Sweden", exact: true })).toBeInTheDocument();
      expect(phoneSubmission().get("phone")).toBe(last.submits);
      expect(change.mock.calls.map(([value]) => value)).toEqual(heard);
      for (const step of revealed) {
        rerender(field("visible", step));
        await expect.poll(() => phoneSubmission().get("phone")).toBe(step.submits);
        // A format change in view reports nothing, so the reveal's notice stays the only call.
        expect(change.mock.calls.map(([value]) => value)).toEqual(heard);
      }
      expect(countryChange.mock.calls.map(([country]) => country)).toEqual(announced);
    }
  );

  it("lets a parent steer the country of an empty field without calling it back", async () => {
    const countryChange = vi.fn<(country: { code: string; dialCode: string }) => void>();
    const change = vi.fn<(value: string) => void>();
    function Steering() {
      const [countryCode, setCountryCode] = useState<"NO" | "SE">("NO");
      return (
        <>
          <button type="button" onClick={() => setCountryCode("SE")}>
            Use Sweden
          </button>
          <PhoneNumberField
            label="Mobile"
            countryCode={countryCode}
            onChange={change}
            onCountryChange={countryChange}
          />
        </>
      );
    }
    renderField(<Steering />);
    await expect.element(page.getByRole("button", { name: "+47 Norway", exact: true })).toBeInTheDocument();
    await userEvent.click(roleNamed("button", "Use Sweden"));
    await expect.element(page.getByRole("button", { name: "+46 Sweden", exact: true })).toBeInTheDocument();
    expect(countryChange).not.toHaveBeenCalled();
    expect(change).not.toHaveBeenCalled();
  });
});

// Never settles: its resolver is dropped unused.
const pending = new Promise<never>((resolve) => void resolve);

/** Suspends its boundary while `suspended`, on a promise that never settles. */
function SuspendWhile({ suspended }: { suspended: boolean }) {
  if (suspended) use(pending);
  return null;
}
