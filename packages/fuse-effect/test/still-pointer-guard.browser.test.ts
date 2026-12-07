import { describe, expect, it, onTestFinished } from "vitest";
import { commands } from "vitest/browser";

import { withTouchscreen } from "../../fuse/test/touch-input.ts";
import "../dist/styles.css";
import "../dist/themes.css";
import { centerOf, enterReaching, mountNested, restedOn } from "./navigation-menu-fixtures";
import { byText, shadowRoot } from "./shadow-root";

/**
 * A closed shadow root on a fresh fixed host, holding copies of the page's style sheets. The
 * document hears a move inside it from the host alone.
 */
function closedShadowRoot(): ShadowRoot {
  const host = document.body.appendChild(document.createElement("div"));
  host.style.position = "fixed";
  host.style.inset = "80px 0 auto";
  onTestFinished(() => {
    host.remove();
  });
  const shadow = host.attachShadow({ mode: "closed" });
  for (const sheet of document.head.querySelectorAll("style, link[rel='stylesheet']")) {
    shadow.append(sheet.cloneNode(true));
  }
  return shadow;
}

// Expectations come from React Fuse's navigation menu, whose trigger drawn under a resting pointer
// stays closed until the pointer moves, inside an open or a closed shadow root as in the page, and
// opens on the pointer's first entry, and from the kit's hover handlers, which skip a touch, so the
// guard has no touch enter to hold back.
describe("StillPointerGuard", () => {
  it.each([
    ["an open", shadowRoot],
    ["a closed", closedShadowRoot],
  ])(
    "leaves a trigger drawn under a resting pointer in %s shadow root closed until the pointer moves",
    async (_, attach) => {
      const shadow = attach();
      const first = mountNested(shadow);
      const { x, y } = centerOf(byText(shadow, "button", "Products"));
      await first.stop();
      await commands.movePointerTo(x, y);
      const { host } = mountNested(shadow);
      const reached = enterReaching(host, "Products");
      const products = byText(shadow, "button", "Products");
      await restedOn(products);
      expect(reached()).toBe(false);
      expect(products.getAttribute("aria-expanded")).toBe("false");
      await commands.movePointerTo(x + 3, y);
      await expect.poll(() => products.getAttribute("aria-expanded")).toBe("true");
    }
  );

  it("opens a trigger in a closed shadow root on the pointer's first entry after the guard mounts", async () => {
    const shadow = closedShadowRoot();
    // The pointer rests outside the menu as it mounts, so the guard knows nothing of it yet.
    await commands.movePointerTo(4, 4);
    mountNested(shadow);
    const products = byText(shadow, "button", "Products");
    expect(products.getAttribute("aria-expanded")).toBe("false");
    const { x, y } = centerOf(products);
    await commands.movePointerTo(x, y);
    await expect.poll(() => products.getAttribute("aria-expanded")).toBe("true");
  });

  it("lets a touch's pointerenter through to the trigger", async () => {
    const { host } = mountNested();
    const products = byText(host, "button", "Products");
    let touchEnters = 0;
    products.addEventListener("pointerenter", (event) => {
      if (event.pointerType === "touch") touchEnters += 1;
    });
    const { x, y } = centerOf(products);
    await withTouchscreen(async (screen) => {
      await screen.place([{ x, y }]);
      await screen.lift();
    });
    await expect.poll(() => touchEnters).toBe(1);
  });
});
