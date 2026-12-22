// A value a chart builds once for each source, such as its derived model for one `data` array, so a
// render that changes only the active option or the selection hands the core and its runtime the
// same object, and nothing redraws.
import type { PlotFrame } from "@elmeragroup/fuse-core/components/chart/layout/plot-frame";
import { sameItems } from "@elmeragroup/fuse-core/components/chart/layout/same-items";

/** How many values one source keeps, so two charts on one array keep their own. */
const KEPT_PER_SOURCE = 4;

/** The values one source keeps, last used first, each with the inputs it was built from. */
export type KeptEntries<V> = readonly {
  readonly key: string;
  readonly icons: readonly unknown[];
  readonly value: V;
}[];

/**
 * Finds the value kept for a source, its other inputs serialized as a key, and its icon functions,
 * which no key can hold and which match by identity. On a miss it builds the value and keeps it, and
 * drops the one used longest ago once the source holds more than `KEPT_PER_SOURCE`.
 */
export type Kept<S extends WeakKey, V> = (
  source: S,
  key: string,
  icons: readonly unknown[],
  make: () => V
) => V;

/**
 * Creates a lookup over a store of values kept by source. The caller makes the store, so its key
 * type names the source, a data array or a model of Fuse's own, and never a builder or a node.
 *
 * @param store - The weak map that holds each source's values.
 * @returns The store's lookup.
 */
export const createKept =
  <S extends WeakKey, V>(store: WeakMap<S, KeptEntries<V>>): Kept<S, V> =>
  (source, key, icons, make) => {
    const entries = store.get(source) ?? [];
    const found = entries.find((entry) => entry.key === key && sameItems(entry.icons, icons));
    if (found !== undefined) {
      if (found !== entries[0]) store.set(source, [found, ...entries.filter((entry) => entry !== found)]);
      return found.value;
    }
    const value = make();
    store.set(source, [{ key, icons, value }, ...entries].slice(0, KEPT_PER_SOURCE));
    return value;
  };

/**
 * Creates a lookup over a store of values kept for one source and one frame, such as a part's place
 * for one derived chart and one measured frame, by an id the caller builds from the part's other
 * inputs. It keeps a null too, such as for a key with no series. The caller makes the store, as
 * `createKept`'s does.
 *
 * @param store - The weak map that holds each source's values, by frame and id.
 * @param cap - A miss clears every id of the source and frame once they hold more than this many.
 * @returns The store's lookup, which builds the value on a miss and keeps it.
 */
export const createFrameKept =
  <S extends WeakKey, V>(
    store: WeakMap<S, WeakMap<PlotFrame, Map<string, V | null>>>,
    cap = Number.POSITIVE_INFINITY
  ) =>
  (source: S, frame: PlotFrame, id: string, make: () => V | null): V | null => {
    const byFrame = store.get(source) ?? new WeakMap<PlotFrame, Map<string, V | null>>();
    store.set(source, byFrame);
    const byId = byFrame.get(frame) ?? new Map<string, V | null>();
    byFrame.set(frame, byId);
    const found = byId.get(id);
    if (found !== undefined) return found;
    const made = make();
    if (byId.size > cap) byId.clear();
    byId.set(id, made);
    return made;
  };
