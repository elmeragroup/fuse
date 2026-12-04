"use client";

import { ScrollArea } from "@elmeragroup/fuse/scroll-area";
import { Timeline } from "@elmeragroup/fuse/timeline";

export function TimelineHorizontalOpposite() {
  return (
    <ScrollArea.Root orientation="horizontal" className="max-w-md w-full">
      <div className="pb-4">
        <Timeline.Root layout="horizontal">
          <Timeline.Item>
            <Timeline.Opposite>
              <Timeline.Time date="2026-01-15">Q1 2026</Timeline.Time>
            </Timeline.Opposite>
            <Timeline.Indicator />
            <Timeline.Content>
              <Timeline.Title>Smart meters</Timeline.Title>
              <Timeline.Description>Every customer on a remote-read meter.</Timeline.Description>
            </Timeline.Content>
          </Timeline.Item>
          <Timeline.Item>
            <Timeline.Opposite>
              <Timeline.Time date="2026-04-15">Q2 2026</Timeline.Time>
            </Timeline.Opposite>
            <Timeline.Indicator />
            <Timeline.Content>
              <Timeline.Title>Hourly prices</Timeline.Title>
              <Timeline.Description>Spot prices shown by the hour in My pages.</Timeline.Description>
            </Timeline.Content>
          </Timeline.Item>
          <Timeline.Item>
            <Timeline.Opposite>
              <Timeline.Time date="2026-07-15">Q3 2026</Timeline.Time>
            </Timeline.Opposite>
            <Timeline.Indicator />
            <Timeline.Content>
              <Timeline.Title>Solar export</Timeline.Title>
              <Timeline.Description>Surplus power credited on the invoice.</Timeline.Description>
            </Timeline.Content>
          </Timeline.Item>
          <Timeline.Item>
            <Timeline.Opposite>
              <Timeline.Time date="2026-10-15">Q4 2026</Timeline.Time>
            </Timeline.Opposite>
            <Timeline.Indicator />
            <Timeline.Content>
              <Timeline.Title>EV charging</Timeline.Title>
              <Timeline.Description>Charging scheduled for the cheapest hours.</Timeline.Description>
            </Timeline.Content>
          </Timeline.Item>
        </Timeline.Root>
      </div>
    </ScrollArea.Root>
  );
}
