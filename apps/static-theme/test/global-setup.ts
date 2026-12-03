import path from "node:path";
import { fileURLToPath } from "node:url";

import { hostServerSetup, vitePreview } from "../../docs/test/host-server";

const appRoot = path.join(path.dirname(fileURLToPath(import.meta.url)), "..");

// `vite preview` serves the build in dist/. The app renders its heading on the client, so the server
// counts as ready once it serves the document's title.
export default hostServerSetup(vitePreview(appRoot, "Elmera static theme"));
