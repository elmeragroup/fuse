"use client";

import { Timeline } from "@elmeragroup/fuse/timeline";

export function TimelineDemo() {
  return (
    <Timeline.Root>
      <Timeline.Item>
        <Timeline.Indicator />
        <Timeline.Content>
          <Timeline.Title>Order placed</Timeline.Title>
          <Timeline.Time date="2026-03-03">3 March 2026</Timeline.Time>
          <Timeline.Description>Confirmed at checkout for meter 735999123.</Timeline.Description>
        </Timeline.Content>
      </Timeline.Item>
      <Timeline.Item>
        <Timeline.Indicator />
        <Timeline.Content>
          <Timeline.Title>Meter reading received</Timeline.Title>
          <Timeline.Time date="2026-03-12">12 March 2026</Timeline.Time>
          <Timeline.Description>Submitted by the customer in My pages.</Timeline.Description>
        </Timeline.Content>
      </Timeline.Item>
      <Timeline.Item>
        <Timeline.Indicator />
        <Timeline.Content>
          <Timeline.Title>Invoice issued</Timeline.Title>
          <Timeline.Time date="2026-04-01">1 April 2026</Timeline.Time>
          <Timeline.Description>NOK 2 310,00 ready for payment.</Timeline.Description>
        </Timeline.Content>
      </Timeline.Item>
    </Timeline.Root>
  );
}
