import * as Effect from "effect/Effect";
import * as Schema from "effect/Schema";
import * as BrowserHost from "effect/ui/html/BrowserHost";
import * as Html from "effect/ui/html/Html";
import * as HtmlServer from "effect/ui/html/HtmlServer";
import { describe, expect, it } from "vitest";
import { page } from "vitest/browser";

import type { SupportedLocale } from "@elmeragroup/fuse-core/intl/supported-locale";

import { assertNoAxeViolations } from "../../fuse/test/axe.ts";
import "../dist/styles.css";
import { Loader } from "../src/loader";
import { LocaleProvider, SupportedLocaleSchema } from "../src/locale-provider";
import { mountEffect } from "./mount";

// Expectations come from React Fuse's loader.browser.test.tsx: a `<div>` status region named only
// by a consumer aria-label, a hidden spinning icon, the label as hidden text that `label` wins over
// the aria-label for, the dictionary's "Loading" in the provider's locale, each size on the icon,
// and no tab stop. The locale option is the overlays' own, and wins over the provider.

const ICON_SIZE_PX = { small: 12, default: 16, medium: 24, large: 32, xl: 40 } as const;
const SIZES = ["small", "default", "medium", "large", "xl"] as const;

const Loaders = Html.component({
  name: "Loaders",
  props: Schema.Struct({ provider: SupportedLocaleSchema }),
  model: Schema.Struct({}),
  message: Schema.Never,
}).make({
  init: () => ({}),
  update: ($) => $.model,
  view: (h) =>
    h.div.children(
      Loader(h).attr("aria-label", "Laster"),
      Loader(h, { label: "Henter ordrer" }).attr("aria-label", "Med etikett"),
      Loader(h, { label: "En lang tekst som ikke skal synes på skjermen" }).attr("aria-label", "Lang"),
      Loader(h, { locale: "sv-SE" }).attr("data-testid", "swedish"),
      ...SIZES.map((size) => Loader(h, { size }).attr("aria-label", size).class("p-0")),
      LocaleProvider(h, {
        props: { locale: h.props.provider },
        view: () =>
          h.div.children(
            Loader(h, { key: "first" }).attr("data-testid", "provided"),
            Loader(h).attr("id", "sibling-loader").attr("data-testid", "sibling")
          ),
      })
    ),
});

const mount = (provider: SupportedLocale = "en-US") =>
  mountEffect((container, key) => BrowserHost.mount(Loaders, { provider }, container, { key }));

const status = (name: string) => page.getByRole("status", { name, exact: true });

describe("Loader", () => {
  it("keys each default label reader by its element's key", async () => {
    const KeyedLoaders = Html.component({
      name: "KeyedLoadersTest",
      model: Schema.Null,
      message: Schema.Never,
    }).make({
      init: () => null,
      update: () => null,
      view: (h) =>
        h.div.children(
          Loader(h, { element: h.div.key("orders") }),
          Loader(h, { element: h.div.key("invoices") })
        ),
    });

    const rendered = await Effect.runPromise(HtmlServer.renderToHtml(KeyedLoaders, {}));

    expect(rendered.failures).toEqual([]);
    const html = new DOMParser().parseFromString(rendered.html, "text/html");
    expect([...html.querySelectorAll('[role="status"]')].map((status) => status.textContent)).toEqual([
      "Loading",
      "Loading",
    ]);
  });

  it("is a div status region named by the aria-label, with a hidden spinning icon, and passes axe", async () => {
    const { host } = mount();
    await expect.element(status("Laster")).toHaveAttribute("data-slot", "loader");
    const loader = status("Laster").element();
    expect(loader.tagName).toBe("DIV");
    expect(loader.getAttribute("data-skeleton-part")).toBe("loader");
    const icon = loader.querySelector("svg");
    expect(icon?.getAttribute("aria-hidden")).toBe("true");
    expect(icon === null ? "none" : getComputedStyle(icon).animationName).not.toBe("none");
    expect(loader.textContent).toBe("Laster");
    expect(loader.getAttribute("tabindex")).toBeNull();
    await assertNoAxeViolations(host);
  });

  it("announces the label over the aria-label and keeps it visually hidden", async () => {
    mount();
    await expect.element(status("Med etikett")).toHaveTextContent("Henter ordrer");
    expect(status("Lang").element().getBoundingClientRect().height).toBe(
      status("Laster").element().getBoundingClientRect().height
    );
  });

  it.each([
    ["nb-NO", "Laster"],
    ["sv-SE", "Laddar"],
    ["en-US", "Loading"],
    ["fi-FI", "Ladataan"],
  ] as const)("announces the %s dictionary default under a LocaleProvider", async (locale, text) => {
    mount(locale);
    const provided = page.getByTestId("provided");
    await expect.element(provided).toHaveTextContent(text);
    expect(provided.element().getAttribute("aria-label")).toBeNull();
    // Each Loader keys its own reader, by the option or by its id, so a sibling announces it too.
    await expect.element(page.getByTestId("sibling")).toHaveTextContent(text);
  });

  it("takes the default's language from the locale option without a provider", async () => {
    mount();
    await expect.element(page.getByTestId("swedish")).toHaveTextContent("Laddar");
  });

  it("maps each size onto the icon and merges a class onto the region", async () => {
    mount();
    await expect.element(status("xl")).toBeVisible();
    for (const size of SIZES) {
      const loader = status(size).element();
      expect(getComputedStyle(loader).paddingTop, `${size} class`).toBe("0px");
      const icon = loader.querySelector("svg");
      expect(icon === null ? 0 : parseFloat(getComputedStyle(icon).width), size).toBe(ICON_SIZE_PX[size]);
    }
  });
});
