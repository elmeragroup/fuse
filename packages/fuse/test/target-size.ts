import { expect } from "vitest";

/** WCAG 2.5.8's minimum target, a 24px square around the target's center. */
const TARGET_SIZE = 24;

/**
 * The geometric checks' tolerance: layout rounds lengths to 1/64px, so two targets whose squares
 * touch exactly may measure a hair apart or a hair into each other.
 */
const EPSILON = 0.01;

/**
 * Where the hit-test samples sit: the start of each of the 24px square's 576 pixels, offsets 0 to
 * 23 from its left and top. A later sibling that takes even the square's first or last pixel row or
 * column from the target misses a sample. No sample sits past offset 23, so a neighbor whose square
 * only touches this one takes none of them. Chromium hit-tests a fractional point against a box
 * that starts within the next pixel, too, so a sample at a fractional offset near the far edge would
 * land on such a neighbor. A clip at fractional offsets can pass every sample, so
 * {@link expectUnclipped} measures clips, and {@link expectTargetSize} and
 * {@link expectTargetsApart} measure size and spacing exactly.
 */
const SAMPLES = Array.from({ length: TARGET_SIZE }, (_, index) => index);

/** A computed length in px, `0` for `auto`. */
function lengthOf(value: string): number {
  const parsed = Number.parseFloat(value);
  return Number.isNaN(parsed) ? 0 : parsed;
}

/** Whether the target draws its hit area with an absolutely positioned pseudo-element. */
function hasHitPseudo(target: Element, pseudo: "::before" | "::after"): boolean {
  const area = getComputedStyle(target, pseudo);
  return area.content !== "none" && area.position === "absolute";
}

/**
 * The box a target's pointer events reach: its border box, grown by an absolutely positioned
 * pseudo-element that extends it, as the `hit-area-*` utility's `::before` does for a chip's remove
 * button. The pseudo-element's box comes from its computed insets, which are negative where it
 * reaches past the target, so the visible glyph's size never counts as the target's. The insets
 * place it against the target's padding box, inside the border, as CSS 2 §10.1 places an
 * absolutely positioned box in a positioned parent. So the target must be the pseudo-element's
 * containing block, unscrolled, and not scaled by its own or an ancestor's transform, with insets
 * that resolve to px: an unpositioned target's pseudo-element is placed against a positioned
 * ancestor instead, and this measures it wrongly.
 *
 * @param target - The control.
 * @param pseudo - The pseudo-element that draws the hit area.
 * @returns The hit area's rect.
 */
export function hitAreaOf(target: Element, pseudo: "::before" | "::after" = "::before"): DOMRect {
  const rect = target.getBoundingClientRect();
  if (!hasHitPseudo(target, pseudo)) {
    return rect;
  }
  const area = getComputedStyle(target, pseudo);
  const border = getComputedStyle(target);
  const left = Math.min(rect.left, rect.left + lengthOf(border.borderLeftWidth) + lengthOf(area.left));
  const top = Math.min(rect.top, rect.top + lengthOf(border.borderTopWidth) + lengthOf(area.top));
  const right = Math.max(rect.right, rect.right - lengthOf(border.borderRightWidth) - lengthOf(area.right));
  const bottom = Math.max(
    rect.bottom,
    rect.bottom - lengthOf(border.borderBottomWidth) - lengthOf(area.bottom)
  );
  return new DOMRect(left, top, right - left, bottom - top);
}

/**
 * Assert that a hit area is at least 24px on each side.
 *
 * @param area - The target's hit area.
 * @param label - The assertion label.
 */
function expectTargetSize(area: DOMRect, label: string): void {
  expect(area.width, `${label} target width`).toBeGreaterThanOrEqual(TARGET_SIZE - EPSILON);
  expect(area.height, `${label} target height`).toBeGreaterThanOrEqual(TARGET_SIZE - EPSILON);
}

/** The 24px square centered on a hit area. */
function squareOf(area: DOMRect): DOMRect {
  const centerX = area.left + area.width / 2;
  const centerY = area.top + area.height / 2;
  return new DOMRect(centerX - TARGET_SIZE / 2, centerY - TARGET_SIZE / 2, TARGET_SIZE, TARGET_SIZE);
}

/**
 * Assert that no two targets' 24px squares overlap. Squares whose edges touch exactly pass.
 *
 * @param squares - Each neighboring target's square, centered on it, with the target's name.
 * @param label - The assertion label.
 */
function expectTargetsApart(squares: readonly (readonly [string, DOMRect])[], label: string): void {
  for (const [index, [firstName, a]] of squares.entries()) {
    for (const [secondName, b] of squares.slice(index + 1)) {
      const overlapX = Math.min(a.right, b.right) - Math.max(a.left, b.left);
      const overlapY = Math.min(a.bottom, b.bottom) - Math.max(a.top, b.top);
      expect(
        overlapX > EPSILON && overlapY > EPSILON,
        `${label} ${firstName} and ${secondName} overlap`
      ).toBe(false);
    }
  }
}

