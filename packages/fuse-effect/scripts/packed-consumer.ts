import * as Predicate from "effect/Predicate";
import * as Schema from "effect/Schema";
// The packed gate's runner. It installs the packed tarball into a fresh pnpm consumer outside the
// workspace for each CSS path, beside the lowest effect its peer range allows and nothing from
// React, builds the consumer's page, serves the pages, and runs every family's check on them in
// Chromium and WebKit, in order, on one page per engine and sheet. The standalone consumer installs no Tailwind and builds with no
// Tailwind plugin, so its page shows the shipped stylesheet as a host without Tailwind gets it. The
// page imports the root entry too, and type-checks against the packed declarations. `package-check.ts` checks the tarball's own layout: its manifest, exports, core
// inlining and notices. Each check is a module in `packed-checks/` and each part of the page a
// module in `test/packed-consumer/app/families/`, so a family adds one of each and edits no list.
import assert from "node:assert/strict";
import { once } from "node:events";
import { cpSync, mkdirSync, mkdtempDisposableSync, readFileSync, readdirSync, writeFileSync } from "node:fs";
import { createServer } from "node:http";
import { tmpdir } from "node:os";
import { extname, join, normalize } from "node:path";
import { pathToFileURL } from "node:url";
import { chromium, webkit } from "playwright";
import type { BrowserType, Locator } from "playwright";

import { catalogVersion, readWorkspaceCatalog } from "@elmeragroup/fuse-core/scripts/published-dependencies";
import { runCommand, runCommandAsync } from "@elmeragroup/fuse-core/scripts/run-command";
import { findTarball } from "@elmeragroup/fuse-core/scripts/tarball";

import { openFileChooser } from "./file-upload-chooser.ts";
import { manifest, packageRoot } from "./manifest.ts";
import { ENGINES, SHEETS, familyRoot } from "./packed-check.ts";
import type { PackedCheck, PackedPageCheck } from "./packed-check.ts";

/** A CSS path, which has a consumer and a page of its own. */
type Sheet = (typeof SHEETS)[number];

const PackedCheckModule = Schema.Struct({
  // A page check first: a family check's struct would take it too, leaving out its `scope`.
  check: Schema.Union([
    Schema.Struct({
      order: Schema.Finite,
      scope: Schema.Literal("page"),
      run: Schema.declare((input): input is PackedPageCheck["run"] => Predicate.isFunction(input)),
    }),
    Schema.Struct({
      order: Schema.Finite,
      run: Schema.declare((input): input is PackedCheck["run"] => Predicate.isFunction(input)),
    }),
  ]),
});

/**
 * Every module's check in `packed-checks/`, by `order` and then by file name. Order matters: a check
 * starts where the previous one left the page, its focus, pointer and scroll, and the theme check
 * first waits for the page to draw.
 *
 * @returns The checks, in the order they run on one page.
 */
async function loadChecks(): Promise<
  ReadonlyArray<{ readonly name: string; readonly check: PackedCheck | PackedPageCheck }>
