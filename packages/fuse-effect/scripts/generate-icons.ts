import { writeFileSync } from "node:fs";
import { join } from "node:path";

import { iconsFacadeSource } from "./icons.ts";
import { packageRoot } from "./manifest.ts";

writeFileSync(join(packageRoot, "src/icons.ts"), iconsFacadeSource());
