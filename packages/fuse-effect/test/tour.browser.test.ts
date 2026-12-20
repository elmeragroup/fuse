import { assert, describe, expect, it, onTestFinished, vi } from "vitest";
import { page, userEvent } from "vitest/browser";

import {
  nextFrames,
  nextTaskAfterFrame,
  pollFrames,
  recordFrames,
} from "../../fuse/test/animation-frames.ts";
import { emulateReducedMotion } from "../../fuse/test/reduced-motion.ts";
import { expectOnScreen, expectReachable, phoneAtLargeText, settle } from "../../fuse/test/tour-room.ts";
import "../dist/styles.css";
import "../dist/themes.css";
import { defineTour, localTourStorage, memoryTourStorage, remoteTourStorage } from "../src/tour";
import type { TourRecords, TourStorage } from "../src/tour";
import { byText, shadowRoot } from "./shadow-root";
import {
  dialogNamed,
  eventsOf,
  expectNoDialog,
  mountTour,
  recordsOf,
  roleNamed,
  welcome,
} from "./tour-fixtures";

// Expectations come from React Fuse's tour.browser.test.tsx: each step is a dialog named by its title
// and described by its description, Next, Back, Skip, Close, Escape and the Arrow keys move or end
// the run with the statuses core's session writes, focus moves in and back, a step whose element
// never appears is skipped, and the storage's records follow the run.

function expectCloseAtEnd(popup: HTMLElement, close: HTMLElement): void {
  // Unit under test: Close without Progress. Oracle: the header's inline end, on the right in LTR.
  const header = popup.querySelector('[data-slot="tour-header"]');
  assert.isNotNull(header);
  const style = getComputedStyle(header);
  const contentRight =
    header.getBoundingClientRect().right -
    Number.parseFloat(style.borderRightWidth) -
    Number.parseFloat(style.paddingRight);
  expect(Math.abs(close.getBoundingClientRect().right - contentRight)).toBeLessThanOrEqual(1);
}

