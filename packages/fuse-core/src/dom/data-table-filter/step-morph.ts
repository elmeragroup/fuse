/**
 * The add menu's step morph, which both renderers run: the popup's width and height transition
 * when its step changes, from the field list to an editor and back, and only then, so a keystroke
 * that grows or shrinks the list snaps. Base UI measures a popup only when its payload changes, and
 * the kit's menu has no payload, so each renderer reports the step change itself.
 */

/** The popup's two morphed dimensions. */
const MORPHED = ["width", "height"] as const;

type Dimension = (typeof MORPHED)[number];

type Size = Readonly<Record<Dimension, number>>;

/** A dimension's inline value while the morph pins it, and the consumer's own that it replaced. */
type Pin = { readonly own: string; readonly pinned: string };

/** Whether a transitioned property is one the morph pins. */
function isMorphed(name: string): name is Dimension {
  return MORPHED.some((dimension) => dimension === name);
}

/** A popup's step morph. */
export type StepMorph = {
  /**
   * Morphs from the size the popup had before its step changed to its size now. Call it after the
   * new step has rendered and before it paints.
   */
  readonly morph: () => void;
  /**
   * Hands a dimension back to the content, or to the consumer's own inline value, when its own
   * transition ends, so a later keystroke snaps. Only `transitionend`: a canceled transition is one
   * a newer morph replaced.
   */
  readonly release: (event: TransitionEvent) => void;
  /**
   * Hands both dimensions back and stops watching the popup's size. React runs this also as it hides
   * a tree it keeps, such as an inactive `Activity`, so a pin left here would outlive its morph.
   */
  readonly dispose: () => void;
};

/**
 * Starts a step morph on a popup. A ResizeObserver keeps the popup's settled size, which it
 * reports after layout, so at a step change the morph still reads the size from before it. The
 * dimensions leave the transition list while the morph measures and pins its start, since the
 * field list's width is a length that would otherwise run a transition of its own, which the end
 * value cancels before any `transitionend` releases the pin. A Back right after a drill starts from
 * where the running morph has got to, and a dimension the central reduced-motion rule leaves out of
 * the transition list is never pinned.
 *
 * @param popup - The menu's popup.
 * @returns The morph.
 */
export function createStepMorph(popup: HTMLElement): StepMorph {
  const view = popup.ownerDocument.defaultView;
  if (view === null) {
    return { morph: () => undefined, release: () => undefined, dispose: () => undefined };
  }
  const pins = new Map<Dimension, Pin>();
  // An inline value the consumer wrote over a pin stays.
  const unpin = (dimension: Dimension) => {
    const pin = pins.get(dimension);
    pins.delete(dimension);
    if (pin !== undefined && popup.style[dimension] === pin.pinned) {
      popup.style[dimension] = pin.own;
    }
  };
  const unpinAll = () => {
    for (const dimension of MORPHED) {
      unpin(dimension);
    }
  };
  let lastSize: Size | null = null;
  const resizes = new view.ResizeObserver(() => {
    if (pins.size === 0) {
      lastSize = { width: popup.offsetWidth, height: popup.offsetHeight };
    }
  });
  resizes.observe(popup);
  const morph = () => {
    const transitioned = view
      .getComputedStyle(popup)
      .transitionProperty.split(",")
      .map((property) => property.trim());
    const ownProperty = popup.style.transitionProperty;
    popup.style.transitionProperty =
      transitioned.filter((property) => !isMorphed(property)).join(", ") || "none";
    const from = pins.size > 0 ? popup.getBoundingClientRect() : lastSize;
    unpinAll();
    const to: Size = { width: popup.offsetWidth, height: popup.offsetHeight };
    lastSize = to;
    // Before the first settled size there is nothing to morph from.
    const start = from ?? to;
    const morphing = MORPHED.filter(
      (dimension) => transitioned.includes(dimension) && Math.abs(start[dimension] - to[dimension]) >= 0.5
    );
    const own = { width: popup.style.width, height: popup.style.height };
    for (const dimension of morphing) {
      popup.style[dimension] = `${String(start[dimension])}px`;
    }
    // Reading the size commits the start values, so the end values transition from them.
    popup.getBoundingClientRect();
    popup.style.transitionProperty = ownProperty;
    for (const dimension of morphing) {
      popup.style[dimension] = `${String(to[dimension])}px`;
      pins.set(dimension, { own: own[dimension], pinned: popup.style[dimension] });
    }
  };
  const release = (event: TransitionEvent) => {
    if (event.target === popup && isMorphed(event.propertyName)) {
      unpin(event.propertyName);
    }
  };
  const dispose = () => {
    resizes.disconnect();
    unpinAll();
  };
  return { morph, release, dispose };
}
