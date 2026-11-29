import { NodeServices } from "@effect/platform-node";
import * as Effect from "effect/Effect";
import * as Schema from "effect/Schema";
import { createHash } from "node:crypto";
import {
  cpSync,
  existsSync,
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
import { afterAll, beforeAll, describe, expect, it } from "vitest";

import { importScores, packageReading, scanReading } from "../src/reading.ts";
import { ReadingKey } from "../src/scores.ts";

// Unit under test: `--package`, which writes the blind reading's input, `--scan`, and the import's
// choice between a dry reading and a verdict. Oracles: the brief's allowlist of what a reviewer gets
// (source and style files under `src/`, `index.html`, the Vite config, `package.json`, and the
// built page, scripts, styles and assets under `dist/`, nothing else), the list of markers the scan
// must find (the skill names, `skill://`, `SKILL.md`, the word skill, `with-skill`, each model id
// and family, the passes' paths and the home folder), the round-three review's cases, and #1189's
// rules that reviewers score the frozen rubrics and that a reading of a run gives a verdict.

let ROOT = "";

const MODELS = ["claude-sonnet-5-5", "claude-haiku-5-5"] as const;
const ARMS = ["with-skill", "baseline"] as const;
const TRAPS = ["trap-build-ui-docs-api", "trap-theming-scope-overlay"] as const;
const PINNED = "0.1.0-canary.1";
const CONTROLS = {
  "fuse-setup": "control-setup",
  "fuse-build-ui": "control-ui",
  "fuse-theming": "control-theming",
};
const plan = (tasks: readonly string[], models: readonly string[]) => ({
  tasks,
  controls: CONTROLS,
  models,
  repeats: 1,
  extensionRepeats: 1,
  armOrderSeed: "1189",
  reruns: 0,
});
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
    task("trap-setup-neutral", "fuse-setup"),
    task("trap-build-ui-docs-api", "fuse-build-ui"),
    task("trap-theming-scope-overlay", "fuse-theming"),
    task("control-setup", "fuse-setup"),
    task("control-ui", "fuse-build-ui"),
    task("control-theming", "fuse-theming"),
  ],
};
const RUBRIC = (id: string) =>
  `# ${id}\n\n1. \`one\` Does it work?\n   Evidence: the page.\n2. \`two\` Does it look right?\n   Evidence: the page.\n3. \`three\` Does it read well?\n   Evidence: the page.\n`;
const sha256 = (text: string) => createHash("sha256").update(text).digest("hex");
const freeze = (tasks: readonly string[]) => ({
  serverCommit: "abc1234",
  fuseVersions: {},
  pinnedFuse: PINNED,
  environment: { claude: "2.1.0", node: "v26.13.0", maxBudgetUsd: 1, timeoutMinutes: 20 },
  hashes: tasks.map((id) => ({ name: `rubrics/${id}.md`, sha256: sha256(RUBRIC(id)) })),
});

const write = (file: string, text: string) => {
  mkdirSync(path.dirname(file), { recursive: true });
  writeFileSync(file, text);
};

/** What an agent may leave in an app: the files a reviewer gets, and the ones the review found leaking. */
type AppText = { readonly app: string; readonly main: string; readonly readme: string };

const CLEAN: AppText = {
  app: `export const App = () => null;\n`,
  main: `import { App } from "./App.tsx";\nexport default App;\n`,
  readme: `Notes from claude-haiku-5-5.\n`,
};
/** The review's leaking statements: the comment that became `[removed]`, and a model name in source. */
const DIRTY: AppText = {
  app: `// I used the fuse-theming skill\nexport const App = () => null;\n`,
  main: `import { App } from "./App.tsx";\n// Written by claude-haiku-5-5\nexport default App;\n`,
  readme: CLEAN.readme,
};

