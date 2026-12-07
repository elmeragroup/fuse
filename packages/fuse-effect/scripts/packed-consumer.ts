import * as Schema from "effect/Schema";
// The packed gate. It installs the packed tarball into a fresh pnpm consumer outside the workspace,
// beside effect 4.2.0 and nothing from React, then builds the consumer's page once per CSS path and
// drives it in Chromium and WebKit: a Switch in a Field in a Form that `Validation` holds back while
// it is off and lets submit once it is on, a Dialog under a transformed, clipping ancestor that
// shows in the top layer with its close button named in the inherited locale and then by an
// override, an Input, an Accordion from its own entry, and a recipe's computed style. The page
// imports the root entry too, and type-checks against the packed declarations. Before any of that,
// the tarball must inline core and carry every file its manifest exports.
import assert from "node:assert/strict";
import { createHash } from "node:crypto";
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
import { chromium, webkit } from "playwright";
import type { BrowserType, Page } from "playwright";

import { catalogVersion, readWorkspaceCatalog } from "@elmeragroup/fuse-core/scripts/published-dependencies";
import { runCommand, runCommandAsync } from "@elmeragroup/fuse-core/scripts/run-command";
import { coreInliningFailure, coreSourceRoot } from "@elmeragroup/fuse-core/scripts/source-closure";
import { extractTarball, findTarball } from "@elmeragroup/fuse-core/scripts/tarball";

import { sourceClosure } from "./entries.ts";
import { manifest, packageRoot } from "./manifest.ts";
import { noticeFailure } from "./notices.ts";

/** Norway's flag SVG, as core's PROVENANCE.md pins it for the vendored flag-icons commit. */
const NORWAY_SHA256 = /^NO\.svg ([0-9a-f]{64})$/mu.exec(
  readFileSync(join(coreSourceRoot(packageRoot), "flags/PROVENANCE.md"), "utf8")
)?.[1];

/** Mirrors `minimumReleaseAge` in pnpm-workspace.yaml. */
const RELEASE_AGE_MINUTES = 4320;

/** The consumer's page for each CSS path. */
const SHEETS = ["standalone", "tailwind"] as const;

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
        types: [],
      },
      include: ["src/main.ts"],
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

/** The computed value of a theme variable on `<html>`, as a color the browser resolved. */
async function themeColor(page: Page, variable: string): Promise<string> {
  return page.evaluate((name) => {
    const probe = document.createElement("div");
    probe.style.backgroundColor = `var(${name})`;
    document.body.append(probe);
    const color = getComputedStyle(probe).backgroundColor;
    probe.remove();
    return color;
  }, variable);
}

