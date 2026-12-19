import { resolve } from "node:path";
import type { BrowserCommand } from "vitest/node";

/**
 * Browser commands that run in the Vitest server and keep a Playwright trace of each test file's
 * actions, saved only when a test fails (`failure-capture.ts`, #1624). The trace records each
 * action with its log and timing, and the console, but no DOM snapshots, screencast or sources.
 *
 * Vitest's own `browser.trace` writes and deletes a trace for every test: over Fuse Effect's 2,095
 * browser tests that cost 2.5 s even without snapshots and sources, and its chunk files, named by
 * test alone, collided when Chromium and WebKit ran one engines file at once in a shared
 * `tracesDir`, which failed a passing test. These commands trace each file once, in the session's
 * own context, under the names Playwright picks, and never fail a test: an error is logged.
 */

/** The sessions whose browser context is tracing. A session runs its files one at a time. */
const tracing = new Set<string>();

/**
 * Runs `step`, logging an error rather than throwing, so tracing never fails a test.
 *
 * @param step - The tracing call.
 */
async function quietly(step: () => Promise<void>): Promise<void> {
  try {
    await step();
  } catch (error) {
    console.error("Fuse's failure trace:", error);
  }
}

export const failureTraceCommands = {
  /** Starts the session's trace, unless a file before this one left it running. */
  startFailureTrace: (async ({ context, sessionId }) => {
    if (tracing.has(sessionId)) return;
    await quietly(async () => {
      await context.tracing.start({ screenshots: false, snapshots: false, sources: false });
      tracing.add(sessionId);
    });
  }) satisfies BrowserCommand<[]>,
  /**
   * Saves what the trace holds since the file started, or since its last save, to
   * `<attachmentsDir>/failure-trace/<file>/<name>.trace.zip`, and traces on.
   */
  saveFailureTrace: (async ({ context, project, sessionId }, file: string, name: string) => {
    if (!tracing.has(sessionId)) return;
    await quietly(async () => {
      const path = resolve(project.config.attachmentsDir, "failure-trace", file, `${name}.trace.zip`);
      await context.tracing.stopChunk({ path });
      await context.tracing.startChunk();
    });
  }) satisfies BrowserCommand<[file: string, name: string]>,
  /** Stops the session's trace and drops what it holds. */
  stopFailureTrace: (async ({ context, sessionId }) => {
    if (!tracing.delete(sessionId)) return;
    await quietly(() => context.tracing.stop());
  }) satisfies BrowserCommand<[]>,
};
