import { mkdirSync, writeFileSync } from "node:fs";
import { join } from "node:path";

import {
  compileChartCss,
  compileStandaloneCss,
  writeCoreSheets,
} from "@elmeragroup/fuse-core/scripts/core-css";
import { generateDemoStageDensityCss } from "@elmeragroup/fuse-core/theme/generate-demo-stage-css";

import { BROWSER_FLOOR } from "./browser-floor";
import { TOOLING_ONLY_CSS_ENTRIES } from "./entries";
import { packageRootFromScript } from "./paths";

type ToolingOnlyCssFile = (typeof TOOLING_ONLY_CSS_ENTRIES)[number]["distFile"];

// Keyed by the entry list, so a generator without an entry (which the publish `.npmignore` would
// miss) or an entry without a generator fails type-check.
const TOOLING_ONLY_CSS_GENERATORS = {
  "demo-stage-density.css": generateDemoStageDensityCss,
} satisfies Record<ToolingOnlyCssFile, () => string>;

export function buildCss(packageRoot: string): void {
  const distDir = join(packageRoot, "dist");
  mkdirSync(distDir, { recursive: true });
  // `src/styles/fuse.css` is a stub that imports core's sheet, so the published sheets are core's own.
  writeCoreSheets(packageRoot, distDir);
  for (const entry of TOOLING_ONLY_CSS_ENTRIES) {
    writeFileSync(join(distDir, entry.distFile), TOOLING_ONLY_CSS_GENERATORS[entry.distFile]());
  }
  compileChartCss(packageRoot, join(distDir, "chart.css"), BROWSER_FLOOR);
  compileStandaloneCss(packageRoot, join(packageRoot, "scripts/standalone.css"), join(distDir, "styles.css"));
}

if (import.meta.main) {
  buildCss(packageRootFromScript(import.meta.url));
}
