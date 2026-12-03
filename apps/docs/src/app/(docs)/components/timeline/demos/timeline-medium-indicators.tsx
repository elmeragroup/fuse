"use client";

import { Timeline } from "@elmeragroup/fuse/timeline";

export function TimelineMediumIndicators() {
  return (
    <Timeline.Root indicatorSize="md">
      <Timeline.Item status="complete">
        <Timeline.Indicator />
        <Timeline.Content>
          <Timeline.Title>Order placed</Timeline.Title>
          <Timeline.Time date="2026-03-03">3 March 2026</Timeline.Time>
        </Timeline.Content>
      </Timeline.Item>
      <Timeline.Item status="current">
        <Timeline.Indicator />
        <Timeline.Content>
          <Timeline.Title>Meter installation</Timeline.Title>
          <Timeline.Time date="2026-03-10">10 March 2026</Timeline.Time>
        </Timeline.Content>
      </Timeline.Item>
      <Timeline.Item status="upcoming">
        <Timeline.Indicator />
        <Timeline.Content>
          <Timeline.Title>First invoice</Timeline.Title>
          <Timeline.Time date="2026-04-01">1 April 2026</Timeline.Time>
        </Timeline.Content>
      </Timeline.Item>
    </Timeline.Root>
  );
}
