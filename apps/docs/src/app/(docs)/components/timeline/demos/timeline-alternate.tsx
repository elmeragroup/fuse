"use client";

import { Timeline } from "@elmeragroup/fuse/timeline";

export function TimelineAlternate() {
  return (
    <Timeline.Root layout="alternate">
      <Timeline.Item>
        <Timeline.Opposite>
          <Timeline.Time date="2026-03-03">3 March 2026</Timeline.Time>
        </Timeline.Opposite>
        <Timeline.Indicator />
        <Timeline.Content>
          <Timeline.Title>Order placed</Timeline.Title>
          <Timeline.Description>Confirmed at checkout for meter 735999123.</Timeline.Description>
        </Timeline.Content>
      </Timeline.Item>
      <Timeline.Item>
        <Timeline.Opposite>
          <Timeline.Time date="2026-03-12">12 March 2026</Timeline.Time>
        </Timeline.Opposite>
        <Timeline.Indicator />
        <Timeline.Content>
          <Timeline.Title>Meter reading received</Timeline.Title>
          <Timeline.Description>Submitted by the customer in My pages.</Timeline.Description>
        </Timeline.Content>
      </Timeline.Item>
      <Timeline.Item>
        <Timeline.Opposite>
          <Timeline.Time date="2026-04-01">1 April 2026</Timeline.Time>
        </Timeline.Opposite>
        <Timeline.Indicator />
        <Timeline.Content>
          <Timeline.Title>Invoice issued</Timeline.Title>
          <Timeline.Description>NOK 2 310,00 ready for payment.</Timeline.Description>
        </Timeline.Content>
      </Timeline.Item>
      <Timeline.Item>
        <Timeline.Opposite>
          <Timeline.Time date="2026-04-15">15 April 2026</Timeline.Time>
        </Timeline.Opposite>
        <Timeline.Indicator />
        <Timeline.Content>
          <Timeline.Title>Payment received</Timeline.Title>
          <Timeline.Description>Paid by direct debit.</Timeline.Description>
        </Timeline.Content>
      </Timeline.Item>
    </Timeline.Root>
  );
}
