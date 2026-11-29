import { spawnSync } from "node:child_process";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";

// Unit under test: the process `main.ts` starts. Oracle: its header, that a server which cannot
// start writes one JSON entry at level ERROR and exits with code 1. Stdout is a pipe, as in a
// container, and the catalog path is long enough that the entry passes the pipe's 64 KiB buffer,
// which an exit before stdout drained cut short.

const main = fileURLToPath(new URL("../src/main.ts", import.meta.url));

describe("main", () => {
  it("writes the whole fatal entry to a piped stdout before it exits with code 1", () => {
    const missing = `/missing/${"x".repeat(30_000)}/catalog.json`;
    const run = spawnSync(process.execPath, [main], {
      env: { ...process.env, FUSE_CATALOG_FILE: missing },
      stdio: ["ignore", "pipe", "pipe"],
      encoding: "utf8",
      maxBuffer: 16 * 1024 * 1024,
    });
    expect(run.status).toBe(1);
    expect(run.stdout.length).toBeGreaterThan(65_536);
    const lines = run.stdout.trimEnd().split("\n");
    expect(lines).toHaveLength(1);
    expect(JSON.parse(lines[0] ?? "")).toMatchObject({
      level: "ERROR",
      message: "The server stopped on an error.",
    });
  });
});
