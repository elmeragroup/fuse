import * as Schema from "effect/Schema";
import * as BrowserHost from "effect/ui/html/BrowserHost";
import * as Html from "effect/ui/html/Html";
import { describe, expect, it } from "vitest";
import { page } from "vitest/browser";

import { Check, Contract, BrandLogo, TelinetLogo } from "../src/icons";
import { mountEffect } from "./mount";

// Expectations come from React Fuse's icons.test.ts and bespoke.test.ts: a titled icon is an image
// named by its title, an untitled one is hidden and unfocusable, a caller's attribute wins over the
// defaults, the brand logo is an image named by its brand, and each instance of a drawing that
// defines ids has ids of its own, or the caller's.

const Gallery = Html.component({
  name: "Gallery",
  model: Schema.Struct({}),
  message: Schema.Never,
}).make({
  init: () => ({}),
  update: ($) => $.model,
  view: (h) =>
    h.div.children(
      Check(h, { title: "Done" }),
      Check(h, { element: h.svg.attr("data-testid", "plain") }),
      Check(h, { title: "Hidden", element: h.svg.attr("aria-hidden", "true") }),
      TelinetLogo(h, { key: "first" }),
      TelinetLogo(h, { key: "second" }),
      Contract(h, { element: h.svg.attr("id", "terms") }),
      BrandLogo(h, { brand: "fkas", variant: "mark" }),
      BrandLogo(h, { brand: "elma" }),
      // Two logos of one brand whose drawing defines ids, told apart by their spans' keys.
      BrandLogo(h, { brand: "guen", variant: "mark", element: h.span.key("first") }),
      BrandLogo(h, { brand: "guen", variant: "mark", element: h.span.key("second") }),
      // Two of one bespoke drawing, told apart by the option and by the builder's key.
      Contract(h, { key: "left" }),
      Contract(h, { element: h.svg.key("right") }),
      // A caller id that an unquoted `url()` cannot carry as written.
      Contract(h, { element: h.svg.attr("id", "invoice (2026)") })
    ),
});

const mount = () => mountEffect((container, key) => BrowserHost.mount(Gallery, {}, container, { key }));

describe("icons", () => {
  it("names a titled icon as an image by its title and hides an untitled one", async () => {
    const { host } = mount();
    await expect.element(page.getByRole("img", { name: "Done" })).toBeInTheDocument();
    const plain = host.querySelector('[data-testid="plain"]');
    expect(plain?.getAttribute("aria-hidden")).toBe("true");
    expect(plain?.getAttribute("focusable")).toBe("false");
    expect(plain?.querySelector("title")).toBeNull();
    // The caller's attribute wins over the naming default, as a React caller's prop does.
    expect(page.getByRole("img", { name: "Hidden" }).query()).toBeNull();
  });

  it("names a brand logo by its brand, and draws a brand without artwork as its name", async () => {
    mount();
    await expect
      .element(page.getByRole("img", { name: "Fjordkraft" }))
      .toHaveAttribute("data-variant", "mark");
    await expect.element(page.getByRole("img", { name: "Elmera" })).toHaveTextContent("Elmera");
  });

  it("gives each instance of a drawing that defines ids its own, and takes a caller's id as the key", async () => {
    const { host } = mount();
    await expect.element(page.getByRole("img", { name: "Fjordkraft" })).toBeInTheDocument();
    const ids = [...host.querySelectorAll("[id]")].map((element) => element.id);
    expect(new Set(ids).size, "every id once").toBe(ids.length);
    // The full Telinet logo defines one clip; each of the two instances has its own.
    expect(ids.filter((id) => id.startsWith("telinet-logo-full-clip-"))).toHaveLength(2);
    // Every reference resolves inside its own <svg>.
    for (const svg of host.querySelectorAll("svg")) {
      const own = new Set([...svg.querySelectorAll("[id]")].map((element) => element.id));
      for (const element of [svg, ...svg.querySelectorAll("*")]) {
        for (const attribute of element.attributes) {
          for (const [, id] of attribute.value.matchAll(/url\(#([^)]+)\)/gu)) {
            expect(own.has(id ?? ""), `url(#${String(id)}) inside its own svg`).toBe(true);
          }
        }
      }
    }
    // The caller's id with `(`, `)` and a space reaches the defs encoded, and the mask resolves.
    const invoice = host.querySelector('[id="invoice (2026)"]');
    const mask = invoice?.querySelector("mask");
    expect(mask?.id).toBe("contract-mask-invoice_20__28_2026_29_");
    expect(invoice?.querySelector(`[mask="url(#${String(mask?.id)})"]`)).not.toBeNull();
    const terms = host.querySelector("#terms");
    expect([...(terms?.querySelectorAll("[id]") ?? [])].map((element) => element.id).toSorted()).toEqual([
      "contract-clip-terms",
      "contract-mask-terms",
    ]);
  });
});
