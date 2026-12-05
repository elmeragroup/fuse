import * as Schema from "effect/Schema";
import * as BrowserHost from "effect/ui/html/BrowserHost";
import * as Html from "effect/ui/html/Html";
import { describe, expect, it } from "vitest";
import { page } from "vitest/browser";

import "../dist/styles.css";
import "../dist/themes.css";
import { Avatar, AvatarGroup } from "../src/avatar";
import { mountEffect } from "./mount";

// Expectations come from React Fuse's avatar.browser.test.tsx: a broken image shows the fallback's
// initials and no image, and a loaded image shows as an `img` named by its `alt` while the fallback
// goes away. The slots and the 32px circle come from React Fuse's avatar parts.

const PIXEL =
  "data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==";
const BROKEN = "data:image/png;base64,not-a-png";

const Profile = Html.component({
  name: "AvatarProfile",
  props: Schema.Struct({ src: Schema.String, size: Schema.optional(Schema.String) }),
  model: Schema.Struct({}),
  message: Schema.Never,
}).make({
  init: () => ({}),
  update: ($) => $.model,
  view: (h) =>
    AvatarGroup(h.div).children(
      Avatar(h, {
        props: { src: h.props.src },
        view: (avatar) =>
          avatar
            .root(h.props.size === undefined ? h.span : h.span.class(h.props.size))
            .children(
              avatar.image(h.img.attr("alt", "Ada Lovelace")),
              avatar.fallback(h.span)?.children("AL")
            ),
      })
    ),
});

const mount = (src: string, size?: string) =>
  mountEffect((container, key) =>
    BrowserHost.mount(Profile, size === undefined ? { src } : { src, size }, container, { key })
  );

describe("Avatar", () => {
  it("shows fallback initials when the image fails to load", async () => {
    const { host } = mount(BROKEN);
    const initials = page.getByText("AL", { exact: true });
    await expect.element(initials).toBeInTheDocument();
    await expect.element(initials).toHaveAttribute("data-slot", "avatar-fallback");
    expect(page.getByRole("img", { name: "Ada Lovelace" }).query()).toBeNull();

    const root = host.querySelector('[data-slot="avatar"]');
    if (!(root instanceof HTMLElement)) throw new Error("expected the avatar root");
    expect(root.dataset.skeletonPart).toBe("avatar");
    expect(root.parentElement?.dataset.slot).toBe("avatar-group");
    // A circle around the initials.
    const box = root.getBoundingClientRect();
    expect(box.width).toBe(box.height);
    // Wider than the initials' text, which the circle centers.
    const text = document.createRange();
    text.selectNodeContents(initials.element());
    expect(box.width).toBeGreaterThan(text.getBoundingClientRect().width);
    expect(getComputedStyle(root).borderRadius).not.toBe("0px");
  });

  it("shows the img role and hides the fallback once the image loads", async () => {
    mount(PIXEL);
    const image = page.getByRole("img", { name: "Ada Lovelace" });
    await expect.element(image).toBeInTheDocument();
    await expect.element(image).toHaveAttribute("data-slot", "avatar-image");
    await expect.element(image).toHaveAttribute("src", PIXEL);
    expect(page.getByText("AL", { exact: true }).query()).toBeNull();
  });

  it("lets a consumer size class replace the circle's size", async () => {
    // A consumer's `size-12` in the utilities layer, ahead of the built sheet: it wins only if the
    // merge drops the circle's own size class, as a Tailwind-source consumer's utility does.
    const style = document.createElement("style");
    style.textContent = "@layer utilities { .size-12 { width: 3rem; height: 3rem; } }";
    document.head.prepend(style);
    try {
      const { host } = mount(BROKEN, "size-12");
      await expect.element(page.getByText("AL", { exact: true })).toBeInTheDocument();
      const root = host.querySelector('[data-slot="avatar"]');
      if (!(root instanceof HTMLElement)) throw new Error("expected the avatar root");
      // Oracle: the consumer's rule, resolved on a probe.
      const probe = document.createElement("div");
      probe.style.width = "3rem";
      document.body.append(probe);
      const width = getComputedStyle(probe).width;
      probe.remove();
      expect(getComputedStyle(root).width).toBe(width);
    } finally {
      style.remove();
    }
  });
});
