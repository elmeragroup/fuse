import type { ComponentProps, ReactNode } from "react";

import { expectTypeOf, test } from "vitest";

import type { BadgeProps } from "@elmeragroup/fuse/badge";
import type {
  TimelineBadgeProps,
  TimelineBadgesProps,
  TimelineContentProps,
  TimelineDescriptionProps,
  TimelineIndicatorProps,
  TimelineItemProps,
  TimelineMarkProps,
  TimelineOppositeProps,
  TimelineRootProps,
  TimelineTimeProps,
  TimelineTitleProps,
} from "@elmeragroup/fuse/timeline";
import * as TimelineModule from "@elmeragroup/fuse/timeline";
import { Timeline } from "@elmeragroup/fuse/timeline";

test("public API exports only the namespace and part prop types", () => {
  // Each part takes its element's props and adds only optional ones.
  expectTypeOf<TimelineRootProps>().toExtend<ComponentProps<"ol">>();
  expectTypeOf<ComponentProps<"ol">>().toExtend<TimelineRootProps>();
  expectTypeOf<TimelineRootProps["layout"]>().toEqualTypeOf<
    "vertical" | "alternate" | "horizontal" | undefined
  >();
  expectTypeOf<TimelineRootProps["spacing"]>().toEqualTypeOf<"default" | "compact" | undefined>();
  expectTypeOf<TimelineRootProps["indicatorSize"]>().toEqualTypeOf<"dot" | "md" | "lg" | undefined>();
  expectTypeOf<TimelineItemProps>().toExtend<ComponentProps<"li">>();
  expectTypeOf<ComponentProps<"li">>().toExtend<TimelineItemProps>();
  expectTypeOf<TimelineItemProps["status"]>().toEqualTypeOf<
    "complete" | "current" | "upcoming" | "error" | undefined
  >();
  expectTypeOf<TimelineItemProps["statusLabel"]>().toEqualTypeOf<string | undefined>();
  // The parts each take their element's props.
  expectTypeOf<TimelineOppositeProps>().toExtend<ComponentProps<"div">>();
  expectTypeOf<ComponentProps<"div">>().toExtend<TimelineOppositeProps>();
  expectTypeOf<TimelineIndicatorProps>().toExtend<ComponentProps<"div">>();
  expectTypeOf<ComponentProps<"div">>().toExtend<TimelineIndicatorProps>();
  expectTypeOf<TimelineMarkProps>().toExtend<ComponentProps<"span">>();
  expectTypeOf<ComponentProps<"span">>().toExtend<TimelineMarkProps>();
  expectTypeOf<TimelineContentProps>().toEqualTypeOf<ComponentProps<"div">>();
  expectTypeOf<TimelineIndicatorProps["children"]>().toEqualTypeOf<ReactNode>();
  expectTypeOf<TimelineTitleProps>().not.toHaveProperty("noMargin");
  expectTypeOf<TimelineTitleProps["level"]>().toEqualTypeOf<1 | 2 | 3 | 4 | 5 | 6 | undefined>();
  expectTypeOf<TimelineDescriptionProps>().toEqualTypeOf<ComponentProps<"div">>();
  expectTypeOf<TimelineBadgesProps>().toExtend<ComponentProps<"div">>();
  expectTypeOf<ComponentProps<"div">>().toExtend<TimelineBadgesProps>();
  // A Badge takes Badge's props, its size limited to the two that fit the Title's 22px line.
  expectTypeOf<TimelineBadgeProps["size"]>().toEqualTypeOf<"sm" | "default" | undefined>();
  expectTypeOf<TimelineBadgeProps["variant"]>().toEqualTypeOf<BadgeProps["variant"]>();
  expectTypeOf<TimelineBadgeProps>().toExtend<BadgeProps>();
  expectTypeOf<TimelineRootProps["ref"]>().toEqualTypeOf<ComponentProps<"ol">["ref"]>();
  expectTypeOf<TimelineTimeProps["date"]>().toEqualTypeOf<string | Date>();
  expectTypeOf<TimelineTimeProps>().not.toHaveProperty("dateTime");

  expectTypeOf(TimelineModule).not.toHaveProperty("timelineVariants");
  expectTypeOf(TimelineModule).not.toHaveProperty("ListItemWithTimeline");
  expectTypeOf(TimelineModule).not.toHaveProperty("ListItemWithTimelineTitle");
});

test("parts take native attributes and no polymorphic as prop", () => {
  const _root = (
    <Timeline.Root className="max-w-md" layout="alternate" spacing="compact" indicatorSize="lg">
      <Timeline.Item status="current" statusLabel="">
        <Timeline.Opposite className="tabular-nums">3 March</Timeline.Opposite>
        <Timeline.Indicator>{null}</Timeline.Indicator>
        <Timeline.Content id="placed">
          <Timeline.Badges className="gap-2">
            <Timeline.Badge variant="info" size="sm">
              Start product
            </Timeline.Badge>
            <Timeline.Badge variant="soft-info">Spot</Timeline.Badge>
          </Timeline.Badges>
          <Timeline.Title>Order placed</Timeline.Title>
          <Timeline.Time date="2024-03-03T10:00:00.000Z">3 March 2024</Timeline.Time>
          <Timeline.Time date={new Date("2024-03-03T10:00:00.000Z")}>3 March 2024</Timeline.Time>
          <Timeline.Title level={2}>Outline</Timeline.Title>
          <Timeline.Description>Confirmed at checkout.</Timeline.Description>
        </Timeline.Content>
      </Timeline.Item>
      <Timeline.Item>
        <Timeline.Indicator>
          <Timeline.Mark aria-label="ignored">
            <svg />
          </Timeline.Mark>
        </Timeline.Indicator>
      </Timeline.Item>
    </Timeline.Root>
  );

  // @ts-expect-error noMargin is forced and omitted from the public type
  const _noMargin = <Timeline.Title noMargin={false}>Order placed</Timeline.Title>;
  // @ts-expect-error date is required
  const _missingDate = <Timeline.Time>3 March 2024</Timeline.Time>;
  const _dateTime = (
    <Timeline.Time
      date="2024-01-01T00:00:00.000Z"
      // @ts-expect-error dateTime is component-owned
      dateTime="nope">
      1 January
    </Timeline.Time>
  );
  // @ts-expect-error alternate is a layout, never a separate axis beside it
  const _noOrientation = <Timeline.Root orientation="horizontal" />;
  // @ts-expect-error the indicator size belongs to the Root, so every Item shares one lane
  const _noItemSize = <Timeline.Item indicatorSize="md" />;
  // @ts-expect-error the indicator is a part, Timeline.Indicator, not an Item prop
  const _noIndicatorProp = <Timeline.Item indicator={null} />;
  // @ts-expect-error the opposite content is a part, Timeline.Opposite, not an Item prop
  const _noOppositeProp = <Timeline.Item opposite="3 March" />;
  // @ts-expect-error no part takes render; they are markup parts
  const _noRender = <Timeline.Indicator render={<div />} />;
  // @ts-expect-error a status label belongs to a status
  const _labelWithoutStatus = <Timeline.Item statusLabel="Delivered" />;
  // @ts-expect-error status takes only the four named statuses
  const _noTone = <Timeline.Item status="warning" />;
  // @ts-expect-error Badge's lg size, 30px tall, overflows the 22px line the mark centers on
  const _noLargeBadge = <Timeline.Badge size="lg">Spot</Timeline.Badge>;
  // @ts-expect-error polymorphism is never an as prop
  const _noAs = <Timeline.Root as="ul" />;
});
