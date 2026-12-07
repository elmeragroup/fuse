import * as Predicate from "effect/Predicate";
import * as Schema from "effect/Schema";
// The packed gate's runner. It installs the packed tarball into a fresh pnpm consumer outside the
// workspace, beside effect 4.2.0 and nothing from React, then builds the consumer's page once per CSS
// path, serves it, and runs every family's check on it in Chromium and WebKit, in order, on one page
// per engine and sheet. The page imports the root entry too, and type-checks against the packed
// declarations. Before any of that, the tarball must inline core and carry every file its manifest
// exports. Each check is a module in `packed-checks/` and each part of the page a module in
// `test/packed-consumer/app/families/`, so a family adds one of each and edits no list.
import assert from "node:assert/strict";
import { once } from "node:events";
import {
  cpSync,
  existsSync,
  mkdirSync,
  mkdtempDisposableSync,
  readFileSync,
  readdirSync,
  statSync,
  writeFileSync,
} from "node:fs";
import { createServer } from "node:http";
import { tmpdir } from "node:os";
import { dirname, extname, join, normalize } from "node:path";
import { pathToFileURL } from "node:url";
import { chromium, webkit } from "playwright";
import type { BrowserType } from "playwright";

import { catalogVersion, readWorkspaceCatalog } from "@elmeragroup/fuse-core/scripts/published-dependencies";
import { runCommand, runCommandAsync } from "@elmeragroup/fuse-core/scripts/run-command";
import { coreInliningFailure } from "@elmeragroup/fuse-core/scripts/source-closure";
import { extractTarball, findTarball } from "@elmeragroup/fuse-core/scripts/tarball";

import { sourceClosure } from "./entries.ts";
import { manifest, packageRoot } from "./manifest.ts";
import { noticeFailure } from "./notices.ts";
import { SHEETS, familyRoot } from "./packed-check.ts";
import type { PackedCheck } from "./packed-check.ts";

const PackedCheckModule = Schema.Struct({
  check: Schema.Struct({
    order: Schema.Finite,
    run: Schema.declare((input): input is PackedCheck["run"] => Predicate.isFunction(input)),
  }),
});

/**
 * Every module's check in `packed-checks/`, by `order` and then by file name. Order matters: a check
 * starts where the previous one left the page, its focus, pointer and scroll, and the theme check
 * first waits for the page to draw.
 *
 * @returns The checks, in the order they run on one page.
 */
async function loadChecks(): Promise<ReadonlyArray<{ readonly name: string; readonly check: PackedCheck }>> {
  const folder = join(packageRoot, "scripts/packed-checks");
  const files = readdirSync(folder).filter((name) => name.endsWith(".ts"));
  const loaded = await Promise.all(
    files.map(async (file) => {
      const module: unknown = await import(pathToFileURL(join(folder, file)).href);
      const parsed = Schema.decodeUnknownExit(PackedCheckModule)(module);
      if (parsed._tag === "Failure") throw new Error(`packed-checks/${file} exports no check { order, run }`);
      return { name: file.slice(0, -".ts".length), check: parsed.value.check };
    })
  );
  return loaded.toSorted(
    (left, right) => left.check.order - right.check.order || left.name.localeCompare(right.name)
  );
}

/** The checks of the whole page, which have no family of their own and read others' through `familyRoot`. */
const PAGE_CHECKS = new Set(["theme"]);

/** Mirrors `minimumReleaseAge` in pnpm-workspace.yaml. */
const RELEASE_AGE_MINUTES = 4320;

const BROWSERS: ReadonlyArray<readonly [string, BrowserType]> = [
  ["chromium", chromium],
  ["webkit", webkit],
];

/** A command's captured output, failing loudly on a spawn error or a non-zero exit. */
async function output(command: string, args: readonly string[], cwd: string): Promise<string> {
  return (await runCommandAsync(command, args, { cwd })).stdout;
}

const PackedExports = Schema.Struct({
  exports: Schema.Record(
    Schema.String,
    Schema.Union([Schema.String, Schema.Struct({ types: Schema.String, import: Schema.String })])
  ),
});

