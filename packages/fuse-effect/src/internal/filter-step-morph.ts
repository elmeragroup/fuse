/**
 * The add menu's step morph as a mount on its popup, over core's `createStepMorph`, which React
 * Fuse's `useStepMorph` runs too. The popup's `data-step` reports the step change.
 */
import { createStepMorph } from "@elmeragroup/fuse-core/dom/data-table-filter/step-morph";

import { listenerMount } from "./element-mount";

/**
 * Watches a popup's `data-step` and morphs its size on each change.
 *
 * @param popup - The menu's popup.
 * @returns What stops watching.
 */
const watchStepMorph = (popup: HTMLElement): (() => void) => {
  const view = popup.ownerDocument.defaultView;
  if (view === null) return () => undefined;
  const morph = createStepMorph(popup);
  let lastStep = popup.getAttribute("data-step");
  const steps = new view.MutationObserver(() => {
    const step = popup.getAttribute("data-step");
    if (step === lastStep) return;
    lastStep = step;
    morph.morph();
  });
  steps.observe(popup, { attributes: true, attributeFilter: ["data-step"] });
  popup.addEventListener("transitionend", morph.release);
  return () => {
    steps.disconnect();
    morph.dispose();
    popup.removeEventListener("transitionend", morph.release);
  };
};

/** The step morph as a mount on the add menu's popup. */
export const StepMorph = listenerMount("Fuse.DataTableFilter.StepMorph", watchStepMorph);
