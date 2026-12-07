import type { DensityRoleModule } from "../density-role";

/** The density roles of Timeline's parts. */
export const density: DensityRoleModule = {
  order: 630,
  parts: {
    timeline: "fixed",
    "timeline-item": "fixed",
    "timeline-opposite": "layout",
    "timeline-connector": "fixed",
    "timeline-indicator": "fixed",
    "timeline-lane": "fixed",
    "timeline-mark": "fixed",
    "timeline-content": "layout",
    // The row is a fixed 4px gap and margin around line-tall boxes, each holding a badge that reads
    // no density metric.
    "timeline-badges": "fixed",
    "timeline-badge-line": "fixed",
    "timeline-badge": "fixed",
    "timeline-title": "fixed",
    "timeline-time": "fixed",
    "timeline-description": "fixed",
  },
};
