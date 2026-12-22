import { spawn } from "node:child_process";
import { once } from "node:events";
import { createServer } from "node:http";
import { text } from "node:stream/consumers";
import { fileURLToPath } from "node:url";
import { expect, it, onTestFinished } from "vitest";

const repoRoot = fileURLToPath(new URL("../../..", import.meta.url));

// Unit under test: a run interrupted while its browser is open. Oracle: the fixture's finalizer,
// which prints once it has finished. `docs-server.test.ts` interrupts a run that has no browser, so
// it cannot see a browser that ends the process first.
it("finishes the run's cleanup when Ctrl-C lands while a browser is open", async () => {
  const server = createServer();
  server.listen(0, "127.0.0.1");
  await once(server, "listening");
  onTestFinished(() => {
    server.closeAllConnections();
    server.close();
  });
  const address = server.address();
  if (address === null || !(address instanceof Object)) {
    throw new Error("The fixture server reported no port");
  }
  const run = spawn(
    process.execPath,
    [
      "--import",
      "./packages/fuse/scripts/ts-resolve.mjs",
      "tooling/pr-shots/test/fixture/interrupted-capture.ts",
      `http://127.0.0.1:${String(address.port)}`,
    ],
    { cwd: repoRoot, stdio: ["ignore", "pipe", "inherit"] }
  );
  onTestFinished(() => {
    run.kill("SIGKILL");
  });
  const printed = text(run.stdout);
  // The browser asks for the page, and the server never answers.
  await once(server, "request");
  run.kill("SIGINT");

  expect(await printed).toContain("cleaned up");
});
