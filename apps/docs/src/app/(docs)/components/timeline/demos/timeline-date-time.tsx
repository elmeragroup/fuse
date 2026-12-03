"use client";

import { Timeline } from "@elmeragroup/fuse/timeline";

export function TimelineDateTime() {
  return (
    <Timeline.Root>
      <Timeline.Item>
        <Timeline.Indicator />
        <Timeline.Content>
          <Timeline.Title>Outage reported</Timeline.Title>
          <Timeline.Time date="2026-03-12T06:40+01:00">12 March 2026 at 06:40</Timeline.Time>
          <Timeline.Description>Reported by the grid company for Storgata.</Timeline.Description>
        </Timeline.Content>
      </Timeline.Item>
      <Timeline.Item>
        <Timeline.Indicator />
        <Timeline.Content>
          <Timeline.Title>Power restored</Timeline.Title>
          <Timeline.Time date="2026-03-12T09:15+01:00">12 March 2026 at 09:15</Timeline.Time>
          <Timeline.Description>Every meter on the street is back online.</Timeline.Description>
        </Timeline.Content>
      </Timeline.Item>
    </Timeline.Root>
  );
}
