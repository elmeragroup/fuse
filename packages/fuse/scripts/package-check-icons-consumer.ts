// The packed icons gate: a Vite app that imports one icon from the installed tarball must ship that
// icon's path data and no other icon's, so each icon stays its own module after the move to core's
// data, as it was under `@phosphor-icons/react`.
import assert from "node:assert/strict";
import { mkdirSync, readdirSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { build } from "vite";

import { Check } from "@elmeragroup/fuse-core/icons/phosphor/check";
import { X } from "@elmeragroup/fuse-core/icons/phosphor/x";

import { packageRootFromScript } from "./paths";
import { linkConsumerModules, withExtractedTarballAsync } from "./tarball";

const packageRoot = packageRootFromScript(import.meta.url);
await withExtractedTarballAsync(packageRoot, "elmera-packed-vite-icons-", async ({ extracted, scratch }) => {
  linkConsumerModules(scratch, extracted, packageRoot, ["react", "react-dom"]);
  writeFileSync(join(scratch, "package.json"), JSON.stringify({ private: true, type: "module" }));
  const root = join(scratch, "icons");
  mkdirSync(root);
  writeFileSync(join(root, "main.ts"), readFileSync(join(packageRoot, "test/packed-consumer/icons.ts")));
  writeFileSync(
    join(root, "index.html"),
    '<!doctype html><html><body><script type="module" src="./main.ts"></script></body></html>'
  );
  await build({ configFile: false, root, logLevel: "error" });
  const assets = join(root, "dist/assets");
  const javascript = readdirSync(assets)
    .filter((file) => file.endsWith(".js"))
    .map((file) => readFileSync(join(assets, file), "utf8"))
    .join("\n");
  // Oracles: core's path data for the imported icon and for one it does not import.
  assert.ok(javascript.includes(Check.bold[0]), "the imported icon's bold path ships");
  assert.equal(javascript.includes(X.bold[0]), false, "another icon's path stays out");
  console.log("Packed icons: one imported icon ships alone");
});
