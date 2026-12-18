/**
 * The measured ink of a polar layer's labels on their rays. The server places each label by the
 * label-width table's estimate and one cap height, its box trimmed to its cap height and the font's
 * descent. Once the client can measure, it writes each label's own ink width and height as `--_w`
 * and `--_h`, which its place's support along the ray reads, and how far its ink's middle lies from
 * its box's middle as `--_ink-dx` and `--_ink-dy`, which its translate takes back, so the middle of
 * the ink itself lands on its ray, a descender or a glyph's side bearing included. A label that
 * wraps to its room sits on its ray by its box, because the canvas measures its text as one line.
 * Past the rim, each line a label's box takes past the frame's gutter above or below the dial grows
 * that gutter by one line, through the layer's `data-room-y`.
 */
import { OUTSIDE_LABEL_ROOM_Y, labelLines } from "../../components/chart/layout/polar-labels";
import { isHTMLElement } from "../dom-node";
import { writeAttribute, writeStyle } from "./chart-dom";

/** Whether the engine trims a text box, as the stylesheet asks it to. */
let trimmed: boolean | undefined;

/** Whether the engine trims a label's box to its cap height and the font's descent. */
function trims(): boolean {
  trimmed ??= CSS.supports("text-box", "trim-both cap text");
  return trimmed;
}

/** One canvas the measures share, made on first use. */
let measuring: CanvasRenderingContext2D | null | undefined;

/** The ink box of a label's text in its own font, from the canvas's text metrics. */
function inkOf(label: HTMLElement): TextMetrics | null {
  if (measuring === undefined) measuring = label.ownerDocument.createElement("canvas").getContext("2d");
  if (measuring === null) return null;
  const style = getComputedStyle(label);
  measuring.font = `${style.fontStyle} ${style.fontWeight} ${style.fontSize} ${style.fontFamily}`;
  return measuring.measureText(label.textContent);
}

/** Whether a label's text runs over more than one line, as a label wrapped to its room does. */
function wraps(label: HTMLElement, box: DOMRect): boolean {
  const line = Number.parseFloat(getComputedStyle(label).lineHeight);
  return line > 0 && box.height > line * 1.5;
}

/**
 * Grows the gutter above and below an outside layer's dial by the lines its labels take past it.
 * A label's room across its ray reads the gutter it keeps without them, so the lines never change
 * the room a label wraps to.
 */
function writeLines(layer: Element): void {
  const view = layer.ownerDocument.defaultView;
  if (view === null || !layer.hasAttribute("data-outside")) return;
  const dial = layer.getBoundingClientRect();
  let reach = 0;
  for (const label of layer.children) {
    const box = label.getBoundingClientRect();
    if (box.width === 0) continue;
    reach = Math.max(reach, dial.top - box.top, box.bottom - dial.bottom);
  }
  // The gutter above and below the dial is the pop and 1.375rem, and a label's line is 1rem.
  const pop = Number.parseFloat(view.getComputedStyle(layer).getPropertyValue("--chart-slice-pop"));
  const rem = Number.parseFloat(view.getComputedStyle(layer.ownerDocument.documentElement).fontSize);
  const room = (pop > 0 ? pop : 0) + OUTSIDE_LABEL_ROOM_Y * rem;
  writeAttribute(layer, "data-room-y", rem > 0 ? (labelLines(reach - room, rem) ?? null) : null);
}

/**
 * Writes a label's ink size and the offset that puts its ink's middle where its box's middle is, or,
 * for a label drawn on a chip, the chip's own size, since the chip is what sits on the ray.
 */
export function writeInk(label: Element, by: "ink" | "box"): void {
  if (!isHTMLElement(label)) return;
  const box = label.getBoundingClientRect();
  if (box.width === 0) return;
  const ink = by === "ink" && !wraps(label, box) ? inkOf(label) : null;
  if (ink === null) {
    writeStyle(label, "--_h", `${box.height.toFixed(2)}px`);
    writeStyle(label, "--_w", `${box.width.toFixed(2)}px`);
    writeStyle(label, "--_ink-dx", null);
    writeStyle(label, "--_ink-dy", null);
    return;
  }
  const width = ink.actualBoundingBoxLeft + ink.actualBoundingBoxRight;
  const height = ink.actualBoundingBoxAscent + ink.actualBoundingBoxDescent;
  // The box runs from the text's origin to its advance, and from its cap height down to the font's
  // descent, where the stylesheet trims it, or down its whole line, whose baseline sits half the
  // leading and the font's ascent below its top. The ink's middle lies this far right and below the
  // box's.
  const baseline = trims()
    ? box.height - ink.fontBoundingBoxDescent
    : (box.height - ink.fontBoundingBoxAscent - ink.fontBoundingBoxDescent) / 2 + ink.fontBoundingBoxAscent;
  const dx = (ink.actualBoundingBoxRight - ink.actualBoundingBoxLeft) / 2 - box.width / 2;
  const dy = baseline + (ink.actualBoundingBoxDescent - ink.actualBoundingBoxAscent) / 2 - box.height / 2;
  writeStyle(label, "--_w", `${width.toFixed(2)}px`);
  writeStyle(label, "--_h", `${height.toFixed(2)}px`);
  writeStyle(label, "--_ink-dx", `${(-dx).toFixed(3)}px`);
  writeStyle(label, "--_ink-dy", `${(-dy).toFixed(3)}px`);
  // The text then starts on a device pixel, so the engine draws its glyphs where the metrics put
  // them instead of snapping them up to half a pixel off the ray.
  const placed = label.getBoundingClientRect();
  const dpr = label.ownerDocument.defaultView?.devicePixelRatio ?? 0;
  const ratio = dpr > 0 ? dpr : 1;
  const offX = (Math.round(placed.left * ratio) - placed.left * ratio) / ratio;
  const offY = (Math.round(placed.top * ratio) - placed.top * ratio) / ratio;
  writeStyle(label, "--_ink-dx", `${(offX - dx).toFixed(3)}px`);
  writeStyle(label, "--_ink-dy", `${(offY - dy).toFixed(3)}px`);
}

/**
 * Measures the labels in a layer and writes each one's ink, or its chip's box, again whenever any of
 * them changes size, as a web font that loads does.
 *
 * @param layer - The layer whose children are the labels.
 * @param by - `"ink"` for bare text, `"box"` for a label drawn on a chip.
 * @returns What stops the watch.
 */
export function watchInk(layer: Element, by: "ink" | "box"): () => void {
  for (const label of layer.children) writeInk(label, by);
  writeLines(layer);
  const view = layer.ownerDocument.defaultView;
  if (view === null) return () => undefined;
  const sizes = new view.ResizeObserver((entries) => {
    for (const { target } of entries) if (target !== layer) writeInk(target, by);
    writeLines(layer);
  });
  sizes.observe(layer);
  for (const label of layer.children) sizes.observe(label);
  return () => {
    sizes.disconnect();
  };
}
