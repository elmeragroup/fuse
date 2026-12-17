/**
 * The packed `@elmeragroup/fuse/theme-values` entry in plain Node, with no peer and no dependency
 * installed. The tarball is extracted alone into an empty consumer's `node_modules`, so the import
 * fails if the entry's code reaches React, the color library or any other package. The expected
 * values come from Fuse's published DTCG export, its density metric table and the dense heading
 * type that the `Heading` docs list, not from the entry.
 */
import { NodeRuntime } from "@effect/platform-node";
import * as Console from "effect/Console";
import * as Effect from "effect/Effect";
import { mkdirSync, mkdtempDisposableSync, renameSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

import { runCommand } from "@elmeragroup/fuse-core/scripts/run-command";
import { extractTarball, findTarball } from "@elmeragroup/fuse-core/scripts/tarball";

import { ArtifactError } from "./packed-artifact";
import { packageRootFromScript } from "./paths";

/**
 * The consumer module. It checks one theme value, one density value, one Button and one dense
 * heading against the expected values, and a mismatch exits non-zero with the assertion's diff.
 */
const PROBE = `import { deepStrictEqual } from "node:assert/strict";
import { buttonValues, densityValues, headingValues, themeValues } from "@elmeragroup/fuse/theme-values";

const theme = { identity: "branded", brand: "fkas", segment: "private" };
deepStrictEqual(themeValues(theme).color.primary, { hex: "#5C1900", alpha: 1 });
deepStrictEqual(densityValues("comfortable")["surface-pad-lg"], 24);
deepStrictEqual(buttonValues({ theme, density: "comfortable" }), {
  height: 44,
  paddingInline: 32,
  borderWidth: 1,
  borderRadius: 29,
  fontSize: 18,
  lineHeight: 24,
  fontWeight: 500,
  background: { hex: "#5C1900", alpha: 1 },
  foreground: { hex: "#FFFFFF", alpha: 1 },
});
deepStrictEqual(headingValues({ theme, density: "dense" })[1], { fontSize: 24, lineHeight: 32, fontWeight: 500 });
`;

const step = <A>(name: string, run: () => A) =>
  Effect.try({
    try: run,
    catch: (cause) => new ArtifactError({ operation: `Packed theme-values, ${name}`, cause }),
  });

const program = Effect.gen(function* () {
  const packageRoot = packageRootFromScript(import.meta.url);
  const consumer = yield* Effect.acquireRelease(
    step("create the consumer", () => mkdtempDisposableSync(join(tmpdir(), "elmera-packed-theme-values-"))),
    (directory) => Effect.sync(() => directory.remove())
  );
  yield* step("extract the tarball", () => {
    const scope = join(consumer.path, "node_modules", "@elmeragroup");
    mkdirSync(scope, { recursive: true });
    renameSync(extractTarball(findTarball(packageRoot), scope), join(scope, "fuse"));
    writeFileSync(join(consumer.path, "package.json"), '{ "private": true, "type": "module" }');
    writeFileSync(join(consumer.path, "probe.mjs"), PROBE);
  });
  yield* step("run the consumer", () => runCommand(process.execPath, ["probe.mjs"], consumer.path));
  yield* Console.log(
    "Packed theme-values: the consumer read its values in plain Node with no dependency installed."
  );
});

program.pipe(Effect.scoped, NodeRuntime.runMain);
