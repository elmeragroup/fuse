/**
 * The line a label's `text-decoration-line` draws: an underline with its offset, thickness and
 * color, or a line through the text in the text's own fill. `label-layout.ts` reads a label's
 * decoration here, and a span's underline inside it.
 */

import { describeColor } from "./box-paint";
import {
  evaluateLength,
  evaluateLengthOf,
  evaluateNumber,
  inFont,
  normalizeCss,
  readColor,
} from "./css-values";
import type { VariableIndex } from "./css-values";
import type { ColorSpec, NumberSpec, TextLayerSpec } from "./kit-spec";
import type { CoverageNote, LayerStyle } from "./layer-style";

/** A `text-decoration-color` as the kit draws it: in the text's own fill, or in a paint. */
type DecorationColor = { readonly kind: "text" } | { readonly kind: "paint"; readonly color: ColorSpec };

/**
 * Read a decoration's color. `currentcolor` is the text's own color, which Figma's `AUTO` draws, as
 * Link's underline keeps it at rest and under the pointer. Any other value reads as a paint.
 *
 * @param value - The compiled `text-decoration-color`.
 * @param variables - The synced variables.
 * @returns The color, or undefined for one the reader cannot express.
 */
function readDecorationColor(value: string, variables: VariableIndex): DecorationColor | undefined {
  // CSS keywords match ASCII case-insensitively, and the built CSS a capture reads writes `currentColor`.
  if (normalizeCss(value).toLowerCase() === "currentcolor") {
    return { kind: "text" };
  }
  const color = readColor(value, variables);
  return color === undefined ? undefined : { kind: "paint", color };
}

function describeDecorationColor(read: DecorationColor): CoverageNote {
  return read.kind === "text"
    ? { outcome: "literal", detail: "an underline in the text's own color (AUTO)" }
    : describeColor(read.color);
}

/**
 * An underline's thickness as the kit draws it. `atLargest` is the thickness at the largest size a
 * label's font size variable holds, where it differs from `px`. The kit does not draw it.
 */
type Thickness = {
  readonly px: number;
  readonly atLargest?: { readonly px: number; readonly fontSize: number };
};

/**
 * Read an underline's thickness in pixels. An `em` length takes the label's font size (CSS Values
 * 4 §6.1.1). A literal size gives one thickness. A size bound to a variable gives one per mode,
 * and Figma binds no variable to an underline's thickness, so the line draws at the smallest size
 * the variable holds. For the link Button's `max(2px,0.125em)` under `control-text`, that is 2px
 * at the dense 14px. The comfortable 18px computes to 2.25px, which Chromium painted 2px thick at
 * a device scale of 4 on 2026-12-15. Where the smallest and the largest size give one thickness,
 * `atLargest` is absent.
 *
 * @param value - The compiled `text-decoration-thickness`.
 * @param fontSize - The label's font size.
 * @param variables - The synced variables, which hold the sizes a bound font size takes.
 * @returns The thickness, or undefined where the value is no length in pixels at those sizes.
 */
function readThickness(
  value: string,
  fontSize: NumberSpec | undefined,
  variables: VariableIndex
): Thickness | undefined {
  const at = (size: number) => evaluateLength(inFont(value, size));
  if (fontSize?.kind === "literal") {
    const px = at(fontSize.value);
    return px === undefined ? undefined : { px };
  }
  const least = fontSize === undefined ? undefined : variables.minimum(fontSize.variable);
  const most = fontSize === undefined ? undefined : variables.maximum(fontSize.variable);
  if (least === undefined || most === undefined) {
    // No size to take an `em` from, so only a value without one is a length.
    const px = evaluateNumber(value);
    return px === undefined ? undefined : { px };
  }
  const px = at(least);
  const atLargest = at(most);
  if (px === undefined || atLargest === undefined) {
    return undefined;
  }
  return px === atLargest ? { px } : { px, atLargest: { px: atLargest, fontSize: most } };
}

function describeThickness({ px, atLargest }: Thickness): CoverageNote {
  return {
    outcome: "literal",
    detail:
      atLargest === undefined
        ? `an underline ${px}px thick`
        : `an underline ${px}px thick, its thickness at the label's smallest size. Its ${atLargest.px}px at the largest size, ${atLargest.fontSize}px, is not drawn, since Figma binds no variable to an underline's thickness`,
  };
}

/** The line a label's `text-decoration-line` draws: under its text, through it, or none. */
type Decoration = Pick<TextLayerSpec, "underline" | "strikethrough">;

/**
 * Read the line a label's `text-decoration-line` draws. An underline keeps its offset, thickness
 * and color. A Figma text drawn `STRIKETHROUGH` takes neither a thickness nor a color of its own,
 * since Figma holds those only while a text is underlined, and draws its line in the text's own
 * fill at a thickness Figma chooses. So `line-through` maps only where its color is the text's own
 * and its thickness is `auto`, which leaves the thickness to the browser (CSS Text Decoration 4
 * §2.4), as an unset underline thickness keeps Figma's automatic one. Any other line, or two lines
 * at once, stays unmapped.
 */