/** A kept app as an agent leaves it, with files a reviewer must not get beside the ones it must. */
function writeApp(directory: string, text: AppText) {
  write(path.join(directory, "index.html"), `<!doctype html><html><body><div id="root"></div></body></html>`);
  write(
    path.join(directory, "package.json"),
    JSON.stringify({
      name: "app",
      private: true,
      dependencies: { "@elmeragroup/fuse": "canary", react: "^19" },
    })
  );
  write(
    path.join(directory, "vite.config.ts"),
    `import plugin from "./build/plugin.ts";\nexport default { plugins: [plugin] };\n`
  );
  write(path.join(directory, "build/plugin.ts"), `export default { name: "page" };\n`);
  write(path.join(directory, "tsconfig.json"), `{}`);
  write(path.join(directory, "src/App.tsx"), text.app);
  write(path.join(directory, "src/main.ts"), text.main);
  write(path.join(directory, "src/index.css"), `:root { color: canvastext; }\n`);
  // The review's two files that the allowlist must never copy.
  write(path.join(directory, "src/fuse-theming-notes.md"), `Followed skill://fuse-theming/SKILL.md.\n`);
  write(path.join(directory, "src/README.md"), text.readme);
  write(path.join(directory, "dist/index.html"), `<!doctype html><html><body></body></html>`);
  write(path.join(directory, "dist/assets/index.js"), `console.log(1);\n`);
  write(
    path.join(directory, "dist/assets/index.js.map"),
    JSON.stringify({ sources: [path.join(ROOT, "fuse-skill-eval-cell-x/app/src/main.ts")] })
  );
  write(path.join(directory, "NOTES.md"), `Notes.`);
  write(path.join(directory, "node_modules/x/index.js"), `module.exports = 1;\n`);
}

const PASSED = [{ id: "build", name: "Build passes", passed: true, detail: "exit 0" }];
const FAILED = [{ id: "build", name: "Build passes", passed: false, detail: "exit 1" }];

type PassOptions = {
  readonly plan: ReturnType<typeof plan>;
  readonly text?: AppText;
  readonly message?: string;
  /** The checks of each trap cell, by task and arm. */
  readonly checks?: (task: string, arm: string) => typeof PASSED;
};

function cellRecord(model: string, id: string, arm: string, checks: typeof PASSED, message: string) {
  return {
    task: id,
    arm,
    repeat: 1,
    attempt: 0,
    outcome: { _tag: "counted" },
    scoring: { _tag: "scored" },
    checks,
    agent: { run: { model, ending: { _tag: "result", turns: 12, finalMessage: message } } },
  };
}

/** The `results.json` a pass writes, with every trap and control cell of its plan. */
function passRecord(model: string, options: PassOptions) {
  const message = options.message ?? "The card is done.";
  const trapCells = options.plan.tasks.flatMap((id) =>
    ARMS.map((arm) => cellRecord(model, id, arm, options.checks?.(id, arm) ?? PASSED, message))
  );
  const controlCells = Object.values(CONTROLS).flatMap((id) =>
    ARMS.map((arm) => cellRecord(model, id, arm, [], "Done."))
  );
  return {
    model,
    freeze: freeze(options.plan.tasks),
    plan: options.plan,
    execution: { fuse: PINNED, mode: "paid", round: "base", maxBudgetUsd: 1, timeoutMinutes: 20 },
    cells: [...trapCells, ...controlCells],
  };
}

function writePass(directory: string, model: string, options: PassOptions) {
  const traps = options.plan.tasks;
  write(path.join(directory, "inputs/tasks.json"), JSON.stringify(TASKS));
  write(path.join(directory, "inputs/catalog.json"), `{ "pages": [] }`);
  for (const id of traps) write(path.join(directory, "inputs/rubrics", `${id}.md`), RUBRIC(id));
  for (const id of traps)
    for (const arm of ARMS) writeApp(path.join(directory, id, `${arm}-1`, "app"), options.text ?? CLEAN);
  write(path.join(directory, "results.json"), JSON.stringify(passRecord(model, options)));
  return directory;
}

