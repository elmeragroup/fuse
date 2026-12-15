import { execFileSync } from "node:child_process";
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { afterEach, describe, expect, it } from "vitest";

import { coreInliningFailure } from "@elmeragroup/fuse-core/scripts/source-closure";
import { ARTIFACTS_DIR } from "@elmeragroup/fuse-core/scripts/tarball";

import { discoverEntries } from "../scripts/entries";
import { checkPackedGrowthRule } from "../scripts/package-check-chart";
import {
  emittedDirectiveFailure,
  packedValueExportFailure,
  parsePackedEvalJson,
} from "../scripts/package-check-lib";
import { copyTwemojiNotices, TWEMOJI_LICENSE_FILE, TWEMOJI_NOTICE_FILE } from "../scripts/twemoji-notices";

const packageRoot = join(dirname(fileURLToPath(import.meta.url)), "..");

describe("Twemoji notice copying", () => {
  const scratchDirs: string[] = [];

  afterEach(() => {
    for (const directory of scratchDirs.splice(0)) rmSync(directory, { recursive: true, force: true });
  });

  function scratch(): string {
    const directory = mkdtempSync(join(tmpdir(), "fuse-notices-"));
    scratchDirs.push(directory);
    return directory;
  }

  it("copies both notices byte-for-byte, creating the nested license directory", () => {
    const destination = scratch();
    copyTwemojiNotices(packageRoot, destination);
    for (const file of [TWEMOJI_NOTICE_FILE, TWEMOJI_LICENSE_FILE]) {
      expect(readFileSync(join(destination, file))).toEqual(readFileSync(join(packageRoot, file)));
    }
  });

  it.each([TWEMOJI_NOTICE_FILE, TWEMOJI_LICENSE_FILE])("refuses to copy when %s is missing", (missing) => {
    const source = scratch();
    mkdirSync(join(source, "licenses"));
    for (const file of [TWEMOJI_NOTICE_FILE, TWEMOJI_LICENSE_FILE]) {
      if (file !== missing) writeFileSync(join(source, file), readFileSync(join(packageRoot, file)));
    }
    expect(() => copyTwemojiNotices(source, scratch())).toThrow(
      `packages/fuse Twemoji notices: missing ${missing}`
    );
  });
});

describe("packed eval JSON", () => {
  it("returns the parsed value or the standard fail-path message", () => {
    expect(parsePackedEvalJson("not-json", "packed entries")).toEqual({
      ok: false,
      failure: "Packed import JSON parse failed for packed entries",
    });
    expect(parsePackedEvalJson('{"a":["Button"]}', "packed entries")).toEqual({
      ok: true,
      value: { a: ["Button"] },
    });
    expect(parsePackedEvalJson("{", "flagAssets URLs")).toEqual({
      ok: false,
      failure: "Packed import JSON parse failed for flagAssets URLs",
    });
  });
});

describe("artifacts directory single-sourcing", () => {
  it("keeps turbo.json's pack outputs in sync with ARTIFACTS_DIR", () => {
    // turbo.json is JSONC and cannot import the constant; pin the sync here.
    const turbo = readFileSync(join(packageRoot, "../../turbo.json"), "utf8");
    const outputs = /"pack":\s*\{[\s\S]*?"outputs":\s*\[\s*"([^"]+)"\s*\]/.exec(turbo)?.[1];
    expect(outputs).toBe(`${ARTIFACTS_DIR}/**`);
  });
});

describe("packed value-export gate", () => {
  it.each([
    [
      "fails extra names that are not in the expected set",
      ["BRANDS", "SneakyExtra"],
      ["BRANDS"],
      "./theme unexpected runtime exports: SneakyExtra",
    ],
    [
      "fails missing names that the expected set requires",
      ["BRANDS"],
      ["BRANDS", "isBrandCode"],
      "./theme missing runtime exports: isBrandCode",
    ],
    [
      "passes when packed names equal the expected set",
      ["BRANDS", "isBrandCode"],
      ["isBrandCode", "BRANDS"],
      undefined,
    ],
  ] as const)("%s", (_case, packed, expected, failure) => {
    expect(packedValueExportFailure("./theme", packed, expected)).toBe(failure);
  });
});

