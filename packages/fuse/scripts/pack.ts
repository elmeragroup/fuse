import { packTarball } from "@elmeragroup/fuse-core/scripts/tarball";

import { packageRootFromScript } from "./paths.ts";

packTarball(packageRootFromScript(import.meta.url));
