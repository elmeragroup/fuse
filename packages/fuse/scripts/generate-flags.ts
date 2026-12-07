import { join } from "node:path";

import { vendorFlags } from "./flag-assets";
import { packageRootFromScript } from "./paths";

const packageRoot = packageRootFromScript(import.meta.url);
// The flags live in core, which both renderers ship them from.
vendorFlags(join(packageRoot, "../.."), join(packageRoot, "../fuse-core"));
