/**
 * What a polar Root shares with its family's model: the model's contract, the drawings its marks
 * draw and the numbers its center prints. Each renderer builds its readout over the model's
 * `reader` and its own kernel, so the model holds no renderer's state.
 */
import type { ItemSource } from "./chart-polar-item";
import type { PaintedAngles } from "./chart-polar-painted";
import type { SeriesTableContext } from "./chart-series-table";
import type { EmphasisEntry } from "./chart-store";
import type { OptionOrder, TextContext } from "./chart-text";
import type { ChartConfig, ChartX } from "./chart-types";
import type { FormattedText } from "./format/formatted-text";
import type { ValueFormat } from "./format/value-format";
import type { ClockSlots } from "./layout/clock-path";
import type { IssueRecord } from "./layout/errors";
import type { SliceAngles } from "./layout/pie";
import type { PolarPoint, Sweep } from "./layout/polar-angle";
import type { RingBand } from "./layout/rings";

/**
 * What a polar Table builds its table from: a series model's words over its keys, as the radar and
 * the clock list them, or the items with their shares, as a pie and a radial chart list them. The
 * Table part builds it, so a Root with no Table never builds one.
 */
export type PolarTableInput<Icon = unknown> =
  | { readonly kind: "series"; readonly context: SeriesTableContext; readonly keys: readonly string[] }
  | {
      readonly kind: "items";
      readonly source: ItemSource<Icon>;
      /** Each row's share in percent at some digits, or null where it has none. */
      readonly shares: (digits: number) => (number | null)[];
    };

/** The polar families. */
export type PolarFamily = "pie" | "radial" | "radar" | "clock";

/** A ray from the center, in degrees and in units of the outer radius. */
export type PolarRay = { readonly angle: number; readonly radius: number };

/** An option and the series in it, as a pointer or a key reaches them. */
export type PolarSlot = { readonly slot: number; readonly near: number | null };

/**
 * What a renderer builds a family's readout from: the items with their shares, as a pie and a
 * radial chart step through them, or a series model's words, as a radar and a clock do.
 */
export type PolarReader<Icon = unknown> =
  | { readonly kind: "items"; readonly source: ItemSource<Icon>; readonly empty: boolean }
  | {
      readonly kind: "series";
      readonly context: TextContext<Icon>;
      /** The config a part's `dataKey` must name. */
      readonly known: ChartConfig<Icon>;
    };

/** What a polar family hands its Root: its geometry, its words, its pick, its table and its reader. */
export type PolarModel<Icon = unknown> = {
  readonly family: PolarFamily;
  /** The whole sweep, whose box the cell keeps: a gauge's empty part included. */
  readonly sweep: Sweep;
  /** The options the listbox steps through: a pie's items, a radial chart's rings or a radar's spokes. */
  readonly count: number;
  /** Each option's key, which a mark renders and tweens under. */
  readonly keys: readonly string[];
  /** Whether no datum draws, which Empty shows and which leaves the listbox out. */
  readonly empty: boolean;
  /** The generated description, as spoken text. */
  readonly description: string;
  /**
   * Which key help the family reads: the pie and radial map, the cartesian map a radar shares, or
   * the clock's, whose PageUp and PageDown move one label unit.
   */
  readonly instructions: "polar" | "cartesian" | "clock";
  /** The listbox's orientation, "vertical" for pie and radial and "horizontal" for radar. */
  readonly orientation: "horizontal" | "vertical";
  /**
   * Whether the arrows wrap past the last option. A pie's and a radar's do, and a radial chart's
   * rings do not.
   */
  readonly wrap: boolean;
  /** How many series the Up and Down focus cycles through after "all series", 0 for none. */
  readonly series: number;
  /**
   * The option PageUp or PageDown reaches from an option, one label unit away, or null for a family
   * whose map lets them propagate.
   */
  readonly page: ((index: number, direction: 1 | -1) => number) | null;
  /** An option's spoken name. */
  readonly optionName: (
    index: number,
    focus: number,
    order: OptionOrder,
    emphasis: { readonly [key: string]: EmphasisEntry }
  ) => string;
  /**
   * The option and series under a point, in units of the outer radius from the center, or null
   * where nothing picks.
   *
   * @param point - The point.
   * @param pixels - CSS pixels per unit, the device pixel ratio, the slice angles a frame painted
   *   at rest, which the pie picks over, undefined while a mark tweens, and the series the pointer
   *   holds.
   */
  readonly pick: (
    point: PolarPoint,
    pixels: {
      readonly scale: number;
      readonly dpr: number;
      readonly painted?: PaintedAngles | undefined;
      /**
       * The series the pointer holds, which a series pick keeps unless another is nearer by more
       * than 0.06 of the outer radius.
       */
      readonly near?: number | null | undefined;
      /** Whether the held series stays while it has a reading, as it does a moment after it changes. */
      readonly nearFirm?: boolean | undefined;
    }
  ) => PolarSlot | null;
  /** The ray the tooltip rests on for an option and a series, or null when nothing draws there. */
  readonly ray: (index: number, near: number | null) => PolarRay | null;
  /** The config key Enter or a plot press selects under a LegendToggleGroup, or null where none applies. */
  readonly selectKey: (index: number, focus: number) => string | null;
  /** Every config key a selection may name. */
  readonly selectable: readonly string[];
  /** What the family's Table builds the rows it lists from, which only a Table part reads. */
  readonly table: PolarTableInput<Icon>;
  /** What the renderer builds the family's readout from, once per model. */
  readonly reader: PolarReader<Icon>;
  /** The data rules the rows broke, with their production fallback already applied. */
  readonly issues: readonly IssueRecord[];
  /** What the family's marks draw. */
  readonly drawing: PolarDrawing<Icon>;
};

