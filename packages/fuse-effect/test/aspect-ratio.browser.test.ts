import * as Schema from "effect/Schema";
import * as BrowserHost from "effect/ui/html/BrowserHost";
import * as Html from "effect/ui/html/Html";
import { describe, expect, it } from "vitest";
import { page } from "vitest/browser";

import "../dist/styles.css";
import { AspectRatio } from "../src/aspect-ratio";
import { mountEffect } from "./mount";

// Expectations come from React Fuse's aspect-ratio.browser.test.tsx: a 16:9 frame stays 16:9 when
// the host redefines Tailwind's `--aspect-video`, and its height follows its width.

const Frame = Html.component({
  name: "AspectRatioFrame",
  props: Schema.Struct({ ratio: Schema.Literals(["16:9", "9:16"]) }),
  model: Schema.Struct({}),
  message: Schema.Never,
}).make({
  init: () => ({}),
  update: ($) => $.model,
  view: (h) =>
    h.div
      .attr("style", "width:240px;--aspect-video:4 / 3")
      .children(AspectRatio(h.div.attrs({ role: "group", "aria-label": "Video" }), { ratio: h.props.ratio })),
});

const mount = (ratio: "16:9" | "9:16") =>
  mountEffect((container, key) => BrowserHost.mount(Frame, { ratio }, container, { key }));

describe("AspectRatio", () => {
  it.each([
    ["16:9", "16 / 9", 9 / 16],
    ["9:16", "9 / 16", 16 / 9],
  ] as const)("keeps %s when the host redefines Tailwind's --aspect-video", async (ratio, css, factor) => {
    mount(ratio);
    const frame = page.getByRole("group", { name: "Video" });
    await expect.element(frame).toHaveAttribute("data-slot", "aspect-ratio");
    await expect.element(frame).toHaveAttribute("data-ratio", ratio);
    const element = frame.element();
    expect(getComputedStyle(element).aspectRatio).toBe(css);
    const box = element.getBoundingClientRect();
    // Within the layout's sub-pixel rounding.
    expect(box.height).toBeCloseTo(box.width * factor, 1);
  });
});
