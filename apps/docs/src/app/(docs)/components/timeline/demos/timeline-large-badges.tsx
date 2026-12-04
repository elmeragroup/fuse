"use client";

import { Timeline } from "@elmeragroup/fuse/timeline";

export function TimelineLargeBadges() {
  return (
    <Timeline.Root className="max-w-md">
      <Timeline.Item>
        <Timeline.Indicator />
        <Timeline.Content>
          <Timeline.Badges>
            <Timeline.Badge variant="info" size="lg">
              Start product
            </Timeline.Badge>
            <Timeline.Badge variant="soft-info" size="lg">
              Spot
            </Timeline.Badge>
          </Timeline.Badges>
          <Timeline.Title>Fixed price</Timeline.Title>
          <Timeline.Time date="2026-12-09">Effective 9 December 2026</Timeline.Time>
        </Timeline.Content>
      </Timeline.Item>
      <Timeline.Item>
        <Timeline.Indicator />
        <Timeline.Content>
          <Timeline.Badges>
            <Timeline.Badge variant="info" size="lg">
              Product change
            </Timeline.Badge>
            <Timeline.Badge variant="soft-info" size="lg">
              Bulk
            </Timeline.Badge>
          </Timeline.Badges>
          <Timeline.Title>Fixed price</Timeline.Title>
          <Timeline.Time date="2027-07-01">Effective 1 July 2027</Timeline.Time>
        </Timeline.Content>
      </Timeline.Item>
    </Timeline.Root>
  );
}
