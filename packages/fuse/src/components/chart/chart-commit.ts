"use client";

/**
 * Root's hook over core's commit classifier, which keeps the commit Root saw last in state.
 */
import { useState } from "react";

import { firstCommit, nextCommit } from "@elmeragroup/fuse-core/components/chart/chart-commit";
import type { ChartCommit, CommitInputs } from "@elmeragroup/fuse-core/components/chart/chart-commit";
import type { ChartMotion } from "@elmeragroup/fuse-core/components/chart/chart-motion";

/** A mounted Bar's registration, which names the key it draws. */
type DrawnBar = { readonly key: string };

/**
 * Root's commit for this render: the first one, or the one after the commit Root saw last, kept
 * until the model or the domains change again.
 *
 * @param inputs - Root's model and what it came from, its domains, its Panels and orientation.
 * @param motion - Root's loop, which tells whether tweens still run as an update starts.
 * @param bars - The mounted Bars, which name the keys an update finds drawn as bars.
 * @returns The commit.
 */
export function useChartCommit(
  inputs: CommitInputs,
  motion: Pick<ChartMotion, "running">,
  bars: ReadonlyMap<object, DrawnBar>
): ChartCommit {
  const [seen, setSeen] = useState(() => firstCommit(inputs));
  const commit = nextCommit(seen, inputs, motion, bars.values());
  if (commit !== seen) setSeen(commit);
  return commit;
}
