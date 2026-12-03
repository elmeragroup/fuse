import { spawnSync } from "node:child_process";
import { chmodSync, existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterEach, expect, it } from "vitest";

import { repoRoot } from "./repo-tree.mjs";

// Runs .github/scripts/docs-container-app.sh in preview mode against a stub `az` that answers the
// calls a redeploy to the existing shared app makes. The oracle is Azure's behavior after an
// update: the revision `update` created is not readable by name at once, and `revision label add`
// checks the name with a GET first and fails with "is not a valid revision name" until the
// revision appears (`_validate_revision_name` in azure-cli's containerapp module). A deploy labels
// the new revision `pr-<n>` once it appears, and fails with its own message if it never does.

const SCRIPT = join(repoRoot, ".github/scripts/docs-container-app.sh");
const APP = "t-fuse-docs-ca";

// Each attempt starts a stub `az` and a stub `sleep`, so a deploy's time grows with its attempts.
// The script reads its retry budgets from CHANGE_APP_ATTEMPTS and CHANGE_APP_RETRY_ATTEMPTS, and
// every deploy here runs with BUSY_ATTEMPTS and ATTEMPTS, so no case makes more than ATTEMPTS
// label requests. The two differ, so a label that counted against the busy budget would stop at
// BUSY_ATTEMPTS. The last test pins the defaults the workflows get. DEPLOY_TIMEOUT_MS is a hang guard,
// and each case allows more than that, so a hung deploy fails on its own limit.
const ATTEMPTS = 3;
const BUSY_ATTEMPTS = 2;
const DEPLOY_TIMEOUT_MS = 10_000;
const TEST_TIMEOUT_MS = 2 * DEPLOY_TIMEOUT_MS;
const PR = "1363";
const SUFFIX = `pr-${PR}-47051937082-1`;
const REVISION = `${APP}--${SUFFIX}`;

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

// The stub `sleep` adds its argument to a fake clock, so a wait costs no real time. The stub `az`
// records every label request as `<revision> <label>` before it checks the name. Only the revision
// `update` created becomes readable, once the fake clock reaches APPEARS_AT seconds. LABEL_FAILURE
// answers the first label request with a busy app (`busy`) or answers every label request with an
// authorization failure (`denied`). Each failure names its request, so a test can tell the last
// one from the others.
// Both stubs use only shell builtins, so an attempt starts no process besides the stub itself.
const SLEEP = `now=0
if [[ -f clock ]]; then read -r now <clock || :; fi
echo $((now + $1)) >clock`;

const AZ = `revision=""
label=""
query=""
suffix=""
args=("$@")
for ((i = 0; i < \${#args[@]}; i++)); do
  case "\${args[i]}" in
    --revision) revision="\${args[i + 1]}" ;;
    --label) label="\${args[i + 1]}" ;;
    --query) query="\${args[i + 1]}" ;;
    --revision-suffix) suffix="\${args[i + 1]}" ;;
  esac
done
case "$1 $2 \${3:-} \${4:-}" in
  "containerapp list "*) echo "$APP" ;;
  "containerapp show "*)
    case "$query" in
      properties.provisioningState) echo Succeeded ;;
      properties.configuration.ingress.fqdn) echo "$APP.example.westeurope.azurecontainerapps.io" ;;
      *) echo "unexpected show query $query" >&2; exit 2 ;;
    esac ;;
  "containerapp ingress traffic set") ;;
  "containerapp update "*) echo "$APP--$suffix" >created ;;
  "containerapp revision label add")
    echo "$revision $label" >>label-requests
    attempt=0
    while read -r _; do attempt=$((attempt + 1)); done <label-requests
    if [[ "$LABEL_FAILURE" == denied ]]; then
      echo "ERROR: (AuthorizationFailed) The client does not have authorization. (label request $attempt)" >&2
      exit 3
    fi
    if [[ "$LABEL_FAILURE" == busy && "$attempt" -eq 1 ]]; then
      echo "ERROR: (ContainerAppOperationInProgress) Another operation is in progress. (label request $attempt)" >&2
      exit 1
    fi
    now=0
    if [[ -f clock ]]; then read -r now <clock || :; fi
    created=""
    if [[ -f created ]]; then read -r created <created || :; fi
    if [[ ! -f created || "$revision" != "$created" || "$APPEARS_AT" == never || "$now" -lt "$APPEARS_AT" ]]; then
      echo "ERROR: Revision '$revision' is not a valid revision name. (label request $attempt)" >&2
      exit 1
    fi
    echo "$label=$revision" >>labels ;;
  "containerapp revision list "*) echo "$APP--bootstrap"; echo "$APP--\${SUFFIX}" ;;
  "containerapp revision deactivate "*) ;;
  *) echo "unexpected az $*" >&2; exit 2 ;;
esac`;

/** @param {string} path */
function readLines(path) {
  return existsSync(path) ? readFileSync(path, "utf8").split("\n").filter(Boolean) : [];
}