/** Fails unless the tarball inlines core and holds every file its manifest exports. */
function checkTarball(packed: string, extracted: string): void {
  const failure = coreInliningFailure(
    packed,
    extracted,
    sourceClosure().coreSourceFiles.map(({ stem }) => stem)
  );
  assert.equal(failure, undefined, failure);
  const notices = noticeFailure(extracted);
  assert.equal(notices, undefined, `Packed notices: ${String(notices)}`);
  const { exports } = Schema.decodeUnknownSync(PackedExports)(
    JSON.parse(readFileSync(join(extracted, "package.json"), "utf8"))
  );
  // The workspace manifest is the oracle: a key the build drops would leave its own targets unchecked.
  assert.deepEqual(
    Object.keys(exports).toSorted(),
    Object.keys(manifest.exports).toSorted(),
    "packed export keys"
  );
  for (const [key, source] of Object.entries(manifest.exports)) {
    const expected = expectedTargets(source);
    assert.deepEqual(exports[key], expected, `export ${key} points where its workspace entry builds to`);
    for (const file of Schema.is(Schema.String)(expected) ? [expected] : [expected.types, expected.import]) {
      const path = join(extracted, file);
      // A pattern export names a folder of files: at least one regular file must match it.
      const star = path.indexOf("*");
      const present =
        star === -1
          ? existsSync(path) && statSync(path).isFile()
          : readdirSync(dirname(path)).some(
              (name) => name.endsWith(path.slice(star + 1)) && statSync(join(dirname(path), name)).isFile()
            );
      assert.ok(present, `export ${key} names ${file}, no file in the tarball`);
    }
  }
}

/**
 * Where a workspace export's target lands in the tarball, written out from the layout rather than
 * read from the build: a `src/<name>.ts` entry builds to `<name>.js` and `<name>.d.ts` at the
 * package root, a `dist/` file is published from the root, and a `src/` stylesheet keeps its path.
 */
function expectedTargets(
  source: (typeof manifest.exports)[string]
): string | { readonly types: string; readonly import: string } {
  if (!Schema.is(Schema.String)(source)) {
    const name = /^\.\/src\/([a-z-]+)\.ts$/u.exec(source.import)?.[1];
    if (name === undefined) throw new Error(`Workspace export ${source.import} is no src/<name>.ts entry`);
    return { types: `./${name}.d.ts`, import: `./${name}.js` };
  }
  if (source.startsWith("./dist/")) return `./${source.slice("./dist/".length)}`;
  if (source.startsWith("./src/") && source.endsWith(".css")) return `./${source.slice("./src/".length)}`;
  throw new Error(`Workspace export ${source} has no published place`);
}

/** Installs the tarball into a fresh consumer, checks its tree holds no React, and builds its pages. */
async function buildConsumer(packed: string, consumer: string): Promise<string> {
  const catalog = readWorkspaceCatalog();
  const tailwind = catalogVersion(catalog, "tailwindcss");
  writeFileSync(
    join(consumer, "package.json"),
    JSON.stringify({
      private: true,
      type: "module",
      dependencies: {
        "@elmeragroup/fuse-effect": `file:${packed}`,
        effect: "4.2.0",
        tailwindcss: tailwind,
        "@tailwindcss/vite": tailwind,
        typescript: catalogVersion(catalog, "typescript"),
        vite: catalogVersion(catalog, "vite"),
      },
    })
  );
  // Its own workspace root, so the install resolves from the registry and never from this repo, with
  // this repo's release-age rule and its one exception.
  writeFileSync(
    join(consumer, "pnpm-workspace.yaml"),
    `minimumReleaseAge: ${String(RELEASE_AGE_MINUTES)}\nminimumReleaseAgeExclude:\n  - "effect@4.2.0"\n`
  );
  writeFileSync(
    join(consumer, "tsconfig.json"),
    JSON.stringify({
      compilerOptions: {
        strict: true,
        exactOptionalPropertyTypes: true,
        noEmit: true,
        module: "ESNext",
        moduleResolution: "Bundler",
        target: "ES2022",
        lib: ["DOM", "DOM.Iterable", "ES2022"],
        // `import.meta.glob`, which gathers the page's families.
        types: ["vite/client"],
      },
      include: ["src"],
    })
  );
  cpSync(join(packageRoot, "test/packed-consumer/app"), join(consumer, "src"), { recursive: true });
  writeFileSync(
    join(consumer, "vite.config.mjs"),
    [
      'import tailwindcss from "@tailwindcss/vite";',
      'import { defineConfig } from "vite";',
      // The host writes the first-paint script from the packed theme entry into each page's head,
      // as a server renders it, with a forced scheme the page check reads back.
      'import { colorSchemeScriptSource } from "@elmeragroup/fuse-effect/theme";',
      "const firstPaint = {",
      '  name: "first-paint",',
      "  transformIndexHtml: (html) =>",
      '    html.replace("<head>", `<head><script>${colorSchemeScriptSource({ forcedColorScheme: "dark" })}</script>`),',
      "};",
      "export default defineConfig({",
      '  root: "src",',
      "  plugins: [tailwindcss(), firstPaint],",
      '  build: { outDir: "../dist", emptyOutDir: true, rollupOptions: { input: { standalone: "src/standalone.html", tailwind: "src/tailwind.html" } } },',
      "});",
      "",
    ].join("\n")
  );
  runCommand("pnpm", ["install", "--config.confirmModulesPurge=false"], consumer);
  // `pnpm why` prints nothing for a package outside the tree, so the control proves it reports one inside.
  assert.notEqual((await output("pnpm", ["why", "effect"], consumer)).trim(), "", "pnpm why found no effect");
  for (const name of ["react", "@types/react"]) {
    const why = (await output("pnpm", ["why", name], consumer)).trim();
    assert.equal(why, "", `the consumer's tree holds ${name}:\n${why}`);
  }
  // The page compiles against the packed declarations, with the library checks on, so a declaration
  // that names core or a missing module fails here.
  runCommand("pnpm", ["exec", "tsc", "-p", "tsconfig.json"], consumer);
  runCommand("pnpm", ["exec", "vite", "build", "--config", "vite.config.mjs"], consumer);
  return join(consumer, "dist");
}

