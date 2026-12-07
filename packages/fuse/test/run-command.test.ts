import { existsSync, mkdtempSync, readFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { setTimeout as sleep } from "node:timers/promises";
import { afterEach, describe, expect, it } from "vitest";

import {
  CommandAbortedError,
  CommandTimedOutError,
  runCommandAsync,
} from "@elmeragroup/fuse-core/scripts/run-command";

function processExists(pid: number): boolean {
  try {
    process.kill(pid, 0);
    return true;
  } catch {
    return false;
  }
}

// The command writes its pid to `pidFile` once it is ready, then becomes `sleep 60` under that pid.
function sleeper(pidFile: string, prelude: string): readonly string[] {
  return ["-c", `${prelude}echo $$ > "$1.tmp"; mv "$1.tmp" "$1"; exec sleep 60`, "sh", pidFile];
}

async function readPid(pidFile: string): Promise<number> {
  while (!existsSync(pidFile)) {
    await sleep(10);
  }
  return Number(readFileSync(pidFile, "utf8"));
}

let folder = "";
let pidFile = "";
afterEach(() => {
  if (existsSync(pidFile)) {
    const pid = Number(readFileSync(pidFile, "utf8"));
    if (processExists(pid)) {
      process.kill(pid, "SIGKILL");
    }
  }
  rmSync(folder, { recursive: true, force: true });
});

describe("runCommandAsync", () => {
  // npm answers SIGTERM mid-install by finishing its current step, so a 180s packed-consumer
  // install ran to 323s on CI. This command ignores SIGTERM and would sleep for 60s, so the
  // promise settles before the test's budget only if SIGKILL follows the 5s grace.
  it("kills an aborted command that ignores SIGTERM", { timeout: 20_000 }, async () => {
    folder = mkdtempSync(join(tmpdir(), "run-command-"));
    pidFile = join(folder, "pid");
    const controller = new AbortController();
    const outcome = runCommandAsync("sh", sleeper(pidFile, "trap '' TERM; "), {
      cwd: folder,
      signal: controller.signal,
    });
    const pid = await readPid(pidFile);
    controller.abort();

    await expect(outcome).rejects.toBeInstanceOf(CommandAbortedError);
    // Node reaps the child before 'close', so its pid is gone once the promise settles.
    expect(processExists(pid)).toBe(false);
  });

  it("stops a command that runs past its timeout", { timeout: 20_000 }, async () => {
    folder = mkdtempSync(join(tmpdir(), "run-command-"));
    pidFile = join(folder, "pid");
    const outcome = runCommandAsync("sh", sleeper(pidFile, ""), { cwd: folder, timeoutMs: 100 });

    await expect(outcome).rejects.toBeInstanceOf(CommandTimedOutError);
    // A command stopped before it wrote its pid is gone with the shell; one that wrote it must be gone too.
    if (existsSync(pidFile)) {
      expect(processExists(Number(readFileSync(pidFile, "utf8")))).toBe(false);
    }
  });
});
