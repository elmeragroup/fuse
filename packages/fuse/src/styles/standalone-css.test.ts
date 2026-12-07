import { transform } from "lightningcss";
import { existsSync, readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";

import { BRANDED_IDENTITY_LAYER } from "@elmeragroup/fuse-core/theme/tokens/brand-palettes";
import { LAYER_DEFAULTS } from "@elmeragroup/fuse-core/theme/tokens/defaults";

const here = dirname(fileURLToPath(import.meta.url));
const wrapperPath = join(here, "../../scripts/standalone.css");
const compiledCssPath = join(here, "../../dist/styles.css");

/**
 * Utilities spelled in this file and nowhere under `dist/`. They are the probe: with
 * Tailwind's automatic source detection on, scanning the package would pick them up from
 * this test and emit them; with `source(none)` and the dist glob they stay out.
 * Role-token utilities only. A raw palette class here would fail `no-primitive-colors`.
 */
const SRC_ONLY_CLASSES = ["mb-4", "border-inherit", "min-w-xl", "ms-1"] as const;

/** A utility Skeleton emits, so the compiled sheet is known to be populated. */
const DIST_CLASS = "animate-pulse";

function selectorLines(css: string): Set<string> {
  const selectors = new Set<string>();
  for (const line of css.split("\n")) {
    const match = /^\s*\.([A-Za-z0-9_-]+)(?=[\s{:,.[\\>])/.exec(line);
    if (match?.[1] !== undefined) {
      selectors.add(match[1]);
    }
  }
  return selectors;
}

/** The fallback of every `var(--name, …)` read in `css`, or `undefined` for a bare read. */
function varFallbacks(css: string, name: string): (string | undefined)[] {
  const fallbacks: (string | undefined)[] = [];
  const read = new RegExp(`var\\(\\s*--${name}(?![\\w-])\\s*`, "gu");
  for (const match of css.matchAll(read)) {
    const start = match.index + match[0].length;
    if (css[start] !== ",") {
      fallbacks.push(undefined);
      continue;
    }
    let depth = 0;
    let end = start + 1;
    for (; end < css.length; end++) {
      const char = css[end];
      if (char === "(") depth++;
      else if (char === ")" && depth-- === 0) break;
    }
    fallbacks.push(css.slice(start + 1, end).trim());
  }
  return fallbacks;
}

describe("standalone stylesheet source set", () => {
  it("compiles from dist/**/*.js with automatic source detection off", () => {
    const wrapper = readFileSync(wrapperPath, "utf8");
    expect(wrapper).toContain('@import "tailwindcss/utilities.css" source(none)');
    expect(wrapper.match(/@source\b/g)).toHaveLength(1);
    expect(wrapper).toContain('@source "../dist/**/*.js"');
    expect(wrapper).not.toContain("@source not");
  });

  it("emits no utility spelled only in src-only files", () => {
    // This package has no turbo.json of its own, so it inherits the root `test` task and
    // its direct `@elmeragroup/fuse#build` dependency.
    expect(existsSync(compiledCssPath), compiledCssPath).toBe(true);
    const emitted = selectorLines(readFileSync(compiledCssPath, "utf8"));
    expect(emitted.has(DIST_CLASS)).toBe(true);
    for (const className of SRC_ONLY_CLASSES) {
      expect(emitted.has(className), className).toBe(false);
    }
  });
});

/**
 * `value` as Lightning CSS prints a custom property's fallback, the way `--optimize` reprints
 * every fallback in the standalone sheet, such as `oklch(0 0 0 / 0.05)` as `oklch(0% 0 0 / .05)`.
 */
function printedFallback(value: string): string {
  const { code } = transform({ filename: "fallback.css", code: Buffer.from(`a{--p:var(--q,${value})}`) });
  const [printed] = varFallbacks(code.toString(), "q");
  expect(printed, value).toBeDefined();
  return printed ?? value;
}

describe("variant-layer role reads", () => {
  it("fall back to the neutral default wherever the compiled sheet reads them", () => {
    // Only themes.css declares the variant-layer roles Fuse adds to the shadcn grammar, so a
    // host without it reads every fallback. `--ring` and the neutral roles the layer points at
    // the brand neutral ramp are shadcn base roles, or the right panel beside them, which such a
    // host declares itself, as it does `--primary`, so they are read bare. Unit under test: each
    // `var(--K` in dist/styles.css for K in BRANDED_IDENTITY_LAYER. Oracle: LAYER_DEFAULTS[K],
    // the role's neutral default. A default that aliases another role this loop validates, such
    // as the selection divider's `var(--selection-border)`, is read with that role's own fallback,
    // `var(--selection-border, var(--border))`, which the loop checks under that role's own key,
    // so only then is the nested fallback stripped before comparing. The build's Lightning CSS
    // pass reprints each fallback, so the default is compared as that printer spells it.
    expect(existsSync(compiledCssPath), compiledCssPath).toBe(true);
    const css = readFileSync(compiledCssPath, "utf8");
    const defaults: Readonly<Record<string, string>> = LAYER_DEFAULTS;
    const shadcnBaseRoles = new Set([
      "ring",
      "muted",
      "accent",
      "border",
      "input",
      "sidebar",
      "sidebar-accent",
      "sidebar-border",
      "right-panel",
    ]);
    for (const key of Object.keys(BRANDED_IDENTITY_LAYER)) {
      if (shadcnBaseRoles.has(key)) continue;
      const fallbacks = varFallbacks(css, key);
      expect(fallbacks.length, key).toBeGreaterThan(0);
      const expected = defaults[key];
      const printed = expected === undefined ? undefined : printedFallback(expected);
      for (const fallback of fallbacks) {
        const inner = /^var\(--([\w-]+)\s*,[\s\S]*\)$/u.exec(fallback ?? "");
        const role = inner?.[1];
        const compared =
          role !== undefined && Object.hasOwn(BRANDED_IDENTITY_LAYER, role) ? `var(--${role})` : fallback;
        expect(compared, key).toBe(printed);
      }
    }
  });
});
