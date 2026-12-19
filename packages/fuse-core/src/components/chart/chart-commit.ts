/**
 * How Root classifies each change of its model. This module is the one place that builds a
 * `ChartUpdate`. Each render hands the classifier Root's model and the inputs it came from, and the
 * classifier keeps the commit it saw last, so it tells a data update from a range step, a Panel's
 * registration from either, and decides which keys glide between two domains and whether the update
 * relays the plot. Marks compare the update's identity to tell an update from a re-render.
 */
import type { ChartMotion } from "./chart-motion";
import { layoutDomain } from "./layout/cartesian-model";
import type { CartesianModel, LayoutInput } from "./layout/cartesian-model";
import { pathMotion } from "./layout/path-motion";
import type { PathMotion } from "./layout/path-motion";
import { mountedSeries, relaysPlot } from "./layout/relay";
import { windowSlots } from "./layout/series-path";
import { pairSlotKeys } from "./layout/slot-keys";
import type { SlotKeys } from "./layout/slot-keys";
import type { ValueDomain } from "./layout/value-domain";

/**
 * What produced Root's current model. "initial" is the first render, "range" a commit that changed
 * `xRange` alone, and "data" any other change, which moves the marks that stay.
 */
export type CommitKind = "initial" | "data" | "range";

/**
 * One change of Root's model. A new object stands for each change, so a mark compares identities
 * to tell a data update it has not drawn yet from a re-render.
 */
export type ChartUpdate = {
  readonly kind: CommitKind;
  /** The key each domain slot's marks render under, by slot index. */
  readonly keys: readonly string[];
  /**
   * Whether a data update relays the plot, as `relaysPlot` decides for what Root sees: it mounts
   * marks at their targets in coordinates the marks that stay share, so every mark snaps with it.
   */
  readonly relays: boolean;
  /** The value domain each config key drew in before the update. */
  readonly from: ReadonlyMap<string, readonly [number, number]>;
  /** The series whose element-form bars or missing ticks the update mounts. */
  readonly mounted: ReadonlySet<string>;
  /** The config keys whose marks still glide from an earlier domain as the update starts. */
  readonly gliding: ReadonlySet<string>;
  /** What the Panels decide about their own domains, before any mark places. */
  readonly layouts: LayoutReports;
  /**
   * How the update moves the window's slots, as a series path moves along them: a tween, a slide,
   * a pairing or a crossfade, decided once for every mark that reads it.
   */
  readonly window: PathMotion;
  /**
   * Whether the update brings a new `data`, compared by identity, or keeps the rows of the commit
   * before it, as a config change does. Only a new `data` counts toward the cadence a slide is paced
   * to.
   */
  readonly rows: "new" | "same";
};

/**
 * The decisions the Panels add to a data update as they commit. Root sees a Panel's inputs only
 * once it registers, after the marks place, so each Panel decides whether the update moves its
 * domain in an insertion effect, which runs before any mark's layout effect asks how to place.
 */
export type LayoutReports = {
  /** Whether a Panel relays the plot, which snaps every mark of the Root with Root's own decision. */
  relays: boolean;
  /** The config keys whose Panel's domain the update moves, so their marks glide between two. */
  readonly moved: Set<string>;
};

/**
 * Decides, for a Panel as it commits, whether a data update moves its value domain. A moved
 * domain marks its keys as gliding, and a moved or still gliding domain under which the update
 * mounts a bar relays the plot, as `relaysPlot` rules for Root's default layout.
 *
 * @param update - The update the Panel renders first.
 * @param keys - The Panel's series.
 * @param domain - The Panel's value domain under the update.
 */
export function reportLayoutDomain(
  update: ChartUpdate,
  keys: readonly string[],
  domain: readonly [number, number]
): void {
  if (update.kind !== "data") return;
  const moved = keys.some((key) => {
    const from = update.from.get(key);
    return from !== undefined && (from[0] !== domain[0] || from[1] !== domain[1]);
  });
  if (moved) for (const key of keys) update.layouts.moved.add(key);
  const glides = moved || keys.some((key) => update.gliding.has(key));
  if (glides && keys.some((key) => update.mounted.has(key))) update.layouts.relays = true;
}

/** What the classifier reads of a Panel: the layout it draws. */
export type PanelLayout = {
  /** The Panel's series, baseline and `yInclude`, from which Root computes its domain as the Panel does. */
  readonly layout: LayoutInput;
};

/** Each config key's layout value domain, by key. */
export type KeyDomains = ReadonlyMap<string, readonly [number, number]>;

/** One commit's motion facts, kept across renders so the next commit can compare. */
export type ChartCommit = {
  readonly model: CartesianModel;
  readonly data: unknown;
  readonly config: unknown;
  /** The steady range object, which changes only when the range names other values. */
  readonly range: unknown;
  readonly update: ChartUpdate;
  readonly keys: SlotKeys;
  /** The value domain of the layout each key draws in. */
  readonly domains: KeyDomains;
  /**
   * The keys whose layout's value domain moved since the motion loop last rested, so a tween that
   * glides one Panel between two domains leaves the other Panels alone. A domain that returns to
   * where it started mid-tween stays moved, because its marks still glide back.
   */
  readonly moved: ReadonlySet<string>;
};

/** What Root renders a commit from. */
export type CommitInputs = {
  readonly model: CartesianModel;
  /** Root's `data`, compared by identity, so new rows are a data update. */
  readonly data: unknown;
  /** Root's steady config, compared by identity. */
  readonly config: unknown;
  /** Root's steady range, compared by identity, so a new range alone is a range step. */
  readonly range: unknown;
  readonly domains: KeyDomains;
  readonly panels: readonly PanelLayout[];
  readonly orientation: "vertical" | "horizontal";
};

