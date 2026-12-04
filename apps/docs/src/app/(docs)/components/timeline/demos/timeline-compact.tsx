"use client";

import { Timeline } from "@elmeragroup/fuse/timeline";

export function TimelineCompact() {
  return (
    <Timeline.Root spacing="compact">
      <Timeline.Item>
        <Timeline.Indicator />
        <Timeline.Content>
          <Timeline.Title>Contract signed</Timeline.Title>
          <Timeline.Time date="2026-01-08">8 January 2026</Timeline.Time>
        </Timeline.Content>
      </Timeline.Item>
      <Timeline.Item>
        <Timeline.Indicator />
        <Timeline.Content>
          <Timeline.Title>Supply started</Timeline.Title>
          <Timeline.Time date="2026-02-01">1 February 2026</Timeline.Time>
        </Timeline.Content>
      </Timeline.Item>
      <Timeline.Item>
        <Timeline.Indicator />
        <Timeline.Content>
          <Timeline.Title>Price changed</Timeline.Title>
          <Timeline.Time date="2026-03-01">1 March 2026</Timeline.Time>
        </Timeline.Content>
      </Timeline.Item>
      <Timeline.Item>
        <Timeline.Indicator />
        <Timeline.Content>
          <Timeline.Title>Contract renewed</Timeline.Title>
          <Timeline.Time date="2027-01-08">8 January 2027</Timeline.Time>
        </Timeline.Content>
      </Timeline.Item>
    </Timeline.Root>
  );
}
