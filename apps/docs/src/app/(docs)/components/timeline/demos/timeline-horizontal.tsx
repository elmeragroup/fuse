"use client";

import { ScrollArea } from "@elmeragroup/fuse/scroll-area";
import { Timeline } from "@elmeragroup/fuse/timeline";

export function TimelineHorizontal() {
  return (
    <ScrollArea.Root orientation="horizontal" className="max-w-md w-full">
      <div className="pb-4">
        <Timeline.Root layout="horizontal">
          <Timeline.Item>
            <Timeline.Indicator />
            <Timeline.Content>
              <Timeline.Title>Order placed</Timeline.Title>
              <Timeline.Time date="2026-03-03">3 March 2026</Timeline.Time>
            </Timeline.Content>
          </Timeline.Item>
          <Timeline.Item>
            <Timeline.Indicator />
            <Timeline.Content>
              <Timeline.Title>Meter installed</Timeline.Title>
              <Timeline.Time date="2026-03-10">10 March 2026</Timeline.Time>
            </Timeline.Content>
          </Timeline.Item>
          <Timeline.Item>
            <Timeline.Indicator />
            <Timeline.Content>
              <Timeline.Title>First reading</Timeline.Title>
              <Timeline.Time date="2026-03-12">12 March 2026</Timeline.Time>
            </Timeline.Content>
          </Timeline.Item>
          <Timeline.Item>
            <Timeline.Indicator />
            <Timeline.Content>
              <Timeline.Title>Invoice issued</Timeline.Title>
              <Timeline.Time date="2026-04-01">1 April 2026</Timeline.Time>
            </Timeline.Content>
          </Timeline.Item>
        </Timeline.Root>
      </div>
    </ScrollArea.Root>
  );
}
