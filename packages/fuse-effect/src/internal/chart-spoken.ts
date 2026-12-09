// The words a chart's figure speaks beside its parts: the status region's announcement and the
// hidden name its surface reads. Every chart family writes them from here.
import type * as Html from "effect/ui/html/Html";

/**
 * The status region's text: the announcement, with a no-break space on every other one so a screen
 * reader hears a repeat, as React Fuse's `StatusRegion` writes it.
 *
 * @param status - The announcement and how many the chart has made.
 * @returns The text.
 */
export const statusText = (status: { readonly text: string; readonly count: number }): string =>
  status.text === "" ? "" : `${status.text}${status.count % 2 === 0 ? "\u00a0" : ""}`;

/**
 * The hidden name the surface reads after the heading that names the chart: the surface's words
 * with no label.
 *
 * @param h - The view helper.
 * @param id - The chart's id.
 * @param surfaceName - The dictionary's surface name.
 * @returns The hidden span.
 */
export const surfaceNameOf = <Msg>(h: Html.H<Msg>, id: string, surfaceName: (label: string) => string) =>
  h.span.attrs({ id: `${id}-surface-name`, hidden: "" }).children(surfaceName("").replace(/^,\s*/u, ""));
