import { describe, expect, it, onTestFinished, vi } from "vitest";
import { page, userEvent } from "vitest/browser";

import { nextFrames, pollFrames } from "../../fuse/test/animation-frames.ts";
import { expectStateFill } from "../../fuse/test/forced-highlight.ts";
import { withForcedColors } from "../../fuse/test/media-emulation.ts";
import { emulateReducedMotion } from "../../fuse/test/reduced-motion.ts";
import { differsFromCanvas, finishPopupEntrance, middleOf } from "../../fuse/test/screenshot-pixels.ts";
import "../dist/styles.css";
import "../dist/themes.css";
import { defineTour, localTourStorage, memoryTourStorage } from "../src/tour";
import type { TourRecords, TourStorage } from "../src/tour";
import {
  dialogNamed,
  eventsOf,
  expectNoDialog,
  mountTour,
  recordsOf,
  roleNamed,
  welcome,
} from "./tour-fixtures";

// Expectations come from React Fuse's tour.browser.test.tsx: Tour.Spotlight, the checklist, Tour.Ring,
// Tour.Beacon, the glide between steps and the progress dots in forced-colors mode.

const cutoutOf = (): HTMLElement => {
  const cutout = document.querySelector<HTMLElement>('[data-slot="tour-cutout"]');
  if (cutout === null) throw new Error("expected the spotlight's cutout");
  return cutout;
};

const settle = async (dialog: HTMLElement): Promise<void> => {
  await Promise.allSettled(
    dialog.getAnimations().map((animation) => animation.finished.catch(() => undefined))
  );
};

const guided = { popup: { modal: "trap-focus" as const, spotlight: {} } };

/**
 * Closes the popup through `close` and holds its exit: once a part takes `data-ending-style`, every
 * running transition and animation pauses, so the closing parts stay on the page. The listeners go
 * on before `close` runs, so a slow click can't let the exit finish before it is held. The returned
 * function finishes them.
 */
async function heldExit(close: () => Promise<void>): Promise<() => void> {
  const pause = (): void => {
    for (const animation of document.getAnimations()) {
      if (animation.playState === "running") animation.pause();
    }
  };
  const events = ["transitionrun", "transitionstart", "animationstart"] as const;
  for (const name of events) document.addEventListener(name, pause, true);
  try {
    await close();
    await pollFrames(() => {
      pause();
      return document.querySelector("[data-ending-style]") !== null;
    }, true);
  } finally {
    for (const name of events) document.removeEventListener(name, pause, true);
  }
  return () => {
    for (const animation of document.getAnimations()) animation.finish();
  };
}

/** Whether `highlight`'s box covers `box`, the step element's last box. */
const covers = (highlight: Element, box: DOMRect): boolean => {
  const own = highlight.getBoundingClientRect();
  return (
    own.left <= box.left + 0.5 &&
    own.top <= box.top + 0.5 &&
    own.right >= box.right - 0.5 &&
    own.bottom >= box.bottom - 0.5
  );
};

