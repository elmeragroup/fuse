/**
 * A live line chart's clock, the one frame loop that scrolls its window and eases its value domain
 * and its live tip. Each frame the window ends at the wall clock, led by as much as the readings'
 * stamps run ahead of it, so the line moves at the pace of time itself, never in jumps of one
 * reading. A new reading or a domain that no longer fits starts a glide from what the frame shows
 * to the new target, on the live curve over the update duration, so the domain and the tip never
 * snap. A domain eases inward more slowly, over `LIVE_CONTRACT_MS`.
 *
 * The clock keys readings by their time. A new latest reading glides from where the line ended, the
 * tip's shown value, to its own value. A corrected reading still on its way, or the one the line
 * ended on, glides from where it showed. Each is on its own glide that a newer reading never
 * restarts, so every glide ends within the update duration of its start. Root's `value`, the tip,
 * glides apart from the readings on the same curve. The domain a frame shows is the domain's glide
 * widened at once to every value the frame draws, so no mark leaves the plot whatever the feed does.
 * A domain eases inward, and outward only as far as no drawn value already took it. Parts subscribe
 * and write the frame to the DOM themselves, so React commits nothing while the line scrolls.
 *
 * The loop runs only while the chart is live, shown and subscribed, and requestAnimationFrame stops
 * in a hidden tab, so a chart in a background tab or scrolled out of view costs no frames. On its
 * return, as after a pause or under a new window length, the first frame draws the wall clock's
 * window at rest, every reading it missed on its own value. Out of view each feed still redraws
 * once, because the table and the description read the shown feed and can be on screen without the
 * plot. Under reduced motion the clock is still. No loop runs, each feed redraws once at the wall
 * clock, and the domain and the tip snap. A paused clock holds its frame until it resumes. The
 * clock takes its wall clock and frames from its host and reads no browser API itself.
 */
import type { MotionHost } from "../chart-motion";
import {
  indexAt,
  liveExtent,
  liveValueScale,
  liveVertices,
  valueRange,
  visibleSpan,
  windowEndingAt,
} from "./live-window";
import type { LivePoint, LiveSpan, LiveWindow } from "./live-window";
import { CHART_UPDATE_MS, LIVE_CONTRACT_MS, liveTween } from "./motion";

/** A host's frames, its frame clock, and the wall clock in epoch milliseconds. */
export type LiveClockHost = MotionHost & { readonly epoch: () => number };

/** What a frame draws. */
export type LiveFrame = {
  /**
   * The feed the frame draws, stable while the window scrolls. Every readout that
   * names a reading reads it, so a paused chart names what it shows. `span` indexes its readings.
   */
  readonly feed: Omit<LiveFeed, "finestStep">;
  /** The clock, the window's end, in epoch milliseconds. */
  readonly now: number;
  readonly window: LiveWindow;
  /**
   * Whether the clock clamps the window's end ahead of the wall clock plus the lead, at the last
   * frame's end or the latest reading. It does while a lead from readings stamped ahead of the wall
   * clock decays faster than the wall clock moves, and the window holds still meanwhile.
   */
  readonly holds: boolean;
  /** The readings inside the window. */
  readonly span: LiveSpan;
  /** The value domain as it shows now. */
  readonly domain: readonly [number, number];
  /** The resting domain and the tick step the guides use through the glide. */
  readonly scale: ReturnType<typeof liveValueScale>;
  /** The tip's value as it shows now, or null with no reading. */
  readonly tip: number | null;
  /** The value each gliding reading shows now, by its time: the live one and any still settling. */
  readonly held: ReadonlyMap<number, number>;
  /** The points the line runs through, in time order, by `liveVertices`. */
  readonly vertices: readonly LivePoint[];
};

/** What the chart feeds its clock. */
export type LiveFeed = {
  /** The readings in time order. */
  readonly points: readonly LivePoint[];
  /** The latest value, null exactly when there is no reading. */
  readonly tip: number | null;
  /** The smallest step the value format prints. */
  readonly finestStep?: number;
  /** The window's length in milliseconds. */
  readonly duration: number;
};

/**
 * How the clock runs. `live` scrolls frame by frame, `still` redraws once per feed at the wall
 * clock with no motion, for reduced motion, and `paused` holds its frame until it runs again.
 */
export type LiveMode = "live" | "still" | "paused";

