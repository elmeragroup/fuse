import { spawn } from "node:child_process";
import { createRequire } from "node:module";
import path from "node:path";
import { stripVTControlCharacters } from "node:util";

/**
 * Production servers for the host fixtures' first-paint suites: static-theme and the Next Pages,
 * React Router and TanStack Start apps. Each fixture runs its framework's own production server,
 * `vite preview` or `next start`, with `NODE_ENV=production`, so the server renders with the
 * production React build a deployed host runs. Docs-agnostic on purpose, like `suite-browser.ts`.
 */

/** The environment variable a fixture's Vitest globalSetup hands its server's URL through. */
export const HOST_BASE_URL_ENV = "FIRST_PAINT_BASE_URL";

/** How to start one fixture's production server, and how to tell it serves the fixture. */
export type HostServerCommand = {
  /** The fixture app's root, where the server runs. */
  readonly appRoot: string;
  /** The Node script that starts the server, run on this Node so the child is the server itself. */
  readonly script: string;
  /** The script's arguments. They make the server bind a free port on 127.0.0.1 and print its URL. */
  readonly args: ReadonlyArray<string>;
  /** Text the fixture's served HTML at `/` holds, such as its heading, once the server is ready. */
  readonly readyText: string;
};

/** `vite preview` of an app's build, for the Vite, React Router and TanStack Start fixtures. */
export function vitePreview(appRoot: string, readyText: string): HostServerCommand {
  const manifest = createRequire(path.join(appRoot, "package.json")).resolve("vite/package.json");
  return {
    appRoot,
    script: path.join(path.dirname(manifest), "bin/vite.js"),
    // Without `--strictPort`, Vite binds its default port or, while that is taken, the next one up,
    // and prints the port it bound. Its `--port 0` probes a free port with a listener it closes
    // before binding the server, so another process can take the port in between.
    args: ["preview", "--host", "127.0.0.1"],
    readyText,
  };
}

/** `next start` of an app's build, for the Next Pages fixture. */
export function nextStart(appRoot: string, readyText: string): HostServerCommand {
  return {
    appRoot,
    script: createRequire(path.join(appRoot, "package.json")).resolve("next/dist/bin/next"),
    args: ["start", "--port", "0", "--hostname", "127.0.0.1"],
    readyText,
  };
}

// Both servers print their bound URL on stdout, as `http://127.0.0.1:<port>`. The port must end
// before a non-digit, so a chunk that ends mid-port does not match a prefix of it.
const BOUND_URL = /http:\/\/127\.0\.0\.1:(\d+)(?=\D)/;
const START_TIMEOUT = 60_000;
const STOP_TIMEOUT = 10_000;
const READY_POLL = 200;
// One readiness request may take this long, so a server that accepts and never answers holds the
// start past its timeout by at most this much.
const READY_REQUEST_TIMEOUT = 5_000;
// The tail of the server's output that a startup failure quotes.
const OUTPUT_TAIL = 4_000;

// What the child's listeners have seen so far. Fields on an object keep their declared types,
// where TypeScript would narrow a local that only a listener reassigns.
type ServerState = {
  output: string;
  port: string | undefined;
  running: boolean;
  spawnError: Error | undefined;
};

// The signals that end a Vitest run from outside, such as a CI job's cancel or ^C.
const ENDING_SIGNALS = ["SIGINT", "SIGTERM", "SIGHUP"] as const;

// Ends `pid` from this process's exit and ending signals until the returned function runs. Node
// runs no `exit` listener when a signal with the default action ends the process, so a signal
// listener kills the child too. It runs first, while a runner's own `once` listener, such as
// Vitest's, is still registered. Only when no other listener has the signal does it raise the
// signal again, so the run ends as the signal says; otherwise that listener ends the run and
// flushes its output.
function killOnParentExit(pid: number): () => void {
  const kill = (): void => {
    try {
      process.kill(pid, "SIGKILL");
    } catch {
      // The child already exited.
    }
  };
  const onSignal = (signal: NodeJS.Signals): void => {
    kill();
    unregister();
    if (process.listenerCount(signal) === 0) {
      process.kill(process.pid, signal);
    }
  };
  const unregister = (): void => {
    process.off("exit", kill);
    for (const signal of ENDING_SIGNALS) {
      process.off(signal, onSignal);
    }
  };
  process.once("exit", kill);
  for (const signal of ENDING_SIGNALS) {
    process.prependOnceListener(signal, onSignal);
  }
  return unregister;
}

async function delay(ms: number): Promise<void> {
  await new Promise((resolve) => setTimeout(resolve, ms));
}

