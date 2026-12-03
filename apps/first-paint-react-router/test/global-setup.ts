import path from "node:path";
import { fileURLToPath } from "node:url";

import { hostServerSetup, vitePreview } from "../../docs/test/host-server";

const appRoot = path.join(path.dirname(fileURLToPath(import.meta.url)), "..");

// `vite preview` serves the build in dist/ through React Router's Vite plugin, which answers documents
// from the server build and assets from dist/client.
export default hostServerSetup(vitePreview(appRoot, "React Router first-paint fixture"));