/** A pie's or a radial chart's model, whose readout steps through its items. */
export type ItemModel<Icon = unknown> = PolarModel<Icon> & {
  readonly reader: Extract<PolarReader<Icon>, { readonly kind: "items" }>;
};

/** A radar's or a clock's model, whose readout is the cartesian series readout. */
export type SeriesModel<Icon = unknown> = PolarModel<Icon> & {
  readonly reader: Extract<PolarReader<Icon>, { readonly kind: "series" }>;
};

/**
 * What a family's marks draw: a pie's slices or a radial chart's rings, each with the numbers its
 * center prints, a radar's spokes and series, or a clock's slots and series.
 */
export type PolarDrawing<Icon = unknown> =
  | { readonly kind: "pie"; readonly pie: PieDrawing; readonly center: CenterModel }
  | { readonly kind: "radial"; readonly radial: RadialDrawing; readonly center: CenterModel }
  | { readonly kind: "radar"; readonly radar: RadarDrawing }
  | { readonly kind: "clock"; readonly clock: ClockDrawing<Icon> };

/** One series a clock draws, in config order. */
export type ClockSeries = {
  readonly key: string;
  /** The series' place among the config keys, which focus, selection and highlight name. */
  readonly index: number;
  /**
   * The series paint: a role, a role list's first stop, a scale's middle step or a threshold's
   * lower side.
   */
  readonly paint: string;
  /** A role list's stops from the tip to the base. */
  readonly stops: readonly string[] | undefined;
  /**
   * A scale's or a threshold's steps, lowest first, each with the radius where it starts, the first
   * at the hole: a curve's gradient turns hard at each radius. Null for one paint.
   */
  readonly steps: readonly { readonly paint: string; readonly from: number }[] | null;
  /** Each reading's step, 0 for the lowest, which a wedge, a dot or the active dot paints in. */
  readonly stepAt: readonly number[];
  readonly stack: string | undefined;
  readonly slots: ClockSlots;
  /** The numbers the series rests on: 1, then each slot's start and end angle, base radius and tip. */
  readonly rest: readonly number[];
  /** Each slot's reading, or null. */
  readonly values: readonly (number | null)[];
  /** Every slot, which a Column decimates by M4 to the drawn dial's circumference past 2,000. */
  readonly shown: readonly number[];
};

/** One label round a clock dial: where it sits, what it reads and from which width it shows. */
export type ClockLabel = {
  /** Its angle in degrees: an hour's slot start, or the middle of a weekday's or a month's span. */
  readonly angle: number;
  /** Its unit's start instant, which an AngleAxis `format` prints. */
  readonly start: number;
  /** Its unit: an hour, a day or a month. */
  readonly unit: "hour" | "day" | "month";
  readonly text: FormattedText;
  /** The narrowest container width it shows at, "always" for the cycle's first, or "none". */
  readonly visibility: number | "always" | "none";
};

