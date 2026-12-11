// SlotLabel's labels for a window in one format, kept by the chart's derivation, so the view that
// draws the pill's stacks and DrawPlot's follower that rolls them read the same object.
import { slotTickLabel } from "@elmeragroup/fuse-core/components/chart/chart-axis-ticks";
import { ROLLING_LABELS, rollingOf } from "@elmeragroup/fuse-core/components/chart/chart-slot-label-roll";
import type { Rolling } from "@elmeragroup/fuse-core/components/chart/chart-slot-label-roll";
import type { XFormat } from "@elmeragroup/fuse-core/components/chart/chart-types";

import type { Derived } from "./chart-derive";

/** A window's labels in one format: the rolling form, or null when the pill is compact. */
export type SlotLabels = {
  readonly compact: boolean;
  readonly rolling: Rolling | null;
  /** The format SlotLabel prints in, which a compact pill formats its active slot with. */
  readonly format: XFormat | undefined;
};

const labelLists = new WeakMap<Derived, Map<string, SlotLabels>>();

/** The id of a format in the label cache and on the part's element. */
export const SLOT_FORMAT = "data-chart-format";

/**
 * A window's labels for one chart and format, the same object while neither changes. Above 60
 * labels the pill is compact and formats only its active slot, so nothing formats up front.
 *
 * @param derived - The chart.
 * @param format - The label's format.
 * @returns The labels, and the id DrawPlot finds them by.
 */
export const slotLabelsOf = (derived: Derived, format: XFormat | undefined) => {
  const byFormat = labelLists.get(derived) ?? new Map<string, SlotLabels>();
  labelLists.set(derived, byFormat);
  const id = JSON.stringify(format ?? null);
  const found = byFormat.get(id);
  if (found !== undefined) return { id, labels: found };
  const { model, text } = derived;
  const window = model.window;
  const compact = window !== null && window.last - window.first + 1 > ROLLING_LABELS;
  const input = { domain: model.domain, locale: text.locale, xValue: text.xValue };
  const rolling =
    compact || window === null
      ? null
      : rollingOf(
          Array.from({ length: window.last - window.first + 1 }, (_, index) =>
            slotTickLabel(input, window.first + index, format)
          )
        );
  const labels: SlotLabels = { compact, rolling, format };
  byFormat.set(id, labels);
  return { id, labels };
};

/**
 * The labels a part found by its format's id, or undefined once the chart's derivation changed.
 *
 * @param derived - The chart.
 * @param id - The format's id, from the part's element.
 * @returns The labels.
 */
export const slotLabelsById = (derived: Derived, id: string): SlotLabels | undefined =>
  labelLists.get(derived)?.get(id);
