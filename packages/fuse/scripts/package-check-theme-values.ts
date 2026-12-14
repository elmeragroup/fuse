/**
 * The packed `@elmeragroup/fuse/theme-values` entry in plain Node, with no peer and no dependency
 * installed. The tarball is extracted alone into an empty consumer's `node_modules`, so the import
 * fails if the entry's code reaches React, the color library or any other package. The expected
 * values come from Fuse's published DTCG export and its density metric table, not from the entry.
 */
import { NodeRuntime } from "@effect/platform-node";
import * as Console from "effect/Console";
import * as Effect from "effect/Effect";
import * as Schema from "effect/Schema";
import { mkdirSync, mkdtempDisposableSync, renameSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

import { runCommand } from "@elmeragroup/fuse-core/scripts/run-command";
import { extractTarball, findTarball } from "@elmeragroup/fuse-core/scripts/tarball";

import { packageRootFromScript } from "./paths";

/** A step of the packed theme-values check failed. */
class ThemeValuesConsumerFailed extends Schema.TaggedError<ThemeValuesConsumerFailed>()(
  "ThemeValuesConsumerFailed",
  { step: Schema.String, cause: Schema.Unknown }
) {
  /** The step and its cause, for the CLI boundary. */
  override get message() {
    return `Packed theme-values, ${this.step}: ${String(this.cause)}`;
  }
}

/**
 * The consumer module. It checks one theme value, one density value and one Button against the
 * expected values, and a mismatch exits non-zero with the assertion's diff.
 */
const PROBE = `import { deepStrictEqual } from "node:assert/strict";
import { buttonValues, densityValues, themeValues } from "@elmeragroup/fuse/theme-values";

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
`;

const step = <A>(name: string, run: () => A) =>
  Effect.try({ try: run, catch: (cause) => new ThemeValuesConsumerFailed({ step: name, cause }) });

const program = Effect.gen(function* () {
  const packageRoot = packageRootFromScript(import.meta.url);
  const consumer = yield* Effect.acquireRelease(
    step("create the consumer", () => mkdtempDisposableSync(join(tmpdir(), "elmera-packed-theme-values-"))),
    (directory) => Effect.sync(() => directory.remove())
  );
  yield* step("extract the tarball", () => {
    const staging = join(consumer.path, "staging");
    const scope = join(consumer.path, "node_modules", "@elmeragroup");
    mkdirSync(staging);
    mkdirSync(scope, { recursive: true });
    renameSync(extractTarball(findTarball(packageRoot), staging), join(scope, "fuse"));
    writeFileSync(join(consumer.path, "package.json"), '{ "private": true, "type": "module" }');
    writeFileSync(join(consumer.path, "probe.mjs"), PROBE);
  });
  yield* step("run the consumer", () => runCommand(process.execPath, ["probe.mjs"], consumer.path));
  yield* Console.log(
    "Packed theme-values: the consumer read its values in plain Node with no dependency installed."
  );
});

program.pipe(Effect.scoped, NodeRuntime.runMain);
