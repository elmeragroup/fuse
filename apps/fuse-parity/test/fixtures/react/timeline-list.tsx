import type { ReactElement } from "react";

import { Check } from "@elmeragroup/fuse/icons";
import { LocaleProvider } from "@elmeragroup/fuse/theme";
import type { ThemeInput } from "@elmeragroup/fuse/theme";
import { Timeline } from "@elmeragroup/fuse/timeline";

import { fkasPrivate } from "../../../../../packages/fuse/test/theme-fixtures";
import { TIMELINE_EVENTS } from "../effect/timeline-list";
import type { TimelineListFixtureOptions } from "../effect/timeline-list";
import { renderIn } from "../render-in";

// React Fuse drawing the timeline list of `../effect/timeline-list.ts`. Its status text needs a
// LocaleProvider, so the list draws inside one, in the Effect fixture's default locale.

function TimelineListOracle({ layout, indicatorSize }: TimelineListFixtureOptions): ReactElement {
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
 * Renders React Fuse's Timeline, as `mountTimelineList` draws the adapter's.
 *
 * @param options - The Effect fixture's props.
 * @param theme - The scope's theme.
 * @returns The container and `unmount`.
 */
export const renderTimelineListOracle = (
  options: TimelineListFixtureOptions,
  theme: ThemeInput = fkasPrivate
) => renderIn(<TimelineListOracle {...options} />, theme);
