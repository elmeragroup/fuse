/**
 * Measures for first-line alignment: where a glyph sits against the first rendered line of a
 * title or a row's label. The oracle is the text's own box and computed line height, never the
 * classes that place the glyph. A `Range` reads how many lines the text wraps to.
 */
import { expect } from "vitest";

/**
 * The host stylesheets a component ships into. `dist/styles.css` carries no preflight, so a
 * bare import is the preflight-free host. A Tailwind consumer's preflight resets boxes in its base
 * layer, below the utilities: it zeroes every margin and padding and displays replaced and
 * embedded media as blocks. `PREFLIGHT_BASE_LAYER` reproduces those resets.
 */
export const HOSTS = ["preflight", "preflight-free"] as const;

/** One host stylesheet. */
export type Host = (typeof HOSTS)[number];

/**
 * Tailwind preflight's base-layer box resets: margins and padding zeroed, and replaced and
 * embedded media displayed as blocks, aligned to the middle.
 */
const PREFLIGHT_BASE_LAYER =
  "@layer base { *, ::before, ::after { margin: 0; padding: 0; } img, svg, video, canvas, audio, iframe, embed, object { display: block; vertical-align: middle; } }";

/**
 * The style text a test mounts for `host`: the preflight reset, or nothing for a bare host.
 *
 * @param host - The host to reproduce.
 * @returns The CSS to put in a `<style>` element.
 */
export function hostCss(host: Host): string {
  return host === "preflight" ? PREFLIGHT_BASE_LAYER : "";
}

/**
 * The viewport y of the middle of an element's border box.
 *
 * @param element - The element to measure.
 * @returns Its vertical center in viewport pixels.
 */
export function centerY(element: Element): number {
  const box = element.getBoundingClientRect();
  return box.top + box.height / 2;
}

/**
 * The viewport y of the middle of an element's first line box: its top plus half its computed line
 * height. A text rect from a `Range` spans the font's ascent and descent, and Chromium floors the
 * leading above it to a whole pixel, so the rect's middle sits less than 1px above the line box's
 * middle, by an amount that depends on the font. The line box's middle does not.
 *
 * @param element - A block of text with no top padding or border, such as a title.
 * @returns The middle of its first line box in viewport pixels.
 */
export function firstLineCenterY(element: Element): number {
  return element.getBoundingClientRect().top + Number.parseFloat(getComputedStyle(element).lineHeight) / 2;
}

/**
 * An element's rendered lines of text, the first text rect on each, read through a DOM `Range`.
 *
 * @param element - The element whose text to read, such as a title.
 * @returns One rect per line, top to bottom.
 */
export function titleLines(element: Element): DOMRect[] {
  const range = document.createRange();
  range.selectNodeContents(element);
  const lines = new Map<number, DOMRect>();
  for (const rect of range.getClientRects()) {
    if (!lines.has(Math.round(rect.top))) lines.set(Math.round(rect.top), rect);
  }
  return [...lines.values()];
}

/**
 * Checks that a row's label shows whole and wraps, and that each of `parts` centers on the label's
 * first line. The label is the row's one child not hidden from assistive technology. Its text fits
 * its box, so nothing cuts it, and its last line ends below its first.
 *
 * @param row - The row to measure.
 * @param parts - The row's other parts. A missing part fails the check.
 */
export function expectWholeOnFirstLine(row: Element, parts: ReadonlyArray<Element | null | undefined>): void {
  const label = row.querySelector(":scope > :not([aria-hidden])");
  if (label === null) {
    throw new Error("expected a label");
  }
  const text = document.createRange();
  text.selectNodeContents(label);
  const lines = [...text.getClientRects()];
  const first = lines[0];
  const last = lines.at(-1);
  if (first === undefined || last === undefined) {
    throw new Error("expected label text");
  }
  expect(label.scrollWidth).toBeLessThanOrEqual(label.clientWidth);
  expect(last.bottom).toBeGreaterThan(first.bottom);
  const line = firstLineCenterY(label);
  for (const part of parts) {
    if (part === null || part === undefined) {
      throw new Error("expected each part");
    }
    expect(Math.abs(centerY(part) - line)).toBeLessThanOrEqual(0.5);
  }
}
