/**
 * Writes a polar Root's active state onto its figure, where the dim rules and a pie's pop read it
 * with no render.
 */
import type { PolarSlot } from "../../components/chart/chart-polar-model";
import type { ActiveSource } from "../../components/chart/chart-store";
import { writeAttribute, writeStyle } from "./chart-dom";

/** What the figure shows of the active option. */
export type PolarActiveState = {
  /** The active option and series, or null while none is active. */
  readonly active: PolarSlot | null;
  /** What moved it. */
  readonly source: ActiveSource | null;
  /** Whether a press or a key pinned it. */
  readonly pinned: boolean;
};

/**
 * Writes the active state onto the figure.
 *
 * @param figure - The Root's figure.
 * @param state - The active state.
 */
export function markActive(figure: HTMLElement, state: PolarActiveState): void {
  const { active, source, pinned } = state;
  const near = active?.near ?? null;
  writeAttribute(figure, "data-active", active === null ? null : (source ?? ""));
  writeAttribute(figure, "data-pinned", pinned && active !== null ? "" : null);
  writeAttribute(figure, "data-near", near);
  // The active option's place, which a pie's slices pop and dim against.
  writeStyle(figure, "--chart-active", active === null ? null : String(active.slot));
  // The near series' place, which a radar's series dim against and its nearest fill strengthens by.
  writeStyle(figure, "--chart-near", near === null ? null : String(near));
}
