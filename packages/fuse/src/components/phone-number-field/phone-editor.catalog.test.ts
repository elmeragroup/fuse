import type { MetadataJson } from "libphonenumber-js/core";
import maxMetadata from "libphonenumber-js/metadata.max.json";
import { describe, expect, it } from "vitest";

import { phoneEditorFixtures, seWithoutTrunkPrefix } from "../../../test/phone-editor-fixtures";
import * as PhoneEditor from "./phone-editor";
import type { PhoneEditorProps } from "./phone-editor";
import { defaultMetadata } from "./phone-engine";

const { fill, shown, echo } = phoneEditorFixtures(PhoneEditor);

const swedishMetadata: MetadataJson = {
  ...defaultMetadata,
  countries: { SE: defaultMetadata.countries.SE },
  country_calling_codes: { "46": ["SE"] },
};

describe("PhoneEditor.reconcile, catalog replacement", () => {
  it("preserves a controlled number when its country leaves the metadata", () => {
    const state = PhoneEditor.create({ value: "+4741234567" });
    const replaced = PhoneEditor.reconcile(state, { value: "+4741234567", metadata: swedishMetadata });
    expect(shown(replaced)).toEqual({ display: "+4741234567", output: "+4741234567", country: "SE" });
    expect(PhoneEditor.view(replaced).countries.map((row) => row.code)).toEqual(["SE"]);
    const typed = echo(fill(replaced, "701234567"), { metadata: swedishMetadata });
    expect(shown(typed)).toEqual({ display: "701234567", output: "+46701234567", country: "SE" });
  });

  it.each([
    { existing: false, display: "", output: "" },
    { existing: true, display: "+4741234567", output: "+4741234567" },
  ])("reconciles metadata with existing digits: $existing", ({ existing, display, output }) => {
    const state = PhoneEditor.create({});
    const before = existing ? fill(state, "41234567") : state;
    const replaced = PhoneEditor.reconcile(before, { metadata: swedishMetadata });
    expect(shown(replaced)).toEqual({ display, output, country: "SE" });
    expect(PhoneEditor.view(fill(replaced, "701234567")).outputValue).toBe("+46701234567");
  });

  it("re-reads authoritative controlled raw digits under a replaced catalog", () => {
    const state = PhoneEditor.create({ value: "41234567", outputFormat: "raw" });
    const next = PhoneEditor.reconcile(state, {
      value: "41234567",
      outputFormat: "raw",
      metadata: swedishMetadata,
    });
    expect(shown(next)).toEqual({ display: "41234567", output: "41234567", country: "SE" });
  });

  it.each([
    { mode: "uncontrolled", props: { defaultValue: "+46701234567" } },
    { mode: "controlled", props: { value: "+46701234567" } },
  ])("keeps a number's identity when the picker countries drop its country, $mode", ({ props }) => {
    const state = PhoneEditor.create({ ...props, countries: ["NO", "SE"] });
    expect(shown(state)).toEqual({ display: "701234567", output: "+46701234567", country: "SE" });
    const next = PhoneEditor.reconcile(state, { ...props, countries: ["NO"] });
    expect(shown(next)).toEqual({ display: "+46701234567", output: "+46701234567", country: "NO" });
  });

  it.each([
    ["gains", ["NO", "SE", "FI"]],
    ["loses", ["SE"]],
  ] as const)("keeps national drafts as typed when the picker %s other countries", (_change, after) => {
    const typed = fill(
      PhoneEditor.create({ countries: ["NO", "SE"], defaultCountryCode: "SE" }),
      "0701234567"
    );
    // A catalog replacement would re-read it through its E.164 form as "701234567".
    expect(shown(PhoneEditor.reconcile(typed, { countries: after, defaultCountryCode: "SE" }))).toEqual({
      display: "0701234567",
      output: "+46701234567",
      country: "SE",
    });
    // A controlled draft too short to submit: the parent holds "", and the draft stays shown.
    const props = { value: "", countries: ["NO", "SE"], defaultCountryCode: "SE" } as const;
    const draft = PhoneEditor.reconcile(fill(PhoneEditor.create(props), "0"), props);
    expect(PhoneEditor.view(draft)).toMatchObject({ displayValue: "0", outputValue: "" });
    const next = PhoneEditor.reconcile(draft, { ...props, countries: after });
    expect(PhoneEditor.view(next).displayValue).toBe("0");
  });

  it.each([
    // Anguilla dials seven-digit local numbers, which take its 264 area code.
    ["AI", "2351234", "+12642351234"],
    // Kazakhstan's trunk prefix is 8.
    ["KZ", "87011234567", "+77011234567"],
  ] as const)(
    "re-reads a %s draft by its own rules when its country leaves the picker",
    (code, digits, e164) => {
      const typed = fill(PhoneEditor.create({ countries: [code, "NO"], defaultCountryCode: code }), digits);
      expect(PhoneEditor.view(typed).outputValue).toBe(e164);
      const next = PhoneEditor.reconcile(typed, { countries: ["NO"], defaultCountryCode: code });
      expect(shown(next)).toEqual({ display: e164, output: e164, country: "NO" });
    }
  );

  it.each([
    // The national format names no country, but the number still yields the parent's value.
    ["national", "070-123 45 67", { display: "+46701234567", output: "070-123 45 67", country: "NO" }],
    // Raw digits name no country, so they read again as themselves in the one that remains.
    ["raw", "0701234567", { display: "0701234567", output: "0701234567", country: "NO" }],
  ] as const)(
    "keeps a controlled %s value the parent kept when its country leaves the picker",
    (outputFormat, value, expected) => {
      const props = { outputFormat, countries: ["SE", "NO"], defaultCountryCode: "SE" } as const;
      const proposed = fill(PhoneEditor.create({ ...props, value: "" }), "0701234567");
      const accepted = PhoneEditor.reconcile(proposed, { ...props, value });
      expect(PhoneEditor.view(accepted).outputValue).toBe(value);
      const next = PhoneEditor.reconcile(accepted, { ...props, value, countries: ["NO"] });
      expect(shown(next)).toEqual(expected);
    }
  );

  it.each([
    ["e164", "+46701234567"],
    ["international", "+46 70 123 45 67"],
    ["national", "070-123 45 67"],
  ] as const)(
    "keeps a controlled number the parent gave in another form when its country leaves the picker, %s",
    (outputFormat, submits) => {
      const props = { outputFormat, value: "0701234567", defaultCountryCode: "SE" } as const;
      const state = PhoneEditor.create({ ...props, countries: ["SE", "NO"] });
      expect(PhoneEditor.view(state).outputValue).toBe(submits);
      const next = PhoneEditor.reconcile(state, { ...props, countries: ["NO"] });
      expect(PhoneEditor.view(next).outputValue).toBe(submits);
    }
  );

  it("empties a draft that holds no number yet when its country leaves the picker", () => {
    const typed = fill(PhoneEditor.create({ countries: ["SE", "NO"], defaultCountryCode: "SE" }), "0");
    const next = PhoneEditor.reconcile(typed, { countries: ["NO"], defaultCountryCode: "SE" });
    expect(PhoneEditor.view(next)).toMatchObject({ displayValue: "", outputValue: "" });
  });
});