/** What a clock's parts draw: its slots, its radius scale and its series. */
export type ClockDrawing<Icon = unknown> = {
  readonly count: number;
  /** Each slot's start instant. */
  readonly starts: readonly number[];
  /**
   * Each slot's wall clock offset from the cycle's start, a repeated wall clock marked as its second
   * pass, which pairs a slot with its twin on another cycle, so a switch between a 24- and a 25-hour
   * day tweens each hour to its new angle.
   */
  readonly pairs: readonly string[];
  /** The hole's radius as a share of the outer radius. */
  readonly inner: number;
  readonly scale: "radial" | "linear";
  /** The radius domain, its minimum at the hole and its maximum at the rim. */
  readonly domain: readonly [number, number];
  /** The ring values, the domain's own ticks. */
  readonly ticks: readonly number[];
  /** The radius of a value, under the Root's scale, extrapolated past the domain. */
  readonly radius: (value: number) => number;
  /** The radius of 0 when the domain spans it, where the solid zero ring sits, or null. */
  readonly zero: number | null;
  readonly series: readonly ClockSeries[];
  /** The cycle's labels: hours round a day, weekdays round a week, months round a year. */
  readonly labels: readonly ClockLabel[];
  /**
   * The visibility each label takes for texts of its own, in the labels' order, thinned by stride
   * as the cycle's labels are for theirs, which an AngleAxis `format` prints.
   */
  readonly fitLabels: (texts: readonly string[]) => readonly (number | "always" | "none")[];
  /** The angle of Root's `now` and its slot, or null when `now` lies outside the cycle. */
  readonly now: { readonly slot: number; readonly angle: number } | null;
  /** The first series' format, which the RadiusAxis prints its ticks in. */
  readonly format: ValueFormat;
  /** How stacks combine, which decides whether a Line or an Area may paint by value. */
  readonly stackOffset: "diverging" | "expand";
  /** Root's `yBaseline`, which a Column and an Area need at "zero". */
  readonly baseline: "zero" | "none";
  /** The series model and its words, which the value parts read. */
  readonly text: TextContext<Icon>;
  /** The slot of an x, or -1 when no slot holds it. */
  readonly slotOf: (x: ChartX) => number;
};

/** One series a radar draws, in config order. */
export type RadarSeries = {
  readonly key: string;
  /** The series' place among the config keys, which focus, selection and highlight name. */
  readonly index: number;
  readonly paint: string;
  /** A role list's stops from the tip to the base. */
  readonly stops: readonly string[] | undefined;
  /** Each spoke's reading, or null where it is missing. */
  readonly values: readonly (number | null)[];
  /** Each spoke's quality: an estimated spoke dashes and hatches beside it, a missing one draws nothing. */
  readonly qualities: readonly ("estimated" | "corrected" | "missing" | undefined)[];
};

/** What a radar's parts draw: its spokes, its radius domain and its series. */
export type RadarDrawing = {
  /** The spoke count. */
  readonly count: number;
  /** Each spoke's label. */
  readonly labels: readonly FormattedText[];
  /** The radius domain, its minimum at the center and its maximum at the rim. */
  readonly domain: readonly [number, number];
  /** The ring values, the domain's own ticks. */
  readonly ticks: readonly number[];
  /** The radius of 0 when the domain reaches below it, where the solid zero ring sits, or null. */
  readonly zero: number | null;
  readonly series: readonly RadarSeries[];
  /** The first series' format, which the RadiusAxis prints its ticks in. */
  readonly format: ValueFormat;
};

