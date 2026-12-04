import { writeFileSync } from "node:fs";
import { join } from "node:path";

import { barrelSource, manifestSource } from "./exports.ts";
import { packageRoot } from "./manifest.ts";

writeFileSync(join(packageRoot, "src/index.ts"), barrelSource(packageRoot));
writeFileSync(join(packageRoot, "package.json"), manifestSource(packageRoot));
