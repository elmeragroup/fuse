/**
 * The file reads of generation's read phase: the route inventory (`routes.ts`), guidance discovery
 * (`guidance-pages.ts`) and the MDX files (`mdx-page-checks.ts`). Each read is an Effect whose
 * failure names the file and the operation, so a
 * file that moves between a folder listing and its read fails generation as one more problem
 * beside the ones already logged, rather than as a thrown error that loses them.
 */

import * as Effect from "effect/Effect";
import * as Schema from "effect/Schema";
import type { Dirent } from "node:fs";
import { existsSync, readdirSync, readFileSync } from "node:fs";

import { repoRelative } from "./paths.ts";

/** A read of the docs app's files failed. */
export class DocsFileUnreadable extends Schema.TaggedError<DocsFileUnreadable>()("DocsFileUnreadable", {
  /** What the read did: list a folder or read a file. */
  operation: Schema.Literals(["list", "read"]),
  /** The repo-relative path it read. */
  path: Schema.String,
  /** The failure as generation reports it, with the path, the operation and the reason Node gave. */
  message: Schema.String,
}) {}

function unreadable(operation: "list" | "read", file: string, cause: unknown): DocsFileUnreadable {
  const reason = cause instanceof Error ? cause.message : String(cause);
  const label = repoRelative(file);
  return new DocsFileUnreadable({
    operation,
    path: label,
    message: `${label}: could not ${operation} it: ${reason}`,
  });
}

/**
 * A text file's contents.
 *
 * @param file - The file's absolute path.
 * @returns Its text, read as UTF-8.
 */
export function readText(file: string): Effect.Effect<string, DocsFileUnreadable> {
  return Effect.try({
    try: () => readFileSync(file, "utf8"),
    catch: (cause) => unreadable("read", file, cause),
  });
}

/**
 * The entries of a folder, or none when it does not exist.
 *
 * @param folder - The folder's absolute path.
 * @param depth - `shallow` for its own entries, `recursive` for every entry under it.
 * @returns Its entries, each with its parent path.
 */
export function listFolder(
  folder: string,
  depth: "shallow" | "recursive"
): Effect.Effect<readonly Dirent[], DocsFileUnreadable> {
  return Effect.try({
    try: () =>
      existsSync(folder)
        ? readdirSync(folder, { recursive: depth === "recursive", withFileTypes: true })
        : [],
    catch: (cause) => unreadable("list", folder, cause),
  });
}
