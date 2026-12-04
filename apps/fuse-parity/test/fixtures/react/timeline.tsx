import type { ReactElement } from "react";

import { Check } from "@elmeragroup/fuse/icons";
import { LocaleProvider } from "@elmeragroup/fuse/theme";
import type { ThemeInput } from "@elmeragroup/fuse/theme";
import { Timeline } from "@elmeragroup/fuse/timeline";

import { fkasPrivate } from "../../../../../packages/fuse/test/theme-fixtures";
import { TIMELINE_BADGES, TIMELINE_EVENTS } from "../effect/timeline";
import type { TimelineFixtureOptions } from "../effect/timeline";
import { renderIn } from "../render-in";

// React Fuse drawing the timeline of `../effect/timeline.ts`. Its status text needs a
// LocaleProvider, so the list draws inside one, in the Effect fixture's default locale.

function TimelineOracle({ layout, indicatorSize, badges }: TimelineFixtureOptions): ReactElement {
  return (
    <LocaleProvider locale="en-US">
      <div className="w-[40rem]" style={{ height: "32rem" }}>
        <Timeline.Root layout={layout} indicatorSize={indicatorSize}>
          {TIMELINE_EVENTS.map((event) => (
            <Timeline.Item key={event.id} status={event.status}>
              <Timeline.Opposite>
                <Timeline.Time date={event.date}>{event.date}</Timeline.Time>
              </Timeline.Opposite>
              {event.mark === "default" ? (
                <Timeline.Indicator />
              ) : event.mark === "custom" ? (
                <Timeline.Indicator>
                  <Timeline.Mark>
                    <Check />
                  </Timeline.Mark>
                </Timeline.Indicator>
              ) : (
                <Timeline.Indicator>{null}</Timeline.Indicator>
              )}
              <Timeline.Content>
                {badges ? (
                  <Timeline.Badges>
                    {TIMELINE_BADGES.map((badge) => (
                      <Timeline.Badge key={badge.label} variant={badge.variant} size={badge.size}>
                        {badge.label}
                      </Timeline.Badge>
                    ))}
                  </Timeline.Badges>
                ) : null}
                <Timeline.Title>{event.title}</Timeline.Title>
                <Timeline.Description>{`The order was ${event.title.toLowerCase()}.`}</Timeline.Description>
              </Timeline.Content>
            </Timeline.Item>
          ))}
        </Timeline.Root>
      </div>
    </LocaleProvider>
  );
}

/**
 * Renders React Fuse's Timeline, as `mountTimeline` draws the adapter's.
 *
 * @param options - The Effect fixture's props.
 * @param theme - The scope's theme.
 * @returns The container and `unmount`.
 */
export const renderTimelineOracle = (options: TimelineFixtureOptions, theme: ThemeInput = fkasPrivate) =>
  renderIn(<TimelineOracle {...options} />, theme);
