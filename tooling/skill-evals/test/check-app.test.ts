import { NodeServices } from "@effect/platform-node";
import * as Effect from "effect/Effect";
import { chmodSync, mkdirSync, mkdtempSync, realpathSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { beforeAll, describe, expect, it } from "vitest";

import { checkApp } from "../src/check-app.ts";
import { scrubEnvironment } from "../src/isolation.ts";
import type { Task } from "../src/task.ts";

// Unit under test: the script checks of a built app, `checkApp`. Oracle: the round-three review's
// case, round two's external-bootstrap app rebuilt with only `?v=1` added to `/theme-init.js`: the
// bootstrap asset still precedes the module entry, so all six checks of the setup trap pass, as
// the HTML rule that a URL's query names no other file says. The installed Fuse is a stand-in
// package in the app's `node_modules`, so the test installs nothing.

let ROOT = "";
beforeAll(() => {
  ROOT = realpathSync(mkdtempSync(path.join(tmpdir(), "skill-evals-check-app-")));
  return () => rmSync(ROOT, { recursive: true, force: true });
});

const write = (file: string, text: string) => {
  mkdirSync(path.dirname(file), { recursive: true });
  writeFileSync(file, text);
};

const BOOTSTRAP = "function(){document.documentElement.dataset.scheme='light'}";
const TASK: Task = {
  id: "trap-setup-neutral",
  skill: "fuse-setup",
  handsOverTo: [],
  fixture: "vite-plain",
  prompt: "Set it up.",
  document: { identity: "neutral", brand: "tkas", segment: "company", density: "dense" },
  stylesheet: "standalone",
  sourceChecks: [],
  scriptChecks: ["bootstrap-before-entry"],
  expectations: [],
};

function writeApp(app: string) {
  write(
    path.join(app, "package.json"),
    JSON.stringify({
      name: "app",
      private: true,
      type: "module",
      scripts: { build: `node -e "require('fs').cpSync('built','dist',{recursive:true})"` },
    })
  );
  write(
    path.join(app, "index.html"),
    `<!doctype html><html><body><script type="module" src="/src/main.ts"></script></body></html>`
  );
  write(
    path.join(app, "src/main.ts"),
    `import "@elmeragroup/fuse/themes.css";\nimport "@elmeragroup/fuse/styles.css";\n`
  );
  // What `vite build` would write, with the query on the bootstrap and the stylesheet URLs.
  write(
    path.join(app, "built/index.html"),
    [
      `<!doctype html><html data-theme-identity="neutral" data-theme-brand="tkas" data-theme-segment="company" data-density="dense"><head>`,
      `<script src="/theme-init.js?v=1"></script>`,
      `<script type="module" crossorigin src="/assets/index.js"></script>`,
      `<link rel="stylesheet" crossorigin href="/assets/index.css?v=1">`,
      `</head><body><div id="root"></div></body></html>`,
    ].join("\n")
  );
  write(path.join(app, "built/theme-init.js"), `(${BOOTSTRAP})({});\n`);
  write(path.join(app, "built/assets/index.js"), `console.log(1);\n`);
  write(
    path.join(app, "built/assets/index.css"),
    `[data-slot="button"]{color:red}[data-theme-brand="tkas"]{color:blue}\n`
  );
  const fuse = path.join(app, "node_modules/@elmeragroup/fuse");
  write(
    path.join(fuse, "package.json"),
    JSON.stringify({
      name: "@elmeragroup/fuse",
      version: "0.1.0-canary.1",
      type: "module",
      exports: { "./theme": "./theme.js", "./styles.css": "./styles.css", "./themes.css": "./themes.css" },
    })
  );
  write(
    path.join(fuse, "theme.js"),
    `export const colorSchemeScriptSource = () => ${JSON.stringify(`(${BOOTSTRAP})({})`)};\n`
  );
  write(path.join(fuse, "styles.css"), `[data-slot="button"]{color:red}\n`);
  write(path.join(fuse, "themes.css"), `[data-theme-brand="tkas"]{color:blue}\n`);
  write(path.join(app, "node_modules/.bin/tsc"), `#!/bin/sh\nexit 0\n`);
  chmodSync(path.join(app, "node_modules/.bin/tsc"), 0o755);
}

describe("checkApp", () => {
  it("reads a built script or stylesheet by its URL's pathname, so a query keeps a correct setup passing", async () => {
    const app = path.join(ROOT, "app");
    writeApp(app);
    const result = await Effect.runPromise(
      checkApp(app, TASK, scrubEnvironment(process.env, [])).pipe(Effect.provide(NodeServices.layer))
    );
    expect(result.checks.map((check) => [check.id, check.passed])).toEqual([
      ["type-check", true],
      ["build", true],
      ["document", true],
      ["stylesheet-mode", true],
      ["fuse-imports", true],
      ["bootstrap-before-entry", true],
    ]);
  }, 30_000);
});
