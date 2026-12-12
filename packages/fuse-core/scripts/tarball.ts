/**
 * Each renderer's packed tarball: where its pack task writes it, packing `dist/` there, listing its
 * entries and extracting it.
 */
import { spawnSync } from "node:child_process";
import { existsSync, mkdirSync, readdirSync, rmSync } from "node:fs";
import { join } from "node:path";

import { runCommand } from "./run-command.ts";

/** The folder under a package where its pack task writes its one tarball. */
export const ARTIFACTS_DIR = ".artifacts/pack";

/**
 * The package's one packed tarball.
 *
 * @param packageRoot - The package directory.
 * @returns The tarball's path.
 * @throws When the pack task has not run, or left more than one tarball.
 */
export function findTarball(packageRoot: string): string {
  // Packed comparison also opens archived revisions that wrote straight to .artifacts.
  const current = join(packageRoot, ARTIFACTS_DIR);
  const artifactsDir = existsSync(current) ? current : join(packageRoot, ".artifacts");
  if (!existsSync(artifactsDir)) {
    throw new Error(`No ${ARTIFACTS_DIR} directory. Run the pack task first.`);
  }
  const tarballs = readdirSync(artifactsDir).filter((name) => name.endsWith(".tgz"));
  if (tarballs.length !== 1 || tarballs[0] === undefined) {
    throw new Error(
      `Expected exactly one tarball in ${artifactsDir}, found ${tarballs.join(", ") || "none"}`
    );
  }
  return join(artifactsDir, tarballs[0]);
}

/**
 * Packs the package's `dist/` into its own directory beside API Extractor’s scratch files.
 *
 * @param packageRoot - The package directory.
 * @returns The tarball's path.
 */
export function packTarball(packageRoot: string): string {
  const artifacts = join(packageRoot, ARTIFACTS_DIR);
  rmSync(artifacts, { recursive: true, force: true });
  mkdirSync(artifacts, { recursive: true });
  // Turbo restores files over the previous pack. Every version must replace the same file.
  runCommand("pnpm", ["pack", "--out", join(artifacts, "package.tgz")], join(packageRoot, "dist"));
  return findTarball(packageRoot);
}

/**
 * Every path the tarball holds, relative to its `package/` folder, read from the archive itself, so
 * nothing a check links into an extraction can hide in or stand in for it.
 *
 * @param tarball - The tarball's path.
 * @returns The paths, files and folders, with `/` separators and no trailing slash.
 * @throws When `tar` cannot list it.
 */
export function tarballEntries(tarball: string): string[] {
  const result = spawnSync("tar", ["-tzf", tarball], { encoding: "utf8" });
  if (result.error !== undefined) throw new Error("tar failed to spawn", { cause: result.error });
  if (result.status !== 0) throw new Error(`tar -tzf failed: ${result.stderr}`);
  return result.stdout
    .split("\n")
    .filter((line) => line !== "")
    .map((line) => line.replace(/^package\//u, "").replace(/\/$/u, ""))
    .filter((line) => line !== "package" && line !== "");
}

/**
 * Extracts the tarball into `destination`.
 *
 * @param tarball - The tarball's path.
 * @param destination - An empty folder.
 * @returns The extracted `package/` folder.
 * @throws When `tar` fails, or the tarball holds no `package/package.json`.
 */
export function extractTarball(tarball: string, destination: string): string {
  const result = spawnSync("tar", ["-xzf", tarball, "-C", destination], { encoding: "utf8" });
  if (result.error !== undefined) throw new Error("tar failed to spawn", { cause: result.error });
  if (result.status !== 0) {
    throw new Error(`tar extract failed: ${result.stderr}`);
  }
  const extracted = join(destination, "package");
  if (!existsSync(join(extracted, "package.json"))) {
    throw new Error("Packed tarball is missing package/package.json");
  }
  return extracted;
}