/** The numbers a center prints, per item and with nothing active. */
export type CenterModel = {
  /** An item's visible label from config, Other's for the folded slice, or null past the items. */
  readonly label: (index: number) => string | null;
  /** An item's reading, its sign kept, or null for a missing one. */
  readonly value: (index: number) => number | null;
  /** An item's format. */
  readonly format: (index: number) => ValueFormat;
  /** The total with nothing active, or null when the items' formats differ. */
  readonly total: { readonly value: number; readonly format: ValueFormat } | null;
  /** An item's share in percent at `digits`: a slice in the pie's one set, a ring over its maximum. */
  readonly share: (index: number, digits: number) => number | null;
  /** The share with nothing active: a gauge's total over `max`, the rings' sum over their maxima, or null. */
  readonly totalShare: (digits: number) => number | null;
  /** An item's maximum: a gauge's `max`, a ring's own, or null. */
  readonly max: (index: number) => number | null;
  /** The maximum with nothing active: a gauge's `max`, the sum of the rings' maxima, or null. */
  readonly totalMax: number | null;
};

/** One ring a radial chart draws, the first outermost. */
export type RadialRing = {
  /** The item's key, a category, or `OTHER_KEY` and its place for a category config lacks. */
  readonly key: string;
  readonly paint: string;
  /** A role list's stops from the tip to the base, which paint along the sweep. */
  readonly stops: readonly string[] | undefined;
  /** The category's place among the config keys, which selection and highlight name, or -1. */
  readonly series: number;
  readonly quality: "estimated" | "corrected" | "missing" | undefined;
  /** The ring's place: its center line's radius, its band and its stroke at the default fill. */
  readonly band: RingBand;
  /** The angle its value fills at rest, never past the sweep. */
  readonly angle: number;
  /** Whether its value passes an explicit maximum. */
  readonly over: boolean;
};

/** What a radial chart's parts draw. */
export type RadialDrawing = {
  readonly sweep: Sweep;
  /** The hole's radius as a share of the outer radius. */
  readonly innerRadius: number;
  readonly rings: readonly RadialRing[];
};

/** One slice a pie draws: a kept category or Other, in sweep order. */
export type PieSlice = {
  /** The item's key, a category or `OTHER_KEY`. */
  readonly key: string;
  readonly label: FormattedText;
  /** The color role the slice paints with, which decides whether its label fits inside. */
  readonly role: string;
  /** The slice's paint, the consumer's per-key property first. */
  readonly paint: string;
  /** A role list's stops from the tip to the base, which paint from the rim to the hole. */
  readonly stops: readonly string[] | undefined;
  /** The category's place among the config keys, which selection and highlight name, or -1. */
  readonly series: number;
  /** The slice's angles at rest, before the rim floor, or null where it draws no arc. */
  readonly angles: SliceAngles | null;
  /** The value the slice draws: the sum of its readings above 0, so 0 where it draws no arc. */
  readonly value: number;
  /** The reading's quality: an estimated slice draws hatched, and a missing one draws no arc. */
  readonly quality: "estimated" | "corrected" | "missing" | undefined;
};

/** What a pie's parts draw and print. */
export type PieDrawing = {
  /** The whole sweep, which the Track fills. */
  readonly track: Sweep;
  /** The sweep the slices fill: the whole sweep, or a gauge's total's share of it. */
  readonly fill: Sweep;
  /** The hole's radius as a share of the outer radius. */
  readonly innerRadius: number;
  readonly slices: readonly PieSlice[];
  /** Whether a gauge's total passes its maximum. */
  readonly over: boolean;
  /** A slice's share in the pie's one largest-remainder set at `digits`, or null. */
  readonly share: (index: number, digits: number) => number | null;
  /** Whether a category's row folds into Other, which a category with no row never does. */
  readonly folds: (category: string) => boolean;
};

/**
 * A pick at a client point. `held` is what the pointer holds now: within 2 CSS px of it, along the
 * pointer's arc or its radius, the pick keeps the held option, and it keeps the held series unless
 * another lies nearer by more than 0.06 of the outer radius.
 */
export type PolarPickAt = (clientX: number, clientY: number, held?: PolarHeld | null) => PolarSlot | null;

/** What a pointer holds: its option and series, and whether its series changed a moment ago. */
export type PolarHeld = PolarSlot & { readonly firm: boolean };

/** What produced the current model: the first render, or new data. */
export type PolarUpdate = { readonly kind: "initial" | "data" };

/** The option move a key makes in a family's map. */
export type PolarStep = "next" | "previous" | "first" | "last";

/**
 * The option move a key makes in a family's map: Left and Right, Up and Down where the family has no
 * series, Home and End.
 *
 * @param model - The family's model.
 * @param key - The key.
 * @returns The step, or undefined for a key the map leaves alone.
 */
