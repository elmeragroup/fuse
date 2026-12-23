import { windowOf } from "@elmeragroup/fuse-core/dom/dom-node";

/**
 * The root's own height animation, if one runs.
 *
 * @param root - The reveal's root, which may be in a same-origin frame.
 * @returns The animation of its height, or undefined.
 */
export function heightAnimation(root: HTMLElement): Animation | undefined {
  return root.getAnimations().find((animation) => {
    const effect = animation.effect;
    // A same-origin frame's effects are made by its own window's `KeyframeEffect`.
    return (
      effect instanceof windowOf(root).KeyframeEffect &&
      effect.getKeyframes().some((frame) => "height" in frame)
    );
  });
}
