import { spawn, spawnSync } from "node:child_process";

/**
 * Runs a command to completion with inherited stdio. A missing executable or a non-zero
 * exit throws. `runCommandAsync` runs commands beside each other with captured output; callers
 * that need output synchronously (`tar` extraction) keep their own `spawnSync`.
 */
export function runCommand(command: string, args: readonly string[], cwd: string): void {
  const result = spawnSync(command, args, { cwd, stdio: "inherit" });
  const invocation = renderInvocation(command, args);
  if (result.error !== undefined) {
    throw new Error(`${invocation} failed to spawn`, { cause: result.error });
  }
  if (result.status !== 0) {
    throw new Error(exitFailure(invocation, result.status, result.signal));
  }
}

// Quote only the diagnostic rendering; the spawn gets the raw tokens.
function renderInvocation(command: string, args: readonly string[]): string {
  return [command, ...args].map((token) => (/\s/.test(token) ? JSON.stringify(token) : token)).join(" ");
}

function exitFailure(invocation: string, status: number | null, signal: NodeJS.Signals | null): string {
  const reason = signal === null ? "" : ` (signal ${signal})`;
  return `${invocation} failed with status ${String(status ?? "null")}${reason}`;
}

/** A command killed through its `signal`: an echo of whichever sibling failure aborted it. */
export class CommandAbortedError extends Error {}

/** A command that exited with a non-zero status or a signal, with what it printed. */
export class CommandFailedError extends Error {
  /** The command line and how it ended, without its output. */
  readonly summary: string;
  /** What the command printed. */
  readonly output: CommandOutput;

  /**
   * @param summary - The command line and how it ended, without its output.
   * @param output - What the command printed.
   */
  constructor(summary: string, output: CommandOutput) {
    super(`${summary}:\n${output.stderr || output.stdout}`);
    this.summary = summary;
    this.output = output;
  }
}

/** A command stopped for running past its `timeoutMs`. */
export class CommandTimedOutError extends CommandFailedError {}

/**
 * How long a stopped command has between SIGTERM and SIGKILL. npm answers SIGTERM mid-install by
 * finishing its current step, which can take minutes on a slow registry, so without SIGKILL the
 * timeout does not bound the command.
 */
const KILL_GRACE_MS = 5_000;

/**
 * One error for failures that settled side by side, embedding every message since `fail`
 * prints only `.message`. Aborted commands merely echo a sibling's failure, so they drop out
 * unless nothing else failed. Undefined when there were no failures.
 */
export function combinedFailure(failures: readonly unknown[]): Error | undefined {
  const genuine = failures.filter((failure) => !(failure instanceof CommandAbortedError));
  const reported = genuine.length === 0 ? failures.slice(0, 1) : genuine;
  const [only] = reported;
  if (reported.length === 1 && only instanceof Error) {
    return only;
  }
  if (reported.length === 0) {
    return undefined;
  }
  return new Error(
    reported.map((failure) => (failure instanceof Error ? failure.message : String(failure))).join("\n\n")
  );
}

/**
 * Awaits every task, then throws `combinedFailure` of the rejections, so no task is still
 * running when the error propagates. Resolves with the values in task order otherwise.
 */
export async function settleAll<T>(tasks: readonly Promise<T>[]): Promise<T[]> {
  const results = await Promise.allSettled(tasks);
  const failure = combinedFailure(
    results.flatMap((result): unknown[] => (result.status === "rejected" ? [result.reason] : []))
  );
  if (failure !== undefined) {
    throw failure;
  }
  return results.flatMap((result) => (result.status === "fulfilled" ? [result.value] : []));
}

/**
 * Deletes `directory` from a detached process that outlives this one, so the deletion also
 * finishes when the caller exits through `fail`. For npm-installed consumers only: each holds
 * about 28k files, and the React pairs finish together, so awaiting three such removals put
 * about 12.6s of disk time on the critical path of a result that no longer depends on them.
 */
export function removeDetached(directory: string): void {
  spawn(
    process.execPath,
    ["-e", "require('node:fs').rmSync(process.argv[1], { recursive: true, force: true })", directory],
    { detached: true, stdio: "ignore" }
  ).unref();
}

