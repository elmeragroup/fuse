/**
 * The package's license and third-party notices: the MIT `LICENSE`, and the Phosphor glyph paths
 * core inlines, with Phosphor's MIT text. The build copies them into `dist`, and the packed gate
 * checks the tarball carries them, as Fuse does for its Twemoji notices.
 */
import { copyFileSync, existsSync, mkdirSync, readFileSync } from "node:fs";
import { dirname, join } from "node:path";

export const LICENSE_FILE = "LICENSE";
export const NOTICE_FILE = "THIRD_PARTY_NOTICES.md";
export const PHOSPHOR_LICENSE_FILE = "licenses/phosphor-MIT.txt";

const NOTICE_SNIPPETS = [
  "Phosphor Icons — Copyright (c) 2020 Phosphor Icons",
  "`CaretDown`",
  "`X`",
  "https://github.com/phosphor-icons/core",
  "licenses/phosphor-MIT.txt",
] as const;

const PHOSPHOR_LICENSE_SNIPPETS = [
  "MIT License",
  "Copyright (c) 2020 Phosphor Icons",
  "The above copyright notice and this permission notice shall be included in all",
] as const;

const LICENSE_SNIPPETS = ["MIT License", "Copyright (c) 2026 Elmera Group"] as const;

/**
 * The first way `root` fails to carry the license and notices: a missing file, or one without its
 * required text. Run on the package before the build copies them, and on the packed tarball.
 *
 * @param root - The package directory or the extracted tarball.
 * @returns The failure, or `undefined`.
 */
export function noticeFailure(root: string): string | undefined {
  const required: ReadonlyArray<readonly [string, ReadonlyArray<string>]> = [
    [LICENSE_FILE, LICENSE_SNIPPETS],
    [NOTICE_FILE, NOTICE_SNIPPETS],
    [PHOSPHOR_LICENSE_FILE, PHOSPHOR_LICENSE_SNIPPETS],
  ];
  for (const [file, snippets] of required) {
    const path = join(root, file);
    if (!existsSync(path)) return `missing ${file}`;
    const text = readFileSync(path, "utf8");
    const missing = snippets.find((snippet) => !text.includes(snippet));
    if (missing !== undefined) return `${file} is missing required text: ${missing}`;
  }
  return undefined;
}

/**
 * Copies the license and notices into `distRoot`, failing first when the package lacks them.
 *
 * @param packageRoot - The package directory.
 * @param distRoot - The directory the tarball packs.
 */
export function copyNotices(packageRoot: string, distRoot: string): void {
  const failure = noticeFailure(packageRoot);
  if (failure !== undefined) throw new Error(`packages/fuse-effect notices: ${failure}`);
  for (const file of [LICENSE_FILE, NOTICE_FILE, PHOSPHOR_LICENSE_FILE]) {
    const destination = join(distRoot, file);
    mkdirSync(dirname(destination), { recursive: true });
    copyFileSync(join(packageRoot, file), destination);
  }
}
