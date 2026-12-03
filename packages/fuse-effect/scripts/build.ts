import { writeFileSync } from "node:fs";
import { join } from "node:path";

import { compileStandaloneCss, writeCoreSheets } from "@elmeragroup/fuse-core/scripts/core-css";
import { copyCoreFlags } from "@elmeragroup/fuse-core/scripts/flags";
import { runCommand } from "@elmeragroup/fuse-core/scripts/run-command";

import { packageRoot, publishedManifest } from "./manifest.ts";
import { copyNotices } from "./notices.ts";

const dist = join(packageRoot, "dist");
runCommand("pnpm", ["exec", "tsdown"], packageRoot);
writeCoreSheets(packageRoot, dist);
compileStandaloneCss(packageRoot, join(packageRoot, "scripts/standalone.css"), join(dist, "styles.css"));
writeFileSync(join(dist, "package.json"), `${JSON.stringify(publishedManifest(), null, 2)}\n`);
copyCoreFlags(packageRoot, dist);
copyNotices(packageRoot, dist);
