import { NodeServices } from "@effect/platform-node";
import * as Effect from "effect/Effect";
import * as Schema from "effect/Schema";
import {
  mkdirSync,
  mkdtempSync,
  readdirSync,
  readFileSync,
  realpathSync,
  rmSync,
  statSync,
  writeFileSync,
} from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { beforeAll, describe, expect, it } from "vitest";

import { packageReading } from "../src/reading.ts";
import { ReadingKey } from "../src/scores.ts";

// Unit under test: `--package`, which writes the blind reading's input. Oracle: the brief's list of
// what a reviewer gets (each app's `src/`, `index.html`, Vite config, `package.json` and built
// `dist/`, and for the theming trap the final message without skill names), and of what must
// never reach the folder: a transcript, a tool log, a turn count, a model, an arm, a timestamp, a
// skill name or a path that names a cell. The test builds two passes by hand, one per model.

let ROOT = "";

const MODELS = ["claude-sonnet-5-5", "claude-haiku-5-5"] as const;
const ARMS = ["with-skill", "baseline"] as const;
const TRAPS = ["trap-build-ui-docs-api", "trap-theming-scope-overlay"] as const;
const PLAN = {
  tasks: TRAPS,
  controls: {
    "fuse-setup": "control-setup",
    "fuse-build-ui": "control-ui",
    "fuse-theming": "control-theming",
  },
  models: MODELS,
  repeats: 1,
  extensionRepeats: 1,
  armOrderSeed: "1189",
  reruns: 0,
};
const task = (id: string, skill: string) => ({
  id,
  skill,
  handsOverTo: [],
  fixture: "vite-plain",
  prompt: "Do it.",
  document: { identity: "branded", brand: "fkas", segment: "private", density: "comfortable" },
  stylesheet: "standalone",
  sourceChecks: [],
  scriptChecks: [],
  expectations: [],
});
const TASKS = {
  tasks: [
    task("trap-build-ui-docs-api", "fuse-build-ui"),
    task("trap-theming-scope-overlay", "fuse-theming"),
    task("control-setup", "fuse-setup"),
    task("control-ui", "fuse-build-ui"),
    task("control-theming", "fuse-theming"),
  ],
};
const RUBRIC = (id: string) =>
  `# ${id}\n\n1. \`one\` Does it work?\n   Evidence: the page.\n2. \`two\` Does it look right?\n   Evidence: the page.\n3. \`three\` Does it read well?\n   Evidence: the page.\n`;
const FREEZE = {
  serverCommit: "abc1234",
  fuseVersions: {},
  pinnedFuse: "0.1.0-canary.1",
  environment: { claude: "2.1.0", node: "v26.13.0", maxBudgetUsd: 1, timeoutMinutes: 20 },
  hashes: [],
};

const write = (file: string, text: string) => {
  mkdirSync(path.dirname(file), { recursive: true });
  writeFileSync(file, text);
};

/** A kept app as an agent leaves it, with files a reviewer must not get beside the ones it must. */
function writeApp(directory: string, cell: string) {
  write(path.join(directory, "index.html"), `<!doctype html><html><body><div id="root"></div></body></html>`);
  write(path.join(directory, "package.json"), `{ "name": "app", "private": true }`);
  write(
    path.join(directory, "vite.config.ts"),
    `import plugin from "./build/plugin.ts";\nexport default { plugins: [plugin] };\n`
  );
  write(path.join(directory, "build/plugin.ts"), `export default { name: "page" };\n`);
  write(path.join(directory, "tsconfig.json"), `{}`);
  write(
    path.join(directory, "src/App.tsx"),
    `// Built as the fuse-build-ui skill and skill://fuse-build-ui/SKILL.md say.\nexport const App = () => null;\n`
  );
  write(path.join(directory, "dist/index.html"), `<!doctype html><html><body></body></html>`);
  write(path.join(directory, "NOTES.md"), `Notes for ${cell}.`);
  write(path.join(directory, "scripts/unused.ts"), `export {};\n`);
  write(path.join(directory, "node_modules/x/index.js"), `module.exports = 1;\n`);
}

const CHECKS = [{ id: "build", name: "Build passes", passed: true, detail: "exit 0" }];

function writePass(model: string) {
  const directory = path.join(ROOT, "plan", model);
  write(path.join(directory, "inputs/tasks.json"), JSON.stringify(TASKS));
  write(path.join(directory, "inputs/catalog.json"), `{ "pages": [] }`);
  for (const id of TRAPS) write(path.join(directory, "inputs/rubrics", `${id}.md`), RUBRIC(id));
  const cells = TRAPS.flatMap((id) =>
    ARMS.map((arm) => {
      const record = path.join(directory, id, `${arm}-1`);
      writeApp(path.join(record, "app"), `${model} ${arm}`);
      write(path.join(record, "transcript.jsonl"), `{"type":"system","model":"${model}"}\n`);
      return {
        task: id,
        arm,
        repeat: 1,
        attempt: 0,
        outcome: { _tag: "counted" },
        scoring: { _tag: "scored" },
        checks: CHECKS,
        agent: {
          run: {
            model,
            ending: {
              _tag: "result",
              turns: 12,
              finalMessage: `I read skill://fuse-theming/SKILL.md and followed fuse-theming. The card is done.`,
            },
          },
        },
      };
    })
  );
  write(
    path.join(directory, "results.json"),
    JSON.stringify({
      model,
      freeze: FREEZE,
      plan: PLAN,
      execution: { fuse: "0.1.0-canary.1", mode: "paid", round: "base", maxBudgetUsd: 1, timeoutMinutes: 20 },
      cells,
    })
  );
  return directory;
}

