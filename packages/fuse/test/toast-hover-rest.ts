// The checks both renderers' Toast suites run for a real mouse that rests on the stack (#1715).
// Chromium hit-tests a resting mouse again after each layout change and sends it the boundary
// events of whatever is now under it, so a toast box that leaves the mouse for one frame collapses
// the stack, and the collapsed box can cover the mouse again on the next. WebKit sends nothing to a
// mouse that has not moved and cannot go red, so the checks run in Chromium alone. Oracles: the
// mouse's own place, which no check moves while it counts, and the viewport's `data-expanded`,
// which the stack writes while a pointer is on it.

import { describe, expect, it, onTestFinished, vi } from "vitest";
import { commands } from "vitest/browser";

import { nextFrames } from "./animation-frames";
import "./pointer-press";
import { part, rootOf, settle, short, tall, windowAt } from "./toast-overflow";
import type { ToastScene, ToastSpec } from "./toast-overflow";

/**
 * The most frames a count watches a stack whose toasts never stop moving: 2.5 s at 240 Hz. A stack
 * that holds still ends its count when its 0.2 s glide ends, and one that loops ends it at its
 * first change.
 */
const COUNT_LIMIT_FRAMES = 600;

/**
 * The sweep's step. The narrowest band of looping points measured spans 8px, y 335.5 to 343.5 after
 * a close in React Fuse, so a 6px step puts a point in any band that wide.
 */
const STEP = 6;

const expanded = () =>
  document.querySelector('[data-slot="toast-viewport"]')?.hasAttribute("data-expanded") === true;

/** The top of the stack's highest toast box. */
const stackTop = () =>
  Math.min(
    ...[...document.querySelectorAll('[data-slot="toast-root"]')].map(
      (root) => root.getBoundingClientRect().top
    )
  );

/** Whether a toast root in the stack is still running a transition, such as the glide. */
const moving = () =>
  [...document.querySelectorAll('[data-slot="toast-root"]')].some((root) => root.getAnimations().length > 0);

/**
 * Whether the viewport's `data-expanded` changes before every toast root's transitions have ended.
 * A box can leave the mouse only while it moves, so the watch covers the whole glide at any frame
 * rate.
 */
async function changesBeforeStill(): Promise<boolean> {
  const first = expanded();
  for (let frame = 0; moving(); frame += 1) {
    if (frame === COUNT_LIMIT_FRAMES) throw new Error("the stack never stopped moving");
    await nextFrames(1);
    if (expanded() !== first) return true;
  }
  return false;
}

/** Whether the stack expands within `vi.waitFor`'s timeout. */
const expands = () =>
  vi
    .waitFor(() => {
      expect(expanded()).toBe(true);
    })
    .then(
      () => true,
      () => false
    );

/**
 * What is wrong at a resting point, or nothing: the stack must expand, then hold expanded until its
 * toasts stop moving.
 */
async function restlessness(y: number): Promise<string | undefined> {
  if (!(await expands())) return `y ${y}: never expanded`;
  if (await changesBeforeStill()) return `y ${y}: collapsed again after expanding`;
  return undefined;
}

/** Moves the mouse onto the page, away from the stack in the window's top left. */
const moveAway = () => commands.movePointerTo(8, 8);

/** Expects the stack to collapse once the mouse has left it, then waits for it to hold still. */
async function collapsed(): Promise<void> {
  await vi.waitFor(() => {
    expect(expanded(), "the stack collapses once the mouse leaves it").toBe(false);
  });
  await settle();
}

/** Parks the mouse off the page when the test ends, so it hovers nothing in the next test. */
function parkWhenFinished(): void {
  onTestFinished(async () => {
    await commands.parkPointer();
  });
}

/**
 * A toast whose text runs past its share of the phone window at 200% text. The close raises each
 * toast's share, so the stack measures this toast again while it glides behind the front one.
 */
const capped = (id: string): ToastSpec => ({
  id,
  title: `Capped ${id}`,
  description:
    "We could not reach your meter for the March reading. The next bill shows an estimate until you send one.",
});

