import * as Schema from "effect/Schema";
import * as BrowserHost from "effect/ui/html/BrowserHost";
import * as Html from "effect/ui/html/Html";
import * as UiSchema from "effect/ui/UiSchema";
import type { MetadataJson } from "libphonenumber-js/core";
import maxMetadata from "libphonenumber-js/metadata.max.json";
import { expect, vi } from "vitest";
import { page, userEvent } from "vitest/browser";

import { defaultMetadata } from "@elmeragroup/fuse-core/components/phone-number-field/phone-engine";

import { FieldSet } from "../src/field";
import { LocaleProvider, SupportedLocaleSchema } from "../src/locale-provider";
import { PhoneNumberField, PhoneNumberFormatSchema } from "../src/phone-number-field";
import { mountEffect } from "./mount";

// A parent of one Fuse PhoneNumberField, inside a form named "Phone form", whose number, country
// and open popup live in its model. It logs what the field emits, and its buttons steer the field
// as a React parent sets new props.

/** The default catalog with only `codes`, the countries a case offers. */
const catalogOf = (codes: ReadonlyArray<string>): MetadataJson["countries"] =>
  Object.fromEntries(Object.entries(defaultMetadata.countries).filter(([code]) => codes.includes(code)));

/** The metadata a case gives the field: React Fuse's suite's three-country catalog, or with Germany. */
const MetadataKind = Schema.NullOr(Schema.Literals(["three", "withGermany", "max"]));

// ISO order, which is the name order in neither Swedish nor Norwegian.
const threeCountries: MetadataJson = {
  ...defaultMetadata,
  countries: catalogOf(["AT", "AX", "ZA"]),
  country_calling_codes: { "27": ["ZA"], "358": ["AX"], "43": ["AT"] },
};

const withGermany: MetadataJson = {
  ...threeCountries,
  countries: catalogOf(["AT", "AX", "ZA", "DE"]),
  country_calling_codes: { ...threeCountries.country_calling_codes, "49": ["DE"] },
};

const metadataOf = (kind: typeof MetadataKind.Type): MetadataJson | undefined =>
  kind === "three"
    ? threeCountries
    : kind === "withGermany"
      ? withGermany
      : kind === "max"
        ? maxMetadata
        : undefined;

/** A button that sets some of the parent's props, as a React parent renders new ones. */
const Steer = Schema.Struct({
  label: Schema.String,
  value: Schema.optional(Schema.String),
  countryCode: Schema.optional(Schema.NullOr(Schema.String)),
  outputFormat: Schema.optional(PhoneNumberFormatSchema),
  formatOnType: Schema.optional(Schema.Boolean),
  metadata: Schema.optional(MetadataKind),
  provider: Schema.optional(SupportedLocaleSchema),
  readOnly: Schema.optional(Schema.Boolean),
  disabled: Schema.optional(Schema.Boolean),
  countries: Schema.optional(Schema.Array(Schema.String)),
  /** Whether the FieldSet around the field turns disabled. */
  fieldDisabled: Schema.optional(Schema.Boolean),
  /** The field's own `locale`, or `null` to drop it and read the provider's. */
  locale: Schema.optional(Schema.NullOr(Schema.String)),
});