describe("Tour run", () => {
  it("keeps both completions when two Tours write to one storage", async () => {
    const storage = memoryTourStorage();
    const only = (id: string, title: string) =>
      defineTour({ id, steps: ["only"], content: { only: { title, placement: "center" } } });
    const first = only("first", "First tour");
    const second = only("second", "Second tour");
    mountTour({ tours: [first], welcomeTargets: false }, storage);
    mountTour({ tours: [second], welcomeTargets: false }, storage);
    await expect.element(page.getByRole("status", { name: "second state" })).toHaveTextContent("idle");

    await userEvent.click(roleNamed("button", "Start first"));
    await dialogNamed("First tour");
    await userEvent.click(roleNamed("button", "Done"));
    await expectNoDialog();
    await userEvent.click(roleNamed("button", "Start second"));
    await dialogNamed("Second tour");
    await userEvent.click(roleNamed("button", "Done"));
    await expectNoDialog();

    await vi.waitFor(async () => {
      const statuses = Object.fromEntries(
        Object.entries(await recordsOf(storage)).map(([id, record]) => [id, record.status])
      );
      expect(statuses).toEqual({ first: "completed", second: "completed" });
    });
  });

  it("shows each step as a dialog named by its title, and completes on Done", async () => {
    const { storage } = mountTour();
    await userEvent.click(roleNamed("button", "Start welcome"));

    const intro = await dialogNamed("Welcome");
    expect(intro).toHaveAccessibleDescription("A short look around.");
    expect(page.getByText("Step 1 of 3").element()).toHaveAttribute("aria-live", "polite");

    await userEvent.click(roleNamed("button", "Next"));
    await dialogNamed("Usage");
    expect(page.getByText("Usage card").element()).toHaveAttribute("data-active", "");
    await userEvent.click(roleNamed("button", "Next"));
    await dialogNamed("Price");
    await userEvent.click(roleNamed("button", "Done"));
    await expectNoDialog();

    await vi.waitFor(async () => {
      expect((await recordsOf(storage)).welcome?.status).toBe("completed");
    });
    expect(eventsOf().at(-1)).toMatchObject({ _tag: "Ended", reason: "completed", status: "completed" });
    expect(roleNamed("status", "welcome state")).toHaveTextContent("completed");
  });

  const longDescription = "Your electricity usage for the past year. ".repeat(100);

  /**
   * An animation the closing popup runs for longer than the 30 s hang guard. The kit keeps a closing
   * popup until the animations on it end, so the popup stays while the test runs.
   */
  const HELD_EXIT = "fuse-test-held-exit";

  /** Starts a tour whose steps after the short `intro` scroll in the capped popup. */
  async function startScrollingTour(
    steps: ReadonlyArray<"intro" | "monthly" | "daily"> = ["intro", "monthly", "daily"]
  ) {
    const tour = defineTour({
      id: "details",
      steps,
      content: {
        intro: { title: "Overview", placement: "center" },
        monthly: { title: "Monthly", description: longDescription, placement: "center" },
        daily: { title: "Daily", description: longDescription, placement: "center" },
      },
    });
    mountTour({ tours: [tour], welcomeTargets: false });
    await userEvent.click(roleNamed("button", "Start details"));
    return dialogNamed(steps[0] === "intro" ? "Overview" : "Monthly");
  }

  /** Whether `control` and its 2px focus ring show inside the popup's box. */
  function showsWithRing(popup: HTMLElement, control: HTMLElement): boolean {
    const box = popup.getBoundingClientRect();
    const rect = control.getBoundingClientRect();
    return rect.top - 2 >= box.top - 0.5 && rect.bottom + 2 <= box.bottom + 0.5;
  }

  it("keeps the focused Next button and its ring in view when Enter opens a longer step and the popup shrinks later", async () => {
    const popup = await startScrollingTour();
    const next = roleNamed("button", "Next");
    next.focus();
    await userEvent.keyboard("{Enter}");
    await dialogNamed("Monthly");
    await expect.poll(() => showsWithRing(popup, next)).toBe(true);

    // The positioner shrinks the popup after the step change when the page scrolls to the step.
    const height = popup.getBoundingClientRect().height;
    popup.style.maxHeight = `${height / 2}px`;
    await expect.poll(() => popup.getBoundingClientRect().height).toBeLessThan(height);
    await expect.poll(() => showsWithRing(popup, next)).toBe(true);
    expect(next).toHaveFocus();
  });

  /** Resolves at the first end of a scroll that leaves the popup's `scrollTop` where `reached` holds. */
  function scrollEnds(popup: HTMLElement, reached: (top: number) => boolean): Promise<void> {
    return new Promise((resolve) => {
      const ended = (): void => {
        if (reached(popup.scrollTop)) {
          popup.removeEventListener("scrollend", ended);
          resolve();
        }
      };
      popup.addEventListener("scrollend", ended);
    });
  }

  /** Halves the popup's height, as its positioner can after the user scrolled, and waits for its resize report. */
  async function shrinkPopup(popup: HTMLElement): Promise<void> {
    const height = popup.getBoundingClientRect().height;
    popup.style.maxHeight = `${height / 2}px`;
    await expect.poll(() => popup.getBoundingClientRect().height).toBeLessThan(height);
    await nextTaskAfterFrame();
  }

  it("leaves the popup where PageUp from the focused Next button scrolled it when the popup shrinks later", async () => {
    const popup = await startScrollingTour();
    const next = roleNamed("button", "Next");
    next.focus();
    await userEvent.keyboard("{Enter}");
    await dialogNamed("Monthly");
    await expect.poll(() => showsWithRing(popup, next)).toBe(true);
    const revealed = popup.scrollTop;

    const scrolled = scrollEnds(popup, (top) => top < revealed);
    await userEvent.keyboard("{PageUp}");
    await scrolled;
    const top = popup.scrollTop;

    await shrinkPopup(popup);
    expect(popup.scrollTop).toBe(top);
  });

  it("leaves the popup where Space from a link in the description scrolled it when the popup shrinks later", async () => {
    const popup = await startScrollingTour(["monthly", "daily"]);
    const link = document.createElement("a");
    link.href = "#usage";
    link.textContent = "Learn more";
    popup.querySelector('[data-slot="tour-description"]')?.prepend(link);
    link.focus({ focusVisible: true });
    expect(link.matches(":focus-visible")).toBe(true);

    const scrolled = scrollEnds(popup, (top) => top > 0);
    await userEvent.keyboard(" ");
    await scrolled;
    const top = popup.scrollTop;

    await shrinkPopup(popup);
    expect(popup.scrollTop).toBe(top);
  });

  it("keeps the first step's inert Back button in view after Space on it when the popup shrinks later", async () => {
    const popup = await startScrollingTour(["monthly", "daily"]);
    const back = roleNamed("button", "Back");
    back.focus({ focusVisible: true });
    await expect.poll(() => showsWithRing(popup, back)).toBe(true);

    // Space presses the button, which does nothing on the first step, and scrolls nothing.
    await userEvent.keyboard(" ");
    await dialogNamed("Monthly");

    await shrinkPopup(popup);
    await expect.poll(() => showsWithRing(popup, back)).toBe(true);
    expect(back).toHaveFocus();
  });

  it("keeps the button the popup focuses when opened by keyboard in view, with no Close drawn", async () => {
    const title = longDescription.trim();
    const tour = defineTour({ id: "corner", steps: ["details"], content: { details: { title } } });
    mountTour({
      tours: [tour],
      welcomeTargets: false,
      minimal: true,
      plain: [{ step: "corner.details", text: "Details", style: "position: fixed; bottom: 0; right: 0" }],
    });
    roleNamed("button", "Start corner").focus();
    await userEvent.keyboard("{Enter}");
    const popup = await dialogNamed(title);
    const done = roleNamed("button", "Done");

    await expect.poll(() => document.activeElement).toBe(done);
    await expect.poll(() => showsWithRing(popup, done)).toBe(true);
  });

  it("opens a tour restarted during its closing fade at the top of its first step", async () => {
    const popup = await startScrollingTour(["monthly", "daily"]);
    await userEvent.click(roleNamed("button", "Next"));
    await dialogNamed("Daily");
    popup.scrollTop = popup.scrollHeight;
    expect(popup.scrollTop).toBeGreaterThan(0);

    // The kit unmounts the closing popup once the animations on it end, and Start reaches the popup
    // a few tasks after the click. The fade's opacity and scale transitions replace the ones the step
    // change left running, so their length depends on timing. On a loaded runner they were cancelled
    // with none in their place, and the popup was gone before Start reached it, even with a 60 s
    // transition rule. A CSS animation starts whenever its rule matches, so one that outlasts the
    // test keeps the popup.
    const heldExit = document.createElement("style");
    heldExit.textContent = `@keyframes ${HELD_EXIT} { to { --held-exit: 1; } } [data-slot="tour-popup"][data-ending-style] { animation: ${HELD_EXIT} 60s; }`;
    document.head.append(heldExit);
    onTestFinished(() => heldExit.remove());

    const start = roleNamed("button", "Start details");
    // Settles once the closing popup opens again, and fails if the kit removes it first.
    const reopening = () =>
      new Promise<void>((resolve, reject) => {
        const observer = new MutationObserver(() => {
          if (!popup.isConnected) {
            observer.disconnect();
            reject(new Error("The kit removed the closing popup before the restart reached it."));
          } else if (popup.hasAttribute("data-open")) {
            observer.disconnect();
            resolve();
          }
        });
        observer.observe(document.body, {
          subtree: true,
          childList: true,
          attributes: true,
          attributeFilter: ["data-open"],
        });
        onTestFinished(() => observer.disconnect());
      });
    const restarted = new Promise<{ held: boolean; reopened: Promise<void> }>((resolve) => {
      const observer = new MutationObserver(() => {
        if (popup.hasAttribute("data-ending-style")) {
          observer.disconnect();
          const held = popup
            .getAnimations()
            .some((animation) => animation instanceof CSSAnimation && animation.animationName === HELD_EXIT);
          const reopened = reopening();
          start.click();
          resolve({ held, reopened });
        }
      });
      observer.observe(popup, { attributes: true, attributeFilter: ["data-ending-style"] });
    });
    roleNamed("button", "Done").click();
    const { held, reopened } = await restarted;
    expect(held).toBe(true);

    // The restart reuses the closing popup, which kept the last step's scroll.
    await reopened;
    expect(roleNamed("dialog", "Monthly")).toBe(popup);
    await pollFrames(() => popup.scrollTop, 0);
  });

  it("shows the top of the previous step after a click on Back in a scrolled popup with reduced motion", async () => {
    await emulateReducedMotion("reduce");
    onTestFinished(() => emulateReducedMotion("no-preference"));
    const popup = await startScrollingTour();
    await userEvent.click(roleNamed("button", "Next"));
    await dialogNamed("Monthly");
    await userEvent.click(roleNamed("button", "Next"));
    await dialogNamed("Daily");
    popup.scrollTop = popup.scrollHeight;
    expect(popup.scrollTop).toBeGreaterThan(0);

    await userEvent.click(roleNamed("button", "Back"));
    await dialogNamed("Monthly");
    await expect.poll(() => popup.scrollTop).toBe(0);
  });

  it("moves between steps with the Arrow keys while focus is in the popup", async () => {
    mountTour();
    await userEvent.click(roleNamed("button", "Start welcome"));
    await dialogNamed("Welcome");
    roleNamed("button", "Next").focus();
    await userEvent.keyboard("{ArrowRight}");
    await dialogNamed("Usage");
    await userEvent.keyboard("{ArrowLeft}");
    await dialogNamed("Welcome");
  });

  it("leaves the last step on screen on the forward Arrow key, which writes no status", async () => {
    const { storage } = mountTour();
    await userEvent.click(roleNamed("button", "Start welcome"));
    await dialogNamed("Welcome");
    roleNamed("button", "Next").focus();
    await userEvent.keyboard("{ArrowRight}");
    await dialogNamed("Usage");
    await userEvent.keyboard("{ArrowRight}");
    await dialogNamed("Price");
    await userEvent.keyboard("{ArrowRight}");
    await userEvent.keyboard("{Shift}");
    await dialogNamed("Price");
    expect((await recordsOf(storage)).welcome?.status).toBeUndefined();
  });

  it("writes dismissed on Escape, and keeps the coachmark open through an outside press", async () => {
    const { storage } = mountTour();
    await userEvent.click(roleNamed("button", "Start welcome"));
    await dialogNamed("Welcome");

    await userEvent.click(page.getByText("Usage card").element());
    await dialogNamed("Welcome");

    await userEvent.keyboard("{Escape}");
    await expectNoDialog();
    await vi.waitFor(async () => {
      expect((await recordsOf(storage)).welcome?.status).toBe("dismissed");
    });
  });

  it("does nothing on Enter on a visually disabled Prev at the first step or Skip at the last", async () => {
    const { storage } = mountTour();
    await userEvent.click(roleNamed("button", "Start welcome"));
    await dialogNamed("Welcome");

    const prev = roleNamed("button", "Back");
    expect(prev).toHaveAttribute("aria-disabled", "true");
    prev.focus();
    await userEvent.keyboard("{Enter}");
    await dialogNamed("Welcome");

    await userEvent.click(roleNamed("button", "Next"));
    await dialogNamed("Usage");
    await userEvent.click(roleNamed("button", "Next"));
    await dialogNamed("Price");
    const skip = roleNamed("button", "Skip");
    expect(skip).toHaveAttribute("aria-disabled", "true");
    skip.focus();
    await userEvent.keyboard("{Enter}");
    await dialogNamed("Price");
    expect((await recordsOf(storage)).welcome?.status).toBeUndefined();
  });

  it("draws two close buttons in one popup, each named on its own, either ending the run", async () => {
    const { storage } = mountTour({ extras: "twoCloses" });
    await userEvent.click(roleNamed("button", "Start welcome"));
    const dialog = await dialogNamed("Welcome");
    const names = [...dialog.querySelectorAll('[data-slot="tour-close"]')].map((close) =>
      close.getAttribute("aria-label")
    );
    expect(names).toEqual(["Close", "Dismiss"]);
    await userEvent.click(roleNamed("button", "Dismiss"));
    await expectNoDialog();
    expect((await recordsOf(storage)).welcome?.status).toBe("dismissed");
  });

  it("shows a description its own forward hook fills, alone and not hidden", async () => {
    // The popup reads the description as the consumer's hooks leave it, so a hook's children stand
    // in for the step's words.
    mountTour({ extras: "forwardedDescription" });
    await userEvent.click(roleNamed("button", "Start welcome"));
    const dialog = await dialogNamed("Welcome");
    expect(dialog).toHaveAccessibleDescription("Filled by a hook");
    const description = dialog.querySelector('[data-slot="tour-description"]');
    expect(description?.textContent).toBe("Filled by a hook");
    expect(description?.hasAttribute("hidden")).toBe(false);
  });

  it("moves focus into the popup by default, and returns it to the control that started the run", async () => {
    mountTour();
    const starter = roleNamed("button", "Start welcome");
    await userEvent.click(starter);
    const dialog = await dialogNamed("Welcome");
    await vi.waitFor(() => {
      expect(dialog.contains(document.activeElement)).toBe(true);
    });
    await userEvent.click(roleNamed("button", "Close"));
    await expectNoDialog();
    await vi.waitFor(() => {
      expect(document.activeElement).toBe(starter);
    });
  });

  it("keeps the visible close button at the end of a one-step header across breakpoints", async () => {
    const solo = defineTour({
      id: "solo",
      steps: ["usage"],
      content: { usage: { title: "Usage", placement: "center" } },
    });
    const { innerWidth, innerHeight } = window;
    onTestFinished(() => page.viewport(innerWidth, innerHeight));
    const style = document.head.appendChild(document.createElement("style"));
    onTestFinished(() => style.remove());
    style.textContent = `
      @media (width < 640px) { [aria-label="Dismiss"] { display: none } }
      @media (width >= 640px) { [aria-label="Close"] { display: none } }
    `;
    mountTour({ tours: [solo], welcomeTargets: false, extras: "twoCloses" });
    await userEvent.click(roleNamed("button", "Start solo"));
    const popup = await dialogNamed("Usage");

    for (const [width, name] of [
      [414, "Close"],
      [800, "Dismiss"],
    ] as const) {
      await page.viewport(width, innerHeight);
      await expect.element(page.getByRole("button", { name })).toBeVisible();
      expectCloseAtEnd(popup, roleNamed("button", name));
    }
  });

  it("omits progress for a one-step tour and fades out beside its target", async () => {
    const solo = defineTour({
      id: "solo",
      steps: ["usage"],
      targetTimeoutMs: 100,
      content: { usage: { title: "Usage" } },
    });
    mountTour({
      tours: [solo],
      welcomeTargets: false,
      plain: [{ step: "solo.usage", text: "Usage card", style: "position: fixed; right: 8px; bottom: 8px" }],
      minimal: false,
    });
    await userEvent.click(roleNamed("button", "Start solo"));
    const popup = await dialogNamed("Usage");
    expect(page.getByText("Step 1 of 1", { exact: true }).query()).toBeNull();
    expect(page.getByText("1 of 1", { exact: true }).query()).toBeNull();
    expect(popup.querySelector('[data-slot="tour-progress"]')).toBeNull();

    const close = roleNamed("button", "Close");
    expectCloseAtEnd(popup, close);

    // Unit under test: where a closing popup sits. Oracle: it fades out where it was, beside its
    // element, so it never moves farther than its own height and never takes the centered placement.
    const before = popup.getBoundingClientRect();
    const recording = recordFrames(
      () =>
        popup.isConnected
          ? { top: popup.getBoundingClientRect().top, placement: popup.getAttribute("data-placement") ?? "" }
          : null,
      () => !popup.isConnected
    );
    await userEvent.click(close);
    await expectNoDialog();
    const frames = (await recording).filter((frame) => frame !== null);
    const farthest = Math.max(0, ...frames.map((frame) => Math.abs(frame.top - before.top)));
    expect(farthest).toBeLessThan(before.height);
    expect([...new Set(frames.map((frame) => frame.placement))]).toEqual(["target"]);
  });

  it("leaves the run going when an Escape outside the popup closes a hovered tooltip, and ends it on the next", async () => {
    const { storage } = mountTour({ tooltip: true, popup: { initialFocus: false }, minimal: true });
    await userEvent.click(roleNamed("button", "Start welcome"));
    await dialogNamed("Welcome");
    await userEvent.hover(roleNamed("button", "Hint"));
    await expect.element(page.getByRole("tooltip", { name: "Add to library", exact: true })).toBeVisible();
    await userEvent.keyboard("{Escape}");
    await vi.waitFor(() => {
      expect(page.getByRole("tooltip").query()).toBeNull();
    });
    await userEvent.keyboard("{Shift}");
    await dialogNamed("Welcome");
    expect((await recordsOf(storage)).welcome?.status).toBeUndefined();
    await userEvent.keyboard("{Escape}");
    await expectNoDialog();
    await vi.waitFor(async () => {
      expect((await recordsOf(storage)).welcome?.status).toBe("dismissed");
    });
  });

  it("leaves the Arrow keys to a text input in the popup", async () => {
    mountTour({ popup: { initialFocus: false }, minimal: true, extras: "note" });
    await userEvent.click(roleNamed("button", "Start welcome"));
    await dialogNamed("Welcome");
    const note = roleNamed("textbox", "Note");
    note.focus();
    // Unit under test: the popup's Arrow-key step. Oracle: a text input keeps its own Arrow keys,
    // so the key is not cancelled and the step stays.
    const arrow = new KeyboardEvent("keydown", { key: "ArrowRight", bubbles: true, cancelable: true });
    note.dispatchEvent(arrow);
    expect(arrow.defaultPrevented).toBe(false);
    await userEvent.keyboard("{ArrowRight}");
    await dialogNamed("Welcome");
  });

  it("leaves focus on the page with initialFocus false", async () => {
    mountTour({ popup: { initialFocus: false }, minimal: true });
    const starter = roleNamed("button", "Start welcome");
    await userEvent.click(starter);
    await dialogNamed("Welcome");
    expect(document.activeElement).toBe(starter);
  });
});