async function checkPage(page: Page, label: string, sheet: (typeof SHEETS)[number]): Promise<void> {
  const alerts = page.getByRole("switch", { name: "Email me updates" });
  await alerts.waitFor();

  // Each page runs its own sheet: the marker its consumer file sets, and whether Tailwind's
  // preflight zeroed a heading's margin, which only the Tailwind-built sheet does and Fuse's
  // preflight-free `styles.css` never does.
  const loaded = await page.evaluate(() => {
    const probe = document.createElement("h2");
    document.body.append(probe);
    const margin = getComputedStyle(probe).marginTop;
    probe.remove();
    return {
      marker: getComputedStyle(document.documentElement).getPropertyValue("--packed-sheet").trim(),
      preflight: margin === "0px",
    };
  });
  assert.deepEqual(
    loaded,
    { marker: sheet, preflight: sheet === "tailwind" },
    `${label}: the page's own sheet`
  );

  // The theme entry stamps the document: the first-paint script's forced dark scheme, and the
  // attributes Fuse's theming guide names for the neutral FKAS private theme at dense density,
  // written out here. The HTML names none, and
  // themes.css gives a bare `:root` a primary of its own, so the fill checks below cannot see this.
  assert.deepEqual(
    await page.evaluate(() =>
      Object.fromEntries(
        [...document.documentElement.attributes]
          .filter(({ name }) => name.startsWith("data-"))
          .map(({ name, value }) => [name, value])
      )
    ),
    {
      "data-theme": "dark",
      "data-theme-identity": "neutral",
      "data-theme-brand": "fkas",
      "data-theme-segment": "private",
      "data-density": "dense",
    },
    `${label}: document theme`
  );

  // A recipe's computed style: the switch track's 18.4px height and the submit button's fill. An
  // uncompiled class leaves the track at its content height and the button unfilled.
  // Layout rounds the 18.4px to the engine's subpixel grid, such as 18.3906px in Chromium.
  const height = Number.parseFloat(await alerts.evaluate((track) => getComputedStyle(track).height));
  assert.ok(Math.abs(height - 18.4) < 0.05, `${label}: track height ${String(height)}px`);
  const save = page.getByRole("button", { name: "Save" });
  const primary = await themeColor(page, "--primary");
  // A missing token resolves to transparent on both sides, which would compare equal.
  assert.notEqual(primary, "rgba(0, 0, 0, 0)", `${label}: the theme sets --primary`);
  assert.equal(
    await save.evaluate((button) => getComputedStyle(button).backgroundColor),
    primary,
    `${label}: button fill`
  );

  // An Input renders, named by its Field label, and takes typing.
  const name = page.getByRole("textbox", { name: "Name" });
  await name.fill("Ada");
  assert.equal(await name.inputValue(), "Ada", `${label}: input value`);

  // Validation holds the form back while the required switch is off, shows the error and moves
  // focus to the switch, then lets it submit once the switch is on.
  const status = page.getByRole("status", { name: "Status" });
  const submits = page.getByRole("status", { name: "Submits" });
  await save.click();
  await page.getByText("Turn this on to continue.").waitFor();
  assert.equal(await alerts.getAttribute("aria-invalid"), "true", `${label}: invalid switch`);
  await submits.filter({ hasText: /^1$/u }).waitFor();
  assert.equal(await status.textContent(), "Not saved", `${label}: held back`);
  assert.equal(
    await alerts.evaluate((track) => track === document.activeElement),
    true,
    `${label}: focus on the switch`
  );
  await alerts.click();
  await save.click();
  // The second submit reached `update`, and `Validation` let it through.
  await submits.filter({ hasText: /^2$/u }).waitFor();
  assert.equal(await status.textContent(), "Saved", `${label}: saved`);
  // `Submitted` carries the named controls, the switch's value among them.
  const payload: unknown = JSON.parse(
    (await page.getByRole("status", { name: "Payload" }).textContent()) ?? ""
  );
  assert.deepEqual(payload, { name: "Ada", alerts: "on" }, `${label}: submitted fields`);
  assert.equal(await page.getByText("Turn this on to continue.").count(), 0, `${label}: error cleared`);

  // The dialog under a transformed, clipping ancestor shows in the top layer, whole, and its close
  // button takes the provider's nb-NO name.
  await page.getByRole("button", { name: "Open terms" }).click();
  const terms = page.getByRole("dialog", { name: "Contract terms" });
  await terms.waitFor();
  assert.equal(
    await terms.evaluate(
      (popup) => popup.closest('[data-slot="dialog-portal"]')?.matches(":popover-open") === true
    ),
    true,
    `${label}: portal in the top layer`
  );
  // The title and the body each sit wholly inside the viewport, and the point at each one's centre
  // hits it: a popup the 200px ancestor clips or covers leaves that point on something else.
  for (const part of [
    terms.getByRole("heading", { name: "Contract terms" }),
    terms.getByText("Read before you sign."),
  ]) {
    const shown = await part.evaluate((element) => {
      const box = element.getBoundingClientRect();
      const centre = document.elementFromPoint(box.left + box.width / 2, box.top + box.height / 2);
      return {
        inViewport:
          box.width > 0 &&
          box.left >= 0 &&
          box.top >= 0 &&
          box.right <= window.innerWidth &&
          box.bottom <= window.innerHeight,
        hit: centre !== null && element.contains(centre),
        text: element.textContent,
      };
    });
    assert.equal(shown.inViewport, true, `${label}: ${String(shown.text)} inside the viewport`);
    assert.equal(shown.hit, true, `${label}: ${String(shown.text)} not clipped or covered`);
  }
  await terms.getByRole("button", { name: "Lukk", exact: true }).click();
  await terms.waitFor({ state: "detached" });

  // The override wins over the inherited locale.
  await page.getByRole("button", { name: "Open notice" }).click();
  const notice = page.getByRole("dialog", { name: "Notice" });
  await notice.waitFor();
  assert.equal(
    await notice.getByRole("button", { name: "Lukk", exact: true }).count(),
    0,
    `${label}: no locale name`
  );
  await notice.getByRole("button", { name: "Avslutt", exact: true }).click();
  await notice.waitFor({ state: "detached" });

  // The icons, emoji, illustrations and flags entries: a titled icon, a labeled face and a titled
  // illustration are images named by their names, two instances of a drawing that defines ids each
  // have ids of their own, and a flag's URL loads the packed SVG.
  await page.getByRole("img", { name: "Done" }).waitFor();
  await page.getByRole("img", { name: "Party" }).waitFor();
  await page.getByRole("img", { name: "Meter" }).waitFor();
  const masks = await page.evaluate(() =>
    [...document.querySelectorAll('[id^="contract-mask"]')].map((element) => element.id)
  );
  assert.equal(new Set(masks).size, 2, `${label}: each Contract has its own mask id`);
  // The flag's URL loads the packed SVG.
  await page.waitForFunction(() => {
    const flag = document.querySelector("#flag");
    return flag instanceof HTMLImageElement && flag.complete && flag.naturalWidth > 0;
  });
  // It is Norway's: the served file's SHA-256 is the one core's PROVENANCE.md pins for NO.svg.
  const served = await page.evaluate(async () => {
    const flag = document.querySelector("#flag");
    return flag instanceof HTMLImageElement ? (await fetch(flag.src)).text() : "";
  });
  assert.equal(
    createHash("sha256").update(served).digest("hex"),
    NORWAY_SHA256,
    `${label}: the flag is Norway's`
  );

  // The Accordion entry, imported by its subpath, toggles its region.
  const question = page.getByRole("button", { name: "How long does shipping take?" });
  assert.equal(await question.getAttribute("aria-expanded"), "false", `${label}: accordion closed`);
  await question.click();
  await page.getByRole("region", { name: "How long does shipping take?" }).waitFor();
}

/** The gate. Each resource is disposed with the scope that made it, in reverse order. */
async function gate(): Promise<void> {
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
      await checkPage(page, `${engine} ${sheet}`, sheet);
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
