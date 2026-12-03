"use client";

import { Timeline } from "@elmeragroup/fuse/timeline";

export function TimelineCustomIndicator() {
  return (
    <Timeline.Root indicatorSize="md">
      <Timeline.Item>
        <Timeline.Indicator>
          <Timeline.Mark>
            <svg viewBox="0 0 16 16" fill="currentColor">
              <path d="M9.5 1 3 9h4.5L6 15l7-8.5H8.5z" />
            </svg>
          </Timeline.Mark>
        </Timeline.Indicator>
        <Timeline.Content>
          <Timeline.Title>Power restored</Timeline.Title>
          <Timeline.Time date="2026-03-12T09:15+01:00">12 March 2026 at 09:15</Timeline.Time>
        </Timeline.Content>
      </Timeline.Item>
      <Timeline.Item>
        <Timeline.Indicator>
          <Timeline.Mark>
            <svg viewBox="0 0 16 16" fill="currentColor">
              <path d="M3 2h10v12H3zm2 2v2h6V4zm0 4v1h6V8zm0 3v1h4v-1z" />
            </svg>
          </Timeline.Mark>
        </Timeline.Indicator>
        <Timeline.Content>
          <Timeline.Title>Invoice issued</Timeline.Title>
          <Timeline.Time date="2026-04-01">1 April 2026</Timeline.Time>
        </Timeline.Content>
      </Timeline.Item>
      <Timeline.Item>
        <Timeline.Indicator>{null}</Timeline.Indicator>
        <Timeline.Content>
          <Timeline.Title>Reminder scheduled</Timeline.Title>
          <Timeline.Time date="2026-04-15">15 April 2026</Timeline.Time>
        </Timeline.Content>
      </Timeline.Item>
    </Timeline.Root>
  );
}
