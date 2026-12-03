"use client";

import { Timeline } from "@elmeragroup/fuse/timeline";

export function TimelineStatus() {
  return (
    <Timeline.Root>
      <Timeline.Item status="complete">
        <Timeline.Indicator />
        <Timeline.Content>
          <Timeline.Title>Order placed</Timeline.Title>
          <Timeline.Time date="2026-03-03">3 March 2026</Timeline.Time>
        </Timeline.Content>
      </Timeline.Item>
      <Timeline.Item status="error">
        <Timeline.Indicator />
        <Timeline.Content>
          <Timeline.Title>Meter reading failed</Timeline.Title>
          <Timeline.Description>The meter did not answer the remote read.</Timeline.Description>
        </Timeline.Content>
      </Timeline.Item>
      <Timeline.Item status="current">
        <Timeline.Indicator />
        <Timeline.Content>
          <Timeline.Title>Reading requested again</Timeline.Title>
          <Timeline.Description>The grid company retries within a day.</Timeline.Description>
        </Timeline.Content>
      </Timeline.Item>
      <Timeline.Item status="upcoming">
        <Timeline.Indicator />
        <Timeline.Content>
          <Timeline.Title>Invoice issued</Timeline.Title>
          <Timeline.Description>After the reading arrives.</Timeline.Description>
        </Timeline.Content>
      </Timeline.Item>
    </Timeline.Root>
  );
}
