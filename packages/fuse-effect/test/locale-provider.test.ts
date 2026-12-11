import * as DateTime from "effect/DateTime";
import * as Effect from "effect/Effect";
import * as Layer from "effect/Layer";
import * as Schema from "effect/Schema";
import * as TestClock from "effect/testing/TestClock";
import * as Html from "effect/ui/html/Html";
import * as TestHost from "effect/ui/testing/TestHost";
import { expect, it } from "vitest";

import { LocaleProvider } from "../src/locale-provider";

const Nuuk = Html.component({
  name: "Nuuk",
  model: Schema.Null,
  message: Schema.Never,
}).make({
  init: () => null,
  update: ($) => $.model,
  view: (h) =>
    LocaleProvider(h, {
      props: { locale: "en-US", timeZone: "America/Nuuk" },
      view: ({ timeZone, today }) =>
        h.p.children(`${timeZone} ${today === undefined ? "unread" : DateTime.formatIsoDateUtc(today)}`),
    }),
});

// Nuuk skips the last hour of March 28. Adding a day to March 27 at 23:30 would land
// beyond March 28, but its midnight still falls at 02:00 UTC.
it("moves LocaleProvider's today at midnight before a clock change skips the day's last hour", () =>
  Effect.gen(function* () {
    const clock = yield* TestClock.testClockWith(Effect.succeed);
    yield* clock.setTime(Date.parse("2026-03-28T01:30:00Z"));
    const root = yield* TestHost.mount(Nuuk, {});
    yield* TestHost.settle;
    expect(root.text()).toBe("America/Nuuk 2026-03-27");

    const midnight = Date.parse("2026-03-28T02:00:00Z");
    expect(clock.stateUnsafe().sleeps.map(([at]) => at)).toContain(midnight);
    yield* clock.setTime(midnight - 1);
    yield* TestHost.settle;
    expect(root.text()).toBe("America/Nuuk 2026-03-27");

    yield* clock.setTime(midnight);
    yield* TestHost.settle;
    expect(root.text()).toBe("America/Nuuk 2026-03-28");
  }).pipe(
    Effect.scoped,
    Effect.provide(TestHost.layer().pipe(Layer.provideMerge(TestClock.layer()))),
    Effect.runPromise
  ));