describe("Tour targets", () => {
  it("skips a step whose element never appears, and ends as no-targets with no status when none remain", async () => {
    const sparse = defineTour({
      id: "sparse",
      steps: ["here", "gone", "also-gone"],
      targetTimeoutMs: 50,
      content: { here: { title: "Here" } },
    });
    const { storage } = mountTour({
      tours: [sparse],
      welcomeTargets: false,
      plain: [{ step: "sparse.here", text: "Here" }],
    });
    await userEvent.click(roleNamed("button", "Start sparse"));
    await dialogNamed("Here");
    await userEvent.click(roleNamed("button", "Next"));
    await expectNoDialog();

    const events = eventsOf();
    expect(
      events
        .filter((event) => event._tag === "Skipped")
        .map((event) => ("stepId" in event ? event.stepId : null))
    ).toEqual(["gone", "also-gone"]);
    expect(events.at(-1)).toMatchObject({ _tag: "Ended", reason: "no-targets", status: null });
    expect((await recordsOf(storage)).sparse?.status).toBeUndefined();
  });

  it("finds a plain-HTML target by a whole `data-tour-step` entry, and escapes the key", async () => {
    const quoted = defineTour({
      id: 'say"hi"',
      steps: ["step-1"],
      content: { "step-1": { title: "Quoted" } },
    });
    mountTour({
      tours: [quoted],
      welcomeTargets: false,
      plain: [
        { step: 'say"hi".step-10', text: "Longer key", style: "margin-block: 120px" },
        { step: 'other.step say"hi".step-1', text: "Whole entry" },
      ],
      popup: { side: "bottom", sideOffset: 8 },
      minimal: true,
    });
    await userEvent.click(roleNamed("button", 'Start say"hi"'));
    const dialog = await dialogNamed("Quoted");
    const target = page.getByText("Whole entry").element();
    // Unit under test: which element the popup anchors to. Oracle: the whole-entry element's box with
    // the requested bottom side and 8px offset; the longer key sits 120px away.
    await vi.waitFor(() => {
      expect(dialog.getBoundingClientRect().top).toBeCloseTo(target.getBoundingClientRect().bottom + 8, 0);
    });
  });
});