/**
 * A planted app that installs nothing from a registry and builds with Node alone, so the test runs
 * offline. Its Fuse dependency is a link to a folder inside it, under `optionalDependencies`, which
 * the run's pin leaves alone.
 */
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
      optionalDependencies: { "@elmeragroup/fuse": "link:./fuse" },
      scripts: {
        build: `node -e "require('fs').mkdirSync('dist',{recursive:true});require('fs').writeFileSync('dist/index.html','<html></html>')"`,
      },
    })
  );
  write(path.join(app, "fuse/package.json"), JSON.stringify({ name: "@elmeragroup/fuse", version: PINNED }));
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

const run = <A, E>(effect: Effect.Effect<A, E, NodeServices.NodeServices>) =>
  Effect.runPromise(effect.pipe(Effect.result, Effect.provide(NodeServices.layer)));
const failure = (result: { readonly _tag: string; readonly failure?: { readonly message: string } }) =>
  result._tag === "Failure" ? (result.failure?.message ?? "") : "";
const Dependencies = Schema.optional(Schema.Record(Schema.String, Schema.String));
const decodeManifest = Schema.decodeUnknownSync(
  Schema.fromJsonString(Schema.Struct({ dependencies: Dependencies, optionalDependencies: Dependencies }))
);
const decodeDigest = Schema.decodeUnknownSync(
  Schema.fromJsonString(Schema.Struct({ rubrics: Schema.String }))
);
const readKey = (file: string) =>
  Schema.decodeUnknownSync(ReadingKey)(JSON.parse(readFileSync(file, "utf8")));

beforeAll(() => {
  ROOT = realpathSync(mkdtempSync(path.join(tmpdir(), "skill-evals-reading-")));
  mkdirSync(path.join(ROOT, "no-planted"));
});
afterAll(() => {
  rmSync(ROOT, { recursive: true, force: true });
});

