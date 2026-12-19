// The checks both renderers' Toast suites run for a toast taller than its share of the window
// (#1571), at the issue's 375 by 667 phone and 200% text unless a check names another size. Each renderer passes a scene that mounts
// its stack. Every check reads the DOM through the toast parts' `data-slot` names, which both
// renderers write. Oracles: the window the toasts must stay inside, the scroll box's own scroll
// position, the swipe direction the renderer writes on a dismissed toast, the title line's own box,
// the content and padding a toast root must wrap, and a closing toast's height before its close.

import { describe, expect, it, onTestFinished } from "vitest";
import { page, server, userEvent } from "vitest/browser";

import { nextFrames } from "./animation-frames";
import { withTouchscreen } from "./touch-input";

/** A toast the checks post, with no timeout. */
export type ToastSpec = {
  readonly id: string;
  readonly title: string;
  readonly description: string;
};

/** One renderer's toast scene. */
export type ToastScene = {
  /**
   * Mounts the built-in toasts in a bottom-right stack under the default `limit` of 3, with a
   * "Page" button that fills the window behind them, and posts `toasts`, oldest first.
   */
  readonly mount: (toasts: ReadonlyArray<ToastSpec>) => Promise<void>;
  readonly add: (toast: ToastSpec) => Promise<void>;
};

const TALL_TEXT =
  "We could not reach your meter for the March reading. The reading is estimated from last year's usage, and the next bill shows it as an estimate. Send a reading from the app before the end of the month to replace it. Readings sent later are used on the following bill. Contact support if the meter shows an error code.";

/** A toast whose description runs past its share of the phone window at 200% text. */
export const tall = (id: string): ToastSpec => ({ id, title: `Tall ${id}`, description: TALL_TEXT });

/** Four lines in a toast at 667 by 375 and 100% text: taller than a third of that window's share. */
const FOUR_LINE_TEXT =
  "We could not reach your meter for the March reading. The next bill shows an estimate until you send one. We could not reach your meter for the March reading.";
/** A one-line toast. */
export const short = (id: string): ToastSpec => ({ id, title: `Short ${id}`, description: "Saved." });

/** Sets the window and the root text size until the test ends. */
export async function windowAt(width: number, height: number, text: string): Promise<void> {
  const { innerWidth, innerHeight } = window;
  onTestFinished(async () => {
    document.documentElement.style.removeProperty("font-size");
    await page.viewport(innerWidth, innerHeight);
  });
  await page.viewport(width, height);
  document.documentElement.style.fontSize = text;
}

/** Sets the issue's 375 by 667 window at 200% text until the test ends. */
const phone = () => windowAt(375, 667, "200%");

/** Sets the root text size, which the test's `phone` restores. */
function textSize(size: string): void {
  document.documentElement.style.fontSize = size;
}

function shown(): HTMLElement[] {
  return [
    ...document.querySelectorAll<HTMLElement>(
      '[data-slot="toast-root"]:not([data-limited]):not([data-ending-style])'
    ),
  ];
}

/** The toast root titled `title`. */
export function rootOf(title: string): HTMLElement {
  const heading = [...document.querySelectorAll('[data-slot="toast-title"]')].find(
    (element) => element.textContent === title
  );
  const root = heading?.closest<HTMLElement>('[data-slot="toast-root"]');
  if (root === null || root === undefined) throw new Error(`no toast titled ${title}`);
  return root;
}

/** The part of `root` named `slot`. */
export function part(root: HTMLElement, slot: string): HTMLElement {
  const found = root.querySelector<HTMLElement>(`[data-slot="${slot}"]`);
  if (found === null) throw new Error(`no ${slot}`);
  return found;
}

const describeBox = (box: DOMRect) =>
  `x ${box.left.toFixed(1)}..${box.right.toFixed(1)} y ${box.top.toFixed(1)}..${box.bottom.toFixed(1)} in ${innerWidth}x${innerHeight}`;