export const PhoneFixtureProps = Schema.Struct({
  label: Schema.NullOr(Schema.String),
  ariaLabel: Schema.NullOr(Schema.String),
  description: Schema.NullOr(Schema.String),
  error: Schema.NullOr(Schema.String),
  value: Schema.String,
  /** The parent's country, or `null` for a field that holds its own. */
  countryCode: Schema.NullOr(Schema.String),
  defaultCountryCode: Schema.NullOr(Schema.String),
  countries: Schema.NullOr(Schema.Array(Schema.String)),
  /** Whether the parent stores what `Updated` proposes. */
  acceptsValue: Schema.Boolean,
  /** Whether a parent with a country stores what `UpdatedCountry` announces. */
  acceptsCountry: Schema.Boolean,
  /** Whether a parent with a country turns on `formatOnType` as it takes Sweden. */
  formatsOnSweden: Schema.Boolean,
  /** Whether a parent with a country clears the number itself as it takes Sweden. */
  clearsOnSweden: Schema.Boolean,
  /** Whether a heading outside the field names it through the input's `aria-labelledby`. */
  labelledBy: Schema.Boolean,
  /** Whether the parent stores the national digits of a Norwegian number it hears. */
  storesNational: Schema.Boolean,
  outputFormat: Schema.NullOr(PhoneNumberFormatSchema),
  metadata: MetadataKind,
  formatOnType: Schema.Boolean,
  international: Schema.Boolean,
  autoDetectCountry: Schema.Boolean,
  preserveOnCountryChange: Schema.Boolean,
  name: Schema.NullOr(Schema.String),
  formId: Schema.optional(Schema.String),
  /** Whether a `forward` hook on the number input writes `formId`, in place of an attribute on its builder. */
  formForward: Schema.optional(Schema.Boolean),
  disabled: Schema.Boolean,
  fieldDisabled: Schema.Boolean,
  readOnly: Schema.Boolean,
  required: Schema.Boolean,
  invalid: Schema.Boolean,
  provider: Schema.NullOr(SupportedLocaleSchema),
  locale: Schema.NullOr(Schema.String),
  selectCountryLabel: Schema.NullOr(Schema.String),
  searchCountriesLabel: Schema.NullOr(Schema.String),
  noCountriesFoundText: Schema.NullOr(Schema.String),
  steers: Schema.Array(Steer),
});

export type PhoneFixtureOptions = typeof PhoneFixtureProps.Type;

export const PHONE_DEFAULTS: PhoneFixtureOptions = {
  label: "Mobile",
  ariaLabel: null,
  description: null,
  error: null,
  value: "",
  countryCode: null,
  defaultCountryCode: null,
  countries: null,
  acceptsValue: true,
  acceptsCountry: true,
  formatsOnSweden: false,
  clearsOnSweden: false,
  labelledBy: false,
  storesNational: false,
  outputFormat: null,
  metadata: null,
  formatOnType: false,
  international: false,
  autoDetectCountry: true,
  preserveOnCountryChange: false,
  name: "phone",
  disabled: false,
  fieldDisabled: false,
  readOnly: false,
  required: false,
  invalid: false,
  provider: null,
  locale: null,
  selectCountryLabel: null,
  searchCountriesLabel: null,
  noCountriesFoundText: null,
  steers: [],
};

const FixtureMessage = UiSchema.TaggedEnum({
  Updated: { value: Schema.String },
  UpdatedCountry: { code: Schema.String },
  RequestedOpen: {},
  RequestedClose: {},
  Steered: { index: Schema.Finite },
  PressedShift: {},
});

const isCode = <C extends string>(code: string | null | undefined): C | undefined =>
  // SAFETY: the fixture's codes are the cases' own, which name countries the field can show.
  code === null || code === undefined ? undefined : (code as C);