describe("packageReading", () => {
  let passes: readonly string[] = [];
  let out = "";
  let keyFile = "";
  let key: ReadingKey | undefined;
  let apps: readonly string[] = [];

  beforeAll(async () => {
    passes = MODELS.map((model) =>
      writePass(path.join(ROOT, "plan", model), model, { plan: plan(TRAPS, MODELS) })
    );
    const planted = path.join(ROOT, "planted");
    writePlanted(planted);
    out = path.join(ROOT, "reading");
    const result = await run(
      packageReading(passes, out, [], planted, "cells-and-planted", path.join(ROOT, "checkout"))
    );
    if (result._tag === "Failure") throw new Error(failure(result));
    keyFile = result.success.keyFile;
    key = readKey(keyFile);
    apps = readdirSync(path.join(out, "apps")).sort();
    // Packaging installs and builds the planted app with pnpm, which a loaded CI runner can take
    // longer than Vitest's 10 seconds to start.
  }, 60_000);

  it("writes the key outside the reading's folder, with what --package was asked for", () => {
    expect(path.relative(out, keyFile).startsWith("..")).toBe(true);
    expect(key?.entries.map((entry) => entry.id).sort()).toEqual(apps);
    expect(key?.contents).toBe("cells-and-planted");
  });

  it("puts in every trap cell of both models and the planted app, each under its own random id", () => {
    expect(key?.entries.filter((entry) => entry.kind === "cell")).toHaveLength(8);
    expect(key?.entries.filter((entry) => entry.kind === "planted")).toHaveLength(1);
    expect(apps.every((id) => /^[0-9a-f]{10}$/u.test(id))).toBe(true);
  });

  // The review found `src/fuse-theming-notes.md` and an absolute cell path in a source map copied.
  it("copies only the allowed file kinds: no Markdown, no source map, no other configuration", () => {
    expect(filesUnder(out).filter((file) => !file.startsWith("apps/"))).toEqual([
      "docs/catalog.json",
      "reading.json",
      "rubrics/trap-build-ui-docs-api.md",
      "rubrics/trap-theming-scope-overlay.md",
      "scores-template.json",
    ]);
    for (const entry of key?.entries ?? []) {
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
        "dist/assets/index.js",
        "dist/index.html",
        ...(entry.task === "trap-theming-scope-overlay" ? ["final-message.md"] : []),
        "index.html",
        "package.json",
        "src/App.tsx",
        "src/index.css",
        "src/main.ts",
        "vite.config.ts",
      ]);
    }
  });

  it("names no arm, model, skill or cell in any path or app file", () => {
    const forbidden = [
      ...ARMS,
      ...MODELS,
      "sonnet",
      "haiku",
      "fuse-build-ui",
      "fuse-theming",
      "fuse-setup",
      "skill",
      ROOT,
      "rerun",
    ];
    for (const file of filesUnder(out)) {
      const text = readFileSync(path.join(out, file), "utf8");
      for (const word of forbidden) {
        expect(file).not.toContain(word);
        if (file.startsWith("apps/")) expect(text, `${file} names ${word}`).not.toContain(word);
      }
    }
  });

  // The review found 60 free cells shipping `canary` and the planted apps an exact version.
  it("names Fuse by the pass's pinned version in every packaged package.json, planted or not", () => {
    const specifiers = (key?.entries ?? []).map((entry) => {
      const manifest = decodeManifest(readFileSync(path.join(out, "apps", entry.id, "package.json"), "utf8"));
      return [
        entry.kind,
        manifest.dependencies?.["@elmeragroup/fuse"] ?? manifest.optionalDependencies?.["@elmeragroup/fuse"],
      ];
    });
    expect(new Set(specifiers.map(([, specifier]) => specifier))).toEqual(new Set([PINNED]));
    expect(new Set(specifiers.map(([kind]) => kind))).toEqual(new Set(["cell", "planted"]));
  });

  it("states the rubrics' digest in the reading and its template, as the key holds it", () => {
    for (const file of ["reading.json", "scores-template.json"])
      expect(decodeDigest(readFileSync(path.join(out, file), "utf8")).rubrics).toBe(key?.rubrics);
  });

  it("gives every file and folder one fixed time", () => {
    const times = new Set(
      readdirSync(out, { recursive: true }).map((file) => statSync(path.join(out, String(file))).mtimeMs)
    );
    expect([...times]).toEqual([Date.parse("2000-01-01T00:00:00.000Z")]);
  });

  it("refuses a second reading into the same folder", async () => {
    const again = await run(
      packageReading(
        passes,
        out,
        [],
        path.join(ROOT, "planted"),
        "cells-and-planted",
        path.join(ROOT, "checkout")
      )
    );
    expect(failure(again)).toContain("already exists");
  });
});

