import * as Schema from "effect/Schema";
import * as BrowserHost from "effect/ui/html/BrowserHost";
import * as Html from "effect/ui/html/Html";
import { compile } from "tailwindcss";
import preflightCss from "tailwindcss/preflight.css?raw";
import themeCss from "tailwindcss/theme.css?raw";
import { afterEach, beforeAll, describe, expect, it } from "vitest";
import { page, userEvent } from "vitest/browser";

import { DENSITIES } from "@elmeragroup/fuse-core/theme/density";

import { saveFailure } from "../../fuse/test/failure-capture.ts";
import { expectTargetBoxes } from "../../fuse/test/target-size.ts";
import { fkasPrivate, stampTheme } from "../../fuse/test/theme-fixtures.ts";
import "../dist/styles.css";
import "../dist/themes.css";
import { Tabs } from "../src/tabs";
import { mountEffect } from "./mount";

// Expectations come from React Fuse's tabs-preflight.browser.test.tsx: under Tailwind's preflight,
// at a 16px and a 14px root and at both densities, a trigger keeps the 24px target floor and its
// list leaves room for the trigger's focus ring on every side.

/** The stylesheets the preflight build imports, keyed by the specifier. */
const STYLESHEETS = new Map([
  ["tailwindcss/theme.css", themeCss],
  ["tailwindcss/preflight.css", preflightCss],
]);

/** Tailwind's preflight as a Tailwind-source consumer compiles it, `box-sizing: border-box` included. */
async function preflight(): Promise<string> {
  const compiler = await compile('@import "tailwindcss/theme.css";\n@import "tailwindcss/preflight.css";', {
    base: "/",
    loadStylesheet: (id, base) => {
      const content = STYLESHEETS.get(id);
      if (content === undefined) {
        throw new Error(`the preflight build imports no stylesheet named ${id}`);
      }
      return Promise.resolve({ path: id, base, content });
    },
  });
  return compiler.build([]);
}

/** Root font sizes a host may set: the 16px default and a smaller 14px root. */
const ROOT_FONT_SIZES = ["16px", "14px"] as const;

/** The document attributes the cases stamp, restored after each. */
const DOCUMENT_ATTRIBUTES = [
  "data-theme",
  "data-theme-identity",
  "data-theme-brand",
  "data-theme-segment",
  "data-density",
] as const;

const Sections = Html.component({
  name: "TabsPreflight",
  model: Schema.Null,
  message: Schema.Never,
}).make({
  init: () => null,
  update: ($) => $.model,
  view: (h) =>
    h.div.children(
      h.button.attr("type", "button").children("Before"),
      Tabs(h, {
        props: { value: "one", tabs: [{ value: "one" }] },
        view: (tabs) =>
          tabs
            .root(h.div)
            .children(
              tabs
                .list(h.div.attr("aria-label", "Sections"))
                .children(tabs.tab({ element: h.button, value: "one" }).children("One"))
            ),
      })
    ),
});

const element = (role: "button" | "tab" | "tablist", name: string): HTMLElement => {
  const found = page.getByRole(role, { name, exact: true }).element();
  if (!(found instanceof HTMLElement)) throw new Error(`Expected the ${role} ${name}`);
  return found;
};

describe("Tabs in a preflight consumer", () => {
  let saved: ReadonlyArray<string | null> = [];

  beforeAll(async () => {
    const style = document.createElement("style");
    style.textContent = await preflight();
    document.head.append(style);
  });

  afterEach(async ({ task }) => {
    await saveFailure(task);
    for (const [index, name] of DOCUMENT_ATTRIBUTES.entries()) {
      const value = saved[index];
      if (value === null || value === undefined) document.documentElement.removeAttribute(name);
      else document.documentElement.setAttribute(name, value);
    }
    document.documentElement.style.removeProperty("font-size");
  });

  it.each(ROOT_FONT_SIZES)(
    "keeps a trigger at the 24px target floor with room for its focus ring at a %s root",
    async (fontSize) => {
      saved = DOCUMENT_ATTRIBUTES.map((name) => document.documentElement.getAttribute(name));
      stampTheme(document.documentElement, fkasPrivate);
      document.documentElement.setAttribute("data-theme", "light");
      document.documentElement.style.fontSize = fontSize;
      for (const density of DENSITIES) {
        document.documentElement.setAttribute("data-density", density);
        const { stop } = mountEffect((container, key) => BrowserHost.mount(Sections, {}, container, { key }));
        await expect.element(page.getByRole("tab", { name: "One" })).toBeInTheDocument();
        await userEvent.click(element("button", "Before"));
        await userEvent.keyboard("{Tab}");
        const tab = element("tab", "One");
        const list = element("tablist", "Sections");
        // The preflight is on: it makes every box `border-box`, a plain one included.
        expect(getComputedStyle(document.body).boxSizing).toBe("border-box");
        expect(tab.matches(":focus-visible"), `${fontSize} ${density}`).toBe(true);
        expectTargetBoxes([tab], `${fontSize} ${density}`);
        // The focus ring reaches its width plus its offset past the trigger; the list must leave
        // that room.
        const ringStyle = getComputedStyle(tab);
        const ring = Number.parseFloat(ringStyle.outlineWidth) + Number.parseFloat(ringStyle.outlineOffset);
        expect(ring, `${fontSize} ${density} ring`).toBeGreaterThan(0);
        const tabBox = tab.getBoundingClientRect();
        const listBox = list.getBoundingClientRect();
        expect(tabBox.left - listBox.left, `${fontSize} ${density} start`).toBeGreaterThanOrEqual(ring);
        expect(listBox.right - tabBox.right, `${fontSize} ${density} end`).toBeGreaterThanOrEqual(ring);
        expect(tabBox.top - listBox.top, `${fontSize} ${density} top`).toBeGreaterThanOrEqual(ring);
        expect(listBox.bottom - tabBox.bottom, `${fontSize} ${density} bottom`).toBeGreaterThanOrEqual(ring);
        await stop();
      }
    }
  );
});
