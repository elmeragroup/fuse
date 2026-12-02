import path from "node:path";
import { fileURLToPath } from "node:url";

import { hostServerSetup, nextStart } from "../../docs/test/host-server";

const appRoot = path.join(path.dirname(fileURLToPath(import.meta.url)), "..");

// `next start` serves the build in .next/.
export default hostServerSetup(nextStart(appRoot, "Next Pages first-paint fixture"));
