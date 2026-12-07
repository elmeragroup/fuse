import * as Effect from "effect/Effect";
import { relative, resolve } from "node:path";

import { checkReleasePr, releaseCheckedCommit, retryRelease } from "@elmeragroup/internal/release";
import type { ReleaseError, ReleasePackage } from "@elmeragroup/internal/release";

import { loadPackAdapter, releasePackage } from "./release-package.ts";

export type ReleaseCommand =
  | { mode: "check-pr" }
  | { mode: "package" }
  | { mode: "publish"; commit: string }
  | { mode: "retry"; tag: string };

export const USAGE = "Usage: pnpm release check-pr | package | publish <commit> | retry <record-tag>";

export function parseReleaseCommand(argv: readonly string[]): ReleaseCommand {
  const [mode, target] = argv;
  if ((mode === "check-pr" || mode === "package") && argv.length === 1) return { mode };
  if (argv.length === 2 && target !== undefined && target.length > 0) {
    if (mode === "publish") return { mode, commit: target };
    if (mode === "retry") return { mode, tag: target };
  }
  throw new Error(USAGE);
}

/**
 * The selected package as `package` prints it: one JSON line with its name and its directory
 * relative to the checkout root. The publish workflow filters its install by the name and hands
 * the whole line to the release announcement as `RELEASE_PACKAGE`.
 */
export function packageSelection(checkoutRoot: string, pkg: ReleasePackage): string {
  const directory = relative(checkoutRoot, pkg.packageDirectory).replaceAll("\\", "/");
  return JSON.stringify({ name: pkg.packageName, directory });
}

function run(
  command: ReleaseCommand,
  pkg: ReleasePackage,
  checkoutRoot: string
): Effect.Effect<void, ReleaseError> {
  switch (command.mode) {
    case "check-pr":
      return checkReleasePr(pkg);
    case "package":
      return Effect.sync(() => {
        process.stdout.write(`${packageSelection(checkoutRoot, pkg)}\n`);
      });
    case "publish":
      return Effect.gen(function* () {
        const adapter = yield* loadPackAdapter(pkg);
        return yield* releaseCheckedCommit(pkg, adapter, command.commit);
      });
    case "retry":
      return retryRelease(pkg, command.tag);
  }
}

if (import.meta.main) {
  const command = parseReleaseCommand(process.argv.slice(2));
  const checkoutRoot = resolve(import.meta.dirname, "..");
  await Effect.runPromise(
    Effect.flatMap(
      releasePackage(checkoutRoot, command.mode === "retry" ? "no-notes" : "pending-notes"),
      (pkg) => run(command, pkg, checkoutRoot)
    )
  );
}
