/**
 * Fuse's ClockChart for Effect UI: React Fuse's `ClockChart.Root` and its parts, drawn from the same
 * core modules.
 *
 * **Compatibility with React Fuse**
 *
 * - Kit shape: the kit has no chart module, so this is a headless component in the kit's style.
 *   `props` holds Root's data props, and the consumer's model holds the selected series: every
 *   change is a `RequestedSelectedKey` event with its `reason`, which the consumer stores and passes
 *   back as `selectedKey`.
 * - Runtime: the polar Root's mount runs each series layer as a mark of its own. The entrance opens
 *   a clockwise wedge while each slot rises from its base, new data moves every slot, and a switch
 *   between a 24- and a 25-hour day pairs the slots by their wall clock offsets so the dial turns.
 *   The Scrubber, the active dots and the tooltip turn on the Root's angle follower, which a pointer
 *   step glides and a key step lands at once. A stacked Column keeps each wedge's pixel floor
 *   through core's stack floors.
 * - Parts and their `data-slot`: `root` (`clock-chart`), `grid`, `angleAxis`, `radiusAxis`, `line`,
 *   `area`, `column`, `dots`, `marker`, `valueLabel`, `activeDot`, `glow`, `scrubber`, `now`,
 *   `center`, `activeValue`, `headlineValue`, `referenceLine`, `referenceArea`, `background`,
 *   `empty`, `headline`, `takeaway`, `legend`, `legendToggleGroup`, `table` and `tooltip`, with
 *   React Fuse's markup, `data-slot`s and `chart.css`, and `ClockChartSkeleton`.
 * - Server render: the view draws every mark at rest, so the first paint matches React Fuse's
 *   server HTML, and the stylesheet hides the series until the entrance writes `data-drawn`.
 * - Tab stop: the current option enters the tab order once the browser measures and draws the
 *   plot, as in React Fuse.
 * - Names: the figure is named by the required `label` or `labelledBy`; the plot is one listbox with
 *   one option per slot, named as React Fuse names them, an emphasized Column slot's with the
 *   emphasis word. ArrowLeft and ArrowRight step one slot round the dial, PageUp and PageDown jump
 *   one label unit, and ArrowUp and ArrowDown focus a series.
 *
 * **Decided differences from React Fuse**
 *
 * - The consumer owns selection: there is no `defaultSelectedKey`.
 * - A series' `icon` is an icon function, such as `Lightning`, where React Fuse takes an element.
 * - `intro` and `fade` are props, where React Fuse reads `data-intro` and `data-fade` off the figure.
 * - The config's checks run when the chart renders: a series `interval` that does not nest throws
 *   `interval-not-nested`, where React Fuse also fails its type.
 * - Each closed part takes its layer's element in `element`, such as `h.svg.class("…")`, and `glow`
 *   and `center` take their content after their element, where React Fuse takes `className`,
 *   `style` and children.
 * - `valueLabel` is a part of its own that names its Marker's `dataKey` and `at`, where React Fuse's
 *   ValueLabel sits inside the Marker it reads them from.
 * - `activeValue` draws the plot's value, which readers skip, and `headlineValue` the Headline's
 *   exposed text, where React Fuse's ActiveValue reads which it is from the Headline around it.
 * - Each series layer names its series, a Marker its slots, a Line or an Area its curve and a
 *   Column its emphasis in private `data-chart-*` attributes, which the runtime reads.
 * - The tooltip's positioner is a popover inside the figure, which the polar Root's runtime puts on
 *   its lane's corner with the kit's `Positioning.place`, where React Fuse hands the corner to Base
 *   UI as a virtual anchor.
 * - Escape closes the topmost open layer, so a tooltip in a dialog closes before the dialog does,
 *   and two open tooltips close one by one. In React Fuse, one Escape closes them all while focus is
 *   outside the plot.
 * - A thrown `ChartCompositionError` fails the chart's core, which Effect UI logs, and the chart
 *   shows the fallback its caller gives, where React Fuse's reaches the nearest error boundary.
 *
 * @module
 */
import type * as Html from "effect/ui/html/Html";

import type { ChartClockCycle, ChartRowOf } from "@elmeragroup/fuse-core/components/chart/chart-types";

import type { ChartConfig } from "./chart-config";
import { clockAxisParts } from "./clock-chart-axes";
import { clockMarkParts } from "./clock-chart-marks";
import { clockModelOf } from "./clock-chart-model";
import { clockReadoutParts } from "./clock-chart-readout";
import { clockRender } from "./clock-chart-render";
import type { ClockChartOptions, ClockChartParts } from "./clock-chart-types";
import { DEFAULT_LOCALE, makeLocaleReader } from "./locale-reader";
import { PolarCore } from "./polar-core";
import { seriesParts } from "./polar-series-parts";
import { attributed } from "./styled";

const LocaleReader = makeLocaleReader("ClockChart");

/**
 * A clock chart: one cycle of a time series round a calendar dial, a day, a week or a year from 12
 * o'clock, every slot an equal angle. The entrance runs over 1.25 s: a clockwise wedge opens over
 * 750 ms and each slot rises from its base over 500 ms as the wedge reaches it.
 *
 * @param h - The view helper.
 * @param options - The data props, the name, the events and the view that draws the parts.
 * @returns The chart's locale reader around its core.
 */
export const ClockChart = <
  Msg,
  Row extends ChartRowOf<Row>,
  const C extends ChartConfig,
  const Cy extends ChartClockCycle,
  RV = never,
>(
  h: Html.H<Msg>,
  options: ClockChartOptions<Msg, Row, C, Cy, RV>
) => {
  const { key, props, onEmit, view, label, labelledBy, fallback } = options;
  return LocaleReader<Msg, RV, never>(h, {
    key,
    fallback,
    view: (reader) => {
      const locale = props.locale ?? reader.locale ?? DEFAULT_LOCALE;
      const polar = clockModelOf(props, locale, reader.timeZone, label);
      return PolarCore<Msg, RV, never>(h, {
        props: {
          polar,
          selectedKey: props.selectedKey ?? null,
          defaultActive: props.defaultActiveX ?? null,
          intro: props.intro !== "none",
          description: props.description,
          label,
          labelledBy,
        },
        onEmit,
        fallback,
        view: (core) => {
          const shared = seriesParts(h, core, polar, props.config, labelledBy);
          const render = clockRender(h, core, polar, props.config, locale);
          const parts: ClockChartParts<Msg> = {
            ...shared,
            root: (element, ...body) =>
              shared.root(attributed(element, { "data-fade": props.fade }), ...body),
            ...clockAxisParts(render),
            ...clockMarkParts(render),
            ...clockReadoutParts(render),
          };
          return view(parts);
        },
      });
    },
  });
};
