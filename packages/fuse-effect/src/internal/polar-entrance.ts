// The entrance phase a polar mount keeps, which core's `runEntrance` reads and moves: the gauge's
// and the polar Root's draw mounts each make one and watch it for the entrance's start.
import type { EntrancePhase } from "@elmeragroup/fuse-core/components/chart/chart-store";
import type { EntranceStore } from "@elmeragroup/fuse-core/dom/chart/chart-entrance";

/** An entrance store with watchers, which hear each change of phase. */
export type WatchedEntrance = EntranceStore & {
  readonly subscribe: (watcher: () => void) => () => void;
};

/**
 * A fresh entrance store, waiting.
 *
 * @returns The store.
 */
export const entranceStore = (): WatchedEntrance => {
  let phase: EntrancePhase = "waiting";
  const watchers = new Set<() => void>();
  return {
    get: () => ({ phase }),
    set: (patch) => {
      if (patch.phase === phase) return;
      phase = patch.phase;
      for (const watcher of watchers) watcher();
    },
    subscribe: (watcher) => {
      watchers.add(watcher);
      return () => {
        watchers.delete(watcher);
      };
    },
  };
};
