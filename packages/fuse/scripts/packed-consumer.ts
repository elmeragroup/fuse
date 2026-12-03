import { mkdtempSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

import {
  CommandAbortedError,
  CommandFailedError,
  removeDetached,
  runCommandAsync,
} from "@elmeragroup/fuse-core/scripts/run-command";

/** Mirrors `minimumReleaseAge` in pnpm-workspace.yaml. */
export const RELEASE_AGE_MINUTES = 4320;

/** UTC ISO instant exactly RELEASE_AGE_MINUTES before `now`, for npm's `--before`. */
export function releaseAgeCutoff(now: Date): string {
  return new Date(now.getTime() - RELEASE_AGE_MINUTES * 60_000).toISOString();
}

/**
 * The Tailwind entry stylesheet a consumer compiles Fuse with. It imports Tailwind, Fuse's CSS and
 * themes, then each extra stylesheet, and adds an `@source` on the package's own files.
 *
 * @param sourceDir - The unpacked Fuse package, relative to the stylesheet.
 * @param extraImports - Stylesheets imported after Fuse's themes, such as `@elmeragroup/fuse/chart.css`.
 * @returns The `source.css` text.
 */
export function packedTailwindSource(sourceDir: string, extraImports: readonly string[] = []): string {
  const extras = extraImports.map((entry) => `@import "${entry}";\n`).join("");
  return `@import "tailwindcss" source(none);\n@import "@elmeragroup/fuse/css";\n@import "@elmeragroup/fuse/themes.css";\n${extras}@source "${sourceDir}";\n`;
}

/** One throwaway npm consumer of the packed tarball. */
export type PackedConsumer = {
  /** The tarball installed by path as `@elmeragroup/fuse`. */
  readonly tarball: string;
  /** The temp directory name prefix. */
  readonly prefix: string;
  /** Names the consumer in a failure: `Packed <label>: <message>`. */
  readonly label: string;
  /** The dependencies installed beside the tarball, name to exact version. */
  readonly dependencies: Readonly<Record<string, string>>;
  /** npm's `--before` instant; one per run, so every consumer resolves the same registry state. */
  readonly cutoff: string;
  /** Aborts the install and the check when a sibling check fails. A check with no sibling omits it. */
  readonly signal?: AbortSignal;
};

/**
 * A CI runner with a slow route to npm had not finished after 323s; the job allows 45 minutes.
 * The timeout stops npm itself, which runs with `--ignore-scripts` and starts no other process.
 */
const INSTALL_TIMEOUT_MS = 600_000;

/** How many of npm's last output lines a failed install's message keeps. */
const INSTALL_OUTPUT_LINES = 40;

/**
 * Installs the tarball into a fresh consumer beside `dependencies`, without workspace symlinks
 * or aliases, then runs `run` in it. The consumer is set up and `npm install` spawned
 * synchronously, before this returns, so the caller's next synchronous work overlaps the
 * install. npm logs each registry request, and a failed or timed-out install's message ends with
 * npm's last 40 lines of output. A non-abort failure is labelled with the consumer; an abort
 * passes through unchanged, since it only echoes a sibling's failure. The consumer is scheduled
 * for removal once every child it started has closed.
 *
 * @template T - The check's result.
 * @param consumer - The tarball, dependencies and run context.
 * @param run - The check, given the installed consumer's directory.
 * @returns The check's result.
 */
export async function withPackedConsumer<T>(
  consumer: PackedConsumer,
  run: (directory: string) => Promise<T>
): Promise<T> {
  const directory = mkdtempSync(join(tmpdir(), consumer.prefix));
  try {
    writeFileSync(
      join(directory, "package.json"),
      JSON.stringify({
        private: true,
        type: "module",
        dependencies: { "@elmeragroup/fuse": `file:${consumer.tarball}`, ...consumer.dependencies },
      })
    );
    try {
      await runCommandAsync(
        "npm",
        [
          "install",
          "--ignore-scripts",
          "--no-audit",
          "--no-fund",
          "--package-lock=false",
          "--loglevel=http",
          `--before=${consumer.cutoff}`,
        ],
        { cwd: directory, timeoutMs: INSTALL_TIMEOUT_MS, signal: consumer.signal }
      );
    } catch (error) {
      throw error instanceof CommandFailedError ? installFailure(error) : error;
    }
    return await run(directory);
  } catch (error) {
    if (error instanceof CommandAbortedError) {
      throw error;
    }
    const message = error instanceof Error ? error.message : String(error);
    throw new Error(`Packed ${consumer.label}: ${message}`, { cause: error });
  } finally {
    removeDetached(directory);
  }
}

/**
 * The http log runs to thousands of lines, so the message keeps only its end. The error carries
 * no `cause`: Node prints the cause chain of an uncaught error, which would print the whole log.
 */
function installFailure(error: CommandFailedError): Error {
  const output = (error.output.stderr || error.output.stdout).trimEnd();
  if (output === "") {
    // npm logs a registry request once it finishes, so no line means none finished.
    return new Error(`${error.summary}. npm printed nothing.`);
  }
  const tail = output.split("\n").slice(-INSTALL_OUTPUT_LINES).join("\n");
  return new Error(`${error.summary}. npm's last ${String(INSTALL_OUTPUT_LINES)} lines of output:\n${tail}`);
}
