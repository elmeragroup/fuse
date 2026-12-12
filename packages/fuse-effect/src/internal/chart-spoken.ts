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

/**
 * The plot's focus and accessibility attributes and its keyboard instructions. Before measurement,
 * `inert` keeps a click from focusing even an option with `tabindex="-1"`. Readers that query
 * ARIA roles alone also need `aria-hidden`. The figure's summary stays outside the listbox.
 *
 * @param id - The chart's id.
 * @param ready - Whether the chart has a measured plot with data to explore.
 * @returns The listbox and instruction attributes and the entry option's description.
 */
export const plotInteraction = (id: string, ready: boolean) => ({
  surface: ready ? {} : ({ inert: "", "aria-hidden": "true" } as const),
  // Keep the server's text through hydration. A hidden paragraph can still name an option
  // through aria-describedby, so the reference waits for measurement too.
  instructions: {
    id: `${id}-instructions`,
    "data-slot": "chart-instructions",
    hidden: ready ? undefined : "",
  },
  describedBy: ready ? `${id}-description ${id}-instructions` : undefined,
});