describe("Tour spotlight", () => {
  it("holds focus in the popup and hides the page from assistive technology", async () => {
    mountTour(guided);
    const starter = roleNamed("button", "Start welcome");
    await userEvent.click(starter);
    const dialog = await dialogNamed("Welcome");
    await pollFrames(() => dialog.contains(document.activeElement), true);
    const pageFocus: Element[] = [];
    page
      .getByTestId("page-controls")
      .element()
      .addEventListener("focusin", (event) => {
        if (event.target instanceof Element) pageFocus.push(event.target);
      });
    const next = roleNamed("button", "Next");
    next.focus();
    await userEvent.keyboard("{Tab}");
    await pollFrames(() => dialog.contains(document.activeElement), true);
    await userEvent.keyboard("{Tab}");
    await pollFrames(() => dialog.contains(document.activeElement), true);
    expect(pageFocus).toEqual([]);
    expect(page.getByRole("button", { name: "Start welcome" }).query()).toBeNull();
  });

  it("ends the run as outside-press with no status on a press on the backdrop or on the lit hole", async () => {
    const { storage } = mountTour(guided);
    await userEvent.click(roleNamed("button", "Start welcome"));
    await dialogNamed("Welcome");
    await userEvent.click(roleNamed("button", "Next"));
    await dialogNamed("Usage");
    const backdrop = document.querySelector<HTMLElement>('[data-slot="tour-backdrop"]');
    if (backdrop === null) throw new Error("expected the backdrop");
    const target = page.getByText("Usage card").element().getBoundingClientRect();
    const plane = backdrop.getBoundingClientRect();
    await userEvent.click(backdrop, {
      position: {
        x: target.left + target.width / 2 - plane.left,
        y: target.top + target.height / 2 - plane.top,
      },
    });
    await expectNoDialog();
    expect(eventsOf().at(-1)).toMatchObject({ _tag: "Ended", reason: "outside-press", status: null });
    expect((await recordsOf(storage)).welcome?.status).toBeUndefined();
    expect(roleNamed("status", "welcome state")).toHaveTextContent("snoozed");
  });

  it("keeps the lit hole on the step's element while the dim fades out", async () => {
    mountTour(guided);
    await userEvent.click(roleNamed("button", "Start welcome"));
    await dialogNamed("Welcome");
    await userEvent.click(roleNamed("button", "Next"));
    await settle(await dialogNamed("Usage"));
    const cutout = cutoutOf();
    const width = (): string => cutout.style.getPropertyValue("--tour-highlight-w");
    await vi.waitFor(() => {
      expect(width()).not.toBe("0px");
    });
    const lit = width();
    const last = page.getByText("Usage card").element().getBoundingClientRect();
    // Unit under test: the hole while the popup closes. Oracle: it stays the size of the element it
    // lit, over that element's last box, and never closes to the 0px point a centered step uses.
    const release = await heldExit(() => userEvent.keyboard("{Escape}"));
    await nextFrames(2);
    expect(cutoutOf()).toBe(cutout);
    expect(cutout.closest("[data-ending-style]")).not.toBeNull();
    expect(width()).toBe(lit);
    expect(covers(cutout, last)).toBe(true);
    release();
    await expectNoDialog();
  });

  // The closing popup keeps the step it showed and that step's element together, so a tour that
  // starts while it fades cannot pull it to its own anchor.
  it("keeps a closing popup at its step's element when another tour starts during the fade", async () => {
    const other = defineTour({
      id: "other",
      steps: ["only"],
      content: { only: { title: "Other tour", placement: "center" } },
    });
    mountTour({ tours: [welcome, other] });
    await userEvent.click(roleNamed("button", "Start welcome"));
    await dialogNamed("Welcome");
    await userEvent.click(roleNamed("button", "Next"));
    const usage = await dialogNamed("Usage");
    await settle(usage);
    await nextFrames(2);
    const card = page.getByText("Usage card").element();
    // Where the popup sits against the step's element, which the page may move.
    const offset = () => {
      const popup = usage.getBoundingClientRect();
      const element = card.getBoundingClientRect();
      return [Math.round(popup.left - element.left), Math.round(popup.top - element.bottom)];
    };
    const release = await heldExit(() => userEvent.keyboard("{Escape}"));
    await nextFrames(2);
    // Taken with the exit held, so the closing slide is part of it.
    const before = offset();
    roleNamed("button", "Start other").click();
    await dialogNamed("Other tour");
    await nextFrames(3);
    expect(usage.isConnected).toBe(true);
    expect(usage.getAttribute("data-placement")).toBe("target");
    expect(offset()).toEqual(before);
    release();
  });

  it("moves the lit hole and the ring with the element when the layout shifts under it", async () => {
    mountTour({ popup: { modal: "trap-focus", spotlight: {}, ring: {} }, shifting: true });
    await userEvent.click(roleNamed("button", "Start welcome"));
    await dialogNamed("Welcome");
    await userEvent.click(roleNamed("button", "Next"));
    await settle(await dialogNamed("Usage"));
    const cutout = cutoutOf();
    const ring = document.querySelector<HTMLElement>('[data-slot="tour-ring"]');
    if (ring === null) throw new Error("expected the ring");
    const target = page.getByText("Usage card").element();
    // Unit under test: the hole's and the ring's boxes. Oracle: each covers the element's box,
    // wherever the element is.
    const covers = (): boolean =>
      [cutout, ring].every((highlight) => {
        const box = highlight.getBoundingClientRect();
        const element = target.getBoundingClientRect();
        return box.top <= element.top && box.bottom >= element.bottom;
      });
    await vi.waitFor(() => {
      expect(covers()).toBe(true);
    });
    await nextFrames(2);
    const top = target.getBoundingClientRect().top;
    document.querySelector<HTMLButtonElement>("button[hidden]")?.click();
    await vi.waitFor(() => {
      expect(target.getBoundingClientRect().top).toBeGreaterThan(top);
    });
    await vi.waitFor(() => {
      expect(covers()).toBe(true);
    });
  });

  it("moves the lit hole to the element the page puts in place of the step's element", async () => {
    const placed = (top: number) => {
      const target = document.createElement("div");
      target.id = "usage-panel";
      target.setAttribute("data-tour-step", "welcome.usage");
      target.style.cssText = `position:fixed;left:80px;top:${String(top)}px;width:120px;height:40px`;
      target.textContent = "Usage panel";
      return target;
    };
    const first = placed(120);
    const replacement = placed(300);
    document.body.append(first);
    onTestFinished(() => {
      first.remove();
      replacement.remove();
    });
    mountTour({ ...guided, welcomeTargets: false });
    await userEvent.click(roleNamed("button", "Start welcome"));
    await dialogNamed("Welcome");
    await userEvent.click(roleNamed("button", "Next"));
    await settle(await dialogNamed("Usage"));
    // Unit under test: which element the lit hole surrounds. Oracle: the element's own box.
    const surrounds = (target: HTMLElement) => {
      const hole = cutoutOf().getBoundingClientRect();
      const box = target.getBoundingClientRect();
      return hole.top <= box.top && hole.bottom >= box.bottom;
    };
    await expect.poll(() => surrounds(first)).toBe(true);

    first.replaceWith(replacement);

    await expect.poll(() => surrounds(replacement)).toBe(true);
  });
});

