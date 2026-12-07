import { describe, expect, it, onTestFinished, vi } from "vitest";
import { page, userEvent } from "vitest/browser";

import { recordFrames } from "../../fuse/test/animation-frames.ts";
import "../dist/styles.css";
import "../dist/themes.css";
import { defineTour, localTourStorage, remoteTourStorage } from "../src/tour";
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

describe("Tour run", () => {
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

  it("fades out beside the element it pointed at when the run ends", async () => {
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
    await userEvent.click(roleNamed("button", "Close"));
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
      readonly answer: (failure?: Error) => void;
    }[] = [];
    const storage: TourStorage = {
      read,
      write: (_records, change) =>
        new Promise<void>((resolve, reject) => {
          calls.push({
            status: change.record.status,
            step: change.record.step,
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
  it("auto-starts the highest priority due tour, and never a tour the initial records finished", async () => {
    const only = (id: string, title: string, priority: number) =>
      defineTour({ id, steps: ["only"], priority, content: { only: { title, placement: "center" } } });
    const finished = only("finished", "Finished", 9);
    const minor = only("minor", "Minor", 0);
    const major = only("major", "Major", 2);
    mountTour({
      tours: [finished, minor, major],
      welcomeTargets: false,
      autoStart: [finished, minor, major].map((tour) => ({ tour, delayMs: 0 })),
      initialRecords: { finished: { status: "dismissed", v: 1, at: 0 } },
    });
    await dialogNamed("Major");
    expect(page.getByRole("dialog", { name: "Finished" }).query()).toBeNull();
  });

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
});
