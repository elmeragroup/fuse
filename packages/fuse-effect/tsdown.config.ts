import { fileURLToPath } from "node:url";
import { defineConfig } from "tsdown";

import { buildEntries } from "./scripts/entries.ts";
import { RUNTIME_IMPORTS } from "./scripts/manifest.ts";

/** An import of a core module, such as `@elmeragroup/fuse-core/styles/cn`. */
const CORE_IMPORT = /^@elmeragroup\/fuse-core\//u;

export default defineConfig({
  entry: buildEntries(),
  root: "src",
  outDir: "dist",
  format: "esm",
  platform: "browser",
  unbundle: true,
  // `tsconfig.build.json` maps core's imports to its source, so the declaration pass emits core's modules.
  tsconfig: "tsconfig.build.json",
  dts: { tsgo: { path: fileURLToPath(new URL("node_modules/.bin/tsrs", import.meta.url)) } },
  clean: true,
  sourcemap: true,
  // Keep validateTheme's runtime NODE_ENV branch, as Fuse's build does.
  define: {
    "process.env.NODE_ENV": "process.env.NODE_ENV",
  },
  // Core is a dev dependency whose modules the build emits under `dist/core`, each as its own
  // entry, so imports of it are bundled: the emitted files import the emitted core modules by
  // relative path, and no published file names core.
  deps: {
    neverBundle: true,
    alwaysBundle: [CORE_IMPORT],
    onlyImport: [...RUNTIME_IMPORTS],
    dts: { alwaysBundle: [CORE_IMPORT] },
  },
  publint: false,
  attw: false,
});
