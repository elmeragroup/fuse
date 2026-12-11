import { trackPointer } from "../../components/chart/layout/pointer-speed";
import type { TrackedPointer } from "../../components/chart/layout/pointer-speed";
import { followSpring } from "../../components/chart/layout/spring";
import type { Spring } from "../../components/chart/layout/spring";
/**
 * SparklineHover's glider, which both renderers run: it takes over the Sparklines a wrapper element
 * owns, reads each value's place back from their server markup, and glides one crosshair, one dot
 * and one band from value to value on a spring, writing to the page alone.
 */
import { SPARKLINE_MARKER, SPARKLINE_PART } from "../../components/chart/sparkline-marks";
import type { SparklineMarkPlace } from "../../components/chart/sparkline-marks";
import { isElement, isSVGElementNamed } from "../dom-node";
import { writeStyle } from "./chart-dom";
import { glideFrom, snapGlide } from "./chart-spring";

/** A custom property written on an element's style, as a number, NaN when none is. */
function readNumber(element: SVGElement, name: string): number {
  return Number.parseFloat(element.style.getPropertyValue(name));
}

/**
 * The place a value's hover region marks, read back from the custom properties its server markup
 * wrote.
 *
 * @param region - A `sparkline-value` group.
 * @returns The place, with the band when the region wrote one.
 */
export function readPlace(region: SVGElement): SparklineMarkPlace {
  const x = readNumber(region, "--_value-x");
  const y = readNumber(region, "--_value-y");
  const start = readNumber(region, "--_band-start");
  const end = readNumber(region, "--_band-end");
  return Number.isFinite(start) && Number.isFinite(end) ? { x, y, band: [start, end] } : { x, y };
}

/**
 * The attribute every wrapper element carries. A wrapper is not known by its `data-slot`, which a
 * consumer's element may write. Ownership goes by the connected roots, and this attribute only
 * marks a wrapper in the server's markup that has not hydrated yet, which holds its Sparklines until
 * it does.
 */
export const SPARKLINE_HOVER_BOUNDARY = "data-sparkline-hover";

/** The groups a glide translates, inside a Sparkline's `sparkline-glide` group. */
type Movers = {
  readonly crosshair: Element;
  readonly dot: Element;
  /**
   * The band's groups that clip the line at its start and at its end, the second inside the first,
   * and the whole line inside both, which moves against them.
   */
  readonly band: readonly [start: Element, end: Element, line: Element] | null;
};

/** One Sparkline's glide group and the groups in it that move. */
type GlideMarks = { readonly glide: SVGGElement; readonly movers: Movers };

/** The selector of a mover group, a child of the glide group. */
const mover = (name: string) => `:scope > [data-part="${name}"]`;

const VALUE = `[${SPARKLINE_MARKER.value}]`;
const SPARKLINE = `svg[${SPARKLINE_MARKER.root}]`;
const GLIDE = `[${SPARKLINE_MARKER.glide}]`;

/** The wrapper elements connected now, each the owner of the Sparklines nearest it. */
const roots = new WeakSet<Element>();

/**
 * The wrapper that owns an element: the nearest connected wrapper around it, or null when there is
 * none or a nearer wrapper that has not hydrated yet holds it, which leaves it its CSS hover.
 */
function ownerOf(element: Element): Element | null {
  for (let at = element.parentElement; at !== null; at = at.parentElement) {
    if (roots.has(at)) return at;
    if (at.hasAttribute(SPARKLINE_HOVER_BOUNDARY)) return null;
  }
  return null;
}

/**
 * A Sparkline's glide marks, or null when its markup lacks them, as it does with no value or with
 * `data-hover="none"`.
 */
function marksOf(svg: SVGSVGElement): GlideMarks | null {
  const glide = svg.querySelector(GLIDE);
  if (!isSVGElementNamed(glide, "g")) return null;
  const crosshair = glide.querySelector(mover(SPARKLINE_PART.crosshair));
  const dot = glide.querySelector(mover(SPARKLINE_PART.dot));
  if (crosshair === null || dot === null) return null;
  const start = glide.querySelector(mover(SPARKLINE_PART.bandStart));
  const end = start?.querySelector(mover(SPARKLINE_PART.bandEnd)) ?? null;
  const line = end?.firstElementChild ?? null;
  const band = start === null || end === null || line === null ? null : ([start, end, line] as const);
  return { glide, movers: { crosshair, dot, band } };
}