async function servesFixture(url: string, readyText: string): Promise<boolean> {
  try {
    const response = await fetch(`${url}/`, { signal: AbortSignal.timeout(READY_REQUEST_TIMEOUT) });
    return response.ok && (await response.text()).includes(readyText);
  } catch {
    return false;
  }
}

/**
 * Starts a fixture's production server and resolves with its URL once `/` serves the fixture's
 * ready text, within one minute. The server binds a free port itself and prints the URL it got.
 * Every failure, and the returned stop function, ends the server by its PID: SIGTERM, then SIGKILL
 * when it is still running after ten seconds. Until then, this process's exit or an ending signal
 * kills it, so an interrupted run leaves no server behind. A spawn that fails, such as for a
 * missing app root, rejects with the fixture's name and the cause.
 */
export async function startHostServer(
  command: HostServerCommand
): Promise<{ readonly url: string; readonly stop: () => Promise<void> }> {
  const child = spawn(process.execPath, [command.script, ...command.args], {
    cwd: command.appRoot,
    env: { ...process.env, NODE_ENV: "production", NO_COLOR: "1" },
    stdio: ["ignore", "pipe", "inherit"],
  });
  const name = `${path.basename(command.appRoot)} server${child.pid === undefined ? "" : ` (pid ${String(child.pid)})`}`;
  const state: ServerState = {
    output: "",
    port: undefined,
    running: true,
    spawnError: undefined,
  };
  // A spawn that fails leaves no PID and no process to kill.
  const unregister = child.pid === undefined ? () => undefined : killOnParentExit(child.pid);
  child.stdout.setEncoding("utf8");
  child.stdout.on("data", (chunk: string) => {
    state.output = (state.output + stripVTControlCharacters(chunk)).slice(-OUTPUT_TAIL);
    state.port ??= BOUND_URL.exec(state.output)?.[1];
  });
  const exited = new Promise<void>((resolve) => {
    child.once("exit", () => {
      state.running = false;
      unregister();
      console.info(`The ${name} exited.`);
      resolve();
    });
    // A spawn that fails leaves no PID, emits `error` and may never emit `exit`. A running child
    // emits `error` only when a signal cannot reach it, and its `exit` still follows.
    child.on("error", (error) => {
      if (child.pid !== undefined) {
        return;
      }
      state.running = false;
      state.spawnError = error;
      unregister();
      resolve();
    });
  });

  const stop = async (): Promise<void> => {
    if (!state.running) {
      return;
    }
    child.kill("SIGTERM");
    let watchdog: NodeJS.Timeout | undefined;
    const killed = new Promise<"killed">((resolve) => {
      // oxlint-disable-next-line tests/no-fixed-delay -- a shutdown watchdog, not a wait for a condition: stop still awaits the exit, and the grace period only bounds how long a stalled shutdown holds the run
      watchdog = setTimeout(() => {
        child.kill("SIGKILL");
        resolve("killed");
      }, STOP_TIMEOUT);
    });
    const outcome = await Promise.race([exited.then(() => "exited" as const), killed]);
    clearTimeout(watchdog);
    if (outcome === "killed") {
      await exited;
    }
  };

  const deadline = Date.now() + START_TIMEOUT;
  while (Date.now() < deadline && state.running) {
    if (state.port !== undefined) {
      const url = `http://127.0.0.1:${state.port}`;
      if (await servesFixture(url, command.readyText)) {
        console.info(`The ${name} serves ${url}.`);
        return { url, stop };
      }
    }
    await delay(READY_POLL);
  }
  if (state.spawnError !== undefined) {
    throw new Error(`The ${name} did not start in ${command.appRoot}.`, { cause: state.spawnError });
  }
  const reason = state.running
    ? `did not serve "${command.readyText}" within ${String(START_TIMEOUT)} ms`
    : "exited before it was ready";
  await stop();
  throw new Error(`The ${name} ${reason}. Its output ends:\n${state.output}`);
}

/**
 * A Vitest globalSetup that starts the fixture's server, hands its URL to the suites through
 * {@link HOST_BASE_URL_ENV}, and stops the server after them.
 */
export function hostServerSetup(command: HostServerCommand): () => Promise<() => Promise<void>> {
  return async () => {
    const server = await startHostServer(command);
    process.env[HOST_BASE_URL_ENV] = server.url;
    return server.stop;
  };
}

/** The fixture server's URL, which the project's globalSetup put in {@link HOST_BASE_URL_ENV}. */
export function hostBaseUrl(): string {
  const url = process.env[HOST_BASE_URL_ENV];
  if (url === undefined || url === "") {
    throw new Error(`${HOST_BASE_URL_ENV} is missing. Vitest globalSetup must start the fixture server.`);
  }
  return url;
}
