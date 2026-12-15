import * as Schema from "effect/Schema";
import * as BrowserHost from "effect/ui/html/BrowserHost";
import * as Html from "effect/ui/html/Html";
import { describe, expect, it } from "vitest";
import { page } from "vitest/browser";

import { assertNoAxeViolations } from "../../fuse/test/axe.ts";
import "../dist/styles.css";
import { Heading } from "../src/heading";
import { mountEffect } from "./mount";

// Expectations come from React Fuse's heading.browser.test.tsx and heading-without-themes: each
// level renders its own tag, level 2 is the default, a class on the element wins, and on a host
// without themes.css each level keeps the agreed neutral scale: 32, 28, 24, 20, 18 and 16px at
// 500.

const Headings = Html.component({
  name: "Headings",
  model: Schema.Struct({}),
  message: Schema.Never,
}).make({
  init: () => ({}),
  update: ($) => $.model,
  view: (h) =>
    h.div.children(
      Heading(h, { level: 1 }).children("Order overview"),
      Heading(h).children("Details"),
      Heading(h, { level: 3 }).children("Usage"),
      Heading(h, { level: 4 }).children("Period"),
      Heading(h, { level: 5 }).children("Meters"),
      Heading(h, { level: 6 }).children("Notes"),
      Heading(h, { level: 1, size: "sm" }).children("Small title"),
      Heading(h, { level: 1, font: "normal" }).children("Light title"),
      Heading(h, { uppercase: true, align: "center", noMargin: true }).children("Shout"),
      Heading(h).class("font-semibold").children("Tinted"),
      Heading(h, { level: 3, element: h.h2 }).children("Rendered h2")
    ),
});

const mount = () => mountEffect((container, key) => BrowserHost.mount(Headings, {}, container, { key }));

const heading = (name: string, level: number) => page.getByRole("heading", { name, level, exact: true });

describe("Heading", () => {
  it("draws each level as its tag, level 2 by default, with data-slot=heading, and passes axe", async () => {
    const { host } = mount();
    const names = ["Order overview", "Details", "Usage", "Period", "Meters", "Notes"];
    for (const [index, name] of names.entries()) {
      await expect.element(heading(name, index + 1)).toHaveAttribute("data-slot", "heading");
      expect(heading(name, index + 1).element().tagName).toBe(`H${String(index + 1)}`);
    }
    await assertNoAxeViolations(host);
  });

  it("sets the neutral scale per level and lets size and font replace the level's roles", async () => {
    mount();
    await expect.element(heading("Order overview", 1)).toBeVisible();
    const style = (name: string, level: number) => getComputedStyle(heading(name, level).element());
    expect(style("Order overview", 1).fontSize).toBe("32px");
    expect(style("Order overview", 1).lineHeight).toBe("40px");
    expect(style("Order overview", 1).fontWeight).toBe("500");
    expect(style("Details", 2).fontSize).toBe("28px");
    expect(style("Usage", 3).fontSize).toBe("24px");
    expect(style("Period", 4).fontSize).toBe("20px");
    expect(style("Meters", 5).fontSize).toBe("18px");
    expect(style("Notes", 6).fontSize).toBe("16px");
    expect(style("Notes", 6).lineHeight).toBe("24px");
    expect(style("Small title", 1).fontSize).toBe("14px");
    expect(style("Small title", 1).fontWeight).toBe("500");
    expect(style("Light title", 1).fontSize).toBe("32px");
    expect(style("Light title", 1).fontWeight).toBe("400");
  });

  it("toggles uppercase, align and noMargin, lets a class win, and keeps an element's own tag", async () => {
    mount();
    const shout = heading("Shout", 2);
    await expect.element(shout).toBeVisible();
    expect(getComputedStyle(shout.element()).textTransform).toBe("uppercase");
    expect(getComputedStyle(shout.element()).textAlign).toBe("center");
    expect(getComputedStyle(shout.element()).marginBottom).toBe("0px");
    // The class replaces the level's theme weight, 500.
    expect(getComputedStyle(heading("Tinted", 2).element()).fontWeight).toBe("600");
    // An element given for another level keeps its tag and takes the level's classes: level 3's
    // 24px, not level 2's 28px.
    const rendered = heading("Rendered h2", 2).element();
    expect(getComputedStyle(rendered).fontSize).toBe("24px");
  });
});
