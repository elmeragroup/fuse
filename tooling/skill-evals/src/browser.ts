/**
 * Headless Chromium over a built app: a static server for its `dist` on a free local port, and the
 * Playwright browser the repo's browser tests already install. The browser and Tailwind's design
 * system belong to the `Scorer`, which a pass builds once before any agent runs, so a machine that
 * cannot score fails before it spends anything.
 */

import * as Context from "effect/Context";
import * as Effect from "effect/Effect";
import * as Layer from "effect/Layer";
import * as Schema from "effect/Schema";
import { readFile } from "node:fs/promises";
import { createServer } from "node:http";
import type { AddressInfo } from "node:net";
import path from "node:path";
import { chromium } from "playwright";
import type { Browser } from "playwright";

import type { CheckResult } from "./checks.ts";
import { runPageCheck, ScorerBroke } from "./page-checks.ts";
import type { PageCheck, PageCheckContext } from "./page-checks.ts";
import { loadUtilityTest } from "./utility-classes.ts";
import type { UtilityTest } from "./utility-classes.ts";

/**
 * The scorer could not run: Chromium did not start or broke, Tailwind's design system did not
 * load, or the static server did not start. A cell it hits stays unscored; it says nothing of the
 * app.
 */
export class ScorerUnavailable extends Schema.TaggedError<ScorerUnavailable>()("ScorerUnavailable", {
  message: Schema.String,
}) {}

/** What scoring an app needs beyond the app: the browser, and Tailwind's design system. */
export class Scorer extends Context.Service<
  Scorer,
  {
    /** The headless Chromium every page check opens its contexts in. */
    readonly browser: Browser;
    /** Whether Tailwind compiles a class token. */
    readonly isUtility: UtilityTest;
    /** The browser's version, which the freeze records. */
    readonly chromiumVersion: string;
  }
>()("@elmeragroup/skill-evals/Scorer") {
  /**
   * Launches Chromium and loads Tailwind's design system once, for as long as the layer lives.
   * Building it is the preflight: it fails with `ScorerUnavailable` before any cell runs.
   */
  static readonly layer = Layer.effect(
    Scorer,
    Effect.gen(function* () {
      const browser = yield* launchChromium;
      const isUtility = yield* loadUtilityTest.pipe(
        Effect.mapError((cause) => new ScorerUnavailable({ message: cause.message }))
      );
      return { browser, isUtility, chromiumVersion: browser.version() };
    })
  );
}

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
    Effect.callback<number, ScorerUnavailable>((resume) => {
      server.once("error", (cause) =>
        resume(
          Effect.fail(new ScorerUnavailable({ message: `The static server did not start: ${cause.message}` }))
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

/** Headless Chromium until the scope closes, or `ScorerUnavailable` when it does not start. */
const launchChromium = Effect.acquireRelease(
  Effect.tryPromise({
    try: () => chromium.launch({ headless: true }),
    catch: (cause) =>
      new ScorerUnavailable({
        message: `Chromium did not start. Install it with \`pnpm --filter @elmeragroup/skill-evals exec playwright install chromium\`: ${cause instanceof Error ? (cause.message.split("\n")[0] ?? "") : String(cause)}`,
      }),
  }),
  (browser: Browser) => Effect.promise(() => browser.close())
).pipe(Effect.withSpan("browser.launchChromium"));

/**
 * Serves a built app and runs each check on pages of its own in the scorer's Chromium.
 *
 * @param distDirectory - The app's build output.
 * @param checks - The page checks, in report order.
 * @param context - What the checks compare against, without the URL, which this sets.
 * @returns Each check's result, or `ScorerUnavailable` when the server did not start or the
 *   browser broke.
 */
export const runPageChecks = Effect.fn("browser.runPageChecks")(function* (
  distDirectory: string,
  checks: readonly PageCheck[],
  context: Omit<PageCheckContext, "url">
) {
  if (checks.length === 0) return [];
  const { browser } = yield* Scorer;
  return yield* Effect.scoped(
    Effect.gen(function* () {
      const url = yield* serveDirectory(distDirectory);
      return yield* Effect.forEach(
        checks,
        (check): Effect.Effect<CheckResult, ScorerUnavailable> =>
          Effect.tryPromise({
            try: () => runPageCheck(browser, check, { ...context, url }),
            catch: (cause) =>
              new ScorerUnavailable({
                message: `Chromium broke during "${check.name}": ${cause instanceof ScorerBroke ? cause.message : String(cause)}`,
              }),
          }),
        { concurrency: 1 }
      );
    })
  );
});