describe("Tour checklist", () => {
  it("shows one step on its own, whose Done ends the run with no status", async () => {
    const { storage } = mountTour({ checklist: true });
    await userEvent.click(roleNamed("button", "Show the usage tip"));
    await dialogNamed("Usage");
    expect(page.getByText("Step 2 of 3").query()).toBeNull();
    expect(roleNamed("button", "Back")).toHaveAttribute("aria-disabled", "true");
    await userEvent.click(roleNamed("button", "Done"));
    await expectNoDialog();
    expect(eventsOf().at(-1)).toMatchObject({ _tag: "Ended", reason: "step-done", status: null });
    const { welcome: record } = await recordsOf(storage);
    expect(record).toMatchObject({ v: 1, at: 0 });
    expect(record?.seen).toBeGreaterThan(0);
    expect(record).not.toHaveProperty("status");
  });

  it("marks tasks done, ends the shown task's run, and completes the tour with the last task", async () => {
    const { storage } = mountTour({ checklist: true });
    await userEvent.click(roleNamed("button", "Show the usage tip"));
    const dialog = await dialogNamed("Usage");
    // The popup takes focus a moment after it shows, so the test waits for that before it moves
    // focus to the task's control, as a user's next key would come after it.
    await pollFrames(() => dialog.contains(document.activeElement), true);
    roleNamed("button", "Finish usage").focus();
    await userEvent.keyboard("{Enter}");
    await expectNoDialog();
    expect(eventsOf().at(-1)).toMatchObject({ _tag: "Ended", reason: "step-done" });
    expect(roleNamed("status", "Usage done")).toHaveTextContent("true");
    expect(roleNamed("status", "Done count")).toHaveTextContent("1");

    await userEvent.click(roleNamed("button", "Finish intro"));
    await userEvent.click(roleNamed("button", "Finish price"));
    await expect.element(page.getByRole("status", { name: "welcome state" })).toHaveTextContent("completed");
    await vi.waitFor(async () => {
      expect((await recordsOf(storage)).welcome).toMatchObject({
        status: "completed",
        done: ["usage", "intro", "price"],
      });
    });
  });

  it("completes a checklist whose tasks another device finished between them", async () => {
    const storage = memoryTourStorage({ welcome: { v: 1, done: ["intro", "usage", "price"], at: 3 } });
    mountTour({}, storage);
    await expect.element(page.getByRole("status", { name: "welcome state" })).toHaveTextContent("completed");
    await vi.waitFor(async () => {
      expect((await recordsOf(storage)).welcome?.status).toBe("completed");
    });
  });

  it("ends an auto-running checklist as synced when another tab's record finishes its tasks", async () => {
    try {
      mountTour({ autoStart: [{ tour: welcome, delayMs: 0 }] }, localTourStorage());
      await dialogNamed("Welcome");
      const covered = JSON.stringify({
        welcome: { v: 1, done: ["intro", "usage", "price"], at: Date.now() },
      });
      window.dispatchEvent(new StorageEvent("storage", { key: "fuse-tours", newValue: covered }));
      await expectNoDialog();
      expect(eventsOf().at(-1)).toMatchObject({ _tag: "Ended", reason: "synced", status: null });
      expect(roleNamed("status", "welcome state")).toHaveTextContent("completed");
    } finally {
      localStorage.clear();
    }
  });

  it.each(["target", "beacon", "auto", "popup"] as const)(
    "completes a checklist that a %s reader makes known after its covering records arrived, and saves it",
    async (late) => {
      const storage = memoryTourStorage({ setup: { v: 1, done: ["meter", "payment"], at: 1 } });
      mountTour({ late }, storage);
      await expect.element(page.getByRole("status", { name: "welcome state" })).toHaveTextContent("idle");
      await userEvent.click(roleNamed("button", "Open the checklist"));
      await vi.waitFor(async () => {
        expect((await recordsOf(storage)).setup?.status).toBe("completed");
      });
    }
  );
});