export const PhoneFixture = Html.component({
  name: "PhoneNumberFieldFixture",
  props: PhoneFixtureProps,
  model: Schema.Struct({
    value: Schema.String,
    countryCode: Schema.NullOr(Schema.String),
    open: Schema.Boolean,
    outputFormat: Schema.NullOr(PhoneNumberFormatSchema),
    formatOnType: Schema.Boolean,
    metadata: MetadataKind,
    provider: Schema.NullOr(SupportedLocaleSchema),
    readOnly: Schema.Boolean,
    disabled: Schema.Boolean,
    countries: Schema.NullOr(Schema.Array(Schema.String)),
    fieldDisabled: Schema.Boolean,
    locale: Schema.NullOr(Schema.String),
    /** How many Shift keys the form heard, each of which renders the parent again. */
    commits: Schema.Finite,
    /** What the field emitted, in order, as `value:<number>` and `country:<code>`. */
    events: Schema.Array(Schema.String),
  }),
  message: FixtureMessage,
}).make({
  init: ({ props }) => ({
    value: props.value,
    countryCode: props.countryCode,
    open: false,
    outputFormat: props.outputFormat,
    formatOnType: props.formatOnType,
    metadata: props.metadata,
    provider: props.provider,
    readOnly: props.readOnly,
    disabled: props.disabled,
    countries: props.countries,
    fieldDisabled: props.fieldDisabled,
    locale: props.locale,
    commits: 0,
    events: [],
  }),
  update: {
    Updated: ($, { value }) =>
      $.evolve({
        value: (current) =>
          !$.props.acceptsValue ? current : $.props.storesNational ? value.replace(/^\+47/, "") : value,
        events: (events) => [...events, `value:${value}`],
      }),
    UpdatedCountry: ($, { code }) =>
      $.evolve({
        value: (current) => ($.props.clearsOnSweden && code === "SE" ? "" : current),
        countryCode: (current) => (current !== null && $.props.acceptsCountry ? code : current),
        formatOnType: (current) => current || ($.props.formatsOnSweden && code === "SE"),
        events: (events) => [...events, `country:${code}`],
      }),
    RequestedOpen: ($) => $.evolve({ open: true }),
    RequestedClose: ($) => $.evolve({ open: false }),
    Steered: ($, { index }) => {
      const steer = $.props.steers[index];
      if (steer === undefined) return $.model;
      return $.evolve({
        value: (current) => steer.value ?? current,
        countryCode: (current) => (steer.countryCode === undefined ? current : steer.countryCode),
        outputFormat: (current) => steer.outputFormat ?? current,
        formatOnType: (current) => steer.formatOnType ?? current,
        metadata: (current) => (steer.metadata === undefined ? current : steer.metadata),
        provider: (current) => steer.provider ?? current,
        readOnly: (current) => steer.readOnly ?? current,
        disabled: (current) => steer.disabled ?? current,
        countries: (current) => steer.countries ?? current,
        fieldDisabled: (current) => steer.fieldDisabled ?? current,
        locale: (current) => (steer.locale === undefined ? current : steer.locale),
      });
    },
    PressedShift: ($) => $.evolve({ commits: (commits) => commits + 1 }),
  },
  view: (h, model) => {
    const p = h.props;
    const field = PhoneNumberField(h, {
      props: {
        value: model.value,
        countryCode: isCode(model.countryCode),
        defaultCountryCode: isCode(p.defaultCountryCode),
        countries: model.countries === null ? undefined : model.countries.map((code) => isCode(code) ?? "NO"),
        outputFormat: model.outputFormat ?? undefined,
        formatOnType: model.formatOnType,
        metadata: metadataOf(model.metadata),
        international: p.international,
        autoDetectCountry: p.autoDetectCountry,
        preserveOnCountryChange: p.preserveOnCountryChange,
        open: model.open,
        name: p.name ?? undefined,
        disabled: model.disabled,
        readOnly: model.readOnly,
        required: p.required,
        locale: model.locale ?? undefined,
      },
      onEmit: {
        Updated: ({ value }) => FixtureMessage.Updated({ value }),
        UpdatedCountry: ({ code }) => FixtureMessage.UpdatedCountry({ code }),
        RequestedOpen: () => FixtureMessage.RequestedOpen(),
        RequestedClose: () => FixtureMessage.RequestedClose(),
      },
      label: p.label ?? undefined,
      description: p.description ?? undefined,
      errorMessage: p.error ?? undefined,
      invalid: p.invalid,
      input: h.input
        .attrs({
          "aria-labelledby": p.labelledBy ? "phone-heading" : undefined,
          "aria-label": !p.labelledBy ? (p.ariaLabel ?? undefined) : undefined,
          form: p.formForward === true ? undefined : p.formId,
        })
        .forward((node) => (p.formForward === true ? node.attr("form", p.formId) : node)),
      selectCountryLabel: p.selectCountryLabel ?? undefined,
      searchCountriesLabel: p.searchCountriesLabel ?? undefined,
      noCountriesFoundText: p.noCountriesFoundText ?? undefined,
    });
    const body = h.form
      .attr("aria-label", "Phone form")
      .on("submit", () => undefined, { preventDefault: true })
      .on("keyup", ({ key }) => (key === "Shift" ? FixtureMessage.PressedShift() : undefined))
      .children(
        p.labelledBy ? h.span.attr("id", "phone-heading").children("Mobile") : null,
        FieldSet(h, {
          props: { disabled: model.fieldDisabled ? true : undefined },
          view: (set) => set.root(h.fieldset).children(set.legend(h.div).children("Contact"), field),
        }),
        ...p.steers.map((steer, index) =>
          h.button.attr("type", "button").on("click", FixtureMessage.Steered({ index })).children(steer.label)
        ),
        h.button.attr("type", "submit").children("Save"),
        h.button.attr("type", "reset").children("Reset"),
        h.output.attr("aria-label", "Commits").children(`Commits ${String(model.commits)}`),
        h.output.attr("aria-label", "Events").children(JSON.stringify(model.events))
      );
    const provider = model.provider;
    return provider === null ? body : LocaleProvider(h, { props: { locale: provider }, view: () => body });
  },
});