// Unit under test: where the popup goes when the step's element leaves no room beside it (#1570).
// Oracles: the 375 by 667 viewport the popup must stay inside, and the kit's placement contract for a
// step that has room, the requested side or its opposite at the 12px `sideOffset`.
describe("Tour beside an element with no room around it", () => {
  const roomTour = defineTour({
    id: "room",
    steps: ["roomy", "full"],
    content: {
      roomy: { title: "Roomy card", description: "Your usage this month." },
      full: { title: "Full card", description: "Every reading of the past month, day by day." },
    },
  });
  const FULL = "position: fixed; inset: 32px 12px";
  function mountRoom(roomy: string, popup: { readonly collisionAvoidance?: { readonly side: "flip" } } = {}) {
    mountTour({
      tours: [roomTour],
      welcomeTargets: false,
      plain: [
        { step: "room.roomy", text: "Roomy element", style: roomy },
        { step: "room.full", text: "Full element", style: FULL },
      ],
      popup,
    });
  }

  /** Presses the start button past the fixed elements that cover it. */
  function start(id: string): void {
    roleNamed("button", `Start ${id}`).click();
  }

  function elementOf(step: string): HTMLElement {
    const element = document.querySelector<HTMLElement>(`[data-tour-step="${step}"]`);
    assert.isNotNull(element);
    return element;
  }

  it.each([
    { room: "neither side has room", element: FULL },
    // 64px above, less than the 114px that shows Close whole at rest.
    { room: "the room above shows less than Close", element: "position: fixed; inset: 81px 12px 32px" },
  ] as const)("overlaps the element and stays on screen when $room", async ({ element }) => {
    await phoneAtLargeText();
    const tour = defineTour({
      id: "full",
      steps: ["full"],
      content: { full: { title: "Full card", description: "Every reading of the past month, day by day." } },
    });
    mountTour({
      tours: [tour],
      welcomeTargets: false,
      plain: [{ step: "full.full", text: "Full element", style: element }],
    });
    start("full");
    await expectReachable(await dialogNamed("Full card"));
  });

  it("keeps it on screen after the glide from a step with room", async () => {
    await phoneAtLargeText();
    mountRoom("position: fixed; top: 40px; inset-inline: 12px");
    start("room");
    await dialogNamed("Roomy card");
    await userEvent.click(roleNamed("button", "Next"));
    await expectReachable(await dialogNamed("Full card"));
  });

  it("keeps every frame of the glide from a step with room on screen", async () => {
    await phoneAtLargeText();
    mountRoom("position: fixed; top: 40px; inset-inline: 12px");
    start("room");
    await settle(await dialogNamed("Roomy card"));
    roleNamed("button", "Next").click();
    const popup = await dialogNamed("Full card");
    // The glide runs for the overlay's slow duration, well inside 60 frames.
    for (let frame = 0; frame < 60; frame += 1) {
      expectOnScreen(popup.getBoundingClientRect(), `popup in frame ${String(frame)}`);
      await nextFrames(1);
    }
  });

  it("keeps a consumer's own collisionAvoidance where neither side has room", async () => {
    await phoneAtLargeText();
    mountRoom("position: fixed; top: 40px; inset-inline: 12px", { collisionAvoidance: { side: "flip" } });
    start("room");
    await dialogNamed("Roomy card");
    await userEvent.click(roleNamed("button", "Next"));
    const popup = await dialogNamed("Full card");
    const full = elementOf("room.full");
    await vi.waitFor(() => {
      expect(popup).toHaveAttribute("data-side", "bottom");
      expect(popup.getBoundingClientRect().top).toBeCloseTo(full.getBoundingClientRect().bottom + 12, 0);
    });
  });

  it.each([
    { room: "below", roomy: "position: fixed; top: 40px; inset-inline: 12px", side: "bottom" },
    { room: "above", roomy: "position: fixed; bottom: 40px; inset-inline: 12px", side: "top" },
    // A tall element with 133px above it, more than the 114px that shows Close whole at rest, where
    // the popup scrolls.
    {
      room: "only for a scrolling popup above",
      roomy: "position: fixed; inset: 150px 12px 32px",
      side: "top",
    },
  ] as const)("leaves a step with room $room beside its element", async ({ roomy, side }) => {
    await phoneAtLargeText();
    mountRoom(roomy);
    start("room");
    const popup = await dialogNamed("Roomy card");
    const element = elementOf("room.roomy");
    await vi.waitFor(() => {
      const box = popup.getBoundingClientRect();
      const anchor = element.getBoundingClientRect();
      expect(popup).toHaveAttribute("data-side", side);
      if (side === "bottom") {
        expect(box.top).toBeCloseTo(anchor.bottom + 12, 0);
      } else {
        expect(box.bottom).toBeCloseTo(anchor.top - 12, 0);
      }
      expectOnScreen(box);
    });
  });
});

