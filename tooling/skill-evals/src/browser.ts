/**
 * Headless Chromium over a built app: a static server for its `dist` on a free local port, and the
 * Playwright browser the repo's browser tests already install. Both close with the scope.
 */

import * as Effect from "effect/Effect";
import * as Schema from "effect/Schema";
import { readFile } from "node:fs/promises";
import { createServer } from "node:http";
import type { AddressInfo } from "node:net";
import path from "node:path";
import { chromium } from "playwright";
import type { Browser } from "playwright";

import type { CheckResult } from "./checks.ts";
import { runPageCheck } from "./page-checks.ts";
import type { PageCheck, PageCheckContext } from "./page-checks.ts";

/** The static server or the browser could not start. */
export class BrowserUnavailable extends Schema.TaggedError<BrowserUnavailable>()("BrowserUnavailable", {
  message: Schema.String,
}) {}

const CONTENT_TYPES = new Map([
  [".html", "text/html; charset=utf-8"],
  [".js", "text/javascript; charset=utf-8"],
  [".mjs", "text/javascript; charset=utf-8"],
  [".css", "text/css; charset=utf-8"],
  [".svg", "image/svg+xml"],
  [".json", "application/json"],
  [".png", "image/png"],
  [".woff2", "font/woff2"],
]);

/**
 * Serves a folder on a free port of 127.0.0.1 until the scope closes. A path outside the folder
 * answers 404, and a path without a file falls back to `index.html`, as a single-page app's host does.
 *
 * @param directory - The folder, such as the app's `dist`.
 * @returns The server's origin.
 */
export const serveDirectory = Effect.fn("browser.serveDirectory")(function* (directory: string) {
  const root = path.resolve(directory);
  const server = createServer((request, response) => {
    const pathname = decodeURIComponent(new URL(request.url ?? "/", "http://localhost").pathname);
    const file = path.resolve(root, `.${pathname.endsWith("/") ? `${pathname}index.html` : pathname}`);
    if (file !== root && !file.startsWith(`${root}${path.sep}`)) {
      response.writeHead(404).end();
      return;
    }
    const send = (target: string, fallback: boolean): Promise<void> =>
      readFile(target).then(
        (bytes) => {
          response.writeHead(200, {
            "content-type": CONTENT_TYPES.get(path.extname(target)) ?? "application/octet-stream",
          });
          response.end(bytes);
        },
        () => (fallback ? send(path.join(root, "index.html"), false) : void response.writeHead(404).end())
      );
    void send(file, path.extname(file) === "");
  });
  const port = yield* Effect.acquireRelease(
    Effect.callback<number, BrowserUnavailable>((resume) => {
      server.once("error", (cause) =>
        resume(
          Effect.fail(
            new BrowserUnavailable({ message: `The static server did not start: ${cause.message}` })
          )
        )
      );
      server.listen(0, "127.0.0.1", () => {
        // SAFETY: a server listening on a TCP host and port reports an AddressInfo, never a pipe name.
        resume(Effect.succeed((server.address() as AddressInfo).port));
      });
    }),
    () =>
      Effect.callback<void>((resume) => {
        server.close(() => resume(Effect.void));
      })
  );
  return new URL(`http://127.0.0.1:${String(port)}/`);
});

/**
 * Launches headless Chromium until the scope closes.
 *
 * @returns The browser, or `BrowserUnavailable` when Playwright's Chromium is not installed.
 */
export const launchChromium = Effect.acquireRelease(
  Effect.tryPromise({
    try: () => chromium.launch({ headless: true }),
    catch: (cause) =>
      new BrowserUnavailable({
        message: `Chromium did not start. Install it with \`pnpm --filter @elmeragroup/skill-evals exec playwright install chromium\`: ${cause instanceof Error ? (cause.message.split("\n")[0] ?? "") : String(cause)}`,
      }),
  }),
  (browser: Browser) => Effect.promise(() => browser.close())
).pipe(Effect.withSpan("browser.launchChromium"));

/**
 * Serves a built app, opens it in Chromium and runs each check on a page of its own.
 *
 * @param distDirectory - The app's build output.
 * @param checks - The page checks, in report order.
 * @param context - What the checks compare against, without the URL, which this sets.
 * @returns Each check's result, or `BrowserUnavailable` when the server or the browser did not start.
 */
export const runPageChecks = Effect.fn("browser.runPageChecks")(function* (
  distDirectory: string,
  checks: readonly PageCheck[],
  context: Omit<PageCheckContext, "url">
) {
  if (checks.length === 0) return [];
  return yield* Effect.scoped(
    Effect.gen(function* () {
      const url = yield* serveDirectory(distDirectory);
      const browser = yield* launchChromium;
      return yield* Effect.forEach(
        checks,
        (check): Effect.Effect<CheckResult> =>
          Effect.promise(() => runPageCheck(browser, check, { ...context, url })),
        { concurrency: 1 }
      );
    })
  );
});