export function stepOf(model: PolarModel, key: string): PolarStep | undefined {
  switch (key) {
    case "ArrowRight":
      return "next";
    case "ArrowLeft":
      return "previous";
    case "ArrowDown":
      return model.series > 0 ? undefined : "next";
    case "ArrowUp":
      return model.series > 0 ? undefined : "previous";
    case "Home":
      return "first";
    case "End":
      return "last";
    default:
      return undefined;
  }
}

/**
 * The option a step reaches from `index`, wrapping where the family wraps.
 *
 * @param model - The family's model.
 * @param index - The option it steps from.
 * @param step - The step.
 * @returns The option it reaches.
 */
export function stepped(model: PolarModel, index: number, step: PolarStep): number {
  const last = model.count - 1;
  switch (step) {
    case "first":
      return 0;
    case "last":
      return last;
    case "next":
      return index >= last ? (model.wrap ? 0 : last) : index + 1;
    case "previous":
      return index <= 0 ? (model.wrap ? last : 0) : index - 1;
  }
}

/**
 * A pie's drawing, which only a pie model holds.
 *
 * @param model - The Root's model.
 * @returns The drawing, or null under a family that draws no pie, where a shared part renders nothing.
 */
export function pieDrawingOf(model: PolarModel): PieDrawing | null {
  return model.drawing.kind === "pie" ? model.drawing.pie : null;
}

/**
 * A pie's drawing, for a part only a pie holds.
 *
 * @param model - The Root's model, a pie's, as `usePolarContext` admitted the part under a pie only.
 * @param part - The part, which a defect names.
 * @returns The drawing.
 * @throws When the model holds no pie, a defect.
 */
export function pieDrawingIn(model: PolarModel, part: string): PieDrawing {
  const pie = pieDrawingOf(model);
  if (pie === null) throw new Error(`${part} read a ${model.family} model, which holds no pie.`);
  return pie;
}

/**
 * A radial chart's drawing, which only a radial model holds.
 *
 * @param model - The Root's model.
 * @returns The drawing, or null under another family.
 */
export function radialDrawingOf(model: PolarModel): RadialDrawing | null {
  return model.drawing.kind === "radial" ? model.drawing.radial : null;
}

/**
 * The numbers a pie's or a radial chart's center prints.
 *
 * @param model - The Root's model.
 * @returns The center's numbers, or null under a family with no center.
 */
export function centerOf(model: PolarModel): CenterModel | null {
  return model.drawing.kind === "pie" || model.drawing.kind === "radial" ? model.drawing.center : null;
}

/**
 * A clock's drawing, for a part only a clock holds.
 *
 * @param model - The Root's model, a clock's, as `usePolarContext` admitted the part.
 * @param part - The part, which a defect names.
 * @returns The drawing.
 * @throws When the model holds no clock, a defect.
 */
export function clockDrawingIn<Icon>(model: PolarModel<Icon>, part: string): ClockDrawing<Icon> {
  if (model.drawing.kind !== "clock")
    throw new Error(`${part} read a ${model.family} model, which holds no clock.`);
  return model.drawing.clock;
}

/**
 * A radar's drawing, for a part only a radar holds.
 *
 * @param model - The Root's model, a radar's, as `usePolarContext` admitted the part.
 * @param part - The part, which a defect names.
 * @returns The drawing.
 * @throws When the model holds no radar, a defect.
 */
export function radarDrawingIn(model: PolarModel, part: string): RadarDrawing {
  if (model.drawing.kind !== "radar")
    throw new Error(`${part} read a ${model.family} model, which holds no radar.`);
  return model.drawing.radar;
}

/**
 * A radial chart's drawing, for a part only a radial chart holds.
 *
 * @param model - The Root's model, a radial chart's, as `usePolarContext` admitted the part.
 * @param part - The part, which a defect names.
 * @returns The drawing.
 * @throws When the model holds no rings, a defect.
 */
export function radialDrawingIn(model: PolarModel, part: string): RadialDrawing {
  const radial = radialDrawingOf(model);
  if (radial === null) throw new Error(`${part} read a ${model.family} model, which holds no rings.`);
  return radial;
}