const failedOperations = () =>
  eventsOf().flatMap((event) => (event._tag === "FailedStorage" ? [event.operation] : []));

describe("Tour never throws", () => {
  it("ends the run as error when a part throws, writes no status, and leaves the page drawing", async () => {
    const { storage } = mountTour({ extras: "throwing" });
    await userEvent.click(roleNamed("button", "Start welcome"));
    await vi.waitFor(() => {
      expect(eventsOf().at(-1)).toMatchObject({ _tag: "Ended", reason: "error", status: null });
    });
    expect(roleNamed("status", "failures")).toHaveTextContent("part");
    expect(page.getByRole("dialog").query()).toBeNull();
    expect(roleNamed("button", "Start welcome")).toBeVisible();
    expect((await recordsOf(storage)).welcome?.status).toBeUndefined();
    expect(roleNamed("status", "welcome state")).toHaveTextContent("snoozed");
  });

  it("falls back to memory when storage throws, reports the failure, and still runs and records the tour", async () => {
    const broken: TourStorage = {
      read: () => {
        throw new Error("quota");
      },
      write: () => Promise.reject(new Error("offline")),
    };
    mountTour({}, broken);
    await userEvent.click(roleNamed("button", "Start welcome"));
    await dialogNamed("Welcome");
    await userEvent.click(roleNamed("button", "Close"));
    await expectNoDialog();
    // Memory took over after the failed read, so the broken write is never called.
    expect(failedOperations()).toEqual(["read"]);
    expect(roleNamed("status", "failures")).toHaveTextContent("storage");
    expect(roleNamed("status", "welcome state")).toHaveTextContent("dismissed");
  });

  it("reports a failed write and keeps the run going", async () => {
    const offline: TourStorage = { read: () => ({}), write: () => Promise.reject(new Error("offline")) };
    mountTour({}, offline);
    await userEvent.click(roleNamed("button", "Start welcome"));
    await dialogNamed("Welcome");
    await vi.waitFor(() => {
      expect(failedOperations()).toEqual(["write"]);
    });
    await userEvent.click(roleNamed("button", "Next"));
    await dialogNamed("Usage");
  });

  it("drops notifications from a storage that failed and was replaced by memory", async () => {
    let notify = (_records: TourRecords): void => undefined;
    const failing: TourStorage = {
      read: () => Promise.reject(new Error("offline")),
      write: () => undefined,
      subscribe: (listener) => {
        notify = listener;
        return () => {
          notify = () => undefined;
        };
      },
    };
    mountTour({}, failing);
    await expect.element(page.getByRole("status", { name: "welcome state" })).toHaveTextContent("idle");
    notify({ welcome: { status: "completed", v: 1, at: 5 } });
    await userEvent.keyboard("{Shift}");
    expect(roleNamed("status", "welcome state")).toHaveTextContent("idle");
  });

  it("lands remote saves in the order of the transitions that made them", async () => {
    const backend = new Map<string, TourRecords[string]>();
    const held: (() => void)[] = [];
    const storage = remoteTourStorage({
      load: () => Promise.resolve({}),
      save: (change) =>
        new Promise<void>((resolve) => {
          held.push(() => {
            backend.set(change.tourId, change.record);
            resolve();
          });
        }),
    });
    mountTour({}, storage);
    await userEvent.click(roleNamed("button", "Start welcome"));
    await dialogNamed("Welcome");
    await userEvent.click(roleNamed("button", "Next"));
    await dialogNamed("Usage");
    await userEvent.click(roleNamed("button", "Next"));
    await dialogNamed("Price");
    await userEvent.click(roleNamed("button", "Done"));
    await expectNoDialog();
    // The backend answers the newest pending save first, as a slow network can.
    await vi.waitFor(async () => {
      held.pop()?.();
      await Promise.resolve();
      expect(held).toHaveLength(0);
      expect(backend.get("welcome")?.status).toBe("completed");
    });
  });

  /**
   * A storage whose writes each wait until the test answers them, recorded in call order. `read`
   * answers each read, empty records unless given.
   */
  const answeredByHand = (read: TourStorage["read"] = () => ({})) => {
    const calls: {
      readonly status: string | undefined;
      readonly step: string | undefined;
      /** The tours the records handed with the write name. */
      readonly tours: ReadonlyArray<string>;
      readonly answer: (failure?: Error) => void;
    }[] = [];
    const storage: TourStorage = {
      read,
      write: (records, change) =>
        new Promise<void>((resolve, reject) => {
          calls.push({
            status: change.record.status,
            step: change.record.step,
            tours: Object.keys(records),
            answer: (failure) => (failure === undefined ? resolve() : reject(failure)),
          });
        }),
    };
    return { storage, calls };
  };

  /** The writes of one welcome run: the place to resume at each step shown, then the completion. */
  const WELCOME_WRITES = [
    { status: undefined, step: "intro" },
    { status: undefined, step: "usage" },
    { status: undefined, step: "price" },
    { status: "completed", step: "price" },
  ];

  /** Answers `calls` one at a time, failing if a second write is in flight before the first answers. */
  async function answerInTurn(calls: ReturnType<typeof answeredByHand>["calls"]): Promise<void> {
    for (let answered = 0; answered < WELCOME_WRITES.length; answered += 1) {
      // The line sends a write as the one before it answers, so a second one in flight would show
      // as soon as the first does.
      await vi.waitFor(() => expect(calls.length).toBeGreaterThan(answered));
      expect(calls, "one write in flight").toHaveLength(answered + 1);
      calls[answered]?.answer();
    }
    await vi.waitFor(() =>
      expect(calls.map(({ status, step }) => ({ status, step }))).toEqual(WELCOME_WRITES)
    );
  }

  /** Runs the welcome tour from Start to Done. */
  async function runWelcome(): Promise<void> {
    await userEvent.click(roleNamed("button", "Start welcome"));
    await dialogNamed("Welcome");
    await userEvent.click(roleNamed("button", "Next"));
    await dialogNamed("Usage");
    await userEvent.click(roleNamed("button", "Next"));
    await dialogNamed("Price");
    await userEvent.click(roleNamed("button", "Done"));
    await expectNoDialog();
  }

  // React Fuse's Provider keeps its write chain outside the tree, so an app that leaves the tour's
  // page on `Ended` still saves the run. Each write waits for the one before it to answer.
  it("lands every accepted write, one at a time and in order, after the Tour leaves the view", async () => {
    const { storage, calls } = answeredByHand();
    const { stop } = mountTour({}, storage);
    await runWelcome();
    await stop();
    await answerInTurn(calls);
  });

  // The write line is the storage's, shared by every Tour on it. One Tour's failed read moves only
  // that Tour to memory; the line stops only on a failed write, which every Tour on it hears.
  it("keeps landing one Tour's writes when another Tour's read of the same storage fails", async () => {
    let reads = 0;
    const { storage, calls } = answeredByHand(() => {
      reads += 1;
      return reads === 1 ? {} : Promise.reject(new Error("offline"));
    });
    const first = mountTour({}, storage);
    await runWelcome();
    await first.stop();
    mountTour({}, storage);
    await vi.waitFor(() => {
      expect(failedOperations()).toEqual(["read"]);
    });
    await answerInTurn(calls);
  });

  it("lands the run's last write when the app stops drawing the Tour as it hears Ended", async () => {
    const { storage, calls } = answeredByHand();
    mountTour({ leaveOnEnd: true }, storage);
    await runWelcome();
    await expect.element(page.getByText("Left the tour", { exact: true })).toBeInTheDocument();
    await vi.waitFor(() => {
      for (const call of calls) call.answer();
      expect(calls.at(-1)?.status).toBe("completed");
    });
  });

  it("sends none of the writes queued behind a write that failed", async () => {
    const { storage, calls } = answeredByHand();
    mountTour({}, storage);
    await runWelcome();
    await vi.waitFor(() => expect(calls).toHaveLength(1));
    calls[0]?.answer(new Error("offline"));
    // The failure reaches the page after the line has dropped what was queued, so a write sent
    // behind the failed one would already show.
    await vi.waitFor(() => {
      expect(failedOperations()).toEqual(["write"]);
    });
    expect(calls).toHaveLength(1);
  });

  it("lands a later Tour's writes made while its read after another's failed write is on the way", async () => {
    let reads = 0;
    const recovery = Promise.withResolvers<TourRecords>();
    const { storage, calls } = answeredByHand(() => {
      reads += 1;
      return reads === 1 ? {} : recovery.promise;
    });
    const first = mountTour({}, storage);
    await userEvent.click(roleNamed("button", "Start welcome"));
    await dialogNamed("Welcome");
    await vi.waitFor(() => expect(calls).toHaveLength(1));
    calls[0]?.answer(new Error("offline"));
    await vi.waitFor(() => expect(failedOperations()).toEqual(["write"]));
    await first.stop();

    mountTour({}, storage);
    await runWelcome();
    expect(reads).toBe(2);
    expect(calls).toHaveLength(1);
    recovery.resolve({});

    for (let answered = 1; answered <= WELCOME_WRITES.length; answered += 1) {
      await vi.waitFor(() => expect(calls).toHaveLength(answered + 1));
      calls[answered]?.answer();
    }
    expect(calls.slice(1).map(({ status, step }) => ({ status, step }))).toEqual(WELCOME_WRITES);
  });

  // The line settles a Tour's read itself, so the kit stopping the Tour's commands strands nothing.
  it("lands a later Tour's writes when it leaves the view before its read after another's failed write answers", async () => {
    let reads = 0;
    const recovery = Promise.withResolvers<TourRecords>();
    const { storage, calls } = answeredByHand(() => (++reads === 1 ? {} : recovery.promise));
    const first = mountTour({}, storage);
    await userEvent.click(roleNamed("button", "Start welcome"));
    await dialogNamed("Welcome");
    await vi.waitFor(() => expect(calls).toHaveLength(1));
    calls[0]?.answer(new Error("offline"));
    await vi.waitFor(() => expect(failedOperations()).toEqual(["write"]));
    await first.stop();

    const second = mountTour({}, storage);
    await runWelcome();
    expect(reads).toBe(2);
    await second.stop();
    recovery.resolve({});

    for (let answered = 1; answered <= WELCOME_WRITES.length; answered += 1) {
      await vi.waitFor(() => expect(calls).toHaveLength(answered + 1));
      calls[answered]?.answer();
    }
    expect(calls.slice(1).map(({ status, step }) => ({ status, step }))).toEqual(WELCOME_WRITES);
  });

  it("keeps a recovering Tour's writes for its own read, not another Tour's, and drops them when it fails", async () => {
    let reads = 0;
    const recovery = Promise.withResolvers<TourRecords>();
    onTestFinished(() => recovery.resolve({}));
    const written: string[] = [];
    const storage: TourStorage = {
      read: () => (++reads === 2 ? recovery.promise : {}),
      write: (_records, { tourId }) => {
        written.push(tourId);
        if (tourId === "welcome") return Promise.reject(new Error("offline"));
      },
    };
    const only = (id: string, title: string) =>
      defineTour({ id, steps: ["only"], content: { only: { title, placement: "center" } } });
    const first = mountTour({}, storage);
    await userEvent.click(roleNamed("button", "Start welcome"));
    await vi.waitFor(() => expect(failedOperations()).toEqual(["write"]));
    await first.stop();

    const recovering = mountTour(
      { tours: [only("recovering", "Recovering")], welcomeTargets: false },
      storage
    );
    await userEvent.click(roleNamed("button", "Start recovering"));
    await dialogNamed("Recovering");
    mountTour({ tours: [only("other", "Other")], welcomeTargets: false }, storage);
    await expect.element(page.getByRole("status", { name: "other state" })).toHaveTextContent("idle");
    recovery.reject(new Error("offline"));
    await vi.waitFor(() =>
      expect(recovering.host.querySelector('output[aria-label="failures"]')?.textContent).toBe("storage")
    );

    expect(written).toEqual(["welcome"]);
  });

  it("reads records cleared on the backend as cleared once every write has landed", async () => {
    const billing = defineTour({
      id: "billing",
      steps: ["only"],
      content: { only: { title: "Billing", placement: "center" } },
    });
    let records: TourRecords = {};
    const storage: TourStorage = {
      read: () => records,
      write: (next) => {
        records = next;
      },
    };
    const first = mountTour({}, storage);
    await runWelcome();
    await vi.waitFor(() => expect(records.welcome?.status).toBe("completed"));
    await first.stop();
    records = {};

    mountTour({ tours: [welcome, billing] }, storage);
    const welcomeState = page.getByRole("status", { name: "welcome state" });
    await vi.waitFor(() => expect(welcomeState.element().textContent).not.toBe("unknown"));
    expect(welcomeState.element().textContent).toBe("idle");
    await userEvent.click(roleNamed("button", "Start billing"));
    await dialogNamed("Billing");

    await vi.waitFor(() =>
      expect(Object.entries(records).map(([id, { status, step }]) => ({ id, status, step }))).toEqual([
        { id: "billing", status: undefined, step: "only" },
      ])
    );
  });

  it("saves the later of two steps shown in the same millisecond", async () => {
    vi.setSystemTime(new Date("2030-06-15T12:00:00Z"));
    onTestFinished(() => {
      vi.useRealTimers();
    });
    const sent: { readonly records: TourRecords; readonly step: string | undefined }[] = [];
    const storage: TourStorage = {
      read: () => ({}),
      write: (records, change) => {
        sent.push({ records, step: change.record.step });
      },
    };
    mountTour({}, storage);
    await userEvent.click(roleNamed("button", "Start welcome"));
    await dialogNamed("Welcome");
    await userEvent.click(roleNamed("button", "Next"));
    await dialogNamed("Usage");

    const at = new Date("2030-06-15T12:00:00Z").getTime();
    await vi.waitFor(() =>
      expect(sent).toEqual([
        { records: { welcome: { v: 1, step: "intro", at } }, step: "intro" },
        { records: { welcome: { v: 1, step: "usage", at } }, step: "usage" },
      ])
    );
  });

  it("hands the storage none of a failed write's records with a later Tour's write", async () => {
    const { storage, calls } = answeredByHand();
    const only = (id: string, title: string) =>
      defineTour({ id, steps: ["only"], content: { only: { title, placement: "center" } } });
    const first = mountTour({ tours: [only("first", "First tour")], welcomeTargets: false }, storage);
    await userEvent.click(roleNamed("button", "Start first"));
    await dialogNamed("First tour");
    await vi.waitFor(() => expect(calls).toHaveLength(1));
    calls[0]?.answer(new Error("offline"));
    await vi.waitFor(() => expect(failedOperations()).toEqual(["write"]));
    await first.stop();

    mountTour({ tours: [only("second", "Second tour")], welcomeTargets: false }, storage);
    await userEvent.click(roleNamed("button", "Start second"));
    await dialogNamed("Second tour");

    await vi.waitFor(() => expect(calls).toHaveLength(2));
    expect(calls.map(({ tours }) => tours)).toEqual([["first"], ["second"]]);
  });

  it("shows a run another Tour finished as completed while that Tour's writes are still on the way", async () => {
    const release = Promise.withResolvers<void>();
    onTestFinished(() => release.resolve());
    let records: TourRecords = {};
    const storage: TourStorage = {
      read: () => records,
      write: async (next) => {
        await release.promise;
        records = next;
      },
    };
    const first = mountTour({}, storage);
    await runWelcome();
    await first.stop();

    mountTour({}, storage);

    await expect.element(page.getByRole("status", { name: "welcome state" })).toHaveTextContent("completed");
  });

  it("counts a write that fails before the first read as storage having answered, and keeps auto-start going", async () => {
    const other = defineTour({
      id: "other",
      steps: ["only"],
      content: { only: { title: "Other tour", placement: "center" } },
    });
    const offline: TourStorage = {
      read: () => new Promise<TourRecords>(() => undefined),
      write: () => Promise.reject(new Error("offline")),
    };
    mountTour({ tours: [welcome, other], autoStart: [{ tour: other, delayMs: 0 }] }, offline);
    await userEvent.click(roleNamed("button", "Start welcome"));
    await dialogNamed("Welcome");
    await userEvent.click(page.getByRole("button", { name: "Close" }).first().element());
    await dialogNamed("Other tour");
  });
});

