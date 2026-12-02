import { ruleTester } from "../rule-tester.ts";
import { noDateOnlyFakeTimers } from "./no-date-only-fake-timers.ts";

/** The import every case starts with. */
const IMPORTS = 'import { beforeEach, expect, it, vi } from "vitest";';

/** The error a `Date`-only `vi.useFakeTimers` reports. */
const DATE_ONLY = [{ messageId: "dateOnly" }];

ruleTester.run("no-date-only-fake-timers", noDateOnlyFakeTimers, {
  valid: [
    // `vi.setSystemTime` alone mocks `Date` without fake timers.
    `${IMPORTS} beforeEach(() => { vi.setSystemTime(new Date("2030-06-15T12:00:00")); });`,
    // Fakes that hold more than `Date`, or options the rule cannot read.
    `${IMPORTS} it("holds", () => { vi.useFakeTimers(); });`,
    `${IMPORTS} it("holds", () => { vi.useFakeTimers({ toFake: ["Date", "setTimeout"] }); });`,
    `${IMPORTS} it("holds", () => { vi.useFakeTimers({ toFake: [] }); });`,
    `${IMPORTS} it("holds", () => { vi.useFakeTimers({ toNotFake: ["Date"] }); });`,
    `${IMPORTS} it("holds", () => { vi.useFakeTimers({ toFake: ["Date"], ...overrides }); });`,
    `${IMPORTS} function fake(options) { vi.useFakeTimers(options); }`,
    `${IMPORTS} beforeEach(vi.useFakeTimers);`,
    // Another module's `vi`.
    `import { vi } from "./clock"; vi.useFakeTimers({ toFake: ["Date"] });`,
  ],
  invalid: [
    {
      code: `${IMPORTS} beforeEach(() => { vi.useFakeTimers({ toFake: ["Date"] }); vi.setSystemTime(new Date("2030-06-15T12:00:00")); });`,
      errors: DATE_ONLY,
    },
    {
      // Vitest exports `vitest` as the same object as `vi`.
      code: `import { vitest } from "vitest"; vitest.useFakeTimers({ toFake: ["Date"] });`,
      errors: DATE_ONLY,
    },
    {
      // A spread that leaves `toFake` alone keeps it `Date`-only.
      code: `${IMPORTS} it("pins", () => { vi.useFakeTimers({ toFake: ["Date"], ...{ now: 0 } }); });`,
      errors: DATE_ONLY,
    },
    {
      // A local helper is reported at its own `vi.useFakeTimers` line, not at the helper's call or
      // the poll. Its options come through a constant and carry `now` beside `toFake`.
      code: [
        IMPORTS,
        'const PIN = { toFake: ["Date"], now: 0 };',
        "function freezeWallClock(at) {",
        "  vi.useFakeTimers(PIN);",
        "  vi.setSystemTime(at);",
        "}",
        'it("polls", async () => {',
        "  freezeWallClock(0);",
        "  await expect.poll(() => Date.now()).toBe(0);",
        "});",
      ].join("\n"),
      errors: [{ messageId: "dateOnly", line: 4 }],
    },
  ],
});