// Issue #1256. The oracle is the same digits typed under the new metadata.
describe("PhoneEditor.reconcile, a national draft under new metadata", () => {
  const issueRows = [
    { typed: "0701234567", display: "070-123 45 67", output: "0701234567" },
    { typed: "0", display: "0", output: "0" },
  ];

  /** `typed` filled into a field with `props`, which give no value. */
  function typedUnder(props: PhoneEditorProps, typed: string) {
    return fill(PhoneEditor.create(props), typed);
  }

  it.each(issueRows)("keeps the trunk prefix of draft $typed", ({ typed, display, output }) => {
    const props = { defaultCountryCode: "SE", outputFormat: "raw", formatOnType: true } as const;
    const next = PhoneEditor.reconcile(typedUnder(props, typed), { ...props, metadata: maxMetadata });
    expect(shown(next)).toEqual({ display, output, country: "SE" });
    expect(shown(next)).toEqual(shown(typedUnder({ ...props, metadata: maxMetadata }, typed)));
  });

  it.each(issueRows)(
    "keeps the trunk prefix of draft $typed under a controlled countryCode",
    ({ typed, display, output }) => {
      const props = { countryCode: "SE", outputFormat: "raw" } as const;
      // A render that only turns on formatOnType settles the edit before the metadata changes.
      const settled = PhoneEditor.reconcile(typedUnder(props, typed), { ...props, formatOnType: true });
      const next = PhoneEditor.reconcile(settled, { ...props, formatOnType: true, metadata: maxMetadata });
      expect(shown(next)).toEqual({ display, output, country: "SE" });
      expect(shown(next)).toEqual(
        shown(typedUnder({ ...props, formatOnType: true, metadata: maxMetadata }, typed))
      );
    }
  );

  it.each([
    { outputFormat: "e164", value: "+46701234567" },
    { outputFormat: "raw", value: "0701234567" },
  ] as const)(
    "keeps the trunk prefix of a draft the parent echoes as $outputFormat under a controlled countryCode",
    ({ outputFormat, value }) => {
      const props = { countryCode: "SE", outputFormat } as const;
      const echoed = echo(typedUnder({ ...props, value: "" }, "0701234567"), props);
      expect(PhoneEditor.view(echoed).outputValue).toBe(value);
      const next = PhoneEditor.reconcile(echoed, { ...props, value, metadata: maxMetadata });
      expect(shown(next)).toEqual({ display: "0701234567", output: value, country: "SE" });
      const raw = PhoneEditor.reconcile(next, {
        ...props,
        value,
        metadata: maxMetadata,
        outputFormat: "raw",
      });
      expect(PhoneEditor.view(raw).outputValue).toBe("0701234567");
    }
  );

  /** Fuse's metadata with Australia's trunk prefix `0` removed. */
  const australiaWithoutTrunkPrefix: MetadataJson = {
    ...defaultMetadata,
    countries: {
      ...defaultMetadata.countries,
      AU: defaultMetadata.countries.AU?.with(5, 0).with(7, 0),
    },
  };

  // The parent holds `0401 234 567` while the field submits E.164. Without a trunk prefix the
  // draft's digits `401234567` would submit `+61401234567`, not what the parent holds, so the field
  // reads the parent's text again, as a fresh field with the same props does.
  it("reads a held national value again when the kept draft would submit another number", () => {
    const props = { countryCode: "AU", outputFormat: "national" } as const;
    const echoed = echo(typedUnder({ ...props, value: "" }, "401234567"), props);
    const value = PhoneEditor.view(echoed).outputValue;
    expect(value).toBe("0401 234 567");
    const e164 = { ...props, value, outputFormat: "e164" } as const;
    const switched = PhoneEditor.reconcile(echoed, e164);
    const next = PhoneEditor.reconcile(switched, { ...e164, metadata: australiaWithoutTrunkPrefix });
    expect(PhoneEditor.view(next).outputValue).toBe("+610401234567");
    expect(shown(next)).toEqual(
      shown(PhoneEditor.create({ ...e164, metadata: australiaWithoutTrunkPrefix }))
    );
  });

  // The same change in the render that echoes the draft, or before a late echo: the parent takes
  // `0401 234 567` while the field submits E.164 under the trunkless metadata. Echoed first, the
  // draft gives the same.
  it.each([{ countryCode: "AU" }, { defaultCountryCode: "AU" }] as const)(
    "reads a held national value again when the echo comes with the metadata, under %o",
    (place) => {
      const props = { ...place, outputFormat: "national", autoDetectCountry: false } as const;
      const drafted = typedUnder({ ...props, value: "" }, "401234567");
      const value = "0401 234 567";
      expect(PhoneEditor.proposedValue(drafted)).toBe(value);
      const swapped = { ...props, outputFormat: "e164", metadata: australiaWithoutTrunkPrefix } as const;
      const echoedFirst = PhoneEditor.reconcile(echo(drafted, props), { ...swapped, value });
      expect(PhoneEditor.view(echoedFirst).outputValue).toBe("+610401234567");
      const combined = PhoneEditor.reconcile(drafted, { ...swapped, value });
      expect(shown(combined)).toEqual(shown(echoedFirst));
      const late = PhoneEditor.reconcile(PhoneEditor.reconcile(drafted, { ...swapped, value: "" }), {
        ...swapped,
        value,
      });
      expect(shown(late)).toEqual(shown(echoedFirst));
    }
  );

  it.each([
    {
      countries: ["CA", "US"],
      defaultCountryCode: "CA",
      dialed: "011 1 212 555 0123",
      country: "US",
      output: "2125550123",
    },
    {
      countries: ["US", "CA", "MX"],
      defaultCountryCode: "US",
      dialed: "011 1 416 555 0123",
      country: "CA",
      output: "4165550123",
    },
    // Cuba's exit code, 119, starts with the calling code it dials here.
    {
      countries: ["CU", "US"],
      defaultCountryCode: "CU",
      dialed: "119 1 212 555 0123",
      country: "US",
      output: "2125550123",
    },
  ] as const)(
    "reads $dialed, dialed with an exit code, as a number of $country",
    ({ countries, defaultCountryCode, dialed, country, output }) => {
      const props = { countries, defaultCountryCode, outputFormat: "raw" } as const;
      const next = PhoneEditor.reconcile(PhoneEditor.paste(PhoneEditor.create(props), dialed), {
        ...props,
        metadata: maxMetadata,
      });
      expect(PhoneEditor.view(next)).toMatchObject({ outputValue: output, country: { code: country } });
    }
  );

  /** Fuse's metadata with `country`'s exit code changed to `exitCode`. */
  function withExitCode(country: "CA" | "SE", exitCode: string): MetadataJson {
    const countries = defaultMetadata.countries;
    return {
      ...defaultMetadata,
      countries: { ...countries, [country]: countries[country]?.with(1, exitCode) },
    };
  }

  // The field read each entry as dialed with an exit code under the old metadata, so new metadata
  // reads it again by its international form, as before #1256, even before a whole calling code
  // follows. That form names no number yet, so the field empties.
  it.each([
    // `011`, the US exit code, reads as one from its third digit, before a calling code.
    {
      entry: "011",
      via: "fill",
      country: "US",
      countries: ["US", "CA"],
      from: defaultMetadata,
      to: maxMetadata,
    },
    {
      entry: "011 1",
      via: "fill",
      country: "US",
      countries: ["US", "CA"],
      from: defaultMetadata,
      to: maxMetadata,
    },
    // The reader stops at the tab, after Bolivia's exit code `00` and the calling code `1`. All the
    // digits, `00150`, would instead start with its longer exit code `0015` followed by `0`, which
    // the parser reads as no exit code.
    {
      entry: "0 0 1\t50",
      via: "paste",
      country: "BO",
      countries: ["BO", "US"],
      from: defaultMetadata,
      to: maxMetadata,
    },
    // Under the new metadata `011` is no Canadian exit code, so typing `011 9` there submits
    // `+10119`.
    {
      entry: "011 9",
      via: "fill",
      country: "CA",
      countries: ["CA", "US"],
      from: defaultMetadata,
      to: withExitCode("CA", "010"),
    },
    // `119`, Canada's exit code under the old metadata, also starts with its calling code `1`.
    {
      entry: "119 9",
      via: "fill",
      country: "CA",
      countries: ["CA", "US"],
      from: withExitCode("CA", "119"),
      to: maxMetadata,
    },
  ] as const)(
    "reads $entry, dialed with an exit code from $country, by its international form",
    ({ entry, via, country, countries, from, to }) => {
      const props = { countries, defaultCountryCode: country, outputFormat: "e164" } as const;
      const empty = PhoneEditor.create({ ...props, metadata: from });
      const entered = via === "paste" ? PhoneEditor.paste(empty, entry) : fill(empty, entry);
      const next = PhoneEditor.reconcile(entered, { ...props, metadata: to });
      expect(shown(next)).toEqual({ display: "", output: "", country });
    }
  );

  // Typed in Sweden, these digits start with its calling code `46` and no `+`. New metadata shows
  // and submits what typing them under it gives, also where it reads another number in them, as
  // Sweden without its trunk prefix does in `460701234567`. The parser reads no exit code in `46`
  // followed by `0`, since no calling code starts with `0`, so the last row starts with its calling
  // code too.
  it.each([
    { typed: "46701234567", from: defaultMetadata, to: maxMetadata, output: "46701234567" },
    { typed: "460701234567", from: defaultMetadata, to: seWithoutTrunkPrefix, output: "460701234567" },
    { typed: "460701234567", from: withExitCode("SE", "46"), to: maxMetadata, output: "460701234567" },
  ])("keeps $typed, typed with its calling code and no +, as typed", ({ typed, from, to, output }) => {
    const props = { defaultCountryCode: "SE", outputFormat: "raw" } as const;
    const next = PhoneEditor.reconcile(typedUnder({ ...props, metadata: from }, typed), {
      ...props,
      metadata: to,
    });
    expect(shown(next)).toEqual(shown(typedUnder({ ...props, metadata: to }, typed)));
    expect(shown(next)).toMatchObject({ output, country: "SE" });
  });
});
