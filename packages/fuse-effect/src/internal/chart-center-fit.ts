// The fit guard of a polar center's hole, which drops every line but the value, then the value, when
// the text reaches past the hole: core's `watchCenterFit`, on the hole Fuse builds.
import { watchCenterFit } from "@elmeragroup/fuse-core/dom/chart/chart-center-fit";

import { elementMount } from "./element-mount";

/** Keeps the hole's text fitted from its mount on, and writes `data-fit`. */
export const FitCenter = elementMount("Fuse.Chart.FitCenter", watchCenterFit);
