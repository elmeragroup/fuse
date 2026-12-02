import type { Rule } from "@oxlint/plugins";

import { evaluate } from "../resolve.ts";
import { fakesDateOnly, isUseFakeTimers } from "../vitest-fake-timers.ts";

/**
 * Forbids `vi.useFakeTimers({ toFake: ["Date"] })`. It fakes `Date` alone, but it still turns on
 * Vitest's fake timers, and from Vitest 5.1 every poll advances them by its interval, 50 ms by
 * default: `expect.poll` and `expect.element` after each failed attempt, `vi.waitFor` and
 * `vi.waitUntil` before every attempt. In a browser test, `userEvent` and locator actions advance
 * them too. So a test that pins the clock and then polls can assert against a later time than it
 * pinned.
 *
 * `vi.setSystemTime(...)` without `vi.useFakeTimers` mocks `Date` with no fake timers, so
 * `vi.isFakeTimers()` stays false and nothing advances it. It pins native `Temporal.Now` as well.
 * `vi.useRealTimers()` restores both.
 *
 * The rule reports a call only when its effective `toFake` is known to be exactly `["Date"]`, as in
 * `{ toFake: ["Date"], now: 0 }` or `{ toFake: ["Date"], ...{ now: 0 } }`. Options it cannot read,
 * such as a parameter or a spread of an unknown object after `toFake`, stay allowed, and so does
 * `vi.useFakeTimers` passed by reference. It reports each call where it is written, a local
 * helper's included, and does not follow the helper's callers.
 */
export const noDateOnlyFakeTimers: Rule = {
  meta: {
    type: "problem",
    docs: {
      description:
        "Forbid `vi.useFakeTimers` that fakes `Date` alone, which polls and browser actions still advance; pin the clock with `vi.setSystemTime` alone.",
    },
    messages: {
      dateOnly:
        "Polls and browser actions advance a `Date`-only `vi.useFakeTimers`, which moves the pinned `Date`. Pin it with `vi.setSystemTime(...)` alone and restore it with `vi.useRealTimers()`, or stub `Date.now()` with `vi.spyOn` when the test must tell it apart from native `Temporal.Now`.",
    },
    schema: [],
  },
  create(context) {
    return {
      CallExpression(node) {
        if (evaluate(context, node.callee).some(isUseFakeTimers) && fakesDateOnly(context, node))
          context.report({ node, messageId: "dateOnly" });
      },
    };
  },
};
