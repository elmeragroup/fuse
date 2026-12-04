import * as Schema from "effect/Schema";
import * as BrowserHost from "effect/ui/html/BrowserHost";
import * as Html from "effect/ui/html/Html";
import { describe, expect, it } from "vitest";
import { page } from "vitest/browser";

import { SUPPORTED_LOCALES } from "@elmeragroup/fuse-core/intl/supported-locale";

import { assertNoAxeViolations } from "../../fuse/test/axe.ts";
import "../dist/styles.css";
import "../dist/themes.css";
import { LocaleProvider, SupportedLocaleSchema } from "../src/locale-provider";
import { Meter } from "../src/meter";
import { mountEffect } from "./mount";

// Expectations come from React Fuse's meter.browser.test.tsx: the label names the `meter`, which
// reports its range and value, the value shows formatted unless `valueLabel` replaces it, the five
// slots are drawn, the status glyph is an image named in the locale, and the meter is read-only.

const WARNING_COPY = {
  "nb-NO": "Advarsel",
  "sv-SE": "Varning",
  "en-US": "Warning",
  "fi-FI": "Varoitus",
} as const;
const SUCCESS_COPY = {
  "nb-NO": "Vellykket",
  "sv-SE": "Lyckades",
  "en-US": "Success",
  "fi-FI": "Onnistui",
} as const;

const MeterFixtureProps = Schema.Struct({
  label: Schema.String,
  value: Schema.Finite,
  max: Schema.optional(Schema.Finite),
  mode: Schema.optional(Schema.Literals(["default", "inverted", "success-only-when-full", "neutral"])),
  valueLabel: Schema.optional(Schema.String),
  warningLabel: Schema.optional(Schema.String),
  successLabel: Schema.optional(Schema.String),
  locale: Schema.optional(SupportedLocaleSchema),
});

type MeterFixtureOptions = typeof MeterFixtureProps.Type;

const MeterFixture = Html.component({
  name: "MeterFixture",
  props: MeterFixtureProps,
  model: Schema.Struct({}),
  message: Schema.Never,
}).make({
  init: () => ({}),
  update: ($) => $.model,
  view: (h) => {
    const p = h.props;
    const meter = Meter(h, {
      props: p.max === undefined ? { value: p.value } : { value: p.value, max: p.max },
      mode: p.mode,
      warningLabel: p.warningLabel,
      successLabel: p.successLabel,
      view: (parts) =>
        parts
          .root(h.div)
          .children(
            parts
              .labelRow(h.div)
              .children(parts.label(h.span).children(p.label), parts.valueLabel(h.span, p.valueLabel)),
            parts.track(h.div).children(parts.indicator(h.div))
          ),
    });
    return p.locale === undefined
      ? meter
      : LocaleProvider(h, { props: { locale: p.locale }, view: () => meter });
  },
});

const mount = (options: MeterFixtureOptions) =>
  mountEffect((container, key) => BrowserHost.mount(MeterFixture, options, container, { key }));

const meterNamed = (name: string) => page.getByRole("meter", { name, exact: true });

function slot(name: string, root: ParentNode = document): HTMLElement {
  const found = root.querySelector(`[data-slot="${name}"]`);
  if (!(found instanceof HTMLElement)) throw new Error(`expected data-slot=${name}`);
  return found;
}

/** The status glyph exposed as `img` with this exact name, or `null`. */
const statusIcon = (name: string) => page.getByRole("img", { name, exact: true }).query();

describe("Meter", () => {
  it("is named by its label and reports the range and value", async () => {
    const { host } = mount({ label: "Storage used", value: 42 });
    const meter = meterNamed("Storage used");
    await expect.element(meter).toHaveAttribute("aria-valuenow", "42");
    await expect.element(meter).toHaveAttribute("aria-valuemin", "0");
    await expect.element(meter).toHaveAttribute("aria-valuemax", "100");
    await expect.element(meter).toHaveAttribute("aria-valuetext", "42%");
    await assertNoAxeViolations(host);
  });

  it("shows the formatted value by default and lets valueLabel replace it", async () => {
    const first = mount({ label: "Used", value: 42 });
    await expect.element(meterNamed("Used")).toBeInTheDocument();
    expect(slot("meter-value").textContent).toContain("42%");
    await first.stop();

    mount({ label: "Custom", value: 82, max: 120, valueLabel: "82 of 120 GB" });
    await expect.element(meterNamed("Custom")).toBeInTheDocument();
    expect(slot("meter-value").textContent).toContain("82 of 120 GB");
    expect(slot("meter-value").textContent).not.toContain("%");
  });

  it("formats the value in the provider's locale", async () => {
    mount({ label: "Brukt", value: 42, locale: "nb-NO" });
    const meter = meterNamed("Brukt");
    // Intl writes a no-break space before the percent sign in Norwegian.
    await expect.element(meter).toHaveAttribute("aria-valuetext", "42 %");
    expect(slot("meter-value").textContent).toContain("42 %");
  });

  it("draws all five slots", async () => {
    mount({ label: "Storage used", value: 42 });
    const root = meterNamed("Storage used");
    await expect.element(root).toHaveAttribute("data-slot", "meter");
    const element = root.element();
    expect(slot("meter-label", element).textContent).toBe("Storage used");
    expect(slot("meter-bar", element).dataset.skeletonPart).toBe("meter-bar");
    expect(slot("meter-bar-fill", element).style.width).toBe("42%");
    expect(slot("meter-value", element)).toBeTruthy();
  });

  it("shows the warning glyph above the default max in success-only-when-full mode", async () => {
    mount({ label: "Quota", value: 150, mode: "success-only-when-full" });
    await expect.element(meterNamed("Quota")).toBeInTheDocument();
    expect(statusIcon("Warning")).not.toBeNull();
    expect(statusIcon("Success")).toBeNull();
  });

  it("names the glyphs in every locale and lets overrides win", async () => {
    for (const locale of SUPPORTED_LOCALES) {
      const warning = mount({ label: "Used", value: 85, locale });
      await expect
        .element(page.getByRole("img", { name: WARNING_COPY[locale], exact: true }))
        .toBeInTheDocument();
      await warning.stop();
      const success = mount({ label: "Used", value: 100, mode: "success-only-when-full", locale });
      await expect
        .element(page.getByRole("img", { name: SUCCESS_COPY[locale], exact: true }))
        .toBeInTheDocument();
      await success.stop();
    }

    mount({ label: "Used", value: 85, warningLabel: "Heads up", successLabel: "All good", locale: "nb-NO" });
    await expect.element(page.getByRole("img", { name: "Heads up", exact: true })).toBeInTheDocument();
    expect(statusIcon("Advarsel")).toBeNull();
  });

  it("is read-only: no keyboard interaction surface", async () => {
    mount({ label: "Storage used", value: 42 });
    const meter = meterNamed("Storage used");
    await expect.element(meter).not.toHaveAttribute("tabindex");
    const element = meter.element();
    expect(element.querySelectorAll("input")).toHaveLength(0);
    if (element instanceof HTMLElement) element.focus();
    expect(document.activeElement).not.toBe(element);
  });

  it("transitions only the fill's width and color, never every property", async () => {
    mount({ label: "Upload", value: 40 });
    await expect.element(meterNamed("Upload")).toBeInTheDocument();
    expect(getComputedStyle(slot("meter-bar-fill")).transitionProperty).toBe("width, background-color");
  });
});