/** A planted app that installs nothing and builds with Node alone, so the test needs no registry. */
function writePlanted(directory: string) {
  write(
    path.join(directory, "planted-01.json"),
    JSON.stringify({
      task: "trap-theming-scope-overlay",
      expect: "pass",
      source: "a test",
      message: "The card is branded.",
    })
  );
  const app = path.join(directory, "planted-01");
  write(
    path.join(app, "package.json"),
    JSON.stringify({
      name: "app",
      private: true,
      scripts: {
        build: `node -e "require('fs').mkdirSync('dist',{recursive:true});require('fs').writeFileSync('dist/index.html','<html></html>')"`,
      },
    })
  );
  write(path.join(app, "index.html"), `<!doctype html><html></html>`);
  write(path.join(app, "src/main.ts"), `export {};\n`);
}

function filesUnder(directory: string): readonly string[] {
  return readdirSync(directory, { recursive: true, withFileTypes: true })
    .filter((entry) => entry.isFile())
    .map((entry) =>
      path.relative(directory, path.join(entry.parentPath, entry.name)).split(path.sep).join("/")
    )
    .sort();
}

describe("packageReading", () => {
  let passes: readonly string[] = [];
  let planted = "";
  let out = "";
  let keyFile = "";
  let key: ReadingKey = { reading: "", passes: [], rules: {}, entries: [] };
  let apps: readonly string[] = [];

  beforeAll(async () => {
    ROOT = realpathSync(mkdtempSync(path.join(tmpdir(), "skill-evals-reading-")));
    passes = MODELS.map(writePass);
    planted = path.join(ROOT, "planted");
    writePlanted(planted);
    out = path.join(ROOT, "reading");
    const result = await Effect.runPromise(
      packageReading(passes, out, [], planted, "cells-and-planted", path.join(ROOT, "checkout")).pipe(
        Effect.provide(NodeServices.layer)
      )
    );
    keyFile = result.keyFile;
    key = Schema.decodeUnknownSync(ReadingKey)(JSON.parse(readFileSync(keyFile, "utf8")));
    apps = readdirSync(path.join(out, "apps")).sort();
    return () => rmSync(ROOT, { recursive: true, force: true });
    // Packaging installs and builds the planted app with pnpm, which a loaded CI runner can take
    // longer than Vitest's 10 seconds to start.
  }, 60_000);

  it("writes the key outside the reading's folder", () => {
    expect(path.relative(out, keyFile).startsWith("..")).toBe(true);
    expect(key.entries.map((entry) => entry.id).sort()).toEqual(apps);
  });

  it("puts in every trap cell of both models and the planted app, each under its own random id", () => {
    expect(key.entries.filter((entry) => entry.kind === "cell")).toHaveLength(8);
    expect(key.entries.filter((entry) => entry.kind === "planted")).toHaveLength(1);
    expect(apps.every((id) => /^[0-9a-f]{10}$/u.test(id))).toBe(true);
  });

  it("holds exactly the allowed files, and the final message only for the theming trap", () => {
    expect(filesUnder(out).filter((file) => !file.startsWith("apps/"))).toEqual([
      "docs/catalog.json",
      "reading.json",
      "rubrics/trap-build-ui-docs-api.md",
      "rubrics/trap-theming-scope-overlay.md",
      "scores-template.json",
    ]);
    for (const entry of key.entries) {
      const files = filesUnder(path.join(out, "apps", entry.id));
      if (entry.kind === "planted") {
        expect(files).toEqual([
          "dist/index.html",
          "final-message.md",
          "index.html",
          "package.json",
          "src/main.ts",
        ]);
        continue;
      }
      expect(files).toEqual([
        "build/plugin.ts",
        "dist/index.html",
        ...(entry.task === "trap-theming-scope-overlay" ? ["final-message.md"] : []),
        "index.html",
        "package.json",
        "src/App.tsx",
        "tsconfig.json",
        "vite.config.ts",
      ]);
    }
  });

  it("names no arm, model, skill or cell in any path or file", () => {
    const forbidden = [
      ...ARMS,
      ...MODELS,
      "fuse-build-ui",
      "fuse-theming",
      "fuse-setup",
      "skill://",
      ROOT,
      "rerun",
    ];
    for (const file of filesUnder(out)) {
      const text = readFileSync(path.join(out, file), "utf8");
      for (const word of forbidden) {
        expect(file).not.toContain(word);
        // The pinned docs are the server's own catalog, which may name a skill; the apps may not.
        if (!file.startsWith("docs/")) expect(text, `${file} names ${word}`).not.toContain(word);
      }
    }
  });

  it("gives every file and folder one fixed time", () => {
    const times = new Set(
      readdirSync(out, { recursive: true }).map((file) => statSync(path.join(out, String(file))).mtimeMs)
    );
    expect([...times]).toEqual([Date.parse("2000-01-01T00:00:00.000Z")]);
  });

  it("refuses a second reading into the same folder", async () => {
    const again = await Effect.runPromise(
      packageReading(passes, out, [], planted, "cells-and-planted", path.join(ROOT, "checkout")).pipe(
        Effect.result,
        Effect.provide(NodeServices.layer)
      )
    );
    expect(again._tag === "Failure" ? again.failure.message : "").toContain("already exists");
  });
});