describe("emitted-directive walker", () => {
  const scratchDirs: string[] = [];

  afterEach(() => {
    for (const dir of scratchDirs.splice(0)) {
      rmSync(dir, { recursive: true, force: true });
    }
  });

  function scratch(): string {
    const dir = mkdtempSync(join(tmpdir(), "fuse-directive-"));
    scratchDirs.push(dir);
    return dir;
  }

  it("does not fail a use-client module outside the published import graph", () => {
    const root = scratch();
    const extracted = scratch();
    mkdirSync(join(root, "src/hooks"), { recursive: true });
    writeFileSync(join(root, "src/theme.ts"), `export const themeAttributes = {};\n`);
    writeFileSync(join(root, "src/hooks/unpublished.ts"), `"use client";\nexport const useX = () => 1;\n`);
    writeFileSync(join(extracted, "theme.js"), `export const themeAttributes = {};\n`);
    expect(emittedDirectiveFailure(extracted, ["src/theme.ts"], root)).toBeUndefined();
  });

  it("fails when a published source has use client but packed JS lacks it", () => {
    const root = scratch();
    const extracted = scratch();
    mkdirSync(join(root, "src"), { recursive: true });
    writeFileSync(join(root, "src/button.tsx"), `"use client";\nexport function Button() {}\n`);
    writeFileSync(join(extracted, "button.js"), `export function Button() {}\n`);
    expect(emittedDirectiveFailure(extracted, ["src/button.tsx"], root)).toMatch(
      /Directive mismatch for button.tsx/
    );
  });

  it("scopes the walker to discoverEntries().sourceFiles, not all of src", () => {
    const discovered = discoverEntries(packageRoot);
    // Test-only fixture, reachable from no entry. Dialog made the hook itself reachable.
    expect(discovered.sourceFiles).not.toContain("src/hooks/intl-fixture/index.ts");
    expect(discovered.sourceFiles).toContain("src/theme.ts");
  });
});

describe("packed core inlining", () => {
  const scratchDirs: string[] = [];

  afterEach(() => {
    for (const dir of scratchDirs.splice(0)) {
      rmSync(dir, { recursive: true, force: true });
    }
  });

  function scratch(): string {
    const dir = mkdtempSync(join(tmpdir(), "fuse-core-inlining-"));
    scratchDirs.push(dir);
    return dir;
  }

  /** Packs `files` as `package/...` into a tarball, extracts it, and links a `node_modules` into the extraction. */
  function packed(files: Record<string, string>) {
    const source = scratch();
    for (const [file, contents] of Object.entries(files)) {
      mkdirSync(dirname(join(source, "package", file)), { recursive: true });
      writeFileSync(join(source, "package", file), contents);
    }
    const tarball = join(scratch(), "package.tgz");
    execFileSync("tar", ["-czf", tarball, "-C", source, "package"]);
    const extracted = join(scratch(), "package");
    execFileSync("tar", ["-xzf", tarball, "-C", dirname(extracted)]);
    // As the package checks do once the tarball is extracted: the tarball never holds this.
    mkdirSync(join(extracted, "node_modules/@elmeragroup/fuse-core"), { recursive: true });
    writeFileSync(
      join(extracted, "node_modules/@elmeragroup/fuse-core/index.js"),
      `export * from "@elmeragroup/fuse-core";\n`
    );
    return { tarball, extracted };
  }

  // Unit under test: the packed check that core is inlined. Oracle: tarballs written by hand, each
  // breaking one rule, beside the `node_modules` a check links into the extraction.
  it.each([
    ["an inlined tarball", {}, undefined],
    [
      "a module that imports core by name",
      { "theme.js": `export * from "@elmeragroup/fuse-core/theme/density";\n` },
      /theme\.js names @elmeragroup\/fuse-core/,
    ],
    [
      "a declaration that imports core by name",
      { "theme.d.ts": `export * from "@elmeragroup/fuse-core/theme/density";\n` },
      /theme\.d\.ts names @elmeragroup\/fuse-core/,
    ],
    [
      "a manifest that names core as a peer",
      {
        "package.json": `${JSON.stringify({ name: "x", peerDependencies: { "@elmeragroup/fuse-core": "*" } })}\n`,
      },
      /package\.json names @elmeragroup\/fuse-core/,
    ],
    [
      "a module emitted under a node_modules segment",
      { "core/node_modules/x.js": `export {};\n` },
      /core\/node_modules has a node_modules segment/,
    ],
    [
      "a packed node_modules folder",
      { "node_modules/x/index.js": `export {};\n` },
      /node_modules has a node_modules segment/,
    ],
  ])("checks core inlining in %s", (_name, extra: Record<string, string>, failure) => {
    const { tarball, extracted } = packed({
      "package.json": `${JSON.stringify({ name: "x", peerDependencies: { react: "^19" } })}\n`,
      "theme.js": `export * from "./core/theme/density.js";\n`,
      "theme.js.map": `{"sourcesContent":["import \\"@elmeragroup/fuse-core/theme/density\\";"]}\n`,
      "core/theme/density.js": `export const DENSITIES = [];\n`,
      "core/theme/density.d.ts": `export declare const DENSITIES: readonly string[];\n`,
      ...extra,
    });
    const result = coreInliningFailure(tarball, extracted, ["core/theme/density"]);
    if (failure === undefined) {
      expect(result).toBeUndefined();
    } else {
      expect(result).toMatch(failure);
    }
  });

  it.each([
    ["module", { "core/theme/density.d.ts": `export {};\n` }, /missing core\/theme\/density\.js/],
    ["declaration", { "core/theme/density.js": `export {};\n` }, /missing core\/theme\/density\.d\.ts/],
  ])(
    "fails a packed tree that lacks an imported core module's %s",
    (_name, files: Record<string, string>, failure) => {
      const { tarball, extracted } = packed({ "theme.js": `export {};\n`, ...files });
      expect(coreInliningFailure(tarball, extracted, ["core/theme/density"])).toMatch(failure);
    }
  );
});

