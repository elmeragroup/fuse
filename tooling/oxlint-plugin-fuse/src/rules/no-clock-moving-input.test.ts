import { ruleTester } from "../rule-tester.ts";
import { noClockMovingInput } from "./no-clock-moving-input.ts";

/** The imports every case starts with. */
const IMPORTS =
  'import { page, userEvent } from "vitest/browser"; import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from "vitest"; import { useFakeFrames, useFakeTimeouts } from "../../../test/animation-frames";';

/** A browser test two folders below `packages/fuse/src`, from which `IMPORTS` reaches Fuse's test helpers. */
const FILE = "/repo/packages/fuse/src/components/carousel/carousel.browser.test.tsx";

/** The error a `name` action under a fake clock reports. */
const moves = (name: string) => [{ messageId: "moves", data: { name } }];

/** The error a `name` poll under a fake clock reports. */
const polls = (name: string) => [{ messageId: "polls", data: { name } }];

ruleTester.run("no-clock-moving-input", noClockMovingInput, {
  valid: [
    // No fake clock.
    `${IMPORTS} it("clicks", async () => { await userEvent.click(button); await userEvent.fill(field, "a"); });`,
    // Keyboard actions take no element and leave the clock put.
    `${IMPORTS} it("types", async () => { useFakeTimeouts(); await userEvent.keyboard("{Enter}"); await userEvent.tab(); await userEvent.copy(); });`,
    // An element's own click moves no clock.
    `${IMPORTS} it("clicks", async () => { useFakeTimeouts(); button.click(); page.getByRole("button").element().click(); });`,
    // An action before the clock is faked.
    `${IMPORTS} it("clicks", async () => { await userEvent.click(button); useFakeTimeouts(); });`,
    // A fake clock in one test leaves the next one real.
    `${IMPORTS} it("holds", () => { useFakeTimeouts(); }); it("clicks", async () => { await userEvent.click(button); });`,
    `${IMPORTS} describe("held", () => { beforeEach(() => { useFakeTimeouts(); }); }); it("clicks", async () => { await userEvent.hover(button); });`,
    // The rule allows a `Date`-only fake.
    `${IMPORTS} it("pins", async () => { vi.useFakeTimers({ toFake: ["Date"] }); await userEvent.click(button); });`,
    `${IMPORTS} const DATE_ONLY = { toFake: ["Date"] }; beforeEach(() => { vi.useFakeTimers(DATE_ONLY); }); it("pins", async () => { await userEvent.click(button); });`,
    // An action in a hook callback before that callback fakes the clock.
    `${IMPORTS} beforeEach(async () => { await userEvent.click(reset); useFakeTimeouts(); });`,
    // A local `userEvent` that shadows the Vitest import.
    `${IMPORTS} it("clicks", async () => { const userEvent = { click() {} }; useFakeTimeouts(); await userEvent.click(button); });`,
    // Another module's `userEvent`, `page` or fake helper.
    `import { userEvent } from "@testing-library/user-event"; import { useFakeTimeouts } from "../../../test/animation-frames"; it("clicks", async () => { useFakeTimeouts(); await userEvent.click(button); });`,
    `import { page } from "./page"; import { useFakeTimeouts } from "../../../test/animation-frames"; it("clicks", async () => { useFakeTimeouts(); await page.getByRole("button").click(); });`,
    `import { userEvent } from "vitest/browser"; import { useFakeTimeouts } from "./animation-frames"; it("clicks", async () => { useFakeTimeouts(); await userEvent.click(button); });`,
    // A local helper that no faked code calls.
    `${IMPORTS} async function press(target) { await userEvent.click(target); } it("presses", async () => { await press(button); });`,
    // Polls with no fake clock, before the faking call, or under a `Date`-only fake.
    `${IMPORTS} it("shows", async () => { await expect.element(dialog).toBeVisible(); await expect.poll(() => count).toBe(1); await vi.waitFor(() => check()); });`,
    `${IMPORTS} it("shows", async () => { await expect.element(dialog).toBeVisible(); useFakeTimeouts(); vi.advanceTimersByTime(500); });`,
    `${IMPORTS} it("pins", async () => { vi.useFakeTimers({ toFake: ["Date"] }); await expect.element(dialog).toBeVisible(); await vi.waitUntil(() => ready); });`,
    // A plain assertion runs once and moves no clock.
    `${IMPORTS} it("holds", () => { useFakeTimeouts(); expect(count).toBe(1); });`,
    // Another module's `expect` or `vi`.
    `import { expect, vi } from "./poll"; import { useFakeTimeouts } from "../../../test/animation-frames"; it("shows", async () => { useFakeTimeouts(); await expect.element(dialog).toBeVisible(); await vi.waitFor(check); });`,
  ].map((code) => ({ code, filename: FILE })),
  invalid: [
    {
      code: `${IMPORTS} it("clicks", async () => { useFakeTimeouts(); await userEvent.click(button); });`,
      errors: moves("userEvent.click"),
    },
    {
      // The data-table-filter motion test before the clock-neutral helpers.
      code: `${IMPORTS} it("pauses", async () => { useFakeTimeouts(); await userEvent.fill(input, "fjell"); });`,
      errors: moves("userEvent.fill"),
    },
    {
      // The carousel paging tests, faked in a `beforeEach`.
      code: `${IMPORTS} describe("paging", () => { beforeEach(() => { useFakeTimeouts(); }); it("pages", async () => { if (mouse) { await userEvent.click(next); } }); });`,
      errors: moves("userEvent.click"),
    },
    {
      code: `${IMPORTS} beforeEach(useFakeFrames); it("hovers", async () => { await userEvent.hover(dot); });`,
      errors: moves("userEvent.hover"),
    },
    {
      code: `${IMPORTS} describe("paging", () => { beforeAll(() => { vi.useFakeTimers(); }); afterAll(() => { vi.useRealTimers(); }); it("pages", async () => { await userEvent.click(next); }); });`,
      errors: moves("userEvent.click"),
    },
    {
      // A local function the hook names.
      code: `${IMPORTS} const freeze = () => useFakeTimeouts(); beforeEach(freeze); it("hovers", async () => { await userEvent.hover(dot); });`,
      errors: moves("userEvent.hover"),
    },
    {
      // An inline callback that calls a local function that fakes.
      code: `${IMPORTS} function installClock() { useFakeFrames(); } describe("paging", () => { beforeEach(() => installClock()); it("pages", async () => { await userEvent.click(next); }); });`,
      errors: moves("userEvent.click"),
    },
    {
      // An action in a hook callback after the callback calls a local function that fakes.
      code: `${IMPORTS} function installClock() { useFakeFrames(); } beforeEach(async () => { installClock(); await userEvent.click(button); });`,
      errors: moves("userEvent.click"),
    },
    {
      // The rule cannot read the options a hook passes `vi.useFakeTimers`, so they may fake more than `Date`.
      code: `${IMPORTS} beforeEach(vi.useFakeTimers); it("clicks", async () => { await userEvent.click(button); });`,
      errors: moves("userEvent.click"),
    },
    {
      // An action in a hook callback after that callback fakes the clock.
      code: `${IMPORTS} beforeEach(async () => { useFakeTimeouts(); await userEvent.click(reset); });`,
      errors: moves("userEvent.click"),
    },
    {
      // A spread after `toFake` may replace it.
      code: `${IMPORTS} it("pins", async () => { vi.useFakeTimers({ toFake: ["Date"], ...overrides }); await userEvent.click(button); });`,
      errors: moves("userEvent.click"),
    },
    {
      // The rule does not track `vi.useRealTimers()`, so an action after a restore is still reported.
      code: `${IMPORTS} it("clicks", async () => { useFakeTimeouts(); vi.useRealTimers(); await userEvent.click(button); });`,
      errors: moves("userEvent.click"),
    },
    {
      code: `${IMPORTS} it("clicks", async () => { useFakeTimeouts(); (restore ? vi.useRealTimers : () => {})(); await userEvent.click(button); });`,
      errors: moves("userEvent.click"),
    },
    {
      code: `${IMPORTS} it("moves", async () => { useFakeFrames(); await userEvent.pointer({ coords: { x: 4, y: 4 } }); await userEvent.keyboard("a"); });`,
      errors: moves("userEvent.pointer"),
    },
    {
      code: `${IMPORTS} it("types", async () => { vi.useFakeTimers(); await userEvent.type(field, "a"); });`,
      errors: moves("userEvent.type"),
    },
    {
      code: `${IMPORTS} it("drags", async () => { vi.useFakeTimers({ toFake: ["Date", "setTimeout"] }); await userEvent.dragAndDrop(from, to); });`,
      errors: moves("userEvent.dragAndDrop"),
    },
    {
      // An empty list fakes every API.
      code: `${IMPORTS} it("clicks", async () => { vi.useFakeTimers({ toFake: [] }); await userEvent.click(button); });`,
      errors: moves("userEvent.click"),
    },
    {
      // Options the rule cannot read may fake timeouts.
      code: `${IMPORTS} function fake(options) { vi.useFakeTimers(options); return userEvent.click(button); }`,
      errors: moves("userEvent.click"),
    },
    {
      code: `${IMPORTS} it("clears", async () => { vi.useFakeTimers({ toNotFake: ["Date"] }); await userEvent.clear(field); });`,
      errors: moves("userEvent.clear"),
    },
    {
      code: `import * as vitest from "vitest"; import { userEvent } from "@vitest/browser/context"; it("selects", async () => { vitest.vi.useFakeTimers(); await userEvent.selectOptions(select, "a"); });`,
      errors: moves("userEvent.selectOptions"),
    },
    {
      code: `${IMPORTS} it("clicks", async () => { useFakeTimeouts(); const user = userEvent.setup(); await user.dblClick(button); });`,
      errors: moves("userEvent.dblClick"),
    },
    {
      code: `${IMPORTS} it("clicks", async () => { useFakeTimeouts(); await page.getByRole("button", { name: "Next" }).click(); });`,
      errors: moves("locator.click"),
    },
    {
      code: `${IMPORTS} it("hovers", async () => { useFakeTimeouts(); const items = page.getByRole("list").getByRole("listitem"); await items.first().hover(); });`,
      errors: moves("locator.hover"),
    },
    {
      code: `${IMPORTS} it("fills", async () => { useFakeTimeouts(); await page.elementLocator(field).fill("a"); });`,
      errors: moves("locator.fill"),
    },
    {
      code: 'import { userEvent as user } from "vitest/browser"; import * as frames from "../../../test/animation-frames"; it("clicks", async () => { frames.useFakeTimeouts(); await user.click(button); });',
      errors: moves("userEvent.click"),
    },
    {
      // The tooltip's hover helper, called from a test that fakes timeouts.
      code: `${IMPORTS} async function hoverOver(name) { await userEvent.hover(roleNamed("button", name)); } it("opens", async () => {
        await hoverOver("Plain");
        useFakeTimeouts();
        await hoverOver("Delayed");
      });`,
      errors: [
        { messageId: "movesThrough", data: { helper: "hoverOver", name: "userEvent.hover" }, line: 4 },
      ],
    },
    {
      code: `${IMPORTS} const press = async (target) => { await userEvent.click(target); }; const open = async () => { await press(trigger); }; it("opens", async () => { useFakeTimeouts(); await open(); });`,
      errors: [{ messageId: "movesThrough", data: { helper: "open", name: "userEvent.click" } }],
    },
    {
      // Each faked call of a helper is reported.
      code: `${IMPORTS} async function press(target) { await userEvent.click(target); } it("presses", async () => { useFakeTimeouts(); await press(next); }); it("presses again", async () => { useFakeFrames(); await press(previous); });`,
      errors: [
        { messageId: "movesThrough", data: { helper: "press", name: "userEvent.click" } },
        { messageId: "movesThrough", data: { helper: "press", name: "userEvent.click" } },
      ],
    },
    {
      code: `${IMPORTS} it("holds", async () => { useFakeTimeouts(); await expect.element(page.getByRole("tooltip")).not.toBeInTheDocument(); });`,
      errors: polls("expect.element"),
    },
    {
      code: `${IMPORTS} it("holds", async () => { vi.useFakeTimers(); await expect.poll(() => count).toBe(1); });`,
      errors: polls("expect.poll"),
    },
    {
      code: `${IMPORTS} beforeEach(useFakeFrames); it("waits", async () => { await vi.waitFor(() => check()); });`,
      errors: polls("vi.waitFor"),
    },
    {
      // Vitest exports `vitest` as the same object as `vi`.
      code: 'import { it, vitest } from "vitest"; it("waits", async () => { vitest.useFakeTimers(); await vitest.waitFor(() => check()); });',
      errors: polls("vi.waitFor"),
    },
    {
      code: `${IMPORTS} it("waits", async () => { useFakeTimeouts(); await vi.waitUntil(() => ready); });`,
      errors: polls("vi.waitUntil"),
    },
    {
      code: 'import { expect as assert } from "vitest"; import * as frames from "../../../test/animation-frames"; it("shows", async () => { frames.useFakeTimeouts(); await assert.element(dialog).toBeVisible(); });',
      errors: polls("expect.element"),
    },
    {
      // A local helper that polls, called under a fake clock.
      code: `${IMPORTS} async function shows(name) { await expect.element(page.getByText(name)).toBeVisible(); } it("opens", async () => { useFakeTimeouts(); await shows("Saved"); });`,
      errors: [{ messageId: "pollsThrough", data: { helper: "shows", name: "expect.element" } }],
    },
  ].map((testCase) => ({ ...testCase, filename: FILE })),
});