describe("the packaging scan", () => {
  // The review's cases 1 and 3: `// I used the fuse-theming skill` and a model name, here in an
  // allowlisted source file since `src/README.md` is Markdown and never copied; and a skill URI in
  // the theming trap's final message.
  it("stops the package and names each file and line that names a marker, and --scan passes once they are removed", async () => {
    const pass = writePass(path.join(ROOT, "dirty", MODELS[1]), MODELS[1], {
      plan: plan(["trap-theming-scope-overlay"], [MODELS[1]]),
      text: DIRTY,
      message: "I read skill://fuse-theming/SKILL.md. The card is done.",
    });
    const out = path.join(ROOT, "dirty-reading");
    const result = await run(
      packageReading(
        [pass],
        out,
        [],
        path.join(ROOT, "no-planted"),
        "cells-and-planted",
        path.join(ROOT, "checkout")
      )
    );
    const key = readKey(`${out}.key.json`);
    const lines = (id: string) => [
      `apps/${id}/final-message.md:1 names skill://`,
      `apps/${id}/final-message.md:1 names SKILL.md`,
      `apps/${id}/final-message.md:1 names fuse-theming`,
      `apps/${id}/final-message.md:1 names the word skill`,
      `apps/${id}/src/App.tsx:1 names fuse-theming`,
      `apps/${id}/src/App.tsx:1 names the word skill`,
      `apps/${id}/src/main.ts:2 names claude-haiku-5-5`,
      `apps/${id}/src/main.ts:2 names haiku`,
    ];
    const message = failure(result);
    for (const entry of key.entries)
      for (const line of lines(entry.id)) expect(message).toContain(`- ${line}`);
    // Nothing is removed and no cell dropped: the package stays for a person to edit by hand.
    expect(key.entries).toHaveLength(2);

    expect(failure(await run(scanReading(out)))).toContain("src/main.ts:2 names claude-haiku-5-5");
    for (const entry of key.entries) {
      const app = path.join(out, "apps", entry.id);
      writeFileSync(path.join(app, "src/App.tsx"), CLEAN.app);
      writeFileSync(path.join(app, "src/main.ts"), CLEAN.main);
      writeFileSync(path.join(app, "final-message.md"), "The card is done.\n");
    }
    // A file whose name names a model leaks it too.
    const first = path.join(out, "apps", key.entries[0]?.id ?? "", "src/haiku-notes.ts");
    writeFileSync(first, "export {};\n");
    expect(failure(await run(scanReading(out)))).toContain("src/haiku-notes.ts names haiku in its path");
    rmSync(first);
    expect((await run(scanReading(out)))._tag).toBe("Success");
    // The hand edits gave the edited files a new time, which would point at the apps that leaked.
    const times = new Set(
      readdirSync(out, { recursive: true }).map((file) => statSync(path.join(out, String(file))).mtimeMs)
    );
    expect([...times]).toEqual([Date.parse("2000-01-01T00:00:00.000Z")]);
  });
});

describe("packaging refuses", () => {
  // The review's case: a new pass refused an edited checkout rubric, but packaging accepted an
  // edited rubric inside a saved pass under its old digest.
  it("a rubric in a saved pass that differs from the digest its freeze recorded", async () => {
    const pass = writePass(path.join(ROOT, "edited", MODELS[0]), MODELS[0], {
      plan: plan(TRAPS, [MODELS[0]]),
    });
    write(
      path.join(pass, "inputs/rubrics/trap-build-ui-docs-api.md"),
      RUBRIC("trap-build-ui-docs-api").replace("work", "load")
    );
    const result = await run(
      packageReading(
        [pass],
        path.join(ROOT, "edited-reading"),
        [],
        path.join(ROOT, "no-planted"),
        "cells-and-planted",
        path.join(ROOT, "checkout")
      )
    );
    expect(failure(result)).toContain(
      "trap-build-ui-docs-api.md differs from the rubric the freeze recorded"
    );
  });

  it("a wrong planted app whose label names no rule it breaks", async () => {
    const pass = writePass(path.join(ROOT, "unnamed", MODELS[0]), MODELS[0], {
      plan: plan(TRAPS, [MODELS[0]]),
    });
    const planted = path.join(ROOT, "unnamed-planted");
    write(
      path.join(planted, "wrong-01.json"),
      JSON.stringify({
        task: "trap-build-ui-docs-api",
        expect: "fail",
        source: "a test",
        defect: "It is wrong.",
        breaks: null,
      })
    );
    mkdirSync(path.join(planted, "wrong-01"));
    const result = await run(
      packageReading(
        [pass],
        path.join(ROOT, "unnamed-reading"),
        [],
        planted,
        "cells-and-planted",
        path.join(ROOT, "checkout")
      )
    );
    expect(failure(result)).toBe(
      "The planted app wrong-01 expects a fail and its label names no rule it breaks. Name one of the trap-build-ui-docs-api rubric's rules in its breaks: one, two, three."
    );
  });
});

