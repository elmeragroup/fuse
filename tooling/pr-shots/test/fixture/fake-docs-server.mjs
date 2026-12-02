// Stands in for `next dev` in the docs-server tests: `fake-docs-server.mjs launcher <port>
// <mode>`. Like `next dev`, a launcher rewrites next-env.d.ts in its working directory and starts
// a worker that holds the port. Each process appends `<role> <pid>` to fake-server.log.
//
// - `serve`: the worker answers 200. The launcher ignores SIGTERM, standing in for a launcher
//   that stops without passing the signal on, so only a signal to the whole process group
//   reaches the worker. The worker prints a line once it listens.
// - `cooperative`: as `serve`, but the launcher stops on SIGTERM: it prints a line, then exits.
// - `hang`: as `serve`, but the worker accepts requests and never answers them.
// - `exit-code` and `exit-signal`: once the worker is up, the launcher exits with code 1, or is
//   killed by SIGKILL. The worker ignores SIGTERM, keeps the port and rewrites next-env.d.ts
//   every 20 ms for as long as it lives, so a restore that runs before it is gone gets undone.
import { spawn } from "node:child_process";
import { appendFileSync, writeFileSync, writeSync } from "node:fs";
import { createServer } from "node:http";

const REWRITTEN = "// rewritten by the fake server\n";
const [role, port, mode] = process.argv.slice(2);
if (role === undefined || port === undefined || mode === undefined) {
  throw new Error("Usage: fake-docs-server.mjs <role> <port> <mode>");
}
const outlivesLauncher = mode === "exit-code" || mode === "exit-signal";
appendFileSync("fake-server.log", `${role} ${process.pid}\n`);

/** Keeps a process alive until it is killed. */
function stayAlive() {
  // oxlint-disable-next-line tests/no-fixed-delay -- keeps a launcher that ignores SIGTERM alive apart from its worker, until the test kills it; nothing waits on this timer, which never fires within a run
  setTimeout(() => process.exit(0), 2 ** 31 - 1);
}

/** Counts the SIGTERMs a process chooses to ignore. */
function ignoreSigterm() {
  let ignoredSignals = 0;
  process.on("SIGTERM", () => {
    ignoredSignals += 1;
  });
}

if (role === "launcher") {
  writeFileSync("next-env.d.ts", REWRITTEN);
  if (mode === "cooperative") {
    process.on("SIGTERM", () => {
      // A synchronous write is in the pipe before the process exits.
      writeSync(1, `${role} stopping on SIGTERM\n`);
      process.exit(0);
    });
  } else {
    ignoreSigterm();
  }
  const worker = spawn(process.execPath, [import.meta.filename, "worker", port, mode], {
    stdio: ["ignore", "inherit", "inherit", "ipc"],
  });
  worker.on("message", () => {
    if (mode === "exit-code") {
      process.exit(1);
    } else if (mode === "exit-signal") {
      process.kill(process.pid, "SIGKILL");
    }
  });
  stayAlive();
} else {
  if (outlivesLauncher) {
    ignoreSigterm();
    setInterval(() => writeFileSync("next-env.d.ts", REWRITTEN), 20);
  }
  createServer((_request, response) => {
    if (mode !== "hang") {
      response.writeHead(200).end("ok");
    }
  }).listen(Number(port), "127.0.0.1", () => {
    writeSync(1, `${role} listening on ${port}\n`);
    process.send?.("listening");
    if (outlivesLauncher) {
      process.disconnect?.();
    }
  });
}
