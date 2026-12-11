import type { ReactElement } from "react";

import { Sparkline, SparklineHover } from "@elmeragroup/fuse/chart";
import type { ThemeInput } from "@elmeragroup/fuse/theme";

import { fkasPrivate } from "../../../../../packages/fuse/test/theme-fixtures";
import { SPARKLINE_DATA, SPARKLINE_LABEL } from "../effect/sparkline";
import type { SparklineFixtureOptions } from "../effect/sparkline";
import { renderIn } from "../render-in";

// React Fuse drawing the Sparkline of `../effect/sparkline.ts`.

function SparklineOracle({ state }: SparklineFixtureOptions): ReactElement {
  const sparkline = (
    <Sparkline
      aria-label={SPARKLINE_LABEL}
      data={SPARKLINE_DATA}
      locale="en-US"
      variant={state === "area" || state === "bar" ? state : "line"}
      emphasis="max"
      reference={state === "line" ? 4 : undefined}
      data-hover={state === "still" ? "none" : undefined}
      data-intro={state === "still" ? "none" : undefined}
    />
  );
  return state === "gliding" ? (
    <SparklineHover style={{ width: 240 }}>{sparkline}</SparklineHover>
  ) : (
    <div style={{ width: 240 }}>{sparkline}</div>
  );
}

/**
 * Renders React Fuse's Sparkline, as `mountSparkline` draws the adapter's.
 *
 * @param options - The Effect fixture's props.
 * @param theme - The scope's theme.
 * @returns The container and `unmount`.
 */
export const renderSparklineOracle = (options: SparklineFixtureOptions, theme: ThemeInput = fkasPrivate) =>
  renderIn(<SparklineOracle {...options} />, theme);