/** Ends every mover's glide, so each shows its rest. */
function snapMovers({ crosshair, dot, band }: Movers): void {
  snapGlide(crosshair);
  snapGlide(dot);
  if (band !== null) band.forEach(snapGlide);
}

/** The Sparklines a wrapper owns that have glide marks to move. */
function ownedSparklines(root: Element): SVGSVGElement[] {
  return [...root.querySelectorAll(SPARKLINE)].filter(
    (svg): svg is SVGSVGElement =>
      isSVGElementNamed(svg, "svg") && ownerOf(svg) === root && marksOf(svg) !== null
  );
}

/** The value region an event target sits in, when `root` owns its Sparkline, or null. */
function ownedRegion(root: Element, target: EventTarget | null): SVGGElement | null {
  if (!isElement(target)) return null;
  const region = target.closest(VALUE);
  return isSVGElementNamed(region, "g") && ownerOf(region) === root ? region : null;
}

/** The pointer reading a step's spring is picked from. */
export type GliderPointer = {
  readonly clientX: number;
  readonly clientY: number;
  readonly pointerType: string;
  readonly timeStamp: number;
};

/** What a wrapper does with its Sparklines' pointer events and markup. */
export type SparklineGlider = {
  /** Tracks the pointer's speed, which picks the spring of the next step. */
  readonly move: (event: GliderPointer) => void;
  /**
   * Places the marks at the value the pointer reached, gliding from where they show, or at once.
   *
   * @param root - The wrapper element, the event's current target.
   * @param target - The event's target.
   * @param motion - Whether the marks glide or move at once.
   */
  readonly over: (root: Element, target: EventTarget | null, motion: "glide" | "snap") => void;
  /**
   * Forgets where the marks rest once the pointer leaves a Sparkline's values.
   *
   * @param root - The wrapper element, the event's current target.
   * @param target - The event's target.
   * @param related - The element the pointer moved to.
   */
  readonly out: (root: Element, target: EventTarget | null, related: EventTarget | null) => void;
  /**
   * Takes over the Sparklines a wrapper element owns, now and as they come and go: it places each
   * one's marks at the value hovered now, which a pointer that rested there before hydration
   * hovers, then marks its glide group `data-glide`, which hands its hover from the CSS to the
   * glide, and keeps the marks on the hovered value through new data. The result lets go.
   */
  readonly connect: (root: Element) => () => void;
  /** Ends every running glide at once, as reduced motion asks. */
  readonly snapAll: () => void;
};

/**
 * Creates a wrapper's glider. It keeps the pointer's speed, the Sparklines it has taken over, and
 * where each one's marks rest while the pointer is over one of its values, and writes to the page
 * alone.
 *
 * @returns The glider.
 */
