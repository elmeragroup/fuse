/**
 * A SkeletonReveal skeleton pane's DOM half, which every renderer shares: drawing the bones
 * measured from the ghost into the bones layer, and following what changes the ghost between
 * renders. React Fuse's `SkeletonPane` and fuse-effect's skeleton pane mount call these.
 */
import { skeletonClass } from "../../components/skeleton/skeleton-class";
import { cn } from "../../styles/cn";
import { RADIUS_RUNGS } from "../../theme/corners/radius-scale";
import { isHTMLElement, windowOf, windowShowing } from "../dom-node";
import { watchFontSet } from "./skeleton-font-watch";
import { measureGhost } from "./skeleton-measure";
import type { Bone } from "./skeleton-measure";
import { BONE_ATTRIBUTE, BONE_FONT_SIZE_ATTRIBUTE, EXITING_ATTRIBUTE } from "./skeleton-reveal-motion";

/** The attribute on a skeleton whose bones are drawn, which turns off the strike-through fallback. */
export const MEASURED_ATTRIBUTE = "data-measured";
/** The attribute on a ghost element drawn as one block, whose own paint the stylesheet hides. */
export const COVERED_ATTRIBUTE = "data-skeleton-covered";

/**
 * The bar radius, which is the theme's medium corner capped at half the bar so a thin bar stays a
 * pill. It uses the rung's own formula, not `var(--radius-md)`, which reads the corner the document
 * root computed, so a bar takes the corner of the theme scope it is drawn in.
 */
function barRadius(height: number): string {
  return `min(${RADIUS_RUNGS["radius-md"].css}, ${String(height / 2)}px)`;
}

/** Draws bones into the layer, reusing the spans already there so the pulse keeps its phase. */
function drawBones(layer: HTMLElement, bones: readonly Bone[]): void {
  while (layer.children.length > bones.length) layer.lastElementChild?.remove();
  bones.forEach((bone, index) => {
    const existing = layer.children.item(index);
    let span: HTMLElement;
    if (isHTMLElement(existing)) {
      span = existing;
    } else {
      span = layer.ownerDocument.createElement("span");
      // Written as a `slot:` property with a string literal, which the `writtenSlots` scanner reads.
      Object.assign(span.dataset, { slot: "skeleton-reveal-bone" });
      span.setAttribute(BONE_ATTRIBUTE, "");
      // Each bone is a Skeleton: the pulse and the `muted` surface, its corner set inline.
      span.className = cn(skeletonClass, "absolute");
      layer.append(span);
    }
    Object.assign(span.style, {
      left: `${String(bone.x)}px`,
      top: `${String(bone.y)}px`,
      width: `${String(bone.width)}px`,
      height: `${String(bone.height)}px`,
      borderRadius: bone.corners.kind === "block" ? bone.corners.radius : barRadius(bone.height),
    });
    // Read back when the bone leaves, which the reveal times as it times the text it stands for.
    span.setAttribute(BONE_FONT_SIZE_ATTRIBUTE, String(bone.fontSize));
  });
}

/** A skeleton pane's three elements: the pane, the ghost inside it and the bones layer beside it. */
export type SkeletonPaneElements = {
  readonly skeleton: HTMLElement;
  readonly ghost: HTMLElement;
  readonly layer: HTMLElement;
};

/**
 * Measures the ghost and draws its bones, marking the elements drawn as one block. A leaving
 * skeleton is pinned at its last size, so it is skipped: re-measuring it would redraw what is
 * fading out.
 *
 * @param pane - The pane, its ghost and its bones layer.
 */
export function measurePane({ skeleton, ghost, layer }: SkeletonPaneElements): void {
  if (skeleton.hasAttribute(EXITING_ATTRIBUTE)) return;
  const { bones, covered } = measureGhost(ghost, layer);
  for (const element of ghost.querySelectorAll(`[${COVERED_ATTRIBUTE}]`)) {
    if (!covered.has(element)) element.removeAttribute(COVERED_ATTRIBUTE);
  }
  for (const element of covered) {
    if (!element.hasAttribute(COVERED_ATTRIBUTE)) element.setAttribute(COVERED_ATTRIBUTE, "");
  }
  drawBones(layer, bones);
  skeleton.setAttribute(MEASURED_ATTRIBUTE, "");
}

/** What `watchPane` returns: its stop, and a way to drop the ghost changes a measure has read. */
export type PaneWatch = {
  /** Drops the ghost's pending mutation records, after a measure that has read them. */
  readonly takeRecords: () => void;
  readonly stop: () => void;
};

/**
 * Follows what changes the ghost without the renderer drawing the pane again: its size, a part's
 * own state changing its text, an image loading or the document's fonts changing. Each schedules
 * one measure for the next frame. A change to the ghost's DOM schedules one too, or, with
 * `measureMutationsAtOnce`, measures in the observer's callback, before the browser paints, for a
 * renderer that measures nothing after its own commits.
 *
 * @param pane - The pane, its ghost and its bones layer.
 * @param options - Whether a change to the ghost's DOM measures at once.
 * @returns The watch, to drop pending records or stop.
 */
export function watchPane(
  pane: SkeletonPaneElements,
  options: { readonly measureMutationsAtOnce: boolean }
): PaneWatch {
  const { skeleton, ghost } = pane;
  // The pane's own window, which is a same-origin frame's for a pane in one, constructs the
  // observers. Frames come from the window that still shows the pane's document.
  const view = windowOf(skeleton);
  const { ownerDocument } = skeleton;
  let frame = 0;
  const measure = (): void => measurePane(pane);
  const schedule = (): void => {
    const shown = windowShowing(ownerDocument);
    if (shown === null) return;
    shown.cancelAnimationFrame(frame);
    frame = shown.requestAnimationFrame(measure);
  };
  const resize = new view.ResizeObserver(schedule);
  resize.observe(skeleton);
  const mutations = new view.MutationObserver((records) => {
    // The covered marks are the measure's own writes; following them would measure forever.
    if (!records.some((record) => record.attributeName !== COVERED_ATTRIBUTE)) return;
    if (options.measureMutationsAtOnce) {
      measure();
      mutations.takeRecords();
    } else {
      schedule();
    }
  });
  mutations.observe(ghost, { subtree: true, childList: true, characterData: true, attributes: true });
  skeleton.addEventListener("load", schedule, true);
  const unwatchFonts = watchFontSet(skeleton, schedule);
  return {
    takeRecords: () => {
      mutations.takeRecords();
    },
    stop: () => {
      unwatchFonts();
      windowShowing(ownerDocument)?.cancelAnimationFrame(frame);
      resize.disconnect();
      mutations.disconnect();
      skeleton.removeEventListener("load", schedule, true);
    },
  };
}
