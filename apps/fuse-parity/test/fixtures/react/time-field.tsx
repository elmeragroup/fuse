import type { ReactElement } from "react";

import { formatTimeOfDay, TimeOfDay } from "effect/ui/kit";

import { Input } from "@elmeragroup/fuse/input";
import type { ThemeInput } from "@elmeragroup/fuse/theme";

import { fkasPrivate } from "../../../../../packages/fuse/test/theme-fixtures";
import type { TimeFieldFixtureOptions } from "../effect/time-field";
import { renderIn } from "../render-in";

// React Fuse has no TimeField. Its oracle is the field box the Effect TimeField draws from: React
// Fuse's Input at the same size holding the same text, with the tabular figures React Fuse's date
// field segments take. The text is the kit's own for 14:30 in en-US, so each engine writes the same
// space before the day period on both sides.

function TimeFieldOracle(options: TimeFieldFixtureOptions): ReactElement {
  return (
    <Input
      aria-label="Starts at"
      size={options.size}
      className="tabular-nums"
      defaultValue={formatTimeOfDay(TimeOfDay.make("14:30"), { locale: "en-US" })}
      disabled={options.disabled}
      aria-invalid={options.invalid ? true : undefined}
    />
  );
}

/**
 * Renders React Fuse's Input as the TimeField's oracle, as `mountTimeField` draws the adapter's.
 *
 * @param options - The Effect fixture's props.
 * @param theme - The scope's theme.
 * @returns The container and `unmount`.
 */
export const renderTimeFieldOracle = (options: TimeFieldFixtureOptions, theme: ThemeInput = fkasPrivate) =>
  renderIn(<TimeFieldOracle {...options} />, theme);