export function createSparklineGlider(): SparklineGlider {
  let pointer: TrackedPointer | null = null;
  const rests = new WeakMap<Element, SparklineMarkPlace>();
  const owned = new Set<SVGSVGElement>();

  // Place a Sparkline's marks at a region's rest, gliding on a spring from their last rest.
  const place = (region: SVGGElement, spring: Spring | null): void => {
    const svg = region.ownerSVGElement;
    const marks = svg === null ? null : marksOf(svg);
    if (svg === null || marks === null) return;
    const { glide, movers } = marks;
    const to = readPlace(region);
    writeStyle(glide, "--_value-x", String(to.x));
    writeStyle(glide, "--_value-y", String(to.y));
    writeStyle(glide, "--_band-start", to.band === undefined ? null : String(to.band[0]));
    writeStyle(glide, "--_band-end", to.band === undefined ? null : String(to.band[1]));
    const from = rests.get(glide);
    rests.set(glide, to);
    if (from === undefined || spring === null) {
      snapMovers(movers);
      return;
    }
    // The marks glide in percent of the box they rest in, the view box of a line or an area and the
    // svg's own box for bars, so a glide stays in step with a box that resizes as it runs.
    const x = from.x - to.x;
    glideFrom(movers.crosshair, [x, 0], spring, "%");
    glideFrom(movers.dot, [x, from.y - to.y], spring, "%");
    if (movers.band === null || from.band === undefined || to.band === undefined) return;
    // Each edge slides from its own old place, the end group inside the start group, and the line
    // inside both slides back. Every glide plays the same spring from the same moment, so the
    // offsets the three show always sum to none and the line holds still.
    const [start, end, line] = movers.band;
    const fromStart = from.band[0] - to.band[0];
    const fromEnd = from.band[1] - to.band[1];
    glideFrom(start, [fromStart, 0], spring, "%");
    glideFrom(end, [fromEnd - fromStart, 0], spring, "%");
    glideFrom(line, [-fromEnd, 0], spring, "%");
  };

  // Forget a Sparkline's rest and show its marks where they rest.
  const release = (svg: SVGSVGElement): void => {
    const marks = marksOf(svg);
    if (marks === null) return;
    rests.delete(marks.glide);
    snapMovers(marks.movers);
  };

  // Place a Sparkline's marks at once at the value hovered now, or release them when none is. New
  // data moves the marks with no step, so they snap, as a chart's crosshair does on a commit.
  const reconcile = (svg: SVGSVGElement): void => {
    const hovered = svg.querySelector(`${VALUE}:hover`);
    if (isSVGElementNamed(hovered, "g")) place(hovered, null);
    else release(svg);
  };

  // Place a Sparkline's marks, then mark its glide group, which a re-render may have drawn anew,
  // so the takeover CSS shows them placed.
  const take = (svg: SVGSVGElement): void => {
    reconcile(svg);
    svg.querySelector(GLIDE)?.setAttribute("data-glide", "");
  };

  return {
    move(event) {
      pointer = trackPointer(pointer, event.clientX, event.clientY, event.pointerType, event.timeStamp);
    },
    over(root, target, motion) {
      const region = ownedRegion(root, target);
      if (region === null) return;
      place(region, motion === "snap" ? null : followSpring(pointer?.speed ?? null));
    },
    out(root, target, related) {
      const svg = ownedRegion(root, target)?.ownerSVGElement ?? null;
      if (svg === null) return;
      // A move to another value of the same Sparkline is a step, which its pointerover takes.
      if (ownedRegion(root, related)?.ownerSVGElement === svg) return;
      release(svg);
    },
    snapAll() {
      for (const svg of owned) {
        const marks = marksOf(svg);
        if (marks !== null) snapMovers(marks.movers);
      }
    },
    connect(root) {
      roots.add(root);
      // Take over the Sparklines that arrived, initialized before they are marked, and let go of
      // those that left or that a nearer wrapper now owns, whose marker that wrapper keeps.
      const discover = (): void => {
        const now = new Set(ownedSparklines(root));
        for (const svg of owned) {
          if (!now.has(svg)) owned.delete(svg);
        }
        for (const svg of now) {
          if (owned.has(svg)) continue;
          owned.add(svg);
          take(svg);
        }
      };
      const markup = new MutationObserver((records) => {
        // A change inside a Sparkline it owns, such as new data, which rewrites its value regions,
        // places its marks again. Any other change of the tree, a Sparkline that gained its glide
        // marks included, only finds Sparklines that came or went. The marks' own writes change
        // only their glide group, which needs nothing.
        const changed = new Set<SVGSVGElement>();
        let tree = false;
        for (const { target, type } of records) {
          if (!isElement(target) || target.closest(GLIDE) !== null) continue;
          const svg = target.closest(SPARKLINE);
          if (isSVGElementNamed(svg, "svg") && owned.has(svg)) changed.add(svg);
          else if (type === "childList") tree = true;
        }
        if (tree) discover();
        changed.forEach(take);
      });
      markup.observe(root, { subtree: true, childList: true, attributes: true, attributeFilter: ["style"] });
      discover();
      return () => {
        markup.disconnect();
        for (const svg of owned) {
          release(svg);
          if (ownerOf(svg) === root) svg.querySelector(GLIDE)?.removeAttribute("data-glide");
        }
        owned.clear();
        roots.delete(root);
      };
    },
  };
}