/** A chart's clock. */
export type LiveClock = {
  /** The frame as it shows now. The same object until it changes. */
  readonly get: () => LiveFrame;
  /** Subscribes a listener to every new frame. The loop runs only while something subscribes. */
  readonly subscribe: (listener: () => void) => () => void;
  /** Takes new readings, a new tip or a new duration. */
  readonly feed: (feed: LiveFeed) => void;
  /** Changes how the clock runs. */
  readonly setMode: (mode: LiveMode) => void;
  /** Sets whether the chart is in view, which the loop needs to run. */
  readonly setVisible: (visible: boolean) => void;
};

/** A value's update glide, started at a frame-clock time. */
type Glide = { readonly from: number; readonly to: number; readonly at: number };

/** The domain's update glide, with both ends on one glide. */
type DomainGlide = {
  readonly from: readonly [number, number];
  readonly to: readonly [number, number];
  readonly at: number;
};

function glideAt(glide: Glide, time: number): number {
  return liveTween(glide.from, glide.to, glide.at, time, CHART_UPDATE_MS);
}

/** How long a domain end takes to move: `LIVE_CONTRACT_MS` inward, `CHART_UPDATE_MS` outward. */
function endMs(inward: boolean): number {
  return inward ? LIVE_CONTRACT_MS : CHART_UPDATE_MS;
}

function domainAt(glide: DomainGlide, time: number): readonly [number, number] {
  const { from, to, at } = glide;
  const low = liveTween(from[0], to[0], at, time, endMs(to[0] > from[0]));
  const high = liveTween(from[1], to[1], at, time, endMs(to[1] < from[1]));
  return low === to[0] && high === to[1] ? to : [low, high];
}

function sameRange(a: readonly [number, number], b: readonly [number, number]): boolean {
  return a[0] === b[0] && a[1] === b[1];
}

/** A value at rest. */
function still(value: number): Glide {
  return { from: value, to: value, at: Number.NEGATIVE_INFINITY };
}

/** A domain at rest. */
function resting(domain: readonly [number, number]): DomainGlide {
  return { from: domain, to: domain, at: Number.NEGATIVE_INFINITY };
}

/**
 * What the last frame drew. It is the latest reading, which tells a new reading from a corrected one,
 * and the tip's glide.
 */
type Drawn = { readonly newest: LivePoint; readonly tip: Glide };

/**
 * How long a lead the window keeps over a smaller one takes to halve, in milliseconds. A slow decay
 * keeps the window's pace steady, and still lets one badly stamped reading's lead fade.
 */
const LEAD_HALF_LIFE_MS = 10_000;

/**
 * How far the window's end leads the wall clock, decaying from `from` toward `to` since `at`, all in
 * epoch milliseconds.
 */
type Lead = { readonly from: number; readonly to: number; readonly at: number };

function leadAt(lead: Lead, epoch: number): number {
  return lead.to + (lead.from - lead.to) * 2 ** (-(epoch - lead.at) / LEAD_HALF_LIFE_MS);
}

/** Where a frame's window ends, and whether the clock clamps it there, ahead of the led wall clock. */
type WindowEnd = { readonly now: number; readonly holds: boolean };

/** When a frame was composed, on the frame clock, and the window length it drew. */
type Composed = { readonly at: number; readonly duration: number };

/**
 * Creates a chart's clock. Its first frame rests at the latest reading, which the server and a
 * hydrating render read too, and it moves once its owner sets a mode. A clock first set to
 * `paused` holds that frame.
 *
 * @param host - The frames, the frame clock and the wall clock.
 * @param initial - The first feed.
 * @returns The clock.
 */