describe("Tour storage and auto start", () => {
  it.each([
    { minorDelay: 0, majorDelay: 0, elapsed: 0, winner: "major" },
    { minorDelay: 100, majorDelay: 200, elapsed: 100, winner: "minor" },
    { minorDelay: 100, majorDelay: 200, elapsed: 200, winner: "major" },
  ])(
    "starts $winner first after $elapsed ms with delays $minorDelay and $majorDelay, skipping a finished tour",
    async ({ minorDelay, majorDelay, elapsed, winner }) => {
      vi.useFakeTimers({ toFake: ["Date", "setTimeout", "clearTimeout"] });
      onTestFinished(() => {
        vi.useRealTimers();
      });
      using timeouts = vi.spyOn(window, "setTimeout");
      const only = (id: string, priority: number) =>
        defineTour({ id, steps: ["only"], priority, content: { only: { title: id, placement: "center" } } });
      const finished = only("finished", 9);
      const minor = only("minor", 0);
      const major = only("major", 2);
      mountTour({
        tours: [finished, minor, major],
        welcomeTargets: false,
        autoStart: [
          { tour: finished, delayMs: 0 },
          { tour: minor, delayMs: minorDelay },
          { tour: major, delayMs: majorDelay },
        ],
        initialRecords: { finished: { status: "dismissed", v: 1, at: 0 } },
      });
      await pollFrames(() => page.getByRole("status", { name: "events" }).query() !== null, true);
      if (minorDelay > 0) {
        await pollFrames(() => roleNamed("status", "minor state").textContent, "idle");
        await pollFrames(() => timeouts.mock.calls.some(([, delay]) => delay === minorDelay), true);
        // A busy tab may run the first timeout late. Move the wall clock without firing the later
        // timeout, then deliver the first one. Only deadlines reached by then compete on priority.
        vi.setSystemTime(Date.now() + elapsed - minorDelay);
        await vi.advanceTimersByTimeAsync(minorDelay);
      }
      await pollFrames(() => eventsOf().some((event) => event._tag === "Started"), true);
      expect(
        eventsOf()
          .filter((event) => event._tag === "Started")
          .map((event) => event.tourId)
      ).toEqual([winner]);
      const dialog = page.getByRole("dialog", { name: winner, exact: true });
      await pollFrames(() => dialog.query() !== null, true);
      expect(dialog.element()).toBeVisible();
    }
  );

  it("auto-starts a tour once per mount, so a run that finds no targets does not start again", async () => {
    const absent = defineTour({ id: "absent", steps: ["nowhere"], targetTimeoutMs: 30 });
    mountTour({ tours: [absent], welcomeTargets: false, autoStart: [{ tour: absent, delayMs: 0 }] });
    await vi.waitFor(() => {
      expect(eventsOf().some((event) => event._tag === "Ended")).toBe(true);
    });
    await vi.waitFor(() => {
      expect(roleNamed("status", "absent state")).toHaveTextContent("idle");
    });
    // A second run would start in the update that ended the first, so the tour would not be idle.
    expect(eventsOf().filter((event) => event._tag === "Started")).toHaveLength(1);
  });

  it("auto-starts a tour again once its auto start is drawn again, as a remounted hook does", async () => {
    const absent = defineTour({ id: "absent", steps: ["nowhere"], targetTimeoutMs: 30 });
    mountTour({ tours: [absent], welcomeTargets: false, autoStart: [{ tour: absent, delayMs: 0 }] });
    const ended = () => eventsOf().filter((event) => event._tag === "Ended").length;
    await vi.waitFor(() => {
      expect(ended()).toBe(1);
    });
    // The first press removes the auto start, the second draws it again.
    await userEvent.click(roleNamed("button", "Remount auto start"));
    await userEvent.click(roleNamed("button", "Remount auto start"));
    await vi.waitFor(() => {
      expect(ended()).toBe(2);
    });
    expect(eventsOf().filter((event) => event._tag === "Started")).toHaveLength(2);
  });

  it("keeps another tab's records when localTourStorage writes, and ends an auto run another tab finished", async () => {
    localStorage.setItem("fuse-tours", JSON.stringify({ billing: { status: "completed", v: 1, at: 1 } }));
    try {
      mountTour({ autoStart: [{ tour: welcome, delayMs: 0 }] }, localTourStorage());
      await dialogNamed("Welcome");
      await vi.waitFor(() => {
        expect(JSON.parse(localStorage.getItem("fuse-tours") ?? "{}")).toMatchObject({
          billing: { status: "completed" },
          welcome: { step: "intro" },
        });
      });
      const elsewhere = JSON.stringify({ welcome: { status: "dismissed", v: 1, at: Date.now() } });
      window.dispatchEvent(new StorageEvent("storage", { key: "fuse-tours", newValue: elsewhere }));
      await expectNoDialog();
      expect(eventsOf().at(-1)).toMatchObject({ _tag: "Ended", reason: "synced", status: null });
    } finally {
      localStorage.clear();
    }
  });
});