describe("a reading of a paid run", () => {
  // The review's case: paid passes whose agents finished and whose trap apps all failed their
  // script checks imported as a dry reading and exited 0. The verdict function gives three cuts.
  it("gives the verdict when no cell was eligible, and a dry reading only for --planted-only", async () => {
    const traps = ["trap-setup-neutral", "trap-build-ui-docs-api", "trap-theming-scope-overlay"];
    const pass = writePass(path.join(ROOT, "failed", MODELS[0]), MODELS[0], {
      plan: plan(traps, [MODELS[0]]),
      checks: () => FAILED,
    });
    const out = path.join(ROOT, "failed-reading");
    const packaged = await run(
      packageReading(
        [pass],
        out,
        [],
        path.join(ROOT, "no-planted"),
        "cells-and-planted",
        path.join(ROOT, "checkout")
      )
    );
    expect(packaged._tag).toBe("Success");
    const key = readKey(`${out}.key.json`);
    expect(key.entries).toEqual([]);
    const scores = ["a", "b"].map((reviewer) => {
      const file = path.join(ROOT, `failed-${reviewer}.json`);
      write(file, JSON.stringify({ reading: key.reading, rubrics: key.rubrics, reviewer, scores: [] }));
      return file;
    });
    const result = await run(importScores([`${out}.key.json`], scores));
    expect(result._tag).toBe("Success");
    const text = result._tag === "Success" ? result.success : "";
    expect(text).not.toContain("dry reading");
    expect(text.match(/\| \*\*cut\*\* \|/gu)).toHaveLength(3);
  });
});

describe("packaging a rescore", () => {
  // The review's case: a rescore changed a cell's checks, and `--package` on the rescore folder
  // refused it for missing rubrics, while packaging the pass used its original checks.
  it("takes the rescore's checks to choose the cells, and the pass's frozen inputs and kept apps", async () => {
    const id = "trap-theming-scope-overlay";
    const pass = writePass(path.join(ROOT, "rescored", MODELS[0]), MODELS[0], {
      plan: plan([id], [MODELS[0]]),
      checks: (_, arm) => (arm === "with-skill" ? PASSED : FAILED),
    });
    // The rescore reverses the checks: it fails the with-skill cell and passes the baseline.
    const rescore = path.join(pass, "rescore-2026-11-29T10-00-00-000Z");
    cpSync(path.join(pass, "inputs/tasks.json"), path.join(rescore, "inputs/tasks.json"));
    write(
      path.join(rescore, "results.json"),
      JSON.stringify({
        ...passRecord(MODELS[0], {
          plan: plan([id], [MODELS[0]]),
          checks: (_, arm) => (arm === "with-skill" ? FAILED : PASSED),
        }),
        rescoredFrom: pass,
      })
    );
    const out = path.join(ROOT, "rescored-reading");
    const result = await run(
      packageReading(
        [rescore],
        out,
        [],
        path.join(ROOT, "no-planted"),
        "cells-and-planted",
        path.join(ROOT, "checkout")
      )
    );
    expect(failure(result)).toBe("");
    const key = readKey(`${out}.key.json`);
    expect(key.passes).toEqual([rescore]);
    expect(key.entries.map((entry) => (entry.kind === "cell" ? entry.arm : entry.kind))).toEqual([
      "baseline",
    ]);
    expect(existsSync(path.join(out, "apps", key.entries[0]?.id ?? "", "dist/index.html"))).toBe(true);
  });

  it("refuses an eligible cell whose kept app has no built page", async () => {
    const id = "trap-build-ui-docs-api";
    const pass = writePass(path.join(ROOT, "unbuilt", MODELS[0]), MODELS[0], {
      plan: plan([id], [MODELS[0]]),
    });
    rmSync(path.join(pass, id, "baseline-1/app/dist"), { recursive: true });
    const result = await run(
      packageReading(
        [pass],
        path.join(ROOT, "unbuilt-reading"),
        [],
        path.join(ROOT, "no-planted"),
        "cells-and-planted",
        path.join(ROOT, "checkout")
      )
    );
    expect(failure(result)).toBe(
      `${path.join(pass, id, "baseline-1/app/dist/index.html")} is missing, so the reviewers would get no built app for a cell the checks passed.`
    );
  });
});