/** Mounts the fixture with `options` over the defaults. */
export const mountPhone = (options: Partial<PhoneFixtureOptions> = {}, parent?: ParentNode) =>
  mountEffect(
    (container, key) =>
      BrowserHost.mount(PhoneFixture, { ...PHONE_DEFAULTS, ...options }, container, { key }),
    parent
  );

/** The element a role and exact name find, which the test fails without. */
export const roleNamed = (role: Parameters<typeof page.getByRole>[0], name: string): HTMLElement => {
  const element = page.getByRole(role, { name, exact: true }).element();
  if (!(element instanceof HTMLElement)) throw new Error(`expected the ${role} ${name}`);
  return element;
};

/** The number input, named "Mobile" unless a case names it otherwise. */
export const phoneInput = (name = "Mobile"): HTMLInputElement => {
  const element = roleNamed("textbox", name);
  if (!(element instanceof HTMLInputElement)) throw new Error(`expected the input ${name}`);
  return element;
};

/** The search box in the open popup. */
export const countrySearch = (name = "Search countries"): HTMLInputElement => {
  const element = roleNamed("combobox", name);
  if (!(element instanceof HTMLInputElement)) throw new Error(`expected the search ${name}`);
  return element;
};

/** What the field emitted, as the fixture logs it. */
export const events = (): ReadonlyArray<string> => {
  const text = page.getByRole("status", { name: "Events" }).element().textContent;
  const parsed: unknown = JSON.parse(text === "" ? "[]" : text);
  if (!Array.isArray(parsed)) throw new Error("expected the event log");
  return parsed.map(String);
};

/** The form's submission. */
export const submission = (): FormData => {
  const form = page.getByRole("form", { name: "Phone form" }).element();
  if (!(form instanceof HTMLFormElement)) throw new Error("expected the form");
  return new FormData(form);
};

/** Opens the picker from the keyboard and resolves once its list shows. */
export const openPicker = async (trigger = "+47 Norway"): Promise<void> => {
  roleNamed("button", trigger).focus();
  await userEvent.keyboard("{Enter}");
  await vi.waitFor(() => {
    expect(page.getByRole("listbox").query()).not.toBeNull();
  });
};

/** Opens the picker, filters it to `country`, and picks the first match from the keyboard. */
export const selectCountry = async (
  country: string,
  labels: { readonly trigger?: string; readonly search?: string } = {}
): Promise<void> => {
  await openPicker(labels.trigger);
  await userEvent.fill(countrySearch(labels.search), country);
  await vi.waitFor(() => {
    expect(page.getByRole("option", { name: country, exact: false }).query()).not.toBeNull();
  });
  await userEvent.keyboard("{ArrowDown}{Enter}");
  await vi.waitFor(() => {
    expect(page.getByRole("listbox").query()).toBeNull();
  });
};

/** Pastes `text` into the number input as a synthetic `paste` event. */
export const pastePhoneText = (text: string, name = "Mobile"): void => {
  const clipboard = new DataTransfer();
  clipboard.setData("text/plain", text);
  phoneInput(name).dispatchEvent(
    new ClipboardEvent("paste", { bubbles: true, cancelable: true, clipboardData: clipboard })
  );
};