> {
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

/** The checks of the whole page, the only ones that may mark themselves `scope: "page"` for `familyRoot`. */
const PAGE_CHECKS = new Set(["theme"]);

/**
 * The lowest version a tilde peer range (`~x.y.z`) allows, which is `x.y.z`.
 *
 * @param range - The published peer range.
 * @returns Its lowest version.
 * @throws When the range is not `~x.y.z`, so a new range form gets its own floor here.
 */
function tildeFloor(range: string): string {
  const floor = /^~(\d+\.\d+\.\d+)$/u.exec(range)?.[1];
  if (floor === undefined) throw new Error(`The effect peer range ${range} is not ~x.y.z`);
  return floor;
}

/**
 * The effect each consumer installs: the lowest version the published peer range allows, so the
 * gate proves the oldest effect a consumer may pair with the tarball, whatever the catalog holds.
 */
const EFFECT_FLOOR = tildeFloor(manifest.peerDependencies.effect ?? "");

/** Mirrors `minimumReleaseAge` in pnpm-workspace.yaml. */
const RELEASE_AGE_MINUTES = 4320;

const BROWSERS = { chromium, webkit } satisfies Record<(typeof ENGINES)[number], BrowserType>;

/** A command's captured output, failing loudly on a spawn error or a non-zero exit. */
async function output(command: string, args: readonly string[], cwd: string): Promise<string> {
  return (await runCommandAsync(command, args, { cwd })).stdout;
}

/** What a sheet's consumer installs and builds with beyond the tarball, effect, TypeScript and Vite. */
type SheetBuild = {
  /** The packages it adds, at the catalog's Tailwind version. */
  readonly packages: ReadonlyArray<string>;
  /** The Vite config's imports for its plugins. */
  readonly imports: ReadonlyArray<string>;
  /** Its Vite plugins, before the first-paint one. */
  readonly plugins: ReadonlyArray<string>;
};

/**
 * Each sheet's build: the Tailwind-source page compiles with Tailwind and its Vite plugin, and the
 * standalone page's consumer has neither.
 */
const SHEET_BUILDS = {
  standalone: { packages: [], imports: [], plugins: [] },
  tailwind: {
    packages: ["tailwindcss", "@tailwindcss/vite"],
    imports: ['import tailwindcss from "@tailwindcss/vite";'],
    plugins: ["tailwindcss()"],
  },
} as const satisfies Record<Sheet, SheetBuild>;

/**
 * Installs the tarball into a fresh consumer, checks its tree holds no React, and builds the page of
 * one sheet into `outDir`.
 */
async function buildConsumer(packed: string, consumer: string, sheet: Sheet, outDir: string): Promise<void> {
  const catalog = readWorkspaceCatalog();
  const tailwind = catalogVersion(catalog, "tailwindcss");
  const build: SheetBuild = SHEET_BUILDS[sheet];
  writeFileSync(
    join(consumer, "package.json"),
    JSON.stringify({
      private: true,
      type: "module",
      dependencies: {
        "@elmeragroup/fuse-effect": `file:${packed}`,
        effect: EFFECT_FLOOR,
        ...Object.fromEntries(build.packages.map((name) => [name, tailwind])),
        typescript: catalogVersion(catalog, "typescript"),
        vite: catalogVersion(catalog, "vite"),
      },
    })
  );
  // Its own workspace root, so the install resolves from the registry and never from this repo, with
  // this repo's release-age rule.
  writeFileSync(join(consumer, "pnpm-workspace.yaml"), `minimumReleaseAge: ${String(RELEASE_AGE_MINUTES)}\n`);
  writeFileSync(
    join(consumer, "tsconfig.json"),
    JSON.stringify({
      compilerOptions: {
        strict: true,
        exactOptionalPropertyTypes: true,
        // A host sharing its schemas must be able to emit their inferred types.
        // A noEmit check misses references to private modules in those types.
        ...(sheet === "standalone"
          ? { declaration: true, emitDeclarationOnly: true, outDir: "types" }
          : { noEmit: true }),
        module: "ESNext",
        moduleResolution: "Bundler",
        target: "ES2022",
        lib: ["DOM", "DOM.Iterable", "ES2022", "ESNext.Temporal"],
        // `import.meta.glob`, which gathers the page's families.
        types: ["vite/client"],
      },
      include: sheet === "standalone" ? ["src", "orders.ts"] : ["src"],
    })
  );
  cpSync(join(packageRoot, "test/packed-consumer/app"), join(consumer, "src"), { recursive: true });
  writeFileSync(
    join(consumer, "vite.config.mjs"),
    [
      ...build.imports,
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
      `  plugins: [${[...build.plugins, "firstPaint"].join(", ")}],`,
      // Both consumers build into the one folder the gate serves, so neither empties it.
      `  build: { outDir: ${JSON.stringify(outDir)}, emptyOutDir: false, rollupOptions: { input: { ${sheet}: "src/${sheet}.html" } } },`,
      "});",
      "",
    ].join("\n")
  );
  runCommand("pnpm", ["install", "--config.confirmModulesPurge=false"], consumer);
  // The browser page wraps every family in LocaleProvider. Server rendering also exercises the
  // fallback without a provider and needs only one consumer since it loads no CSS.
  if (sheet === "standalone") {
    cpSync(join(packageRoot, "test/packed-consumer/orders.ts"), join(consumer, "orders.ts"));
    for (const file of ["loader.server.ts", "data-table-contract.server.ts"]) {
      cpSync(join(packageRoot, "test/packed-consumer", file), join(consumer, file));
      runCommand("node", [file], consumer);
    }
  }
  // `pnpm why` prints nothing for a package outside the tree, so the control proves it reports one inside.
  assert.notEqual((await output("pnpm", ["why", "effect"], consumer)).trim(), "", "pnpm why found no effect");
  // The standalone page's consumer holds no Tailwind, so nothing but the shipped sheet styles it.
  const absent = SHEET_BUILDS.tailwind.packages.filter((name) => !build.packages.includes(name));
  for (const name of ["react", "@types/react", ...absent]) {
    const why = (await output("pnpm", ["why", name], consumer)).trim();
    assert.equal(why, "", `the consumer's tree holds ${name}:\n${why}`);
  }
  // The page compiles against the packed declarations, with the library checks on, so a declaration
  // that names core or a missing module fails here.
  runCommand("pnpm", ["exec", "tsc", "-p", "tsconfig.json"], consumer);
  runCommand("pnpm", ["exec", "vite", "build", "--config", "vite.config.mjs"], consumer);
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
  const pages = join(scratch.path, "dist");
  for (const sheet of SHEETS) {
    const consumer = join(scratch.path, sheet);
    mkdirSync(consumer);
    await buildConsumer(packed, consumer, sheet, pages);
  }
  await using server = await serve(pages);
  for (const engine of ENGINES) {
    // Closed once its cases end, before the next engine launches.
    await using browser = await BROWSERS[engine].launch({ headless: true });
    for (const sheet of SHEETS) {
      // Closed when its case ends, passed or failed.
      await using page = await browser.newPage();
      const errors: string[] = [];
      page.on("pageerror", (error) => errors.push(error.message));
      // Exercise the bare installer import in the production bundle even on engines with Temporal.
      // The other page keeps the engine's own implementation when present.
      if (sheet === "standalone") {
        await page.addInitScript(() => {
          if (!Reflect.deleteProperty(globalThis, "Temporal")) throw new Error("Could not remove Temporal");
        });
      }
      await page.goto(`${server.origin}/${sheet}.html`);
      const label = `${engine} ${sheet}`;
      const shared = {
        page,
        containing: (outer: Locator, ...role: Parameters<Locator["getByRole"]>) =>
          outer.filter({ has: page.getByRole(...role) }),
        openFileChooser: (trigger: Locator, position?: { readonly x: number; readonly y: number }) =>
          openFileChooser(page, trigger, position),
        engine,
        label,
        sheet,
      };
      for (const { name, check } of checks) {
        // The type gives `familyRoot` to a page check, and this list decides which module may be one.
        assert.equal(
          "scope" in check,
          PAGE_CHECKS.has(name),
          `packed-checks/${name}.ts: a check of the whole page`
        );
        if ("scope" in check) {
          await check.run({ ...shared, familyRoot: (family) => familyRoot(page, family) });
          continue;
        }
        const root = familyRoot(page, name);
        // A scoped count of zero would pass against a missing root, so each family must be on the page once.
        assert.equal(await root.count(), 1, `${label}: the ${name} family's element`);
        await check.run({ ...shared, root });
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
