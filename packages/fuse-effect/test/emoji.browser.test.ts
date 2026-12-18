import * as Schema from "effect/Schema";
import * as BrowserHost from "effect/ui/html/BrowserHost";
import * as Html from "effect/ui/html/Html";
import { describe, expect, it } from "vitest";
import { page } from "vitest/browser";

import "../dist/styles.css";
import { Emoji, PartyingFace } from "../src/emoji";
import { FkasMeter } from "../src/illustrations";
import { mountEffect } from "./mount";

// Expectations come from React Fuse's emoji and illustration tests: a labeled face is an image
// named by its label, an unlabeled one is hidden, every face carries `data-slot="emoji"`, and a
// titled illustration is an image named by its title.

const Faces = Html.component({
  name: "Faces",
  model: Schema.Struct({}),
  message: Schema.Never,
}).make({
  init: () => ({}),
  update: ($) => $.model,
  view: (h) =>
    h.div.children(
      PartyingFace(h, { label: "Party" }),
      Emoji.NeutralFace(h, { element: h.svg.attr("data-testid", "neutral") }),
      FkasMeter(h, { title: "Meter" })
    ),
});

describe("emoji and illustrations", () => {
  it("names a labeled face and a titled illustration, and hides an unlabeled face", async () => {
    const { host } = mountEffect((container, key) => BrowserHost.mount(Faces, {}, container, { key }));
    await expect.element(page.getByRole("img", { name: "Party" })).toHaveAttribute("data-slot", "emoji");
    await expect.element(page.getByRole("img", { name: "Meter" })).toBeInTheDocument();
    const neutral = host.querySelector('[data-testid="neutral"]');
    expect(neutral?.getAttribute("aria-hidden")).toBe("true");
    expect(neutral?.getAttribute("data-slot")).toBe("emoji");
  });
});

// Oracle: React Fuse's emoji layout test. The `size-8` class's 2rem is 32px at the 16px root, and a
// face with no size class is `1em`, 16px. Text that wraps beside them in a flex row must not
// squeeze them.
const FacesBesideText = Html.component({
  name: "FacesBesideText",
  model: Schema.Struct({}),
  message: Schema.Never,
}).make({
  init: () => ({}),
  update: ($) => $.model,
  view: (h) =>
    h.div
      .attr("style", "display: flex; gap: 8px; width: 320px")
      .children(
        Emoji.NeutralFace(h, { label: "Sized", element: h.svg.class("size-8") }),
        h.p.children(
          "We could not read your meter this month, so this invoice uses an estimate of your use."
        ),
        PartyingFace(h, { label: "Unsized" })
      ),
});

const FaceWithAttributes = Html.component({
  name: "FaceWithAttributes",
  model: Schema.Struct({}),
  message: Schema.Never,
}).make({
  init: () => ({}),
  update: ($) => $.model,
  view: (h) =>
    h.div.attr("style", "display: flex; gap: 8px; width: 320px").children(
      Emoji.NeutralFace(h, {
        label: "Attributes",
        element: h.svg.attrs({ width: "24", height: "24" }),
      }),
      h.p.children("We could not read your meter this month, so this invoice uses an estimate of your use.")
    ),
});

describe("emoji layout", () => {
  it("keeps a sized and an unsized face's widths beside wrapping text in a flex row", async () => {
    mountEffect((container, key) => BrowserHost.mount(FacesBesideText, {}, container, { key }));
    await expect.element(page.getByRole("img", { name: "Unsized" })).toBeInTheDocument();
    const widths = ["Sized", "Unsized"].map(
      (name) => page.getByRole("img", { name }).element().getBoundingClientRect().width
    );
    expect(widths).toEqual([32, 16]);
  });

  // Oracle: the face's own `width` and `height` attributes, 24, as a native svg draws them.
  it("keeps the size a face's width and height attributes set beside wrapping text", async () => {
    mountEffect((container, key) => BrowserHost.mount(FaceWithAttributes, {}, container, { key }));
    await expect.element(page.getByRole("img", { name: "Attributes" })).toBeInTheDocument();
    const box = page.getByRole("img", { name: "Attributes" }).element().getBoundingClientRect();
    expect([box.width, box.height]).toEqual([24, 24]);
  });
});