export function readDecoration(
  style: LayerStyle,
  fontSize: NumberSpec | undefined,
  variables: VariableIndex,
  path: readonly string[]
): Decoration {
  // A line through the text draws only where its color and thickness do, so they read first, and
  // the line stays unmapped where either does not map.
  const through =
    DECORATION_LINES.get(normalizeCss(style.resolved("text-decoration-line") ?? "")) === "line-through";
  const drawsThrough = through && strikes(style, variables, path);
  const line = style.read(
    "text-decoration-line",
    (value) => {
      const read = DECORATION_LINES.get(normalizeCss(value));
      return read === "line-through" && !drawsThrough ? undefined : read;
    },
    (drawn) => ({ outcome: "literal", detail: DRAWN_LINE[drawn] }),
    style.feed(through ? "strikethrough" : "underline", path)
  );
  if (line !== "underline") {
    for (const property of ["text-underline-offset", "text-decoration-thickness", "text-decoration-color"]) {
      if (!through || property === "text-underline-offset") {
        style.mark(property, "dropped", "the cell draws no underline", []);
      }
    }
    return drawsThrough ? { underline: undefined, strikethrough: true } : { underline: undefined };
  }
  // An `em` offset computes to an absolute length where it is declared (CSS Text Decoration 4 §2.8),
  // so it takes the font size of the element whose declaration the label inherits, past any
  // `inherit`, while a percentage, a share of 1em, passes down as one and takes the label's own.
  // Where either size is no length in pixels, an offset that needs it stays unmapped.
  const declared = style.whereValueDeclared("text-underline-offset", "font-size");
  const declaringFont = evaluateLength(declared?.value ?? "");
  const labelFont = fontSize?.kind === "literal" ? fontSize.value : undefined;
  const offsetPixels = (value: string) => {
    const lengths = declaringFont === undefined ? value : inFont(value, declaringFont);
    return labelFont === undefined ? evaluateLength(lengths) : evaluateLengthOf(lengths, labelFont);
  };
  // An `em` the label takes from another element reads that element's font size, which the
  // offset's row then accounts for. The label's own `em` takes its own size, which its type reads.
  const offsetReads =
    declared?.here === false && /[\d.]em\b/.test(style.resolved("text-underline-offset") ?? "")
      ? declared.sources
      : [];
  const underlineColor = style.read(
    "text-decoration-color",
    (value) => readDecorationColor(value, variables),
    describeDecorationColor,
    style.feed("underline", path)
  );
  return {
    underline: {
      offset: style.read(
        "text-underline-offset",
        offsetPixels,
        (offset) => ({ outcome: "literal", detail: `an underline offset of ${offset}px` }),
        style.feed("underline", path),
        offsetReads
      ),
      thickness: style.read(
        "text-decoration-thickness",
        (value) => readThickness(value, fontSize, variables),
        describeThickness,
        style.feed("underline", path)
      )?.px,
      color: underlineColor?.kind === "paint" ? underlineColor.color : undefined,
    },
  };
}

/** The `text-decoration-line` values a label draws, as the kit names them. */
const DECORATION_LINES: ReadonlyMap<string, DecorationLine> = new Map([
  ["none", "none"],
  ["underline", "underline"],
  ["line-through", "line-through"],
]);

/** A line a label draws. */
type DecorationLine = "none" | "underline" | "line-through";

/** How each line a label draws reads in a coverage detail. */
const DRAWN_LINE = {
  none: "no decoration",
  underline: "an underline",
  "line-through": "a line through the text",
} as const satisfies Record<DecorationLine, string>;

/**
 * Read a line through a label's text: whether its color is the text's own and its thickness `auto`.
 * Where either is not, it stays unmapped.
 */
function strikes(style: LayerStyle, variables: VariableIndex, path: readonly string[]): boolean {
  const color = style.read(
    "text-decoration-color",
    (value) => {
      const read = readDecorationColor(value, variables);
      return read?.kind === "text" ? read : undefined;
    },
    () => ({
      outcome: "literal",
      detail: "a line in the text's own color, as Figma draws a line through a text",
    }),
    style.feed("strikethrough", path)
  );
  const thickness = style.read(
    "text-decoration-thickness",
    (value) => (normalizeCss(value) === "auto" ? value : undefined),
    () => ({
      outcome: "literal",
      detail: "the thickness the renderer chooses, as Figma draws a line through a text",
    }),
    style.feed("strikethrough", path)
  );
  const colorOwn = color !== undefined || !style.has("text-decoration-color");
  const thicknessOwn = thickness !== undefined || !style.has("text-decoration-thickness");
  return colorOwn && thicknessOwn;
}
