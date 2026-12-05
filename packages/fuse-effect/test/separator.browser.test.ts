import * as Schema from "effect/Schema";
import * as BrowserHost from "effect/ui/html/BrowserHost";
import * as Html from "effect/ui/html/Html";
import { describe, expect, it } from "vitest";
import { page } from "vitest/browser";

import { withForcedColors } from "../../fuse/test/media-emulation.ts";
import { differsFromCanvas } from "../../fuse/test/screenshot-pixels.ts";
import "../dist/styles.css";
import { Separator } from "../src/separator";
import { mountEffect } from "./mount";

// Expectations come from React Fuse's separator.browser.test.tsx: the separator carries its
// orientation on the role and on `data-orientation`, with the `separator` slot, and draws a 1px
// line, which still draws in forced-colors mode.

const Rule = Html.component({
  name: "SeparatorRule",
  props: Schema.Struct({ orientation: Schema.optional(Schema.Literals(["horizontal", "vertical"])) }),
  model: Schema.Null,
  message: Schema.Never,
}).make({
  init: () => null,
  update: ($) => $.model,
  view: (h) =>
    h.div
      .attrs({ "data-testid": "host", style: "display:flex;height:32px;padding:8px" })
      .children(
        Separator(h, h.props.orientation === undefined ? {} : { props: { orientation: h.props.orientation } })
      ),
});

const mount = (orientation?: "horizontal" | "vertical") =>
  mountEffect((container, key) =>
    BrowserHost.mount(Rule, orientation === undefined ? {} : { orientation }, container, { key })
  );

describe("Separator", () => {
  it.each([
    { orientation: undefined, expected: "horizontal" },
    { orientation: "vertical", expected: "vertical" },
  ] as const)(
    "carries $expected orientation (prop: $orientation) on the role and data attribute, with data-slot",
    async ({ orientation, expected }) => {
      mount(orientation);
      const separator = page.getByRole("separator");
      await expect.element(separator).toHaveAttribute("data-slot", "separator");
      await expect.element(separator).toHaveAttribute("data-orientation", expected);
      await expect.element(separator).toHaveAttribute("aria-orientation", expected);
      const box = separator.element().getBoundingClientRect();
      const [across, along] = expected === "horizontal" ? [box.height, box.width] : [box.width, box.height];
      // The hairline: a drawn line, thinner across its orientation than along it.
      expect(across).toBeGreaterThan(0);
      expect(across).toBeLessThan(along);
    }
  );

  it("draws its line in forced-colors mode", async () => {
    await withForcedColors("active", async () => {
      mount();
      const separator = page.getByRole("separator");
      await expect.element(separator).toBeInTheDocument();
      const host = page.getByTestId("host").element();
      expect(await differsFromCanvas(host, [separator.element().getBoundingClientRect()])).toEqual([true]);
    });
  });
});