const TYPES = new Map([
  [".html", "text/html"],
  [".js", "text/javascript"],
  [".css", "text/css"],
  [".svg", "image/svg+xml"],
]);

/** Serves the built pages on a free local port, until the result is disposed. */
async function serve(root: string): Promise<{ readonly origin: string } & AsyncDisposable> {
  const server = createServer((request, response) => {
    const path = normalize(join(root, decodeURIComponent(new URL(request.url ?? "/", "http://x").pathname)));
    if (!path.startsWith(root)) {
      response.writeHead(403).end();
      return;
    }
    try {
      const body = readFileSync(path);
      response
        .writeHead(200, { "content-type": TYPES.get(extname(path)) ?? "application/octet-stream" })
        .end(body);
    } catch {
      response.writeHead(404).end();
    }
  });
  server.listen(0, "127.0.0.1");
  // Rejects with the server's `error`, such as a port it cannot bind.
  await once(server, "listening");
  const close = () =>
    new Promise<void>((resolve, reject) =>
      server.close((error) => (error === undefined ? resolve() : reject(error)))
    );
  const address = server.address();
  if (!(address instanceof Object)) {
    await close();
    throw new Error("The page server listens on no port");
  }
  return { origin: `http://127.0.0.1:${String(address.port)}`, [Symbol.asyncDispose]: close };
}

/** The gate. Each resource is disposed with the scope that made it, in reverse order. */
async function gate(): Promise<void> {
  const checks = await loadChecks();
  using scratch = mkdtempDisposableSync(join(tmpdir(), "fuse-effect-packed-"));
  const packed = findTarball(packageRoot);
  mkdirSync(join(scratch.path, "extracted"));
  checkTarball(packed, extractTarball(packed, join(scratch.path, "extracted")));
  const consumer = join(scratch.path, "consumer");
  mkdirSync(consumer);
  await using server = await serve(await buildConsumer(packed, consumer));
  for (const [engine, type] of BROWSERS) {
    // Closed once its cases end, before the next engine launches.
    await using browser = await type.launch({ headless: true });
    for (const sheet of SHEETS) {
      // Closed when its case ends, passed or failed.
      await using page = await browser.newPage();
      const errors: string[] = [];
      page.on("pageerror", (error) => errors.push(error.message));
      await page.goto(`${server.origin}/${sheet}.html`);
      const label = `${engine} ${sheet}`;
      for (const { name, check } of checks) {
        const root = familyRoot(page, name);
        // A scoped count of zero would pass against a missing root, so each family must be on the page once.
        if (!PAGE_CHECKS.has(name))
          assert.equal(await root.count(), 1, `${label}: the ${name} family's element`);
        await check.run(page, { label, sheet, root });
      }
      assert.deepEqual(errors, [], `${engine} ${sheet}: page errors`);
      console.log(`packed fuse-effect: ${engine} ${sheet} passed`);
    }
  }
}

try {
  await gate();
} catch (failure) {
  // A disposal that fails after the gate failed wraps the gate's failure, once per scope that
  // failed to close. The gate's own failure is the verdict; each cleanup's goes beside it.
  let verdict: unknown = failure;
  while (verdict instanceof SuppressedError) {
    console.error("The packed gate's cleanup failed too:", verdict.error);
    verdict = verdict.suppressed;
  }
  throw verdict;
}
