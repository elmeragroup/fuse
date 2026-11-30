// The Playwright provider's command context, with `frame()`, by declaration merging.
import type {} from "@vitest/browser-playwright";
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, isAbsolute, join, relative, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import pixelmatch from "pixelmatch";
import { PNG } from "pngjs";
import type { BrowserCommand } from "vitest/node";

/** The gitignored folder rows C, E and F write to. */
const ARTIFACTS = join(dirname(fileURLToPath(import.meta.url)), "../../.artifacts");

/**
 * Resolves a path the browser sent against `.artifacts`. A path outside it is a defect in the
 * calling test, so the command rejects it rather than touch the rest of the file system.
 */
function inArtifacts(path: string): string {
  const resolved = resolve(ARTIFACTS, path);
  const inside = relative(ARTIFACTS, resolved);
  if (inside === "" || inside.startsWith("..") || isAbsolute(inside))
    throw new Error(`${path} is outside ${ARTIFACTS}`);
  return resolved;
}

function write(file: string, content: string | Buffer): string {
  const path = inArtifacts(file);
  mkdirSync(dirname(path), { recursive: true });
  writeFileSync(path, content);
  return path;
}

function sideBySide(panels: ReadonlyArray<PNG>): PNG {
  const gap = 8;
  const width = panels.reduce((sum, panel) => sum + panel.width, 0) + gap * (panels.length - 1);
  const height = Math.max(...panels.map((panel) => panel.height));
  const out = new PNG({ width, height });
  out.data.fill(255);
  let x = 0;
  for (const panel of panels) {
    PNG.bitblt(panel, out, 0, 0, panel.width, panel.height, x, 0);
    x += panel.width + gap;
  }
  return out;
}

/** One case's pixel comparison, React Fuse's shot against the adapter's. */
type Comparison = {
  readonly reactSize: string;
  readonly effectSize: string;
  readonly differentPixels: number | null;
  readonly exactPixels: number | null;
  readonly image: string;
};

/**
 * The command that writes a file to `.artifacts`, resolving its path there and rejecting one that
 * leaves it. It runs in the Vitest server.
 */
export const artifactCommands = {
  writeArtifact: ((_context, file: string, content: string) => write(file, content)) satisfies BrowserCommand<
    [string, string]
  >,
};

/**
 * Commands that run in the Vitest server: screenshotting an element of the test frame to
 * `.artifacts`, and comparing two screenshots there pixel by pixel. Each rejects a path outside
 * `.artifacts`.
 */
export const captureCommands = {
  // Screenshots the element `selector` matches, with animations finished, to `.artifacts/<relative>`.
  shoot: (async (context, selector: string, relative: string) => {
    const frame = await context.frame();
    return write(relative, await frame.locator(selector).screenshot({ animations: "disabled" }));
  }) satisfies BrowserCommand<[string, string]>,
  // Writes React Fuse's shot, the adapter's, and their pixel difference side by side, and counts the
  // differing pixels at pixelmatch's 0.1 threshold and again exactly, with no threshold and
  // anti-aliased pixels counted, or null when the sizes differ.
  diffShots: ((_context, reactPath: string, effectPath: string, relative: string) => {
    const react = PNG.sync.read(readFileSync(inArtifacts(reactPath)));
    const effect = PNG.sync.read(readFileSync(inArtifacts(effectPath)));
    const sameSize = react.width === effect.width && react.height === effect.height;
    const diff = sameSize ? new PNG({ width: react.width, height: react.height }) : null;
    const differentPixels =
      diff === null
        ? null
        : pixelmatch(react.data, effect.data, diff.data, react.width, react.height, { threshold: 0.1 });
    const image = write(
      relative,
      PNG.sync.write(sideBySide(diff === null ? [react, effect] : [react, effect, diff]))
    );
    const exactPixels =
      diff === null
        ? null
        : pixelmatch(react.data, effect.data, undefined, react.width, react.height, {
            threshold: 0,
            includeAA: true,
          });
    const result: Comparison = {
      reactSize: `${String(react.width)}×${String(react.height)}`,
      effectSize: `${String(effect.width)}×${String(effect.height)}`,
      differentPixels,
      exactPixels,
      image,
    };
    return result;
  }) satisfies BrowserCommand<[string, string, string]>,
};
