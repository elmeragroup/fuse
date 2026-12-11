/**
 * Fuse charts. Preview: names and props can change until Fuse's first stable release.
 *
 * Every later chart change follows the growth rule. A new capability becomes a new part, a variant
 * or datum-selector value, a `config` field, a Root prop that describes the data's shape or a Panel
 * prop that mirrors one, Root state or a data attribute. It never becomes a boolean or mode prop on
 * a part below Root.
 *
 * The errors the parts' JSDoc names, such as `unknown-key`, throw as the parts render, and
 * `ScatterChart` and `LiveLineChart` throw their own as their parts render.
 *
 * Import `@elmeragroup/fuse/chart.css` once, beside Fuse's own stylesheet.
 *
 * @packageDocumentation
 */
// This is the source entry facade for `@elmeragroup/fuse/chart`. It holds explicit named re-exports
// and no `export *`, local declaration or directive. The exports and barrel generators discover
// this file. It stays out of the root barrel while it carries the preview label.
export { Chart, AreaChart, BarChart, LineChart } from "./components/chart/chart-namespace";
export { PieChart } from "./components/chart/pie-chart-namespace";
export { RadialChart } from "./components/chart/radial-chart-namespace";
export { RadarChart } from "./components/chart/radar-chart-namespace";
export { ClockChart } from "./components/chart/clock-chart-namespace";
export { ScatterChart } from "./components/chart/scatter-chart-namespace";
export { GaugeChart } from "./components/chart/gauge-chart-namespace";
export { LiveLineChart } from "./components/chart/live-line-chart-namespace";
export { Sparkline } from "./components/chart/sparkline";
export { SparklineHover } from "./components/chart/sparkline-hover";
export { useChartPoint } from "./components/chart/use-chart-point";
export { formatChartValue, formatChartSlot } from "@elmeragroup/fuse-core/components/chart/chart-format";
export type { SupportedLocale } from "./intl/locale-context";
export type {
  ChartAccessibleName,
  ChartBackgroundPattern,
  ChartBarVariant,
  ChartCategoricalRole,
  ChartCategoryConfigCheck,
  ChartCategoryKey,
  ChartChangeEventDetails,
  ChartColor,
  ChartConfig,
  ChartCurve,
  ChartDatum,
  ChartDivergingRole,
  ChartDomProps,
  ChartFallback,
  ChartFigureProps,
  ChartFractionDigits,
  ChartGaugeRole,
  ChartInstant,
  ChartIntro,
  ChartKeyOf,
  ChartLayerProps,
  ChartLinearScaleProps,
  ChartPeriod,
  ChartPoint,
  ChartPolarColor,
  ChartPolarFieldCheck,
  ChartPolarRole,
  ChartQuality,
  ChartQualityKey,
  ChartRadarCap,
  ChartRadarFieldCheck,
  ChartClockCycle,
  ChartClockFieldCheck,
  ChartClockInterval,
  ChartRole,
  ChartRow,
  ChartRowOf,
  ChartScalar,
  ChartScale,
  ChartScatterFieldCheck,
  ChartSelectionChangeReason,
  ChartSelectionProps,
  ChartSentimentRole,
  ChartSequentialRole,
  ChartSeriesConfig,
  ChartSeriesConfigCheck,
  ChartSeriesKey,
  ChartSlotScaleProps,
  ChartStyle,
  ChartStyleVars,
  ChartThresholdColor,
  ChartThresholdSide,
  ChartTimeAxisProps,
  ChartTimeFields,
  ChartTone,
  ChartX,
  ChartXAxisKind,
  ChartXKey,
  ChartXRange,
  ChartXScaleProps,
  ChartXValue,
  FormattedText,
  Interval,
  TimePreset,
  ValueFormat,
  XFormat,
} from "./components/chart/chart-types";
export type { ChartRootProps } from "./components/chart/chart-root";
export type { PieChartRootProps } from "./components/chart/pie-chart-root";
export type { RadialChartRootProps } from "./components/chart/radial-chart-root";
export type { RadarChartRootProps } from "./components/chart/radar-chart-root";
export type { ScatterChartRootProps } from "./components/chart/scatter-chart-root";
export type { ChartActiveValueLineProps, ChartActiveValueProps } from "./components/chart/chart-active-value";
export type { ChartAreaProps } from "./components/chart/chart-area";
export type { ChartXAxisProps, ChartYAxisProps } from "./components/chart/chart-axis";
export type { ChartBackgroundProps } from "./components/chart/chart-background";
export type { ChartBarGroupProps, ChartBarProps } from "./components/chart/chart-bar";
export type { ChartCrosshairProps } from "./components/chart/chart-crosshair";
export type { ChartSlotLabelProps } from "./components/chart/chart-slot-label";
export type {
  ChartActiveDotProps,
  ChartDotsProps,
  ChartMarkerProps,
  ChartValueLabelProps,
} from "./components/chart/chart-dots";
export type { ChartGlowProps, ChartRevealProps } from "./components/chart/chart-effects";
export type { ChartEmptyProps } from "./components/chart/chart-empty";
export type { ChartGridProps } from "./components/chart/chart-grid";
export type { ChartHeadlineProps, ChartTakeawayProps } from "./components/chart/chart-headline";
export type {
  ChartLegendItemProps,
  ChartLegendProps,
  ChartLegendShareProps,
  ChartLegendToggleGroupProps,
  ChartLegendToggleProps,
  ChartLegendValueProps,
} from "./components/chart/chart-legend";
export type { ChartLineProps } from "./components/chart/chart-line";
export type { ChartPanelProps } from "./components/chart/chart-panel";
export type { ChartReferenceAreaProps, ChartReferenceLineProps } from "./components/chart/chart-reference";
export type {
  ChartSeriesIconProps,
  ChartSeriesLabelProps,
  ChartSwatchProps,
} from "./components/chart/chart-series";
export type { ChartSkeletonProps } from "./components/chart/chart-skeleton";
export type { ChartTableColumnProps, ChartTableProps } from "./components/chart/chart-table";
export type {
  ChartTooltipItemsProps,
  ChartTooltipLabelProps,
  ChartTooltipProps,
  ChartTooltipShareProps,
  ChartTooltipValueProps,
} from "./components/chart/chart-tooltip";
export type { ChartTooltipTotalProps } from "./components/chart/chart-tooltip-total";
export type {
  PieChartCenterLabelProps,
  PieChartCenterNameProps,
  PieChartCenterProps,
} from "./components/chart/pie-chart-center";
export type {
  PieChartCenterMaxProps,
  PieChartCenterShareProps,
  PieChartCenterValueProps,
} from "./components/chart/pie-chart-center-value";
export type { PieChartGlowProps } from "./components/chart/pie-chart-glow";
export type { PieChartTrackProps } from "./components/chart/pie-chart-track";
export type { PieChartLabelsProps } from "./components/chart/pie-chart-labels";
export type { PieChartPieProps } from "./components/chart/pie-chart-pie";
export type { PieChartSkeletonProps } from "./components/chart/pie-chart-skeleton";
export type { ChartPolarTooltipProps } from "./components/chart/polar-chart-tooltip";
export type { RadialChartBarProps } from "./components/chart/radial-chart-bar";
export type { RadialChartSkeletonProps } from "./components/chart/radial-chart-skeleton";
export type { RadarChartGridProps } from "./components/chart/radar-chart-grid";
export type { RadarChartAngleAxisProps } from "./components/chart/radar-chart-angle-axis";
export type { RadarChartRadiusAxisProps } from "./components/chart/radar-chart-radius-axis";
export type {
  RadarChartAreaProps,
  RadarChartDotsProps,
  RadarChartLineProps,
} from "./components/chart/radar-chart-marks";
export type { RadarChartActiveDotProps } from "./components/chart/radar-chart-active-dot";
export type { RadarChartGlowProps } from "./components/chart/radar-chart-glow";
export type { RadarChartSkeletonProps } from "./components/chart/radar-chart-skeleton";
export type { ClockChartRootProps } from "./components/chart/clock-chart-root";
export type { ClockChartActiveDotProps } from "./components/chart/clock-chart-active-dot";
export type { ClockChartColumnProps } from "./components/chart/clock-chart-column";
export type { ClockChartDotsProps, ClockChartMarkerProps } from "./components/chart/clock-chart-dots";
export type { ClockChartGlowProps } from "./components/chart/clock-chart-glow";
export type { ClockChartAreaProps, ClockChartLineProps } from "./components/chart/clock-chart-marks";
export type { ClockChartValueLabelProps } from "./components/chart/clock-chart-value-label";
export type { ClockChartGridProps } from "./components/chart/clock-chart-grid";
export type { ClockChartAngleAxisProps } from "./components/chart/clock-chart-angle-axis";
export type { ClockChartRadiusAxisProps } from "./components/chart/clock-chart-radius-axis";
export type { ClockChartReferenceLineProps } from "./components/chart/clock-chart-reference-line";
export type { ClockChartReferenceAreaProps } from "./components/chart/clock-chart-reference-area";
export type { ClockChartScrubberProps } from "./components/chart/clock-chart-scrubber";
export type { ClockChartNowProps } from "./components/chart/clock-chart-now";
export type {
  ClockChartActiveValueProps,
  ClockChartCenterProps,
} from "./components/chart/clock-chart-center";
export type { ClockChartSkeletonProps } from "./components/chart/clock-chart-skeleton";
export type {
  ScatterChartGridProps,
  ScatterChartReferenceLineProps,
  ScatterChartXAxisProps,
  ScatterChartYAxisProps,
} from "./components/chart/scatter-chart-guides";
export type {
  ScatterChartActiveDotProps,
  ScatterChartLineProps,
  ScatterChartPointsProps,
} from "./components/chart/scatter-chart-marks";
export type {
  ScatterChartTooltipLabelProps,
  ScatterChartTooltipProps,
  ScatterChartTooltipValueProps,
} from "./components/chart/scatter-chart-tooltip";
export type {
  ScatterChartLegendItemProps,
  ScatterChartLegendProps,
} from "./components/chart/scatter-chart-legend";
export type { ScatterChartTableProps } from "./components/chart/scatter-chart-table";
export type {
  ScatterChartEmptyProps,
  ScatterChartSkeletonProps,
} from "./components/chart/scatter-chart-empty";
export type { ScatterCurve } from "@elmeragroup/fuse-core/components/chart/chart-types";
export type { GaugeChartRootProps } from "./components/chart/gauge-chart-root";
export type { GaugeChartZoneProps } from "./components/chart/gauge-chart-zone";
export type {
  GaugeChartFillProps,
  GaugeChartGlowProps,
  GaugeChartTrackProps,
} from "./components/chart/gauge-chart-track";
export type { GaugeChartRulerProps } from "./components/chart/gauge-chart-ruler";
export type { GaugeChartNeedleProps } from "./components/chart/gauge-chart-needle";
export type { GaugeChartSectorProps } from "./components/chart/gauge-chart-sector";
export type { GaugeChartProgressRingProps } from "./components/chart/gauge-chart-progress-ring";
export type { GaugeChartDotsProps } from "./components/chart/gauge-chart-dots";
export type {
  GaugeChartCenterLabelProps,
  GaugeChartCenterProps,
  GaugeChartCenterValueProps,
} from "./components/chart/gauge-chart-center";
export type { GaugeChartEmptyProps, GaugeChartSkeletonProps } from "./components/chart/gauge-chart-skeleton";
export type { LiveLineChartPoint, LiveLineChartRootProps } from "./components/chart/live-line-chart-root";
export type {
  LiveLineChartGridProps,
  LiveLineChartXAxisProps,
  LiveLineChartYAxisProps,
} from "./components/chart/live-line-chart-guides";
export type {
  LiveLineChartAreaProps,
  LiveLineChartBadgeProps,
  LiveLineChartLineProps,
  LiveLineChartLiveDotProps,
} from "./components/chart/live-line-chart-marks";
export type {
  LiveLineChartCrosshairProps,
  LiveLineChartTooltipProps,
} from "./components/chart/live-line-chart-readout";
export type { LiveLineChartTableProps } from "./components/chart/live-line-chart-table";
export type { LiveLineChartTimeFormat } from "@elmeragroup/fuse-core/components/chart/live-line-chart-text";
export type { LiveLineChartCurve } from "@elmeragroup/fuse-core/components/chart/layout/live-window";
export type { SparklineProps } from "./components/chart/sparkline";
export type { SparklineHoverProps } from "./components/chart/sparkline-hover";