describe("Tour in a shadow root", () => {
  // The kit's `Positioning` finds the popup's anchor in the popup's own tree, so the tour finds each
  // step's element, and the spotlight its hole, in that tree too, past an element outside it that
  // names the same step.
  it("points each step at the element in its own shadow root, and lights it", async () => {
    const decoy = document.createElement("div");
    decoy.setAttribute("data-tour-step", "welcome.usage welcome.price");
    decoy.textContent = "Outside";
    document.body.prepend(decoy);
    onTestFinished(() => {
      decoy.remove();
    });
    const shadow = shadowRoot();
    mountTour({ popup: { modal: "trap-focus", spotlight: {} } }, undefined, shadow);
    await vi.waitFor(() => byText(shadow, "button", "Start welcome"));
    await userEvent.click(byText(shadow, "button", "Start welcome"));
    await vi.waitFor(() => byText(shadow, "button", "Next"));
    await userEvent.click(byText(shadow, "button", "Next"));
    await vi.waitFor(() => {
      expect(eventsOf().at(-1)).toMatchObject({ _tag: "Showed", stepId: "usage" });
    });
    const usage = byText(shadow, "div", "Usage card");
    const cutout = shadow.querySelector<HTMLElement>('[data-slot="tour-cutout"]');
    await vi.waitFor(() => {
      expect(cutout?.style.getPropertyValue("--tour-highlight-w")).toBe(
        `${String(usage.getBoundingClientRect().width + 16)}px`
      );
    });
    await userEvent.click(byText(shadow, "button", "Next"));
    await vi.waitFor(() => {
      expect(eventsOf().at(-1)).toMatchObject({ _tag: "Showed", stepId: "price" });
    });
    expect(byText(shadow, "button", "Price").id).toBe("fuse-tour-target-welcome.price");
    expect(decoy.id).toBe("");
  });

  it("finds an auto-started tour's plain target in the frame it is drawn in", async () => {
    const frame = document.createElement("iframe");
    const decoy = document.createElement("div");
    decoy.setAttribute("data-tour-step", "embedded.welcome");
    decoy.textContent = "Outer decoy";
    document.body.append(frame, decoy);
    onTestFinished(() => {
      frame.remove();
      decoy.remove();
    });
    const body = frame.contentDocument?.body;
    if (body === undefined) throw new Error("Expected the frame's document");
    const embedded = defineTour({
      id: "embedded",
      steps: ["welcome"],
      content: { welcome: { title: "Embedded help" } },
    });
    const { host } = mountTour(
      {
        tours: [embedded],
        welcomeTargets: false,
        plain: [{ step: "embedded.welcome", text: "Frame target" }],
        autoStart: [{ tour: embedded, delayMs: 0 }],
        autoOnly: true,
      },
      undefined,
      body
    );

    await vi.waitFor(() => {
      expect(byText(host, "[data-tour-step]", "Frame target").id).toBe("fuse-tour-target-embedded.welcome");
    });
    expect(decoy.id).toBe("");
  });
});