/** The toasts behind the two tall ones in the close check, a one-line one and a capped one. */
const BEHIND = {
  oneLine: { name: "a one-line toast", back: short },
  capped: { name: "a capped toast", back: capped },
} as const;

const WINDOWS = [
  { name: "phone at 200% text", width: 375, height: 667, text: "200%" },
  { name: "desktop", width: 900, height: 650, text: "100%" },
] as const;

/**
 * Registers the checks for one renderer. A sweep holds a real mouse still at each point, `STEP`
 * apart, from the top of the toast that peeks above the front one to 4px into the front toast. The
 * front toast's box is the same collapsed and expanded, which the first check expects, so below that
 * band the front toast holds the mouse in both states.
 *
 * @param scene - The renderer's toast stack.
 * @param options.cappedBehind - Whether the close check also runs with a capped toast behind.
 */
export function restingMouseChecks(scene: ToastScene, options: { readonly cappedBehind: boolean }): void {
  const behind = options.cappedBehind ? [BEHIND.oneLine, BEHIND.capped] : [BEHIND.oneLine];
  describe("a real mouse resting on the stack", () => {
    it.each(WINDOWS)(
      "holds the stack still on the peek of a shorter toast behind a taller one, $name",
      async ({ width, height, text }) => {
        await windowAt(width, height, text);
        parkWhenFinished();
        await scene.mount([short("x"), tall("a")]);
        // A stack that opens under the mouse can settle expanded, above the collapsed peek.
        await moveAway();
        await collapsed();
        const front = rootOf("Tall a").getBoundingClientRect();
        const x = front.left + front.width / 2;
        expect(front.top - stackTop(), "the peek of Short x above Tall a").toBeGreaterThanOrEqual(STEP);
        const restless: string[] = [];
        for (let y = Math.ceil(stackTop()) + 0.5; y <= front.top + 4; y += STEP) {
          await moveAway();
          await collapsed();
          await commands.movePointerTo(x, y);
          const wrong = await restlessness(y);
          if (wrong !== undefined) restless.push(wrong);
        }
        expect(restless, "resting points where the stack did not settle expanded").toStrictEqual([]);
        expect(rootOf("Tall a").getBoundingClientRect().toJSON(), "the expanded front toast").toStrictEqual(
          front.toJSON()
        );
      }
    );

    it.each(behind)(
      "holds the stack still while the front toast closes and the stack moves under a resting mouse, $name behind",
      async ({ back }) => {
        await windowAt(375, 667, "200%");
        parkWhenFinished();
        let round = 0;
        const front = () => rootOf(`Tall b${round}`);
        await scene.mount([back("x"), tall("a"), tall(`b${round}`)]);
        await settle();
        const x = front().getBoundingClientRect().left + front().getBoundingClientRect().width / 2;
        // The toasts left by the close stand taller, and toast x then peeks above Tall a, out of the
        // collapsed stack's reach before the close. That peek is where the close moves a box under
        // the mouse: Tall a holds the mouse below it, and no toast reaches above it.
        part(front(), "toast-close").click();
        await settle();
        const top = stackTop();
        const bottom = rootOf("Tall a").getBoundingClientRect().top;
        expect(bottom - top, "the peek of toast x above Tall a after the close").toBeGreaterThanOrEqual(STEP);
        const restless: string[] = [];
        for (let y = Math.ceil(top) + 0.5; y <= bottom + 4; y += STEP) {
          round += 1;
          await moveAway();
          await scene.add(tall(`b${round}`));
          await collapsed();
          await commands.movePointerTo(x, y);
          const closed = front();
          part(closed, "toast-close").click();
          await vi.waitFor(() => {
            expect(closed.isConnected, "the closed toast leaves the document").toBe(false);
          });
          const wrong = await restlessness(y);
          if (wrong !== undefined) restless.push(wrong);
        }
        expect(restless, "resting points where the stack did not settle after the close").toStrictEqual([]);
      }
    );
  });
}
