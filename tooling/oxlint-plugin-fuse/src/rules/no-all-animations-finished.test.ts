import { ruleTester } from "../rule-tester.ts";
import { noAllAnimationsFinished } from "./no-all-animations-finished.ts";

/** The error a `Promise.all` over `finished` reports. */
const ALL_FINISHED = [{ messageId: "allFinished" }];

ruleTester.run("no-all-animations-finished", noAllAnimationsFinished, {
  valid: [
    // `Promise.allSettled` settles on a cancel as well as a finish.
    "await Promise.allSettled(element.getAnimations().map((animation) => animation.finished));",
    // `Promise.all` over promises that are not animations' `finished`.
    "await Promise.all([load(), save()]);",
    "await Promise.all(items.map((item) => item.ready));",
    // A computed `finished` is some other key.
    'await Promise.all(rows.map((row) => row["finished"]));',
    // A single animation's `finished` awaited on its own.
    "await animation.finished;",
  ],
  invalid: [
    {
      code: "await Promise.all(document.getAnimations().map((animation) => animation.finished));",
      errors: ALL_FINISHED,
    },
    {
      // The `finished` read sits inside a filter and a map.
      code: [
        "const running = element.getAnimations().filter((a) => a.effect !== null);",
        "await Promise.all(running.map(({ finished }) => finished).concat(other.map((a) => a.finished)));",
      ].join("\n"),
      errors: ALL_FINISHED,
    },
    {
      code: "await Promise.all([first.finished, second.finished]);",
      errors: ALL_FINISHED,
    },
  ],
});
