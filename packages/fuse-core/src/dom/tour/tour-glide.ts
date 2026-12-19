// The glide of a tour's popup from one step's element to the next. Each renderer calls
// `glideTourPopup` when the shown step changes while the popup stays open.

/** Whether the popup's `translate` transition is still running. */
function translating(popup: HTMLElement): boolean {
  return popup
    .getAnimations()
    .some((animation) => animation instanceof CSSTransition && animation.transitionProperty === "translate");
}

/**
 * Glides `popup` from where it is on screen to the place its positioner moves it to next. The popup
 * is pinned where it is painted with an inline `translate` the moment the positioner moves to the
 * new anchor. A frame later the pin is released under `data-gliding`, and the `translate`
 * transition in `overlayGlidingPopupClass` eases the popup to its new place. The pin measures the
 * popup's painted box, a running glide included, so a fast second step retargets from where the
 * popup is instead of jumping.
 *
 * The positioner can move again before the glide ends, as it does when the next step's element
 * leaves the popup no room and the step shifts onto it a commit later. Each such move pins the popup
 * again where it is painted and glides on from there, so no frame draws the popup at the first
 * place plus the second move. Once the glide ends the watch stops, so scrolling between steps never
 * eases.
 *
 * @param popup - The popup, whose parent is the positioner.
 * @returns A function that stops the glide, releasing a pin that is still held.
 */
export function glideTourPopup(popup: HTMLElement): () => void {
  const positioner = popup.parentElement;
  if (positioner === null) {
    return () => undefined;
  }
  // The popup moves with the positioner and its own `translate`. A move of the positioner shows in
  // the popup's box at once, before it paints, so the painted box is the box less that move.
  let painted = popup.getBoundingClientRect();
  let placed = positioner.getBoundingClientRect();
  let frame = 0;
  let moved = false;
  const release = (): void => {
    frame = 0;
    popup.setAttribute("data-gliding", "");
    popup.style.removeProperty("transition");
    popup.style.removeProperty("translate");
  };
  // The positioner's style may be rewritten without a move, so a write that leaves it in place keeps
  // the watch going. The measuring runs in one microtask before the next paint, so it never shows.
  const pin = (): void => {
    const next = positioner.getBoundingClientRect();
    const dx = next.left - placed.left;
    const dy = next.top - placed.top;
    if (Math.abs(dx) + Math.abs(dy) < 1) {
      return;
    }
    placed = next;
    const box = popup.getBoundingClientRect();
    if (moved) {
      painted = new DOMRect(box.left - dx, box.top - dy, box.width, box.height);
    }
    moved = true;
    popup.style.setProperty("transition", "none");
    popup.style.removeProperty("translate");
    const after = popup.getBoundingClientRect();
    const x = painted.left - after.left;
    const y = painted.top - after.top;
    popup.removeAttribute("data-gliding");
    if (Math.abs(x) + Math.abs(y) < 1) {
      popup.style.removeProperty("transition");
      return;
    }
    popup.style.setProperty("translate", `${x}px ${y}px`);
    cancelAnimationFrame(frame);
    frame = requestAnimationFrame(release);
  };
  const observer = new MutationObserver(pin);
  observer.observe(positioner, { attributes: true, attributeFilter: ["style"] });
  const settle = (event: TransitionEvent): void => {
    // A retarget cancels the running glide and starts the next one, so the glide ends only once no
    // pin is held and no `translate` transition runs.
    if (event.target === popup && event.propertyName === "translate" && frame === 0 && !translating(popup)) {
      popup.removeAttribute("data-gliding");
      observer.disconnect();
    }
  };
  popup.addEventListener("transitionend", settle);
  popup.addEventListener("transitioncancel", settle);
  return () => {
    observer.disconnect();
    cancelAnimationFrame(frame);
    popup.removeEventListener("transitionend", settle);
    popup.removeEventListener("transitioncancel", settle);
    if (frame !== 0) {
      release();
    }
  };
}