/** Whether a computed `contain` value makes the element clip its content to its padding box. */
function containsPaint(contain: string): boolean {
  return /\b(?:paint|strict|content)\b/u.test(contain);
}

/**
 * Whether the element is the containing block of a descendant with this `position`, by CSS 2
 * §10.1 and the properties that make any element one, such as a transform.
 */
function containsPosition(style: CSSStyleDeclaration, position: string): boolean {
  const containsAll =
    style.transform !== "none" ||
    style.perspective !== "none" ||
    style.filter !== "none" ||
    /\b(?:paint|layout|strict|content)\b/u.test(style.contain);
  if (position === "fixed") {
    return containsAll;
  }
  return position !== "absolute" || style.position !== "static" || containsAll;
}

/** The span a clip leaves visible on one axis, in viewport px. */
type ClipSpan = { readonly start: number; readonly end: number };

/**
 * The area an element's clip leaves visible, per axis. An axis whose `overflow` is `visible` has
 * no span, because the element clips nothing on it.
 */
type Clip = { readonly x: ClipSpan | null; readonly y: ClipSpan | null };

/** Whether a computed `overflow` value can show a scrollbar. */
function scrolls(overflow: string): boolean {
  return overflow === "auto" || overflow === "scroll";
}

/**
 * The width of the scrollbar an `overflow` of `auto` or `scroll` reserves on one axis. `clientWidth`
 * and `clientHeight` round to whole pixels and leave out the scrollbar, so a difference of a pixel or
 * more from the padding box is a scrollbar, and a smaller one is rounding.
 */
function gutterOf(padding: number, client: number): number {
  const gutter = padding - client;
  return gutter >= 1 ? Math.round(gutter) : 0;
}

/**
 * The clip one element applies to its descendants: its padding box at subpixel precision, from its
 * border box less its computed border widths, without a scrollbar, on each axis it clips. A
 * vertical scrollbar sits at the inline end, on the left in a right-to-left element, and a
 * horizontal one at the bottom.
 *
 * A target's own clip cuts only its pseudo-element, and the pointer still reaches the target's
 * border and scrollbar, so for the target itself the clip is its border box. The hit area may reach
 * past it only on an axis where the target's `overflow` is `visible`.
 *
 * @param element - The clipping element.
 * @param style - Its computed style.
 * @param paint - Whether `contain: paint` or a `clip-path` clips both axes.
 * @param edge - `"padding"` for an ancestor's clip, `"border"` for the target's own.
 * @returns Its clip, or `null` when it clips neither axis.
 */
function clipOf(
  element: Element,
  style: CSSStyleDeclaration,
  paint: boolean,
  edge: "padding" | "border"
): Clip | null {
  const clipsX = paint || style.overflowX !== "visible";
  const clipsY = paint || style.overflowY !== "visible";
  if (!clipsX && !clipsY) {
    return null;
  }
  const box = element.getBoundingClientRect();
  if (edge === "border") {
    return {
      x: clipsX ? { start: box.left, end: box.right } : null,
      y: clipsY ? { start: box.top, end: box.bottom } : null,
    };
  }
  const left = box.left + lengthOf(style.borderLeftWidth);
  const right = box.right - lengthOf(style.borderRightWidth);
  const top = box.top + lengthOf(style.borderTopWidth);
  const bottom = box.bottom - lengthOf(style.borderBottomWidth);
  const gutterX = scrolls(style.overflowY) ? gutterOf(right - left, element.clientWidth) : 0;
  const gutterY = scrolls(style.overflowX) ? gutterOf(bottom - top, element.clientHeight) : 0;
  const rtl = style.direction === "rtl";
  return {
    x: clipsX ? { start: rtl ? left + gutterX : left, end: rtl ? right : right - gutterX } : null,
    y: clipsY ? { start: top, end: bottom - gutterY } : null,
  };
}

/**
 * Each clip an ancestor applies to the element, with the ancestor it comes from. An ancestor clips
 * the element only when it is on the element's chain of containing blocks, so an absolutely
 * positioned element escapes a clip on a static element between it and its positioned ancestor.
 * `body` and the root pass their `overflow` to the viewport, so the walk stops below them.
 *
 * @param element - The clipped element.
 * @param clippedBy - `"ancestors"` for the element's own box and its box-shadow, which its own clip
 * leaves whole, and `"element-and-ancestors"` for its pseudo-element, which its own clip also cuts
 * where the pseudo-element reaches past the element's border box.
 * @returns Each clip, with the element it comes from.
 */
function clipsOf(
  element: Element,
  clippedBy: "ancestors" | "element-and-ancestors"
): (readonly [Element, Clip])[] {
  const clips: (readonly [Element, Clip])[] = [];
  let position = getComputedStyle(element).position;
  const first = clippedBy === "element-and-ancestors" ? element : element.parentElement;
  for (let ancestor = first; ancestor !== null; ancestor = ancestor.parentElement) {
    if (ancestor === document.body || ancestor === document.documentElement) {
      break;
    }
    const style = getComputedStyle(ancestor);
    if (ancestor !== element && !containsPosition(style, position)) {
      continue;
    }
    if (ancestor !== element) {
      position = style.position;
    }
    const clip = clipOf(
      ancestor,
      style,
      containsPaint(style.contain) || style.clipPath !== "none",
      ancestor === element ? "border" : "padding"
    );
    if (clip !== null) {
      clips.push([ancestor, clip]);
    }
  }
  return clips;
}