export type CommandOutput = { readonly stdout: string; readonly stderr: string };

export type RunCommandAsyncOptions = {
  readonly cwd: string;
  /**
   * Stops the command once exceeded, as `signal` does. The promise rejects with
   * `CommandTimedOutError` once the command's output has closed.
   */
  readonly timeoutMs?: number;
  /**
   * Aborting stops the command, so a failed sibling check stops this one. The command gets
   * SIGTERM, then SIGKILL 5s later if it has not exited. The promise rejects with
   * `CommandAbortedError` once the command's output has closed, not when the abort fires. A
   * command that had already failed when the abort fired rejects with its own failure.
   */
  readonly signal?: AbortSignal;
};

/**
 * `runCommand` for checks that run beside each other. Output is captured rather than inherited
 * so concurrent commands cannot interleave; the caller prints it once the command settles, and a
 * failure's message carries it. A timeout or an abort stops the spawned process only, not any
 * process it started.
 */
export function runCommandAsync(
  command: string,
  args: readonly string[],
  options: RunCommandAsyncOptions
): Promise<CommandOutput> {
  const invocation = renderInvocation(command, args);
  return new Promise((resolve, reject) => {
    const { signal } = options;
    if (signal?.aborted === true) {
      reject(new CommandAbortedError(`${invocation} was aborted`, { cause: signal.reason }));
      return;
    }
    const child = spawn(command, args, { cwd: options.cwd, stdio: ["ignore", "pipe", "pipe"] });
    // The first stop wins, so a timeout and an abort never arm two SIGKILL timers. A child that
    // has exited is not stopped, so its own exit decides the outcome. `child.kill` signals nothing
    // once Node has reaped the child, so a late SIGKILL cannot reach a recycled pid.
    let stopped: CommandAbortedError | "timed out" | undefined;
    let killTimer: NodeJS.Timeout | undefined;
    const stop = (reason: CommandAbortedError | "timed out"): void => {
      if (stopped !== undefined || child.exitCode !== null || child.signalCode !== null) {
        return;
      }
      stopped = reason;
      child.kill("SIGTERM");
      killTimer = setTimeout(() => child.kill("SIGKILL"), KILL_GRACE_MS);
    };
    const onAbort = (): void => {
      stop(new CommandAbortedError(`${invocation} was aborted`, { cause: signal?.reason }));
    };
    const deadline =
      options.timeoutMs === undefined ? undefined : setTimeout(() => stop("timed out"), options.timeoutMs);
    signal?.addEventListener("abort", onAbort, { once: true });
    const settle = (): void => {
      clearTimeout(deadline);
      clearTimeout(killTimer);
      signal?.removeEventListener("abort", onAbort);
    };
    let stdout = "";
    let stderr = "";
    child.stdout.setEncoding("utf8").on("data", (chunk: string) => {
      stdout += chunk;
    });
    child.stderr.setEncoding("utf8").on("data", (chunk: string) => {
      stderr += chunk;
    });
    // The spawn gets no `signal`, so an 'error' is a spawn failure or a signal `child.kill` could
    // not send, and Node does not promise a 'close' after either. The command otherwise settles
    // on 'close', once its output has closed, so a caller that removes the command's cwd once the
    // promise settles cannot race its writes.
    child.on("error", (error) => {
      settle();
      reject(new Error(`${invocation} failed to spawn or could not be signalled`, { cause: error }));
    });
    child.on("close", (status, exitSignal) => {
      settle();
      if (stopped instanceof CommandAbortedError) {
        reject(stopped);
        return;
      }
      const output = { stdout, stderr };
      if (stopped === "timed out") {
        reject(
          new CommandTimedOutError(`${invocation} timed out after ${String(options.timeoutMs)}ms`, output)
        );
        return;
      }
      if (status === 0) {
        resolve(output);
        return;
      }
      reject(new CommandFailedError(exitFailure(invocation, status, exitSignal), output));
    });
  });
}