describe("packed growth rule", () => {
  const scratchDirs: string[] = [];

  afterEach(() => {
    for (const dir of scratchDirs.splice(0)) {
      rmSync(dir, { recursive: true, force: true });
    }
  });

  // The rule as the chart namespaces publish it, which the check looks for word for word.
  const GROWTH_RULE =
    "Every later chart change follows the growth rule. A new capability becomes a new part, a variant or datum-selector value, a `config` field, a Root prop that describes the data's shape or a Panel prop that mirrors one, Root state or a data attribute. It never becomes a boolean or mode prop on a part below Root.";
  const constant = `export * as ClockChart from "./clock-chart-parts.js";\n`;

  /** A packed tree whose chart entry names the clock namespace alone, declared as `declaration`. */
  function packedClock(declaration: string): string {
    const extracted = mkdtempSync(join(tmpdir(), "fuse-growth-rule-"));
    scratchDirs.push(extracted);
    mkdirSync(join(extracted, "components/chart"), { recursive: true });
    writeFileSync(
      join(extracted, "chart.d.ts"),
      `import { ClockChart } from "./components/chart/clock-chart-namespace.js";\nexport { ClockChart };\n`
    );
    writeFileSync(join(extracted, "components/chart/clock-chart-namespace.d.ts"), declaration);
    return extracted;
  }

  it("accepts a namespace constant whose JSDoc carries the rule", () => {
    const declaration = `/**\n * Clock charts.\n *\n * ${GROWTH_RULE}\n *\n * @public\n */\n${constant}`;
    expect(() => checkPackedGrowthRule(packedClock(declaration))).not.toThrow();
  });

  it.each([
    [
      "the rule sits in a comment above the constant's JSDoc",
      `/**\n * ${GROWTH_RULE}\n */\n\n/** Clock charts. */\n${constant}`,
    ],
    ["the block that carries the rule is a plain comment", `/*\n * ${GROWTH_RULE}\n */\n${constant}`],
  ])("fails when %s", (_case, declaration) => {
    expect(() => checkPackedGrowthRule(packedClock(declaration))).toThrow(
      "components/chart/clock-chart-namespace.d.ts lacks the growth rule in the JSDoc of ClockChart"
    );
  });
});