function expectOnScreen(box: DOMRect, what: string): void {
  const note = `${what} at ${describeBox(box)}`;
  expect(box.top, note).toBeGreaterThanOrEqual(-0.5);
  expect(box.bottom, note).toBeLessThanOrEqual(innerHeight + 0.5);
  expect(box.left, note).toBeGreaterThanOrEqual(-0.5);
  expect(box.right, note).toBeLessThanOrEqual(innerWidth + 0.5);
}

/** Waits until every toast root holds still for eight frames, and no root is starting or ending. */
export async function settle(): Promise<void> {
  let last = "";
  let still = 0;
  for (let frame = 0; frame < 400; frame += 1) {
    await nextFrames(1);
    const busy = document.querySelector("[data-starting-style], [data-ending-style]") !== null;
    const now = [...document.querySelectorAll<HTMLElement>('[data-slot="toast-root"]')]
      .map((root) => {
        const box = root.getBoundingClientRect();
        const content = root.querySelector('[data-slot="toast-content"]');
        return `${box.top} ${box.left} ${box.height} ${content?.getAttribute("tabindex") ?? "-"}`;
      })
      .join("|");
    still = now === last && !busy ? still + 1 : 0;
    last = now;
    if (still === 8) return;
  }
  throw new Error(`the stack never held still: ${last}`);
}

/** Moves focus into the viewport with F6, which expands the stack. */
async function expand(): Promise<void> {
  await userEvent.keyboard("{F6}");
  await settle();
}

/** Focuses each shown toast's close in turn and expects it on screen once the stack settles. */
async function focusEach(what: string): Promise<void> {
  for (const root of shown()) {
    const close = part(root, "toast-close");
    close.focus();
    await settle();
    expectOnScreen(
      close.getBoundingClientRect(),
      `${what}: close of ${part(root, "toast-title").textContent}`
    );
  }
}

/** Expects a toast's close to have focus, on screen. */
function expectFocusOnScreen(what: string): void {
  const active = document.activeElement;
  expect(
    active instanceof HTMLElement && active.isConnected ? active.dataset.slot : undefined,
    `${what}: what has focus`
  ).toBe("toast-close");
  if (active instanceof HTMLElement)
    expectOnScreen(active.getBoundingClientRect(), `${what}: the focused close`);
}

/**
 * Expects each expanded toast root's height to be its content's margin box and its padding, so the
 * stack measured the toast at its cap. A collapsed root behind the front one takes the front one's
 * height by design.
 */
function expectRootsWrap(what: string): void {
  for (const root of shown()) {
    expect(root.hasAttribute("data-expanded"), `${what}: the stack is expanded`).toBe(true);
    const content = part(root, "toast-content");
    const inner = getComputedStyle(content);
    const outer = getComputedStyle(root);
    const wrapped =
      content.offsetHeight +
      [inner.marginTop, inner.marginBottom, outer.paddingTop, outer.paddingBottom]
        .map((length) => Number.parseFloat(length))
        .reduce((sum, length) => sum + length, 0);
    expect(
      Math.abs(root.offsetHeight - wrapped),
      `${what}: ${part(root, "toast-title").textContent} is ${root.offsetHeight}px around ${wrapped}px`
    ).toBeLessThanOrEqual(1);
  }
}

const centerOf = (box: DOMRect) => ({ x: box.left + box.width / 2, y: box.top + box.height / 2 });

/** One CDP tap on the Page button, so the run's first touch is behind it. */
async function warmUpTouch(): Promise<void> {
  const box = page.getByRole("button", { name: "Page", exact: true }).element().getBoundingClientRect();
  await withTouchscreen(async (screen) => {
    await screen.place([centerOf(box)]);
    await screen.lift();
  });
  await nextFrames(2);
}

/** Drags one finger from `from` by `dx`, `dy` in ten moves, a frame apart, and lifts it. */
async function touchDrag(from: { x: number; y: number }, dx: number, dy: number): Promise<void> {
  await withTouchscreen(async (screen) => {
    await screen.place([from]);
    for (let step = 1; step <= 10; step += 1) {
      await nextFrames(1);
      await screen.move([{ x: from.x + (dx * step) / 10, y: from.y + (dy * step) / 10 }]);
    }
    await nextFrames(1);
    await screen.lift();
  });
}

