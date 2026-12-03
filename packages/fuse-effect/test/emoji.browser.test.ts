import * as Schema from "effect/Schema";
import * as BrowserHost from "effect/ui/html/BrowserHost";
import * as Html from "effect/ui/html/Html";
import { describe, expect, it } from "vitest";
import { page } from "vitest/browser";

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
