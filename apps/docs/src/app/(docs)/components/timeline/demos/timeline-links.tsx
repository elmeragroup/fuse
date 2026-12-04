"use client";

import { Timeline } from "@elmeragroup/fuse/timeline";

export function TimelineLinks() {
  return (
    <Timeline.Root>
      <Timeline.Item>
        <Timeline.Indicator />
        <Timeline.Content>
          <Timeline.Title>Invoice issued</Timeline.Title>
          <Timeline.Time date="2026-04-01">1 April 2026</Timeline.Time>
          <Timeline.Description>
            NOK 2 310,00 ready for payment.{" "}
            <a href="#invoice-4821" className="underline">
              View invoice 4821
            </a>
          </Timeline.Description>
        </Timeline.Content>
      </Timeline.Item>
      <Timeline.Item>
        <Timeline.Indicator />
        <Timeline.Content>
          <Timeline.Title>Reminder sent</Timeline.Title>
          <Timeline.Time date="2026-04-15">15 April 2026</Timeline.Time>
          <Timeline.Description>
            Payment still open.{" "}
            <a href="#pay-4821" className="underline">
              Pay now
            </a>
          </Timeline.Description>
        </Timeline.Content>
      </Timeline.Item>
    </Timeline.Root>
  );
}
