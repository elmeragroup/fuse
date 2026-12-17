import * as Console from "effect/Console";
import * as Effect from "effect/Effect";
import * as Schema from "effect/Schema";
import { createHash } from "node:crypto";
import {
  existsSync,
  mkdirSync,
  readFileSync,
  readdirSync,
  realpathSync,
  symlinkSync,
  writeFileSync,
} from "node:fs";
import { join, resolve } from "node:path";
import { pathToFileURL } from "node:url";

import { runCommandAsync } from "../packages/fuse-core/scripts/run-command.ts";
import { ArtifactError, unpack } from "../packages/fuse/scripts/packed-artifact.ts";
import type { PackedModule } from "../packages/fuse/scripts/packed-markup.ts";
import { serverRenderer } from "../packages/fuse/scripts/packed-markup.ts";
import { publicTypes } from "../packages/fuse/scripts/packed-types.ts";

type Surface = Record<string, string>;
const root = resolve(import.meta.dirname, "..");
const head = process.argv[3] ?? root;
const out = join(root, ".cache/packed");
const expected = "scripts/packed-changes.json";

const format = Schema.encodeSync(Schema.fromJsonString(Schema.Unknown, { space: 2 }));
function snapshot(checkout: string, renderer: string) {
  const owner = join(checkout, "packages", renderer);
  return Effect.scoped(
    Effect.gen(function* () {
      const { manifest, directory, scratch, json } = yield* unpack(owner);
      const raw = yield* Schema.decodeEffect(
        Schema.fromJsonString(Schema.Record(Schema.String, Schema.Unknown))
      )(json);
      return yield* Effect.tryPromise({
        try: async () => {
          const result: Surface = {};
          const modules = join(scratch, "node_modules");
          mkdirSync(join(modules, "@elmeragroup"), { recursive: true });
          symlinkSync(directory, join(modules, manifest.name));

          // Resolve through the package export conditions from a consumer outside the checkout.
          const consumer = join(scratch, "consumer.mjs");
          writeFileSync(consumer, "export const load = name => import(name);");
          // SAFETY: the module above is a literal local adapter around ESM import.
          const { load } = (await import(pathToFileURL(consumer).href)) as {
            load: (name: string) => Promise<typeof PackedModule.Type>;
          };
          const render =
            renderer === "fuse" ? serverRenderer(directory, await load(manifest.name)) : undefined;
          // Node loads the package from its real path, which on macOS starts with /private.
          // Mask it before the path as given, which it ends with.
          const real = realpathSync(directory);
          const files = new Map<string, string>();
          for (const [name, target] of Object.entries(manifest.exports)) {
            if (Schema.is(Schema.String)(target)) continue;
            const exports = await load(manifest.name + name.slice(1));
            result["runtime " + name] = Object.keys(exports).sort().join("\n");
            files.set(name, join(directory, target.types));
            if (render)
              for (const [part, text] of Object.entries(render(exports)))
                result["markup " + name + "#" + part] = text
                  .replaceAll(real, "<package>")
                  .replaceAll(directory, "<package>");
          }
          // Keep export condition order, including new conditions outside the current schema.
          for (const field of [
            "exports",
            "dependencies",
            "optionalDependencies",
            "peerDependencies",
            "peerDependenciesMeta",
          ]) {
            result["manifest " + field] = format(raw[field] ?? {});
          }
          for (const file of readdirSync(directory, { recursive: true, encoding: "utf8" })) {
            if (file.endsWith(".css")) result["css " + file] = readFileSync(join(directory, file), "utf8");
          }
          const name = manifest.name;
          writeFileSync(
            join(scratch, "input.css"),
            `@import "tailwindcss" source(none);
@import "${name}/css";
@import "${name}/themes.css";
@import "${name}/chart.css";
@source "./node_modules/${name}";
`
          );
          await runCommandAsync(
            join(owner, "node_modules/.bin/tailwindcss"),
            ["-i", "input.css", "-o", "output.css"],
            { cwd: scratch, timeoutMs: 60000 }
          );
          result["css Tailwind"] = readFileSync(join(scratch, "output.css"), "utf8");
          for (const [key, text] of Object.entries(publicTypes(directory, files)))
            result["types " + key] = text;
          return result;
        },
        catch: (cause) => new ArtifactError({ operation: owner, cause }),
      });
    })
  );
}

function changes(before: Surface, after: Surface) {
  const diff: Surface = {};
  for (const name of [...new Set([...Object.keys(before), ...Object.keys(after)])].sort()) {
    const left = before[name],
      right = after[name];
    if (left === right) continue;
    const digest = (text: string | undefined) =>
      text === undefined ? "absent" : createHash("sha256").update(text).digest("hex");
    diff[name] = digest(left) + " -> " + digest(right);
  }
  return diff;
}

function approvals(checkout: string) {
  const file = join(checkout, expected);
  return Schema.decodeSync(Schema.fromJsonString(Schema.Record(Schema.String, Schema.String)))(
    existsSync(file) ? readFileSync(file, "utf8") : "{}"
  );
}

const program = Effect.gen(function* () {
  const base = process.argv[2];
  if (!base)
    return yield* new ArtifactError({
      operation: "packed comparison",
      cause: "Run pnpm packed:compare <base-ref>",
    });
  const actual: Surface = {};
  for (const renderer of ["fuse", "fuse-effect"]) {
    yield* Console.log("Comparing " + renderer + " to its packed base");
    const before = yield* snapshot(base, renderer);
    const after = yield* snapshot(head, renderer);
    const diff = changes(before, after);
    for (const [name, value] of Object.entries(diff)) actual[renderer + " " + name] = value;
    yield* Effect.try({
      try: () => {
        mkdirSync(out, { recursive: true });
        for (const [side, values] of [
          ["base", before],
          ["head", after],
        ] as const) {
          const report = Object.keys(diff)
            .map((key) => "\n=== " + key + " ===\n" + (values[key] ?? "<absent>"))
            .join("\n");
          writeFileSync(join(out, renderer + "." + side + ".txt"), report);
        }
      },
      catch: (cause) => new ArtifactError({ operation: out, cause }),
    });
  }
  const unexpected = yield* Effect.try({
    try: () => {
      const previous = approvals(base),
        current = approvals(head);
      const added = Object.fromEntries(
        Object.entries(current).filter(([key, value]) => previous[key] !== value)
      );
      writeFileSync(join(out, "packed-changes.json"), format(actual) + "\n");
      return Object.keys(changes(added, actual));
    },
    catch: (cause) => new ArtifactError({ operation: expected, cause }),
  });
  if (unexpected.length)
    return yield* new ArtifactError({
      operation:
        "Review .cache/packed/{fuse,fuse-effect}.{base,head}.txt and update " +
        expected +
        " (see CONTRIBUTING.md)",
      cause: unexpected.join("\n"),
    });
  yield* Console.log("Packed changes reviewed: " + Object.keys(actual).length);
});
await Effect.runPromise(program);
