import * as Schema from "effect/Schema";
import * as BrowserHost from "effect/ui/html/BrowserHost";
import * as Html from "effect/ui/html/Html";
import { render } from "sugar-high/core";
import { describe, expect, it } from "vitest";
import { page } from "vitest/browser";

import { parseCode } from "@elmeragroup/fuse-core/components/code/code-highlight";

import { assertNoAxeViolations } from "../../fuse/test/axe.ts";
import "../dist/styles.css";
import { Code } from "../src/code";
import { mountEffect } from "./mount";

// Expectations come from React Fuse's code.browser.test.tsx: markup in the source shows as text,
// a named block is a focusable `region` and an unnamed one has no role but stays a tab stop.

const XSS_PAYLOAD = '<img src=x onerror="window.__fuseXss=1"> & </code>';
const SNIPPET = 'const answer = 42;\n// The total\nconst label = `Sum: ${answer}`;\n<Card title="x" />';

const Blocks = Html.component({
  name: "Blocks",
  model: Schema.Struct({}),
  message: Schema.Never,
}).make({
  init: () => ({}),
  update: ($) => $.model,
  view: (h) =>
    h.div.children(
      Code(h, { code: XSS_PAYLOAD }).attr("aria-label", "Unsafe payload"),
      Code(h, { code: SNIPPET }).attr("aria-label", "Answer snippet"),
      h.h3.id("snippet-heading").children("Labelled snippet"),
      Code(h, { code: SNIPPET }).attr("aria-labelledby", "snippet-heading"),
      Code(h, { code: "const unnamed = true;" }),
      Code(h, { code: "const held = true;" }).attr("tabindex", "-1")
    ),
});

const mount = () => mountEffect((container, key) => BrowserHost.mount(Blocks, {}, container, { key }));

const region = (name: string) => page.getByRole("region", { name, exact: true });

describe("Code", () => {
  it("shows markup in the source as text", async () => {
    mount();
    await expect.element(region("Unsafe payload")).toBeVisible();
    const block = region("Unsafe payload").element();
    expect(block.querySelector("img")).toBeNull();
    expect(block.textContent).toBe(XSS_PAYLOAD);
  });

  it("draws the lines and tokens sugar-high's render writes", async () => {
    mount();
    await expect.element(region("Answer snippet")).toBeVisible();
    // Unit under test: the block's elements built from core's parse. Oracle: sugar-high's own HTML
    // for the same parse, which React Fuse sets as the `<code>`'s inner HTML.
    const oracle = document.createElement("template");
    oracle.innerHTML = render(parseCode(SNIPPET));
    const code = region("Answer snippet").element().querySelector("code");
    expect(code?.innerHTML).toBe(oracle.innerHTML);
  });

  it("is a focusable region only with a name, a tab stop without one, and keeps a tabindex of its own", async () => {
    const { host } = mount();
    await expect.element(region("Labelled snippet")).toBeVisible();
    const named = region("Answer snippet").element();
    expect(named.tagName).toBe("PRE");
    expect(named.getAttribute("data-slot")).toBe("code");
    expect(named.tabIndex).toBe(0);
    if (named instanceof HTMLElement) named.focus();
    expect(document.activeElement).toBe(named);
    expect(region("Labelled snippet").element().tabIndex).toBe(0);
    expect(page.getByRole("region").elements()).toHaveLength(3);
    const unnamed = page.getByText("const unnamed = true;").element().closest("pre");
    expect(unnamed?.hasAttribute("role")).toBe(false);
    expect(unnamed?.tabIndex).toBe(0);
    expect(page.getByText("const held = true;").element().closest("pre")?.tabIndex).toBe(-1);
    await assertNoAxeViolations(host);
  });
});
