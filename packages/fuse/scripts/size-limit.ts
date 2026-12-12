import * as Console from "effect/Console";
import * as Effect from "effect/Effect";
import * as Schema from "effect/Schema";
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { join, resolve } from "node:path";
import { gzipSync } from "node:zlib";
import { rolldown } from "rolldown";

import { ArtifactError, unpack } from "./packed-artifact.ts";

const center = [
  "Center",
  "CenterValue",
  "CenterShare",
  "CenterMax",
  "CenterLabel",
  "CenterName",
  "Legend",
  "Tooltip",
];
const routes = {
  Chart: ["Grid", "XAxis", "YAxis", "Bar"],
  PieChart: ["Pie", ...center],
  RadialChart: ["Bar", ...center],
  RadarChart: ["Grid", "AngleAxis", "RadiusAxis", "Area", "Line", "Legend", "Tooltip"],
  ClockChart: ["Line", "Grid", "AngleAxis", "Center", "Legend", "Tooltip"],
  ScatterChart: [],
};

type Fixture = { readonly entry: string; readonly symbol: string; readonly parts?: readonly string[] };

function fixtures(): Fixture[] {
  const names = [
    ...Object.keys(routes),
    "BarChart",
    "Sparkline",
    "useChartPoint",
    "formatChartValue",
    "formatChartSlot",
  ];
  return [
    { entry: ".", symbol: "Button" },
    { entry: "./icons", symbol: "Check" },
    ...names.map((symbol) => ({ entry: "./chart", symbol })),
    ...Object.entries(routes).flatMap(([symbol, parts]) =>
      [["Root"], ...(parts.length ? [["Root", ...parts]] : [])].map((selection) => ({
        entry: "./chart",
        symbol,
        parts: selection,
      }))
    ),
  ];
}

function measure(input: string, peers: readonly string[]) {
  return Effect.tryPromise({
    try: async () => {
      const bundle = await rolldown({
        input,
        platform: "browser",
        external: (id) => peers.some((peer) => id === peer || id.startsWith(peer + "/")),
        onLog(_level, log, handler) {
          if (log.code === "UNRESOLVED_IMPORT" || log.code === "MISSING_EXPORT") handler("error", log);
        },
      });
      try {
        const { output } = await bundle.generate({ format: "esm", minify: true });
        return output.reduce(
          (sum, file) => sum + gzipSync(file.type === "chunk" ? file.code : file.source).byteLength,
          0
        );
      } finally {
        await bundle.close();
      }
    },
    catch: (cause) => new ArtifactError({ operation: input, cause }),
  });
}

const sizes = Schema.fromJsonString(Schema.Record(Schema.String, Schema.Int.check(Schema.isGreaterThan(0))), {
  space: 2,
});
const root = resolve(import.meta.dirname, "..");
const revision = process.argv[2];
const program = Effect.gen(function* () {
  const { manifest, directory, scratch } = yield* unpack(
    revision === undefined ? root : resolve(revision, "packages/fuse")
  );
  const peers = Object.keys(manifest.peerDependencies);
  const entries = new Map<string, string>();
  for (const [name, target] of Object.entries(manifest.exports)) {
    if (!Schema.is(Schema.String)(target)) entries.set(name, join(directory, target.import));
    else if (target.endsWith(".css")) entries.set(name, join(directory, target));
  }
  for (const { entry, symbol, parts } of fixtures()) {
    const target = entries.get(entry);
    if (!target) return yield* new ArtifactError({ operation: entry, cause: "Missing fixture entry" });
    const name = entry + "#" + symbol + (parts === undefined ? "" : parts.length === 1 ? ".Root" : ".route");
    const file = join(scratch, name.replaceAll("/", "-") + ".js");
    const source = yield* Schema.encodeEffect(Schema.fromJsonString(Schema.String))(target);
    yield* Effect.try({
      try: () =>
        writeFileSync(
          file,
          parts === undefined
            ? `export { ${symbol} } from ${source}`
            : `import { ${symbol} } from ${source}; export const parts = [${parts.map((part) => symbol + "." + part).join(",")}]`
        ),
      catch: (cause) => new ArtifactError({ operation: name, cause }),
    });
    entries.set(name, file);
  }
  const rows = yield* Effect.forEach(
    entries,
    ([name, file]) =>
      Effect.gen(function* () {
        const bytes = yield* file.endsWith(".css")
          ? Effect.try({
              try: () => gzipSync(readFileSync(file)).byteLength,
              catch: (cause) => new ArtifactError({ operation: name, cause }),
            })
          : measure(file, peers);
        return [name, bytes] as const;
      }),
    { concurrency: 2 }
  );
  const output = join(root, ".cache", "size");
  const measured = yield* Schema.encodeEffect(sizes)(Object.fromEntries(rows));
  const budgets = yield* Effect.try({
    try: () => {
      mkdirSync(output, { recursive: true });
      writeFileSync(
        join(
          output,
          revision === undefined ? "head.json" : process.argv[3] === "head" ? "pr.json" : "base.json"
        ),
        measured + "\n"
      );
      return readFileSync(join(root, "scripts/size-budgets.json"), "utf8");
    },
    catch: (cause) => new ArtifactError({ operation: output, cause }),
  });
  if (revision !== undefined) return;
  const limits = yield* Schema.decodeEffect(sizes)(budgets);
  const failures = [];
  for (const [name, bytes] of rows) {
    const limit = limits[name];
    const line = `${name} ${bytes} gzip bytes / ${limit ?? "missing budget"}`;
    yield* Console.log(line);
    if (limit === undefined || bytes > limit) failures.push(line);
  }
  for (const key of Object.keys(limits)) if (!entries.has(key)) failures.push("Stale budget " + key);
  if (failures.length)
    return yield* new ArtifactError({
      operation: "Review scripts/size-budgets.json (see CONTRIBUTING.md)",
      cause: failures.join("\n"),
    });
});
await Effect.runPromise(Effect.scoped(program));