const swipeIgnored = (content: HTMLElement) =>
  content.hasAttribute("data-base-ui-swipe-ignore") || content.hasAttribute("data-swipe-ignore");

/** Registers the checks for one renderer. Touch checks run in Chromium only, through CDP. */
export function tallToastChecks(scene: ToastScene): void {
  const chromium = server.browser === "chromium";
  const touchIt = chromium ? it : it.skip;

  describe("Toast taller than its share of the window", () => {
    it("caps every shown toast of an expanded stack inside the window, the second toast's title and close on screen", async () => {
      await phone();
      await scene.mount([tall("a"), tall("b"), tall("c")]);
      await expand();
      for (const root of shown()) {
        expect(
          root.getBoundingClientRect().height,
          describeBox(root.getBoundingClientRect())
        ).toBeLessThanOrEqual(innerHeight);
      }
      const second = rootOf("Tall b");
      expectOnScreen(part(second, "toast-title").getBoundingClientRect(), "second title");
      expectOnScreen(part(second, "toast-close").getBoundingClientRect(), "second close");
    });

    it("scrolls an overflowing toast's text by keyboard and wheel, in a scroll box with a focus ring", async () => {
      await phone();
      await scene.mount([tall("a")]);
      await expand();
      const content = part(rootOf("Tall a"), "toast-content");
      for (let press = 0; press < 6 && document.activeElement !== content; press += 1) {
        await userEvent.keyboard("{Tab}");
        await nextFrames(1);
      }
      expect(document.activeElement, "Tab reaches the scroll box").toBe(content);
      const style = getComputedStyle(content);
      expect(
        style.outlineStyle !== "none" || style.boxShadow !== "none",
        `focus ring: outline ${style.outlineStyle}, shadow ${style.boxShadow}`
      ).toBe(true);
      await userEvent.keyboard("{PageDown}");
      await expect.poll(() => content.scrollTop, { timeout: 2000 }).toBeGreaterThan(0);
      content.scrollTop = 0;
      await nextFrames(2);
      await userEvent.wheel(content, { delta: { y: 160 } });
      await expect.poll(() => content.scrollTop, { timeout: 2000 }).toBeGreaterThan(0);
    });

    touchIt("scrolls an overflowing toast's text on a 160px upward touch drag", async () => {
      await phone();
      await scene.mount([tall("a")]);
      await settle();
      await warmUpTouch();
      const root = rootOf("Tall a");
      const content = part(root, "toast-content");
      await touchDrag(centerOf(content.getBoundingClientRect()), 0, -160);
      await expect.poll(() => content.scrollTop, { timeout: 2000 }).toBeGreaterThan(0);
      await nextFrames(10);
      expect(root.isConnected && !root.hasAttribute("data-ending-style"), "still shown").toBe(true);
    });

    it("keeps every focused close on screen through a new toast, a removal, a resize and a collapse", async () => {
      await phone();
      await scene.mount([tall("a"), tall("b"), tall("c")]);
      await expand();
      await focusEach("expanded");
      part(rootOf("Tall c"), "toast-close").focus();
      await settle();
      await scene.add(tall("d"));
      await settle();
      expectFocusOnScreen("after a new toast");
      await focusEach("after a new toast");
      part(rootOf("Tall c"), "toast-close").click();
      await settle();
      await focusEach("after a removal");
      // At 200% text three toasts at their floor are taller than 340px, so the stack passes the
      // window's top there; each toast still holds its title line.
      await page.viewport(800, 340);
      await settle();
      for (const root of shown()) {
        const title = part(root, "toast-title");
        expect(
          part(root, "toast-content").clientHeight,
          `${title.textContent}'s content holds its title line at 800x340`
        ).toBeGreaterThanOrEqual(title.getBoundingClientRect().height - 0.5);
      }
      textSize("100%");
      for (const [width, height] of [
        [800, 340],
        [800, 900],
        [800, 340],
      ] as const) {
        await page.viewport(width, height);
        await settle();
        await focusEach(`at ${width}x${height} and 100% text`);
        expectRootsWrap(`at ${width}x${height} and 100% text`);
      }
      page.getByRole("button", { name: "Page", exact: true }).element().focus();
      await settle();
      await focusEach("after a collapse");
    });

    touchIt("swipes away a short toast in a stack with a tall one", async () => {
      await phone();
      await scene.mount([tall("a"), short("s")]);
      await settle();
      await warmUpTouch();
      const root = rootOf("Short s");
      await touchDrag(centerOf(root.getBoundingClientRect()), 112, 0);
      await expect.poll(() => root.getAttribute("data-swipe-direction"), { timeout: 2000 }).toBe("right");
    });

    touchIt("scrolls a tall toast on a downward touch drag instead of dismissing it", async () => {
      await phone();
      await scene.mount([tall("a")]);
      await settle();
      await warmUpTouch();
      const root = rootOf("Tall a");
      const content = part(root, "toast-content");
      content.scrollTop = content.scrollHeight;
      await nextFrames(2);
      const end = content.scrollTop;
      expect(end, "the content scrolls at all").toBeGreaterThan(0);
      await touchDrag(centerOf(content.getBoundingClientRect()), 0, 160);
      await expect.poll(() => content.scrollTop, { timeout: 2000 }).toBeLessThan(end);
      await nextFrames(20);
      expect(root.hasAttribute("data-ending-style") || !root.isConnected, "dismissed").toBe(false);
    });

    it("drops the swipe exclusion and the Tab stop once an overflowing toast fits again", async () => {
      await phone();
      await scene.mount([tall("a")]);
      await settle();
      const content = part(rootOf("Tall a"), "toast-content");
      expect(content.scrollHeight - content.clientHeight, "overflows on the phone").toBeGreaterThan(1);
      expect(content.getAttribute("tabindex"), "a Tab stop while it overflows").toBe("0");
      expect(swipeIgnored(content), "excluded from swipe while it overflows").toBe(true);
      await page.viewport(800, 1400);
      await settle();
      expect(content.scrollHeight - content.clientHeight, "fits at 800x1400").toBeLessThanOrEqual(1);
      expect(content.getAttribute("tabindex"), "no Tab stop once it fits").toBeNull();
      expect(swipeIgnored(content), "swipes once it fits").toBe(false);
    });

    it("leaves a lone four-line toast whole, with no Tab stop and its swipe, in a window three such toasts would overflow", async () => {
      await windowAt(667, 375, "100%");
      await scene.mount([{ id: "lone", title: "Lone", description: FOUR_LINE_TEXT }]);
      await settle();
      const content = part(rootOf("Lone"), "toast-content");
      expect(content.scrollHeight, "the text fits its box").toBeLessThanOrEqual(content.clientHeight);
      expect(content.hasAttribute("data-scrolls"), "not a scroll box").toBe(false);
      expect(content.getAttribute("tabindex"), "no Tab stop").toBeNull();
      expect(swipeIgnored(content), "swipes").toBe(false);
    });

    it("keeps the shown toasts under the window's top and the leaving toast at its height on every frame of a close", async () => {
      await phone();
      await scene.mount([tall("a"), tall("b"), tall("c")]);
      await expand();
      const leaving = rootOf("Tall c");
      const staying = [rootOf("Tall a"), rootOf("Tall b")];
      // Focus on the second toast's close keeps the stack expanded while the front one leaves.
      part(rootOf("Tall b"), "toast-close").focus();
      await settle();
      const height = leaving.getBoundingClientRect().height;
      part(leaving, "toast-close").click();
      // A call, so the check after each awaited frame reads the node again.
      const present = () => leaving.isConnected;
      let frames = 0;
      for (; frames < 240 && present(); frames += 1) {
        await nextFrames(1);
        for (const root of staying)
          expectOnScreen(
            root.getBoundingClientRect(),
            `frame ${frames}: ${part(root, "toast-title").textContent}`
          );
        if (present())
          expect(
            leaving.getBoundingClientRect().height,
            `frame ${frames}: the leaving toast was ${height.toFixed(1)}px`
          ).toBeLessThanOrEqual(height + 0.5);
      }
      expect(leaving.isConnected, `the leaving toast is removed within ${frames} frames`).toBe(false);
    });
  });
}
