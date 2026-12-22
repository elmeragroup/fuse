// A live line chart's pointer state across the clock's frames. Unit under test: followLiveFrame,
// which both renderers run on every frame. Oracle: the plot's surface, the only listener for the
// pointer leaving, is on the page only while the feed holds a reading.
import { expect, it } from "vitest";

import { createLiveClock } from "./layout/live-clock";
import type { LiveFeed } from "./layout/live-clock";
import { createLiveStore, followLiveFrame } from "./live-line-store";

const NOON = Date.UTC(2026, 9, 16, 12);

function feedOf(...values: readonly number[]): LiveFeed {
  const points = values.map((value, index) => ({ time: NOON + index * 1_000, value }));
  return { points, tip: values.at(-1) ?? null, duration: 30_000 };
}

it("forgets the pointer when the feed empties, so readings that return open no readout", () => {
  // A still clock redraws once per feed and asks its host for no frame.
  const clock = createLiveClock(
    { epoch: () => NOON + 5_000, now: () => 0, requestFrame: () => 0, cancelFrame: () => undefined },
    feedOf(1, 2, 3)
  );
  const store = createLiveStore();
  clock.subscribe(() => {
    followLiveFrame(clock.get(), store);
  });
  clock.setMode("still");
  store.point({ clientX: 100, box: { left: 0, width: 100 } });
  clock.feed(feedOf(1, 2, 3, 4));
  expect(store.active()).toEqual({ time: NOON + 3_000, source: "pointer" });
  clock.feed(feedOf());
  clock.feed(feedOf(5, 6));
  expect(store.active()).toBeNull();
});
