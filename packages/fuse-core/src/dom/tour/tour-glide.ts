// The glide of a tour's popup from one step's element to the next. Each renderer calls
// `glideTourPopup` when the shown step changes while the popup stays open.

/**
 * Glides `popup` from where it is on screen to the place its positioner moves it to next. The popup
 * is pinned where it is with an inline `translate` the moment the positioner moves to the new anchor.
 * A frame later the pin is released under `data-gliding`, and the `translate` transition in
 * `overlayGlidingPopupClass` eases the popup to its new place. The pin measures the popup's on-screen
 * box, a running glide included, so a fast second step retargets from where the popup is instead of
 * jumping. Scrolling between steps never eases, because only the first move after a step change is
 * pinned.
 *
 * @param popup - The popup, whose parent is the positioner.
 * @returns A function that stops the glide, releasing a pin that is still held.
 */
export function glideTourPopup(popup: HTMLElement): () => void {
  const positioner = popup.parentElement;
  if (positioner === null) {
    return () => undefined;
  }
  const before = popup.getBoundingClientRect();
  let frame = 0;
  const release = (): void => {
    frame = 0;
    popup.setAttribute("data-gliding", "");
    popup.style.removeProperty("transition");
    popup.style.removeProperty("translate");
  };
  // The positioner's style may be rewritten before it moves, so a write that leaves the popup in
  // place keeps the watch going.
  // Both run in one microtask before the next paint, so the measuring never shows.
  const pin = (): void => {
    popup.style.setProperty("transition", "none");
    const pinned = popup.style.getPropertyValue("translate");
    popup.style.removeProperty("translate");
    const after = popup.getBoundingClientRect();
    const x = before.left - after.left;
    const y = before.top - after.top;
    if (Math.abs(x) + Math.abs(y) < 1) {
      if (pinned !== "") {
        popup.style.setProperty("translate", pinned);
      }
      popup.style.removeProperty("transition");
      return;
    }
    observer.disconnect();
    popup.removeAttribute("data-gliding");
    popup.style.setProperty("translate", `${x}px ${y}px`);
    frame = requestAnimationFrame(release);
  };
  const observer = new MutationObserver(pin);
  observer.observe(positioner, { attributes: true, attributeFilter: ["style"] });
  const settle = (event: TransitionEvent): void => {
    if (event.target === popup && event.propertyName === "translate") {
      popup.removeAttribute("data-gliding");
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