describe("Tour ring", () => {
  it("outlines the step's element without taking presses from it", async () => {
    mountTour({ popup: { side: "right", ring: {} }, minimal: true });
    await userEvent.click(roleNamed("button", "Start welcome"));
    await dialogNamed("Welcome");
    await userEvent.click(roleNamed("button", "Next"));
    await dialogNamed("Usage");
    const target = page.getByText("Usage card").element();
    // Unit under test: the ring's box. Oracle: the target's box grown by the default 4px padding.
    await vi.waitFor(() => {
      const ring = document.querySelector('[data-slot="tour-ring"]');
      expect(ring).not.toBeNull();
      const box = ring?.getBoundingClientRect();
      const element = target.getBoundingClientRect();
      expect(box?.left).toBeCloseTo(element.left - 4, 0);
      expect(box?.width).toBeCloseTo(element.width + 8, 0);
      expect(box?.height).toBeCloseTo(element.height + 8, 0);
    });
    const box = target.getBoundingClientRect();
    expect(document.elementFromPoint(box.left + box.width / 2, box.top + box.height / 2)).toBe(target);
  });
});

describe("Tour whose shown element goes away", () => {
  const usage = defineTour({ id: "usage", steps: ["card"], content: { card: { title: "Usage" } } });
  const mountCard = async () => {
    mountTour({
      tours: [usage],
      welcomeTargets: false,
      plain: [{ step: "usage.card", text: "Usage card", style: "margin-block: 300px 0; inline-size: 160px" }],
      popup: { ring: {} },
      minimal: true,
    });
    await userEvent.click(roleNamed("button", "Start usage"));
    const dialog = await dialogNamed("Usage");
    await finishPopupEntrance(dialog);
    return {
      dialog,
      target: page.getByText("Usage card").element(),
      boxes: () =>
        [dialog, document.querySelector('[data-slot="tour-ring"]')].map((part) => {
          const box = part?.getBoundingClientRect();
          return box === undefined ? null : [box.left, box.top, box.width, box.height];
        }),
    };
  };

  it("keeps the popup and the ring in place while the page hides the step's element", async () => {
    const { target, boxes } = await mountCard();
    // Unit under test: where the popup and the ring stay. Oracle: their boxes before the element hid.
    const before = boxes();
    target.setAttribute("style", "display: none");
    await nextFrames(3);
    expect(boxes()).toEqual(before);
  });

  it("moves the popup and the ring to an element with no id that takes the step's element's place", async () => {
    const { target, dialog } = await mountCard();
    const replacement = document.createElement("div");
    replacement.setAttribute("data-tour-step", "usage.card");
    replacement.style.cssText = "margin-block: 400px 0; inline-size: 160px";
    replacement.textContent = "Usage card, loaded again";
    target.replaceWith(replacement);
    // Unit under test: which element the popup and the ring follow. Oracle: the new element's box with
    // the default 12px gap below it, and grown by the ring's default 4px padding.
    await vi.waitFor(() => {
      const element = replacement.getBoundingClientRect();
      const ring = document.querySelector('[data-slot="tour-ring"]')?.getBoundingClientRect();
      expect(dialog.getBoundingClientRect().top).toBeCloseTo(element.bottom + 12, 0);
      expect(ring?.top).toBeCloseTo(element.top - 4, 0);
    });
  });

  it("keeps the popup below an element the page draws again twice under the same id", async () => {
    const { target, dialog } = await mountCard();
    let shown = target;
    // Unit under test: which element the popup follows. Oracle: the new element's box with the
    // default 12px gap below it. A `TourTarget` drawn under a new key comes back with its old id.
    for (const top of [340, 380]) {
      const again = document.createElement("div");
      again.id = shown.id;
      again.setAttribute("data-tour-step", "usage.card");
      again.style.cssText = `margin-block: ${String(top)}px 0; inline-size: 160px`;
      again.textContent = "Usage card, drawn again";
      shown.replaceWith(again);
      shown = again;
      await vi.waitFor(() => {
        expect(dialog.getBoundingClientRect().top, `at ${String(top)}px`).toBeCloseTo(
          again.getBoundingClientRect().bottom + 12,
          0
        );
      });
    }
  });
});

