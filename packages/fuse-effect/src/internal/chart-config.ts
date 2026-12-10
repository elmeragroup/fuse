// The chart config's types, which every chart family's wrapper reads: a series' or a category's
// icon as an icon function, and the config over it.
import type * as Html from "effect/ui/html/Html";

import type { ChartConfig as CoreChartConfig } from "@elmeragroup/fuse-core/components/chart/chart-types";

import type { SvgBuilder } from "./bespoke-svg";
import type { IconOptions } from "./phosphor-icon";

/**
 * A series' icon: an icon function of the view helper, such as `Lightning` from `./icons`, so a
 * config can live at module scope.
 */
export type ChartIcon = <Msg, R = never>(h: Html.H<Msg>, options?: IconOptions<Msg, R>) => SvgBuilder<Msg, R>;

/** Each series' label, color, icon and look, by config key. */
export type ChartConfig = CoreChartConfig<ChartIcon>;
