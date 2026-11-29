/**
 * The freeze #1189 asks for before a paid run: the hashes of the prompts, the fixtures as the pass
 * copied them, the skill files, the checks, the catalog, the server bundle and the bytes of
 * `plan.json`, with the server's commit, the Fuse version the pass pins and each fixture installs,
 * and the programs and limits the cells run with. Passes pool only when their freezes are equal, so
 * a run measured against other bytes or another setup cannot be counted with them.
 */

import * as Effect from "effect/Effect";
import * as FileSystem from "effect/FileSystem";
import * as Path from "effect/Path";
import type * as PlatformError from "effect/PlatformError";
import * as Schema from "effect/Schema";
import { createHash } from "node:crypto";

import { promptFor } from "./task.ts";
import type { Arm, Task } from "./task.ts";

const InputDigestSchema = Schema.Struct({ name: Schema.String, sha256: Schema.String });

/** What a pass was measured against. */
export const Freeze = Schema.Struct({
  /** The commit the server bundle and the catalog were built from. */
  serverCommit: Schema.String,
  /** The `@elmeragroup/fuse` version each fixture installs before the agent runs, or `none`. */
  fuseVersions: Schema.Record(Schema.String, Schema.String),
  /** The one `@elmeragroup/fuse` version every install of the pass resolves, the agent's included. */
  pinnedFuse: Schema.String,
  /** The programs and limits every cell runs with. */
  environment: Schema.Struct({
    /** What `claude --version` printed, or `(not run)` for a `--skip-agent` pass. */
    claude: Schema.String,
    node: Schema.String,
    chromium: Schema.String,
    maxBudgetUsd: Schema.Finite,
    timeoutMinutes: Schema.Finite,
  }),
  /** Every hashed input, by name. */
  hashes: Schema.Array(InputDigestSchema),
});

/** What a pass was measured against. */
export type Freeze = typeof Freeze.Type;

/**
 * The SHA-256 of a text, as hex.
 *
 * @param text - The text.
 * @returns Its digest.
 */
export function sha256Text(text: string): string {
  return createHash("sha256").update(text).digest("hex");
}

/**
 * The digest of each prompt both arms of each task send.
 *
 * @param tasks - The pass's tasks.
 * @param arms - The arms the pass runs.
 * @returns One digest per task and arm, named `prompts/<task>/<arm>`.
 */
export function promptDigests(tasks: readonly Task[], arms: readonly Arm[]) {
  return tasks.flatMap((task) =>
    arms.map((arm) => ({ name: `prompts/${task.id}/${arm}`, sha256: sha256Text(promptFor(task, arm)) }))
  );
}

/**
 * The digest of a folder: every file under it, by its path from the folder and its bytes, in path
 * order, so a renamed, added or changed file changes it.
 *
 * @param directory - The folder.
 * @returns The hex digest.
 */
export const hashTree = Effect.fn("freeze.hashTree")(function* (directory: string) {
  const fs = yield* FileSystem.FileSystem;
  const path = yield* Path.Path;
  const files: string[] = [];
  const walk = (relative: readonly string[]): Effect.Effect<void, PlatformError.PlatformError> =>
    Effect.gen(function* () {
      const entries = yield* fs.readDirectoryEntries(path.join(directory, ...relative));
      for (const entry of [...entries].sort((left, right) => (left.name < right.name ? -1 : 1))) {
        if (entry.name === "node_modules") continue;
        const segments = [...relative, entry.name];
        if (entry.type === "Directory") yield* walk(segments);
        else if (entry.type === "File") files.push(segments.join("/"));
      }
    });
  yield* walk([]);
  const hash = createHash("sha256");
  for (const file of files) {
    hash.update(`${file}\0`);
    hash.update(yield* fs.readFile(path.join(directory, ...file.split("/"))));
    hash.update("\0");
  }
  return hash.digest("hex");
});

/**
 * How a pass's freeze differs from the one recorded before it, in words.
 *
 * @param recorded - The freeze the run pools with.
 * @param current - This pass's freeze.
 * @returns One line per difference, empty when they are equal.
 */
export function freezeDifferences(recorded: Freeze, current: Freeze): readonly string[] {
  const differences: string[] = [];
  if (recorded.serverCommit !== current.serverCommit) {
    differences.push(`the server's commit is ${current.serverCommit}, recorded ${recorded.serverCommit}`);
  }
  if (recorded.pinnedFuse !== current.pinnedFuse) {
    differences.push(`the pass pins Fuse ${current.pinnedFuse}, recorded ${recorded.pinnedFuse}`);
  }
  for (const field of ["claude", "node", "chromium", "maxBudgetUsd", "timeoutMinutes"] as const) {
    const before = recorded.environment[field];
    const now = current.environment[field];
    if (before !== now) differences.push(`${field} is ${String(now)}, recorded ${String(before)}`);
  }
  for (const fixture of new Set([
    ...Object.keys(recorded.fuseVersions),
    ...Object.keys(current.fuseVersions),
  ])) {
    const before = recorded.fuseVersions[fixture];
    const now = current.fuseVersions[fixture];
    if (before !== now) {
      differences.push(
        `${fixture} installs Fuse ${now ?? "(not resolved)"}, recorded ${before ?? "(not resolved)"}`
      );
    }
  }
  const recordedHashes = new Map(recorded.hashes.map((input) => [input.name, input.sha256]));
  const currentHashes = new Map(current.hashes.map((input) => [input.name, input.sha256]));
  for (const name of [...new Set([...recordedHashes.keys(), ...currentHashes.keys()])].sort()) {
    const before = recordedHashes.get(name);
    const now = currentHashes.get(name);
    if (before === undefined) differences.push(`${name} is not in the recorded freeze`);
    else if (now === undefined) differences.push(`${name} is missing from this pass`);
    else if (before !== now) differences.push(`${name} changed`);
  }
  return differences;
}

/**
 * The freeze as markdown, for the report of a pass and for the plan's verdict.
 *
 * @param freeze - The freeze.
 * @returns Its lines.
 */
export function renderFreeze(freeze: Freeze): readonly string[] {
  return [
    "## Freeze",
    "",
    "A pass pools with another only when every line here is equal.",
    "",
    `- The server's commit: \`${freeze.serverCommit}\``,
    `- Fuse pinned for every install: \`${freeze.pinnedFuse}\``,
    `- \`claude\` ${freeze.environment.claude}, Node ${freeze.environment.node}, Chromium ${freeze.environment.chromium}, at most $${String(freeze.environment.maxBudgetUsd)} and ${String(freeze.environment.timeoutMinutes)} minutes a run`,
    `- Fuse installed by each fixture before the agent runs: ${Object.entries(freeze.fuseVersions)
      .map(([fixture, version]) => `\`${fixture}\` ${version}`)
      .join(", ")}`,
    "",
    "| Input | SHA-256 |",
    "|---|---|",
    ...freeze.hashes.map((input) => `| \`${input.name}\` | \`${input.sha256}\` |`),
  ];
}

/** Decodes a freeze file's text. */
export const decodeFreeze = Schema.decodeEffect(Schema.fromJsonString(Freeze));