const tip = defineTour({
  id: "export-tip",
  steps: ["export"],
  content: { export: { title: "Export your data", description: "Download a CSV of your readings." } },
});

describe("Tour beacon", () => {
  it("draws nothing until storage answers, then a button that opens the tip and closes it for good", async () => {
    let answer: (records: TourRecords) => void = () => undefined;
    const storage = memoryTourStorage();
    const slow: TourStorage = {
      read: () =>
        new Promise((resolve) => {
          answer = resolve;
        }),
      write: storage.write,
    };
    mountTour({ tours: [tip], welcomeTargets: false, beacons: [tip] }, slow);
    expect(page.getByRole("button", { name: "Show tip" }).query()).toBeNull();
    answer({});
    const beacon = page.getByRole("button", { name: "Show tip" });
    await expect.element(beacon).toBeVisible();
    expect(beacon.element()).toHaveAttribute("aria-expanded", "false");
    await userEvent.click(beacon.element());
    await dialogNamed("Export your data");
    expect(beacon.element()).toHaveAttribute("aria-expanded", "true");
    await userEvent.click(roleNamed("button", "Close"));
    await expectNoDialog();
    await vi.waitFor(() => {
      expect(page.getByRole("button", { name: "Show tip" }).query()).toBeNull();
    });
    expect((await recordsOf(storage))["export-tip"]?.status).toBe("dismissed");
  });

  it("draws nothing for a tip the initial records finished, before and after storage answers", async () => {
    mountTour({
      tours: [welcome, tip],
      beacons: [tip],
      initialRecords: { "export-tip": { status: "completed", v: 1, at: 1 } },
    });
    expect(page.getByRole("button", { name: "Show tip" }).query()).toBeNull();
    await expect.element(page.getByRole("status", { name: "welcome state" })).toHaveTextContent("idle");
    expect(page.getByRole("button", { name: "Show tip" }).query()).toBeNull();
  });

  it("keeps the lit hole over the beacon while the dim fades, though the beacon leaves with the tip", async () => {
    mountTour({ tours: [tip], welcomeTargets: false, beacons: [tip], ...guided, minimal: true });
    await expect.element(page.getByRole("button", { name: "Show tip" })).toBeVisible();
    const beacon = roleNamed("button", "Show tip");
    await userEvent.click(beacon);
    await settle(await dialogNamed("Export your data"));
    const cutout = cutoutOf();
    const width = (): string => cutout.style.getPropertyValue("--tour-highlight-w");
    await vi.waitFor(() => {
      expect(width()).not.toBe("0px");
    });
    const lit = width();
    const last = beacon.getBoundingClientRect();
    const release = await heldExit(() => userEvent.click(roleNamed("button", "Done")));
    await vi.waitFor(() => {
      expect(page.getByRole("button", { name: "Show tip" }).query()).toBeNull();
    });
    await nextFrames(2);
    expect(cutoutOf()).toBe(cutout);
    expect(cutout.closest("[data-ending-style]")).not.toBeNull();
    expect(width()).toBe(lit);
    expect(covers(cutout, last)).toBe(true);
    release();
    await expectNoDialog();
  });
});

