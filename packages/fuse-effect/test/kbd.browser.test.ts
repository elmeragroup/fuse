import * as Schema from "effect/Schema";
import * as BrowserHost from "effect/ui/html/BrowserHost";
import * as Html from "effect/ui/html/Html";
import { describe, expect, it } from "vitest";
import { page } from "vitest/browser";

import "../dist/styles.css";
import { Kbd, KbdGroup } from "../src/kbd";
import { mountEffect } from "./mount";

// Expectations come from React Fuse's kbd.browser.test.tsx: one key is a `<kbd>` with data-slot=kbd
// that screen readers read, and a combination nests its caps in an outer `<kbd>`. The skeleton part is written over the consumer's, as React Fuse writes it
// after the props.

const Keys = Html.component({
  name: "Keys",
  model: Schema.Struct({}),
  message: Schema.Never,
}).make({
  init: () => ({}),
  update: ($) => $.model,
  view: (h) =>
    h.div.children(
      Kbd(h).attr("data-skeleton-part", "mine").children("Esc"),
      KbdGroup(h).children(Kbd(h).children("Ctrl"), Kbd(h).children("K"))
    ),
});

const mount = () => mountEffect((container, key) => BrowserHost.mount(Keys, {}, container, { key }));

const cap = (key: string) => page.getByText(key, { exact: true });

describe("Kbd", () => {
  it("draws one key as a kbd cap that screen readers read", async () => {
    mount();
    await expect.element(cap("Esc")).toBeVisible();
    const esc = cap("Esc").element();
    expect(esc.tagName).toBe("KBD");
    expect(esc.getAttribute("data-slot")).toBe("kbd");
    expect(esc.getAttribute("aria-hidden")).toBeNull();
    expect(esc.getAttribute("data-skeleton-part")).toBe("kbd");
  });

  it("nests the caps of a combination in an outer kbd", async () => {
    mount();
    await expect.element(cap("Ctrl")).toBeVisible();
    const group = cap("Ctrl").element().parentElement;
    expect(group?.tagName).toBe("KBD");
    expect(group?.getAttribute("data-slot")).toBe("kbd-group");
    expect([...(group?.children ?? [])].map((key) => [key.tagName, key.textContent])).toEqual([
      ["KBD", "Ctrl"],
      ["KBD", "K"],
    ]);
  });
});
