/**
 * The JS the standalone sheet scans for class candidates. Tailwind reads candidates from every byte
 * of a source file, comments included, and this package's module JSDoc names classes for the
 * consumer to write, such as Skeleton's `h-4 w-48`. React Fuse keeps that advice on prop types,
 * which only its declarations carry, so its sheet emits none of them. Scanning those comments would
 * give this sheet rules React Fuse's sheet lacks, and a consumer's class would render under one
 * renderer's sheet and not the other's. The scan therefore reads this package's own modules with
 * their comments removed. It reads core's modules as they are, because React Fuse's sheet scans
 * the same core modules, comments and all.
 */
import { mkdirSync, readdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { dirname, join, sep } from "node:path";
import { parseSync } from "oxc-parser";

/**
 * `text` with each comment replaced by one space, so the code on either side stays apart.
 *
 * @param path - The file's path, whose extension picks the parser's dialect.
 * @param text - The file's source.
 * @returns The source without comments.
 * @throws When the file does not parse, since its comments would then stay in the scan.
 */
function withoutComments(path: string, text: string): string {
  const { comments, errors } = parseSync(path, text);
  const [firstError] = errors;
  if (firstError !== undefined) throw new Error(`Cannot parse ${path}: ${firstError.message}`);
  let code = "";
  let end = 0;
  for (const comment of comments) {
    code += `${text.slice(end, comment.start)} `;
    end = comment.end;
  }
  return code + text.slice(end);
}

/**
 * Writes each built module of this package, outside `dist/core`, to `out` at the same relative
 * path with its comments removed. `scripts/standalone.css` scans `out` and `dist/core`.
 *
 * @param dist - The package's `dist`.
 * @param out - The folder the scan reads, emptied first.
 */
export function writeStandaloneSource(dist: string, out: string): void {
  rmSync(out, { recursive: true, force: true });
  for (const name of readdirSync(dist, { recursive: true, encoding: "utf8" })) {
    if (!name.endsWith(".js") || name.startsWith(`core${sep}`)) continue;
    const file = join(dist, name);
    const target = join(out, name);
    mkdirSync(dirname(target), { recursive: true });
    writeFileSync(target, withoutComments(file, readFileSync(file, "utf8")));
  }
}
