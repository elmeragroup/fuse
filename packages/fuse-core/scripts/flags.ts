/**
 * Core's flag assets in a renderer's `dist`: the two-letter SVGs, their LICENSE and provenance,
 * copied beside `core/flags/manifest.js`, whose `new URL("./NO.svg", import.meta.url)` entries
 * resolve to them. Both renderers' builds call it, so each package's flag URLs stay its own, and
 * both pack checks hold the packed copy to the same inventory.
 */
import { createHash } from "node:crypto";
import { copyFileSync, existsSync, mkdirSync, readdirSync, readFileSync, statSync } from "node:fs";
import { join } from "node:path";

import { coreSourceRoot } from "./source-closure.ts";

/** How many two-letter country SVGs core vendors. */
export const FLAG_SVG_COUNT = 249;

/** The most bytes the vendored SVGs may take together. */
export const FLAG_RAW_CEILING_BYTES = 800 * 1024;

/** The flags a pack check names on their own, so a missing one reads as such. */
const REQUIRED_FLAGS = ["NO", "SE", "FI"] as const;

function isTwoLetterSvg(name: string): boolean {
  return /^[A-Z]{2}\.svg$/u.test(name);
}

/**
 * The two-letter country SVGs in a flags folder, sorted by name.
 *
 * @param flagsDir - The folder.
 * @returns The file names, such as `NO.svg`.
 */
export function listFlagFiles(flagsDir: string): string[] {
  return readdirSync(flagsDir)
    .filter(isTwoLetterSvg)
    .toSorted((left, right) => left.localeCompare(right));
}

/** How many flag SVGs a folder holds and how many bytes they take. */
export type FlagPayload = {
  /** The number of SVGs. */
  count: number;
  /** Their combined size in bytes. */
  bytes: number;
};

/**
 * The count and combined size of `files` in `flagsDir`.
 *
 * @param flagsDir - The folder.
 * @param files - The SVG names in it, from `listFlagFiles`.
 * @returns The payload.
 */
export function flagPayload(flagsDir: string, files: readonly string[]): FlagPayload {
  let bytes = 0;
  // Packed byte length is the inode size. Do not read SVG bodies here: 249 full
  // reads contend with turbo --force pack/hash/test IO and trip the 5s timeout.
  for (const file of files) {
    bytes += statSync(join(flagsDir, file)).size;
  }
  return { count: files.length, bytes };
}

/**
 * Fails unless the payload holds `FLAG_SVG_COUNT` SVGs within `FLAG_RAW_CEILING_BYTES`.
 *
 * @param payload - The payload.
 * @throws When the count or the size is off.
 */
export function assertFlagPayload(payload: FlagPayload): void {
  if (payload.count !== FLAG_SVG_COUNT) {
    throw new Error(`Expected ${FLAG_SVG_COUNT} two-letter flag SVGs, found ${payload.count}`);
  }
  if (payload.bytes > FLAG_RAW_CEILING_BYTES) {
    throw new Error(`Flag payload ${payload.bytes} exceeds ${FLAG_RAW_CEILING_BYTES} bytes`);
  }
}

/**
 * The SHA-256 of `bytes`, as PROVENANCE.md lists each SVG's.
 *
 * @param bytes - The file's bytes.
 * @returns The hash in lowercase hex.
 */
export function sha256(bytes: Uint8Array): string {
  return createHash("sha256").update(bytes).digest("hex");
}

/**
 * The SVG hashes PROVENANCE.md lists under its `## SHA-256` heading, one `<file> <hash>` per line.
 *
 * @param markdown - PROVENANCE.md's text.
 * @returns Each file's hash, by file name.
 * @throws When the heading is missing or a line has no hash.
 */
export function parseProvenanceHashes(markdown: string): Map<string, string> {
  const marker = "## SHA-256";
  const start = markdown.indexOf(marker);
  if (start < 0) {
    throw new Error("PROVENANCE.md is missing the SHA-256 section");
  }
  const hashes = new Map<string, string>();
  for (const line of markdown
    .slice(start + marker.length)
    .trim()
    .split("\n")) {
    const trimmed = line.trim();
    if (trimmed.length === 0) {
      continue;
    }
    const separator = trimmed.indexOf(" ");
    if (separator < 0) {
      throw new Error(`PROVENANCE.md hash line is malformed: ${trimmed}`);
    }
    hashes.set(trimmed.slice(0, separator), trimmed.slice(separator + 1));
  }
  return hashes;
}

/**
 * The first SVG in `files` whose hash differs from the one PROVENANCE.md lists, or a list that
 * names more or fewer files than the folder holds.
 *
 * @param flagsDir - The folder.
 * @param files - The SVG names in it.
 * @param expected - PROVENANCE.md's hashes, from `parseProvenanceHashes`.
 * @returns The failure, or `undefined` when every hash matches.
 */
export function flagHashFailure(
  flagsDir: string,
  files: readonly string[],
  expected: ReadonlyMap<string, string>
): string | undefined {
  for (const file of files) {
    const want = expected.get(file);
    if (want === undefined) {
      return `PROVENANCE.md is missing a SHA-256 for ${file}`;
    }
    const got = sha256(readFileSync(join(flagsDir, file)));
    if (got !== want) {
      return `${file} SHA-256 ${got} does not match PROVENANCE.md`;
    }
  }
  if (expected.size !== files.length) {
    return `PROVENANCE.md has ${expected.size} hashes, flags directory has ${files.length} SVGs`;
  }
  return undefined;
}

/**
 * The first way a packed `core/flags` folder departs from the vendored inventory: a missing
 * LICENSE or PROVENANCE.md, the wrong number of SVGs or too many bytes, an SVG whose hash
 * PROVENANCE.md does not list, or a missing NO, SE or FI flag.
 *
 * @param extracted - The extracted tarball's `package/` folder.
 * @returns The failure, or `undefined` when the folder matches.
 */
export function packedFlagsFailure(extracted: string): string | undefined {
  const flagsDir = join(extracted, "core/flags");
  if (!existsSync(flagsDir)) return "Packed flags/ directory is missing";
  for (const file of ["LICENSE", "PROVENANCE.md"]) {
    if (!existsSync(join(flagsDir, file))) return `Packed flags/ is missing ${file}`;
  }
  const svgs = listFlagFiles(flagsDir);
  try {
    assertFlagPayload(flagPayload(flagsDir, svgs));
    const hashFailure = flagHashFailure(
      flagsDir,
      svgs,
      parseProvenanceHashes(readFileSync(join(flagsDir, "PROVENANCE.md"), "utf8"))
    );
    if (hashFailure !== undefined) return hashFailure;
  } catch (error) {
    return error instanceof Error ? error.message : String(error);
  }
  const missing = REQUIRED_FLAGS.find((code) => !existsSync(join(flagsDir, `${code}.svg`)));
  return missing === undefined ? undefined : `Packed flags/ is missing ${missing}.svg`;
}

/** The files a renderer ships from core's `src/flags`. */
const shipped = (name: string): boolean =>
  name.endsWith(".svg") || name === "LICENSE" || name === "PROVENANCE.md";

/**
 * Copies core's flag assets into `<distDir>/core/flags`.
 *
 * @param packageRoot - The renderer package, which links core.
 * @param distDir - The renderer's `dist`.
 */
export function copyCoreFlags(packageRoot: string, distDir: string): void {
  const source = join(coreSourceRoot(packageRoot), "flags");
  const destination = join(distDir, "core/flags");
  mkdirSync(destination, { recursive: true });
  for (const name of readdirSync(source).filter(shipped)) {
    copyFileSync(join(source, name), join(destination, name));
  }
}
