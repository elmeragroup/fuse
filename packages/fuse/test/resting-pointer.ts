/**
 * Resolves once the browser reports the pointer entering a control whose `aria-label` starts with
 * `name`. A browser reports that for a control drawn under a resting pointer some time after it
 * draws it, so a test that expects the control to ignore it waits for the report first. Call it
 * before the control is drawn.
 *
 * @param name - The start of the control's `aria-label`.
 */
export function pointerEntering(name: string): Promise<void> {
  return new Promise((resolve) => {
    const entered = (event: Event) => {
      if (!(event.target instanceof Element)) return;
      if (event.target.getAttribute("aria-label")?.startsWith(name) !== true) return;
      document.removeEventListener("pointerenter", entered, true);
      // In a task of its own, since a promise resolved here continues before the page's own listeners
      // hear the event.
      setTimeout(resolve);
    };
    document.addEventListener("pointerenter", entered, true);
  });
}
