"use client";

/** A follower's registration with Root's followers, which core's `chart-followers` keeps. */
import { useLayoutEffect, useRef } from "react";

import type { Follower, FollowerPaint } from "@elmeragroup/fuse-core/dom/chart/chart-followers";

import { useChartReadout } from "./chart-readout";

/**
 * Follows the active slot. The paint function may change on every render, and the latest one paints.
 *
 * @param part - The calling part's display name.
 * @param paint - Draws the follower.
 * @returns A repaint of this follower as a commit, for a change that renders nothing, such as a
 *   font that loads.
 */
export function useChartFollower(part: string, paint: FollowerPaint): () => void {
  const { followers } = useChartReadout(part);
  const follower = useRef<Follower>({ paint, stale: true });
  useLayoutEffect(() => {
    follower.current.paint = paint;
    followers.invalidate(follower.current);
  });
  useLayoutEffect(() => followers.add(follower.current), [followers]);
  return () => {
    followers.invalidate(follower.current);
  };
}