/** How far a clip's span cuts a span on the same axis at its start and its end, `0` when it does not. */
function cutOf(span: ClipSpan | null, start: number, end: number): readonly [number, number] {
  return span === null ? [0, 0] : [Math.max(0, span.start - start), Math.max(0, end - span.end)];
}

/**
 * Assert that every ancestor that clips an element leaves a rect whole, such as a target's 24px
 * square or a focus ring's outer edge. A clip at a fractional offset, such as one from 0.5px to
 * 23.5px into a target's square, lets the pointer reach the target at every whole-pixel sample, so
 * only the geometry catches it. The failure names the clipping element by its `data-slot` or tag
 * and gives the cut on each side.
 *
 * @param element - The element the rect belongs to.
 * @param rect - The rect, in viewport coordinates.
 * @param label - The assertion label.
 * @param clippedBy - Whether the element's own clip counts too, as for {@link clipsOf}.
 */
export function expectUnclipped(
  element: Element,
  rect: DOMRect,
  label: string,
  clippedBy: "ancestors" | "element-and-ancestors" = "ancestors"
): void {
  for (const [ancestor, clip] of clipsOf(element, clippedBy)) {
    const [left, right] = cutOf(clip.x, rect.left, rect.right);
    const [top, bottom] = cutOf(clip.y, rect.top, rect.bottom);
    const name = ancestor.getAttribute("data-slot") ?? ancestor.tagName.toLowerCase();
    expect(
      [left, top, right, bottom].every((length) => length <= EPSILON),
      `${label} cut by ${name} by ${JSON.stringify({ left, top, right, bottom })}px`
    ).toBe(true);
  }
}

/**
 * Assert that the pointer reaches the target at every pixel of its 24px square (see
 * {@link SAMPLES}): no ancestor clips the target there and no later sibling covers it. The failure
 * lists the square's offsets the target misses. The target must be in the viewport, where
 * `elementFromPoint` hit-tests.
 *
 * @param target - The control whose target is checked.
 * @param square - The 24px square centered on its hit area.
 * @param label - The assertion label.
 */
function expectTargetSquare(target: Element, square: DOMRect, label: string): void {
  const missed = SAMPLES.flatMap((dy) =>
    SAMPLES.filter((dx) => {
      const hit = document.elementFromPoint(square.left + dx, square.top + dy);
      return hit === null || !target.contains(hit);
    }).map((dx) => `${String(dx)},${String(dy)}`)
  );
  expect(missed, `${label} target misses at these offsets into its square`).toEqual([]);
}

/**
 * Assert each target's size and reach, and that their squares stay apart.
 *
 * @param targets - Neighboring controls, in the viewport.
 * @param label - The assertion label.
 * @param pseudo - The pseudo-element that draws each target's hit area, as for {@link hitAreaOf}.
 * @returns Each target's 24px square, in order.
 */
export function expectTargets(
  targets: readonly Element[],
  label: string,
  pseudo: "::before" | "::after" = "::before"
): DOMRect[] {
  const named = targets.map((target) => {
    const name = target.getAttribute("aria-label") ?? target.textContent;
    const area = hitAreaOf(target, pseudo);
    const square = squareOf(area);
    expectTargetSize(area, `${label} ${name}`);
    expectUnclipped(
      target,
      square,
      `${label} ${name} target`,
      hasHitPseudo(target, pseudo) ? "element-and-ancestors" : "ancestors"
    );
    expectTargetSquare(target, square, `${label} ${name}`);
    return [name, square] as const;
  });
  expectTargetsApart(named, label);
  return named.map(([, square]) => square);
}

/**
 * Assert each target's own box is at least 24px on each side, with the same layout-rounding
 * tolerance as {@link expectTargets}, for targets that need not stay apart, such as unrelated
 * controls rendered side by side.
 *
 * @param targets - The controls.
 * @param label - The assertion label.
 */
export function expectTargetBoxes(targets: readonly Element[], label: string): void {
  for (const target of targets) {
    expectTargetSize(target.getBoundingClientRect(), `${label} ${target.getAttribute("aria-label") ?? ""}`);
  }
}

/**
 * Run a check under each host root font size, restoring the document's own size afterwards.
 *
 * @param roots - The root font sizes in px.
 * @param check - The check, given the root.
 */
export function atHostRoots(roots: readonly number[], check: (root: number) => void): void {
  try {
    for (const root of roots) {
      document.documentElement.style.fontSize = `${root}px`;
      check(root);
    }
  } finally {
    document.documentElement.style.removeProperty("font-size");
  }
}
