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

// Oracle: React Fuse's tall-content case. A 200px wide 16:9 frame is 112.5px tall whatever its
// child holds, and the child's text never paints over the element after the frame.
const TallFrame = Html.component({
  name: "AspectRatioTallFrame",
  model: Schema.Struct({}),
  message: Schema.Never,
}).make({
  init: () => ({}),
  update: ($) => $.model,
  view: (h) =>
    h.div
      .attr("style", "width:200px")
      .children(
        AspectRatio(h.div.attrs({ role: "group", "aria-label": "Frame" }), { ratio: "16:9" }).children(
          h.p.children(
            "We could not read your meter this month, so this invoice uses an estimate of your use from the same month last year, adjusted for the weather in your area. Read the meter and send us the reading, and the next invoice settles the difference."
          )
        ),
        h.div.attrs({ role: "group", "aria-label": "Next", style: "height:50px" })
      ),
});

describe("AspectRatio content", () => {
  it("keeps 16:9 and its own box when its child is taller than the frame", async () => {
    mountEffect((container, key) => BrowserHost.mount(TallFrame, {}, container, { key }));
    const next = page.getByRole("group", { name: "Next" });
    await expect.element(next).toBeInTheDocument();
    const frame = page.getByRole("group", { name: "Frame" }).element().getBoundingClientRect();
    const nextBox = next.element().getBoundingClientRect();
    const hit = document.elementFromPoint(nextBox.left + 5, nextBox.top + 5);
    expect([frame.height, hit?.getAttribute("aria-label")]).toEqual([112.5, "Next"]);
  });
});