export function createLiveClock(host: LiveClockHost, initial: LiveFeed): LiveClock {
  let feed: LiveFrame["feed"] = initial;
  let finestStep = initial.finestStep ?? 0;
  // No mode until the owner sets one, so the first "still" redraws at the wall clock.
  let mode: LiveMode | null = null;
  let visible = true;
  let handle: number | null = null;
  let domain = resting(liveValueScale(null, finestStep).domain);
  let hasDrawn = false;
  // What the last frame drew, or null when it drew no reading.
  let drawn: Drawn | null = null;
  // The readings that glide to their own value, by time, each on its own glide.
  const settling = new Map<number, Glide>();
  const listeners = new Set<() => void>();
  const latest = (): number | null => feed.points.at(-1)?.time ?? null;
  // The last frame composed, or null before the first.
  let composed: Composed | null = null;

  /** How far the latest reading runs ahead of the wall clock now, at least 0. */
  const measuredLead = (epoch: number): number => Math.max(0, (latest() ?? epoch) - epoch);
  let lead: Lead = { from: measuredLead(host.epoch()), to: measuredLead(host.epoch()), at: host.epoch() };

  /**
   * Measures the lead of a new feed. A larger lead shows at once, and the shown lead decays toward a
   * smaller one, so a feed whose stamps run ahead of the browser's clock scrolls at the wall clock's
   * pace instead of holding at each reading.
   */
  const measure = (): void => {
    const epoch = host.epoch();
    const shown = leadAt(lead, epoch);
    const measured = measuredLead(epoch);
    lead =
      measured >= shown
        ? { from: measured, to: measured, at: epoch }
        : { from: shown, to: measured, at: epoch };
  };

  /**
   * Moves every glide on toward the feed, the clock's one change of state between frames. Every
   * reading still on its way, and the one the last frame ended on, moves from where it shows to its
   * value now, so a correction that arrives with a newer reading glides too, and a new reading grows
   * out of where the line ended. The clock drops a glide that has ended or already shows its target,
   * the glide of a reading the feed dropped, and the glide of one before the window's entering
   * reading, which no frame draws. No glide restarts on a newer reading, so at most the readings of
   * one update duration glide, however fast they arrive.
   */
  const retarget = (
    last: Drawn,
    newest: LivePoint,
    tip: number,
    fit: readonly [number, number],
    span: LiveSpan,
    time: number
  ): Drawn => {
    const { points } = feed;
    for (const [at, glide] of settling) {
      const value = points[indexAt(points, at)]?.value;
      if (value !== undefined && value !== glide.to) {
        settling.set(at, { from: glideAt(glide, time), to: value, at: time });
      }
    }
    const ended = points[indexAt(points, last.newest.time)];
    if (ended !== undefined && ended.value !== last.newest.value && !settling.has(ended.time)) {
      settling.set(ended.time, { from: last.newest.value, to: ended.value, at: time });
    }
    if (newest.time !== last.newest.time) {
      settling.set(newest.time, { from: glideAt(last.tip, time), to: newest.value, at: time });
    }
    const oldest = points[Math.max(0, span.first - 1)]?.time ?? Number.POSITIVE_INFINITY;
    for (const [at, glide] of settling) {
      const settled = time - glide.at >= CHART_UPDATE_MS || glideAt(glide, time) === glide.to;
      if (settled || at < oldest || indexAt(points, at) === -1) settling.delete(at);
    }
    if (!sameRange(fit, domain.to)) domain = { from: domainAt(domain, time), to: fit, at: time };
    const tipGlide = last.tip.to === tip ? last.tip : { from: glideAt(last.tip, time), to: tip, at: time };
    return { newest, tip: tipGlide };
  };

  /** The value each gliding reading shows at a time, by its time. */
  const heldAt = (time: number): ReadonlyMap<number, number> => {
    const held = new Map<number, number>();
    for (const [at, glide] of settling) held.set(at, glideAt(glide, time));
    return held;
  };

  /**
   * The frame at a clock reading, gliding the domain to fit what its window shows. A frame drawn
   * more than an update's duration after the last one, as on a return from a pause, a hidden tab or
   * scrolling out of view, or under a new window length, shows a window the last frame never did,
   * so nothing on screen shows where a glide would start, and it rests on its targets.
   */
  const compose = ({ now, holds }: WindowEnd, time: number, motion: boolean): LiveFrame => {
    const { points, tip: target } = feed;
    const glides =
      motion &&
      composed !== null &&
      time - composed.at <= CHART_UPDATE_MS &&
      composed.duration === feed.duration;
    composed = { at: time, duration: feed.duration };
    const window = windowEndingAt(now, feed.duration);
    const span = visibleSpan(points, window);
    const newest = points.at(-1);
    if (newest === undefined || target === null) {
      // A gap holds the last domain. Before the first reading the format sets its width.
      const scale = liveValueScale(
        hasDrawn ? { kind: "gap", range: domainAt(domain, time) } : null,
        finestStep
      );
      domain = resting(scale.domain);
      drawn = null;
      settling.clear();
      return {
        feed,
        now,
        window,
        holds,
        span,
        domain: domain.to,
        scale,
        tip: null,
        held: new Map(),
        vertices: [],
      };
    }
    hasDrawn = true;
    const scale = liveValueScale({ kind: "readings", range: liveExtent(points, span, target) }, finestStep);
    if (!glides || drawn === null) {
      // Without motion, or with nothing drawn to glide from, everything rests on its target.
      domain = resting(scale.domain);
      settling.clear();
      drawn = { newest, tip: still(target) };
    } else {
      drawn = retarget(drawn, newest, target, scale.domain, span, time);
    }
    const held = heldAt(time);
    const tip = glideAt(drawn.tip, time);
    const vertices = liveVertices(points, span, now, tip, held);
    // The domain a frame shows holds every value it draws: the readings at the values they show,
    // the entering one among them, and the tip. It widens to them at once and only eases inward, so
    // no glide, batch or dropped reading ever draws a mark outside the plot.
    const showing = domainAt(domain, time);
    const widened = valueRange(vertices, 0, vertices.length, [
      Math.min(showing[0], tip),
      Math.max(showing[1], tip),
    ]);
    const shown = widened[0] === showing[0] && widened[1] === showing[1] ? showing : widened;
    // A widened domain is what the frame showed, so the glide goes on from it: a value that leaves
    // eases the domain back in rather than snapping it.
    if (shown !== showing) domain = { from: shown, to: domain.to, at: time };
    return {
      feed,
      now,
      window,
      holds,
      span,
      domain: shown,
      scale,
      tip,
      held,
      vertices,
    };
  };

  // The first frame rests at the latest reading, so the server and every browser draw it alike.
  let frame = compose({ now: latest() ?? 0, holds: false }, 0, false);

  const show = (next: LiveFrame): void => {
    frame = next;
    for (const listener of listeners) listener();
  };

  /** A pending feed can change precision before pause stops the next live frame. */
  const refitPaused = (): void => {
    if (frame.scale.finestStep === finestStep) {
      // A glide can already target the new precision while the shown domain is still too narrow.
      const { domain: widened } = liveValueScale({ kind: "gap", range: frame.domain }, finestStep);
      if (!sameRange(widened, frame.domain)) {
        domain = resting(widened);
        show({ ...frame, domain: widened });
      }
      return;
    }
    const { vertices, tip } = frame;
    let fit = frame.scale.fit;
    if (fit?.kind === "readings" && tip !== null) {
      // The last vertex can replace the latest reading with the tip. Keep the original
      // extent as well as any values frozen partway through a glide.
      const [low, high] = fit.range;
      const range = valueRange(vertices, 0, vertices.length, [Math.min(low, tip), Math.max(high, tip)]);
      fit = { kind: "readings", range };
    }
    const scale = liveValueScale(fit, finestStep);
    domain = resting(scale.domain);
    show({ ...frame, domain: scale.domain, scale });
  };

  /**
   * The wall clock and the lead the readings run ahead of it, never behind the latest reading, so a
   * reading never lies past the right edge, and never behind the last frame's end. A lead of more
   * than about 14 s decays faster than the wall clock moves, and the window holds still until the
   * decay slows rather than scroll back. The end it returns says when it clamps the window's end.
   */
  const wallNow = (): WindowEnd => {
    const epoch = host.epoch();
    const led = epoch + leadAt(lead, epoch);
    const now = Math.max(frame.now, led, latest() ?? Number.NEGATIVE_INFINITY);
    return { now, holds: led < now };
  };

  /** Redraws the feed at the wall clock with no motion, as a still clock and a first reading do. */
  const redraw = (): void => {
    show(compose(wallNow(), host.now(), false));
  };

  /** Whether the clock takes feeds with no loop to show them: under reduced motion or out of view. */
  const drawsOnFeed = (): boolean => mode === "still" || (mode === "live" && !visible);

  const tick = (): void => {
    handle = null;
    show(compose(wallNow(), host.now(), true));
    schedule();
  };

  function schedule(): void {
    // The loop ends once the last part unsubscribes, as an unmount does, and a remount resumes it.
    const runs = mode === "live" && visible && listeners.size > 0;
    if (runs && handle === null) handle = host.requestFrame(tick);
    if (!runs && handle !== null) {
      host.cancelFrame(handle);
      handle = null;
    }
  }

  return {
    get: () => frame,
    subscribe(listener) {
      listeners.add(listener);
      schedule();
      return () => {
        listeners.delete(listener);
        schedule();
      };
    },
    feed(next) {
      const wasEmpty = feed.points.length === 0;
      finestStep = next.finestStep ?? 0;
      // A format change affects the scale alone. Reading subscribers keep their snapshot.
      if (feed.points !== next.points || feed.tip !== next.tip || feed.duration !== next.duration)
        feed = next;
      measure();
      if (mode === "paused") refitPaused();
      else if (drawsOnFeed() || (mode === "live" && wasEmpty)) redraw();
    },
    setMode(next) {
      if (next === mode) return;
      mode = next;
      if (mode === "paused") refitPaused();
      else if (drawsOnFeed()) redraw();
      schedule();
    },
    setVisible(next) {
      visible = next;
      schedule();
    },
  };
}
