// The gauge's headless core: React Fuse's GaugeChart.Root as an Effect UI component. Its model holds
// whether the entrance started, which writes `data-drawn`. Its cell carries the mount that runs the
// gauge, and its hole the center's fit guard. The wrapper in `gauge-chart.ts` draws the figure, the
// frame and the parts around them with Fuse's markup.
import * as Schema from "effect/Schema";
import * as Html from "effect/ui/html/Html";

import { FitCenter } from "./chart-center-fit";
import { DrawGauge, DrawGaugeArgs, GaugeCoreMessage } from "./gauge-chart-draw";

/** The core's model: whether the entrance started. */
const GaugeCoreModel = Schema.Struct({ drawn: Schema.Boolean });

export const GaugeCore = Html.component({
  name: "FuseGaugeChart",
  props: DrawGaugeArgs,
  model: GaugeCoreModel,
  message: GaugeCoreMessage,
  // A restored model would bring back `drawn`, so the gauge would show at rest before its sweep.
  restore: false,
}).make({
  init: () => ({ drawn: false }),
  // `Drew` is the one message: the entrance started.
  update: ($) => ($.model.drawn ? $.model : $.set({ drawn: true })),
  parts: (p, model) => ({
    /** Whether the entrance started, which shows the marks. */
    drawn: model.drawn,
    /**
     * The aspect-locked cell, one for the gauge's life, which the entrance and the measurement
     * observe, so a reading that arrives after the chart was empty finds them on it.
     */
    cell: p.part("div", (b) => b.attr("data-slot", "chart-polar-cell").onMount(DrawGauge(p.props))),
    /** The center's hole, whose fit guard drops lines that overflow it. */
    hole: p.part("div", (b) => b.attr("data-part", "hole").onMount(FitCenter())),
  }),
});
