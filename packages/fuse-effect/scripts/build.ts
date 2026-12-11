import { copyFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";

import {
  compileChartCss,
  compileStandaloneCss,
  writeCoreSheets,
} from "@elmeragroup/fuse-core/scripts/core-css";
import { assertDeclarationsBesideModules } from "@elmeragroup/fuse-core/scripts/declarations";
import { copyCoreFlags } from "@elmeragroup/fuse-core/scripts/flags";
import type { ReleaseStamp } from "@elmeragroup/fuse-core/scripts/release-stamp";
import { runCommand } from "@elmeragroup/fuse-core/scripts/run-command";

import { BROWSER_FLOOR } from "./browser-floor.ts";
import { manifest, packageRoot, publishedManifest } from "./manifest.ts";
import { copyNotices } from "./notices.ts";
import { writeStandaloneSource } from "./standalone-source.ts";

/**
 * Builds `dist`: the JS entries and their declarations, the core sheets, the chart sheet at this
 * package's floor, the standalone stylesheet, the published manifest, the flags, the notices and
 * the README.
 *
 * @param release - The release the release adapter builds, stamped into the published manifest;
 * nothing for a local build.
 */
export function buildPackage(release?: ReleaseStamp): void {
  const dist = join(packageRoot, "dist");
  runCommand("pnpm", ["exec", "tsdown"], packageRoot);
  assertDeclarationsBesideModules(dist);
  writeCoreSheets(packageRoot, dist);
  compileChartCss(packageRoot, join(dist, "chart.css"), BROWSER_FLOOR);
  writeStandaloneSource(dist, join(packageRoot, ".cache/standalone-source"));
  compileStandaloneCss(packageRoot, join(packageRoot, "scripts/standalone.css"), join(dist, "styles.css"));
  writeFileSync(
    join(dist, "package.json"),
    `${JSON.stringify(publishedManifest(manifest, release), null, 2)}\n`
  );
  copyCoreFlags(packageRoot, dist);
  copyNotices(packageRoot, dist);
  copyFileSync(join(packageRoot, "README.md"), join(dist, "README.md"));
}

if (import.meta.main) {
  buildPackage();
}