/**
 * The value domain each config key draws in: its Panel's, or the default layout's without Panels.
 * Root computes a Panel's domain from what the Panel registered, as the Panel computes it during
 * render, so both read the same model.
 *
 * @param model - Root's model.
 * @param stackOffset - Root's stack offset.
 * @param panels - The mounted Panels.
 * @param root - Root's own layout domain, the model's until a coarser YAxis registers.
 * @returns Each key's domain.
 */
export function keyDomains(
  model: CartesianModel,
  stackOffset: "diverging" | "expand",
  panels: readonly PanelLayout[],
  root: ValueDomain = model.y
): KeyDomains {
  if (panels.length === 0) return new Map(model.series.map(({ key }) => [key, root.domain]));
  const stacked = { ...model, stackOffset };
  return new Map(
    panels.flatMap(({ layout }) => {
      const { domain } = layoutDomain(stacked, layout);
      return layout.keys.map((key) => [key, domain] as const);
    })
  );
}

/** Whether two key domain maps hold the same domain for a key. */
function sameDomain(a: KeyDomains, b: KeyDomains, key: string): boolean {
  const [lowA, highA] = a.get(key) ?? [0, 1];
  const [lowB, highB] = b.get(key) ?? [0, 1];
  return lowA === lowB && highA === highB;
}

/**
 * The commit of Root's first render, which draws every mark in place.
 *
 * @param inputs - Root's model and what it came from.
 * @returns The first commit.
 */
export function firstCommit({ model, data, config, range, domains }: CommitInputs): ChartCommit {
  const keys = pairSlotKeys(null, model.domain);
  return {
    model,
    data,
    config,
    range,
    update: {
      kind: "initial",
      keys: keys.keys,
      relays: false,
      from: domains,
      mounted: new Set(),
      gliding: new Set(),
      layouts: { relays: false, moved: new Set() },
      window: { mode: "tween", by: 0 },
      rows: "new",
    },
    keys,
    domains,
    moved: new Set(),
  };
}

/**
 * The commit after `seen` for this render's inputs, or `seen` itself when neither the model nor the
 * domains changed, so a render that changes neither records no commit.
 *
 * @param seen - The commit Root saw last.
 * @param inputs - Root's model and what it came from, its domains, its Panels and orientation.
 * @param motion - Root's loop, which tells whether tweens still run as an update starts.
 * @param bars - The drawn Bars, each naming the key it draws, as they stood before this render.
 * @returns The commit.
 */
export function nextCommit(
  seen: ChartCommit,
  inputs: CommitInputs,
  motion: Pick<ChartMotion, "running">,
  bars: Iterable<{ readonly key: string }>
): ChartCommit {
  const { model, data, config, range, domains, panels, orientation } = inputs;
  if (seen.model === model && seen.domains === domains) return seen;
  const rangeOnly = seen.data === data && seen.config === config && seen.range !== range;
  const keys = pairSlotKeys(seen.keys, model.domain);
  // A layout's marks draw between two value domains while a tween that set out from another runs,
  // unless a Panel relayed the update that started it, which snapped every mark.
  const running = motion.running() && !seen.update.layouts.relays;
  const gliding = running ? new Set([...seen.moved, ...seen.update.layouts.moved]) : new Set<string>();
  // A Panel computes its domain from inputs Root sees only once it registers, so each Panel
  // decides whether an update moves its own domain as it commits, through
  // `reportLayoutDomain`. Root decides for its default layout, and leaves the Panels' keys where
  // they drew.
  const panelKeys = new Set(panels.flatMap(({ layout }) => layout.keys));
  const own = new Map(domains);
  for (const key of panelKeys) own.set(key, seen.domains.get(key) ?? domains.get(key) ?? [0, 1]);
  const drawn = new Set(Array.from(bars, ({ key }) => key));
  const relays =
    !rangeOnly &&
    relaysPlot(
      { model: seen.model, keys: seen.update.keys, domains: seen.domains },
      { model, keys: keys.keys, domains: own },
      orientation,
      gliding,
      drawn
    );
  // Panels that register leave the model alone, and their first domains are no update.
  const registered = seen.model === model;
  return {
    model,
    data,
    config,
    range,
    update: registered
      ? seen.update
      : {
          kind: rangeOnly ? "range" : "data",
          keys: keys.keys,
          relays,
          from: seen.domains,
          mounted: mountedSeries(
            { model: seen.model, keys: seen.update.keys },
            { model, keys: keys.keys },
            orientation,
            drawn
          ),
          gliding,
          layouts: { relays: false, moved: new Set() },
          window: pathMotion(windowSlots(seen.model, seen.update.keys), windowSlots(model, keys.keys)),
          rows: seen.data === data ? "same" : "new",
        },
    keys,
    domains,
    // A commit that snaps the marks lands them on its domains. One that only registers leaves the
    // running tweens alone, so their keys still glide. One that moves the marks adds the keys
    // whose domain it changes to those the tweens it interrupts still glide.
    moved:
      relays || rangeOnly
        ? new Set()
        : registered
          ? gliding
          : new Set([
              ...gliding,
              ...[...domains.keys()].filter(
                (key) => !panelKeys.has(key) && !sameDomain(seen.domains, domains, key)
              ),
            ]),
  };
}