/**
 * Runs a preview deploy of PR 1363 to the existing shared app.
 * @param {{ appearsAt: number | "never", labelFailure?: "busy" | "denied" }} azure - The fake
 *   clock reading, in seconds, at which the new revision becomes readable, and how the label
 *   requests fail besides.
 */
function deployPreview({ appearsAt, labelFailure }) {
  const sandbox = mkdtempSync(join(tmpdir(), "docs-container-app-"));
  sandboxes.push(sandbox);
  const bin = join(sandbox, "bin");
  const output = join(sandbox, "github-output");
  mkdirSync(bin);
  writeFileSync(output, "");
  writeStub(join(bin, "az"), AZ);
  writeStub(join(bin, "sleep"), SLEEP);

  const run = spawnSync("bash", [SCRIPT, "preview"], {
    cwd: sandbox,
    env: {
      PATH: `${bin}:${process.env.PATH ?? ""}`,
      APP,
      RESOURCE_GROUP: "t-fuse-cae",
      PR,
      IMAGE: "tfusecr.azurecr.io/fuse-docs:abc",
      ENVIRONMENT: "t-fuse-cae-01",
      REGISTRY: "tfusecr",
      MANAGED_IDENTITY_ID: "identity",
      SUFFIX,
      APPEARS_AT: String(appearsAt),
      LABEL_FAILURE: labelFailure ?? "",
      CHANGE_APP_ATTEMPTS: String(BUSY_ATTEMPTS),
      CHANGE_APP_RETRY_ATTEMPTS: String(ATTEMPTS),
      GITHUB_OUTPUT: output,
    },
    encoding: "utf8",
    timeout: DEPLOY_TIMEOUT_MS,
  });

  return {
    status: run.status,
    signal: run.signal,
    stderr: run.stderr,
    clock: Number(readLines(join(sandbox, "clock"))[0] ?? 0),
    labelRequests: readLines(join(sandbox, "label-requests")),
    labels: readLines(join(sandbox, "labels")),
    output: readLines(output),
  };
}

const LABELED = {
  status: 0,
  labels: [`pr-${PR}=${REVISION}`],
  output: [`url=https://${APP}---pr-${PR}.example.westeurope.azurecontainerapps.io`, `revision=${REVISION}`],
};

it(
  "waits between label attempts until Azure can read the new revision by name",
  () => {
    // Each wait is 5 to 15 s, so the revision appears after one or two waits, within ATTEMPTS.
    const deploy = deployPreview({ appearsAt: 10 });
    expect(deploy).toMatchObject(LABELED);
    expect(deploy.clock).toBeGreaterThanOrEqual(10);
    expect(deploy.labelRequests.length).toBeGreaterThan(1);
    expect(new Set(deploy.labelRequests)).toEqual(new Set([`${REVISION} pr-${PR}`]));
  },
  TEST_TIMEOUT_MS
);

it(
  "fails with the last error when the revision never appears, counting a busy app in the same attempts",
  () => {
    const deploy = deployPreview({ appearsAt: "never", labelFailure: "busy" });
    expect(deploy.signal).toBeNull();
    expect(deploy.status).toBe(1);
    expect(deploy.labelRequests).toHaveLength(ATTEMPTS);
    expect(deploy.stderr.trimEnd().split("\n").slice(-2)).toEqual([
      `ERROR: Revision '${REVISION}' is not a valid revision name. (label request ${ATTEMPTS})`,
      `Revision ${REVISION} from the update was not found for labeling after ${ATTEMPTS} attempts.`,
    ]);
    expect(deploy.labels).toEqual([]);
    expect(deploy.output).toEqual([]);
  },
  TEST_TIMEOUT_MS
);

it(
  "waits out a busy app on a label attempt",
  () => {
    const deploy = deployPreview({ appearsAt: 0, labelFailure: "busy" });
    expect(deploy).toMatchObject(LABELED);
    expect(deploy.labelRequests).toHaveLength(2);
    expect(deploy.stderr).toContain("ContainerAppOperationInProgress");
  },
  TEST_TIMEOUT_MS
);

it(
  "fails at once with az's own status and message on any other label error",
  () => {
    const deploy = deployPreview({ appearsAt: 0, labelFailure: "denied" });
    expect(deploy.status).toBe(3);
    expect(deploy.labelRequests).toHaveLength(1);
    expect(deploy.stderr.trimEnd()).toBe(
      "ERROR: (AuthorizationFailed) The client does not have authorization. (label request 1)"
    );
    expect(deploy.labels).toEqual([]);
    expect(deploy.output).toEqual([]);
  },
  TEST_TIMEOUT_MS
);

// The workflows set neither override, so a preview label waits up to 30 attempts for its revision
// and every other change up to 24 for a busy app: about five and four minutes of jittered waits.
it("gives the workflows 30 label attempts and 24 busy-app attempts by default", () => {
  const script = readFileSync(SCRIPT, "utf8");
  expect(script).toContain('attempts="${CHANGE_APP_RETRY_ATTEMPTS:-30}"');
  expect(script).toContain('attempts="${CHANGE_APP_ATTEMPTS:-24}"');
});
