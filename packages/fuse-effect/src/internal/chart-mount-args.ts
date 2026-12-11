// What the chart's mounts share: an arg that republishes them on every render, and the plots.
import * as Schema from "effect/Schema";

import { PlotSchema } from "./chart-model";

/**
 * A mount arg that never equals its last value, so every render of the core republishes the mount
 * even when its other args are equal. `TrackFigure` and `Measure` read the DOM on each render, as
 * React Fuse's Root reads its parts and measures its plot in every commit.
 */
export const EveryRender = Schema.Finite.pipe(Schema.overrideToEquivalence(() => () => false));

/** The measurements, by owner. */
export const PlotsSchema = Schema.Record(Schema.String, PlotSchema);
