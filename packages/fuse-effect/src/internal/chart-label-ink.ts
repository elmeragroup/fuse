// The measured ink of a polar layer's labels, as React Fuse's `useLabelWidths` writes it on every
// commit: core's `watchInk` on the layer, run again when the view draws a label anew.
import { watchInk } from "@elmeragroup/fuse-core/dom/chart/chart-label-ink";
import { isHTMLElement } from "@elmeragroup/fuse-core/dom/dom-node";

import { elementMount } from "./element-mount";

/** Measures a layer's labels by their ink or by their chip's box, again whenever one changes or redraws. */
const watchLabels = (by: "ink" | "box") => (layer: HTMLElement) => {
  let stop = watchInk(layer, by);
  const view = layer.ownerDocument.defaultView;
  const redraw =
    view === null
      ? null
      : new view.MutationObserver((records) => {
          const fresh = records.some(
            (record) =>
              record.type === "childList" ||
              // A label whose text changes in place keeps its node but not its ink.
              record.type === "characterData" ||
              (isHTMLElement(record.target) && record.target.style.getPropertyValue("--_w") === "")
          );
          if (!fresh) return;
          stop();
          stop = watchInk(layer, by);
        });
  redraw?.observe(layer, { childList: true, subtree: true, characterData: true, attributeFilter: ["style"] });
  return () => {
    redraw?.disconnect();
    stop();
  };
};

/**
 * Measures an axis layer's labels and writes each one's ink, again whenever one changes size, as a
 * web font that loads does, or the view draws a label anew, which drops the ink the runtime wrote.
 */
export const LabelInk = elementMount("Fuse.Chart.LabelInk", watchLabels("ink"));

/** Measures a layer's chip labels, such as a clock Now's, by their chip's box, as `LabelInk` measures ink. */
export const LabelBox = elementMount("Fuse.Chart.LabelBox", watchLabels("box"));