describe("Tour beacon in forced-colors mode", () => {
  it.each([
    { motion: "motion", reducedMotion: "no-preference" },
    { motion: "reduced motion", reducedMotion: "reduce" },
  ] as const)("draws its dot with $motion", async ({ reducedMotion }) => {
    await emulateReducedMotion(reducedMotion);
    try {
      await withForcedColors("active", async () => {
        mountTour({ tours: [tip], welcomeTargets: false, beacons: [tip] });
        const beacon = page.getByRole("button", { name: "Show tip" });
        await expect.element(beacon).toBeVisible();
        for (const animation of document.getAnimations()) animation.finish();
        const dot = beacon.element().lastElementChild;
        if (dot === null) throw new Error("expected the beacon's dot");
        expect(await differsFromCanvas(beacon.element(), [middleOf(dot, 4)])).toEqual([true]);
      });
    } finally {
      await emulateReducedMotion("no-preference");
    }
  });
});

describe("Tour glide", () => {
  it("pins the popup where it was when the step changes, then releases it at the next step's element", async () => {
    mountTour({
      welcomeTargets: false,
      plain: [
        { step: "welcome.usage", text: "Usage card" },
        {
          step: "welcome.price",
          text: "Price card",
          style: "margin-inline-start: 240px; margin-block-start: 160px; width: max-content",
        },
      ],
      popup: { sideOffset: 12 },
      minimal: true,
    });
    await userEvent.click(roleNamed("button", "Start welcome"));
    await dialogNamed("Welcome");
    await userEvent.click(roleNamed("button", "Next"));
    const dialog = await dialogNamed("Usage");
    await settle(dialog);
    const pins: string[] = [];
    const observer = new MutationObserver(() => {
      pins.push(dialog.style.translate);
    });
    observer.observe(dialog, { attributes: true, attributeFilter: ["style"] });
    await userEvent.click(roleNamed("button", "Next"));
    await dialogNamed("Price");
    const price = page.getByText("Price card", { exact: true }).element();
    // Unit under test: the popup's place after the glide. Oracle: the price element's box with the
    // bottom side and 12px offset, and no translate left on the popup.
    await vi.waitFor(() => {
      expect(dialog.style.translate).toBe("");
      expect(dialog).not.toHaveAttribute("data-gliding");
      expect(dialog.getBoundingClientRect().top).toBeCloseTo(price.getBoundingClientRect().bottom + 12, 0);
    });
    observer.disconnect();
    expect(pins.some((pin) => pin !== "")).toBe(true);
  });
});

describe("Tour progress dots in forced-colors mode", () => {
  it("draws every step's dot, and the current one apart from the others", async () => {
    await withForcedColors("active", async () => {
      mountTour();
      await userEvent.click(roleNamed("button", "Start welcome"));
      const popup = await dialogNamed("Welcome");
      await finishPopupEntrance(popup);
      const current = popup.querySelector("[data-current]");
      const dots = [...(current?.parentElement?.children ?? [])];
      const [first, second] = dots;
      if (!(first instanceof HTMLElement && second instanceof HTMLElement) || dots.length !== 3) {
        throw new Error("expected three dots");
      }
      expect(first).toBe(current);
      expect(
        await differsFromCanvas(
          popup,
          dots.map((dot) => middleOf(dot, 2))
        )
      ).toEqual([true, true, true]);
      await expectStateFill(first, second, "current dot");
    });
  });
});
