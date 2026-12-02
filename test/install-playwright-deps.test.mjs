import { execFileSync } from "node:child_process";
import {
  chmodSync,
  existsSync,
  mkdirSync,
  mkdtempSync,
  readdirSync,
  readFileSync,
  rmSync,
  writeFileSync,
} from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterEach, expect, it } from "vitest";

import { repoRoot } from "./repo-tree.mjs";

// Runs .github/scripts/install-playwright-deps.sh in a sandbox runner whose apt tools are stubs.
// The runner needs the packages in NEEDS. `apt-get install` refuses to run without
// `--no-download` or with a .deb outside apt's archive, and succeeds and records the install only
// when it is passed every needed .deb. Playwright's `install-deps` must be download-only, and
// fetches into the archive each needed .deb the archive lacks, unless the mirror is down. The
// oracle is the action's contract with the script: a restored set that installs needs no mirror
// and is not saved again, and a downloaded set is installed, then staged alone in DEBS with
// exactly `save=true` in GITHUB_OUTPUT.

const SCRIPT = join(repoRoot, ".github/scripts/install-playwright-deps.sh");

/** The packages the stubbed runner needs, as on an AWS-hosted runner without libjson-glib. */
const NEEDS = ["libgtk-4-1", "libjson-glib-1.0-0", "libjson-glib-1.0-common"];

/** @type {string[]} */
const sandboxes = [];

afterEach(() => {
  for (const sandbox of sandboxes.splice(0)) rmSync(sandbox, { recursive: true, force: true });
});

/** @param {string} path @param {string} body */
function writeStub(path, body) {
  writeFileSync(path, `#!/usr/bin/env bash\nset -euo pipefail\n${body}\n`);
  chmodSync(path, 0o755);
}

const APT_GET = `if [[ "$1" == clean ]]; then rm -f archives/*.deb; exit 0; fi
[[ "$1" == install ]] || { echo "unexpected apt-get $1" >&2; exit 2; }
offline=0
debs=()
for arg in "$@"; do
  case "$arg" in
    --no-download) offline=1 ;;
    *.deb) debs+=("$arg") ;;
  esac
done
((offline == 1)) || { echo "apt-get install ran without --no-download" >&2; exit 2; }
((\${#debs[@]} > 0)) || { echo "apt-get install got no .deb" >&2; exit 2; }
for deb in "\${debs[@]}"; do
  [[ "$deb" == "$PWD/archives/"* && -f "$deb" ]] || { echo "$deb is not in apt's archive" >&2; exit 2; }
done
for need in ${NEEDS.join(" ")}; do
  printf '%s\\n' "\${debs[@]}" | grep -qxF "$PWD/archives/$need.deb" || { echo "E: Unable to fetch some archives" >&2; exit 100; }
done
touch installed`;

const PLAYWRIGHT = `touch fetched
[[ "$(cat "$APT_CONFIG")" == *'APT::Get::Download-Only "true";'* ]]
if [[ "$MIRROR" == down ]]; then echo "stalled" >&2; exit 124; fi
for need in ${NEEDS.join(" ")}; do
  [[ -f "archives/$need.deb" ]] || printf mirror >"archives/$need.deb"
done`;

/**
 * Runs the script in a fresh sandbox runner.
 * @param {object} options
 * @param {readonly string[]} [options.restored] - The .deb names the cache restored; omitted for a miss.
 * @param {"up" | "down"} [options.mirror] - Whether the Ubuntu mirror serves downloads.
 */
function runScript({ restored, mirror = "up" }) {
  const sandbox = mkdtempSync(join(tmpdir(), "playwright-deps-"));
  sandboxes.push(sandbox);
  const bin = join(sandbox, "bin");
  const debs = join(sandbox, "debs");
  const output = join(sandbox, "github-output");
  const playwrightBin = join(sandbox, "packages/fuse/node_modules/.bin");
  for (const dir of [bin, join(sandbox, "archives"), join(sandbox, "tmp"), playwrightBin]) {
    mkdirSync(dir, { recursive: true });
  }
  writeFileSync(output, "");
  if (restored !== undefined) {
    mkdirSync(debs);
    for (const name of restored) writeFileSync(join(debs, `${name}.deb`), "restored");
  }

  writeStub(join(bin, "sudo"), 'exec "$@"');
  writeStub(join(bin, "timeout"), 'while [[ "$1" == --* ]]; do shift; done\nshift\nexec "$@"');
  writeStub(join(bin, "apt-config"), `echo "archive='$PWD/archives/'"`);
  writeStub(join(bin, "apt-get"), APT_GET);
  writeStub(join(playwrightBin, "playwright"), PLAYWRIGHT);

  execFileSync("bash", [SCRIPT], {
    cwd: sandbox,
    env: {
      PATH: `${bin}:${process.env.PATH ?? ""}`,
      TMPDIR: join(sandbox, "tmp"),
      BROWSERS: "chromium webkit",
      CACHE_HIT: restored === undefined ? "false" : "true",
      DEBS: debs,
      MIRROR: mirror,
      GITHUB_OUTPUT: output,
    },
    stdio: "pipe",
    timeout: 10_000,
  });

  /** @type {Record<string, string>} */
  const saved = {};
  for (const name of existsSync(debs) ? readdirSync(debs) : [])
    saved[name] = readFileSync(join(debs, name), "utf8");
  return {
    fetched: existsSync(join(sandbox, "fetched")),
    installed: existsSync(join(sandbox, "installed")),
    output: readFileSync(output, "utf8").split("\n").filter(Boolean),
    saved,
  };
}

/** Every needed .deb, as the mirror serves it. */
const DOWNLOADED = Object.fromEntries(NEEDS.map((name) => [`${name}.deb`, "mirror"]));

it("installs and offers the downloaded set when nothing was restored", () => {
  expect(runScript({})).toEqual({ fetched: true, installed: true, output: ["save=true"], saved: DOWNLOADED });
});

it("installs a restored set that fits without a mirror and does not offer it", () => {
  const complete = runScript({ restored: NEEDS, mirror: "down" });
  expect(complete.fetched).toBe(false);
  expect(complete.installed).toBe(true);
  expect(complete.output).toEqual([]);
});

// The set saved on an Azure-hosted runner lacked the libjson-glib packages that AWS-hosted runners
// of the same image need (#1327). Without a new entry, every later run restored it and went to the
// mirror again.
it("installs and offers only the downloaded set when the restored set does not install", () => {
  expect(runScript({ restored: ["libgtk-4-1", "stale-only-in-cache"] })).toEqual({
    fetched: true,
    installed: true,
    output: ["save=true"],
    saved: DOWNLOADED,
  });
});

it("downloads when the restored directory holds no .deb", () => {
  expect(runScript({ restored: [] })).toEqual({
    fetched: true,
    installed: true,
    output: ["save=true"],
    saved: DOWNLOADED,
  });
});
