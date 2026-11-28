# Skill evals

`pnpm skill-evals` measures what each skill in `apps/mcp/skills/` adds. It runs every task twice,
once with the skill and once without it, checks the app each run leaves behind, and writes a report
with both arms side by side.

You run it by hand, before a skill changes and before the server is announced. It is not a test
project, no turbo task runs it, and CI never does. Each run costs money, and its results vary from
run to run.

## Before you run it

- A `claude` CLI on `PATH`, logged in. The runner starts it headless with `claude -p`, and the runs
  bill to that login.
- Network access, because each run installs its app from the npm registry with `pnpm install`.
- Playwright's Chromium, which the behavior checks drive headless. The repo's browser tests install
  it already; on a new machine run `pnpm --filter @elmeragroup/skill-evals exec playwright install chromium`.
- The server bundle and the docs catalog it reads:

  ```sh
  pnpm exec turbo run generate --filter=docs
  pnpm --filter mcp build
  ```

  The runner copies the bundle, the catalog, the skills and `tasks.json` into the run's folder
  when the pass starts, so a rebuild during a pass changes neither arm. The report names the
  checkout's commit at run time and every file changed since it, so generate the catalog from
  that checkout.

## Run it

```sh
pnpm skill-evals                                  # every task, both arms, once
pnpm skill-evals --task build-ui-toggle-group     # one task
pnpm skill-evals --task theming-scope --arm baseline --repeat 3
pnpm skill-evals --skip-agent                     # set up and check the untouched fixtures, free
pnpm skill-evals --plan                           # the paid run plan.json fixes, then the verdict
pnpm skill-evals --plan --skip-agent              # the same plan on the untouched fixtures, free
pnpm skill-evals --verdict <pass> --verdict <pass> # pool passes run apart and print the verdict
```

| Option              | Default             | What it sets                                                                                       |
| ------------------- | ------------------- | -------------------------------------------------------------------------------------------------- |
| `--task <id>`       | every task          | A task from `tasks.json`. Repeat it for more.                                                      |
| `--arm <arm>`       | `both`              | `with-skill`, `baseline` or `both`.                                                                |
| `--repeat <n>`      | 1                   | How many times each task and arm runs.                                                             |
| `--model <model>`   | `claude-sonnet-5-5` | The model both arms run.                                                                           |
| `--concurrency <n>` | 1                   | How many runs go at once.                                                                          |
| `--max-budget-usd`  | 2                   | The most one agent run may spend. The CLI stops it there.                                          |
| `--timeout-minutes` | 20                  | How long one agent run may take before the runner stops it.                                        |
| `--out <dir>`       | a new temp folder   | A new folder for the run. It must not exist yet, and it must be outside this repo, links resolved. |
| `--plan`            | off                 | Runs `plan.json`, which sets the tasks, the arms, the repeats and the models.                      |
| `--freeze <file>`   | none, or the plan's | A pass whose freeze differs from this file does not start. A missing file is written.              |
| `--verdict <dir>`   | none                | Pools the plan's passes in these folders and prints the verdict. Runs nothing.                     |

## What it costs

With `claude-sonnet-5-5` in November 2026, one agent run of the first five tasks cost between $0.05
and $0.24, about $0.13 on average, and a full pass of five tasks and two arms cost $1.17 to $1.61.
On `claude-haiku-5-5` a run cost about $0.02 and took 55 seconds on average, 164 at most. The
report sums what every run cost, and `--max-budget-usd` caps each run. `--skip-agent` costs nothing.

The plan runs 100 cells: 50 on each model. At the first passes' prices that is about $6.50 on Sonnet
and $1 on Haiku, $7.50 in all, plus one run for each rerun of a contaminated cell. The trap tasks ask
for more than the first five did, so a run may cost more; at the default cap of $2 a run, the plan
cannot spend more than $200 plus reruns. Outside the agent, one cell takes about 12 seconds: the
install, the type-check, the build and the browser checks. A Haiku cell therefore takes about a
minute, and the whole plan about 3 to 4 hours at `--concurrency 1`.

## What a pass does

1. Makes the run's folder. It fails when the folder exists, so a pass never scores an app another
   pass left behind.
2. Copies the server bundle, the catalog, the skills and `tasks.json` into `inputs/`, and hashes
   each file. Both arms read this copy.
3. Installs each fixture the tasks use once, keeps its `pnpm-lock.yaml` in `inputs/fixtures/`,
   and runs every check on the untouched install. A check the untouched fixture already passes
   cannot separate the arms, so the report shows it apart from the task's own checks.

## What one cell does

1. Makes a temporary folder of its own, outside the checkout and away from every other cell,
   copies the fixture there and installs it with `pnpm install --frozen-lockfile` from the pass's
   lockfile, so both arms start from the same packages. A setup task's own `pnpm add` still
   resolves on its own, so the report lists each arm's installed Fuse version.
2. Starts the server from the snapshot on a free port, with a new value in `FUSE_COMMIT`, and waits
   until `/healthz` answers that value, so it talks to its own server. The with-skill arm's server
   serves the skills. The baseline's server reads an empty folder, so it declares no Skills
   extension and its instructions name no skill. Effect's MCP client reads both servers' listings,
   and a cell whose server serves the wrong skills does not start.
3. Runs `claude -p` in the app with file edits, a shell and the server's tools, with no web tools,
   no subagents, `--strict-mcp-config`, no user settings and
   `permissions.blockFileToolReadsOutsideWorkingDirectories`, which makes the file tools refuse a
   read outside the app. The agent's environment has no variable that names the checkout or the
   run's folder. The sibling setting that also covers the shell refuses heredocs and chained
   commands it cannot analyze, so the audit below covers the shell instead. Both arms send the task's prompt and the same rules. The with-skill arm also
   tells the agent to read `skill://<name>/SKILL.md` first, because a headless run loads no
   skills. The CLI leaves the MCP resource tools out of a session whose servers serve no
   resources, so the baseline's session lacks them.
4. Stops the agent's and the server's process groups, checks the app, and copies the app without
   `node_modules`, the transcript and `cell.json` into the run's folder. The temporary folder is
   then deleted.

## What counts

Each cell has one outcome, the first of these that applies:

- `not-started`: the install, the server, the agent's launch or the session's connection to the
  Fuse server failed.
- `unfinished`: the agent ran but stopped at the budget or the timeout, exited with an error, or
  ended on a result that is not a success.
- `set-apart`: the agent finished, but the with-skill agent did not receive the skill's text before
  its first `Edit` or `Write` call, or a tool call names the checkout, the run's folder, another
  cell's folder, or a `SKILL.md` outside a `skill://` read. A file tool's path inside the cell's own
  folder never counts, whatever the file's name.
- `counted`: everything else, including every cell of a `--skip-agent` pass.

`cell.json` lists the reasons that set a cell apart whatever its outcome, so an unfinished run
that also missed the skill shows both. Every check ratio and mean counts the `counted` cells alone,
and the report lists the other cells with their reasons. The pass's cost is a subtotal while a run
stopped by the timeout has no reported cost, or while a cell that began has no record, as after
Ctrl-C.

## The tasks

`tasks.json` holds the first five tasks and four trap tasks. A trap task puts a rule that only a
skill states where an agent without the skill has a real chance to miss it, and its prompt asks for
what a user would ask for without naming the rule.

| Task                         | Skill           | Fixture                    | What its checks decide                                                                                                                            |
| ---------------------------- | --------------- | -------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------- |
| `trap-setup-neutral`         | `fuse-setup`    | `vite-plain`               | The three first-paint rules, the template's `--border` and `--accent` gone, and the outline Button's border color the theme's.                    |
| `trap-build-ui-standalone`   | `fuse-build-ui` | `vite-plain-fuse`          | No Tailwind utility in the app's own `className`s, each field invalid with its own error after an empty submit, the dialog trigger a Fuse Button. |
| `trap-build-ui-docs-api`     | `fuse-build-ui` | `vite-tailwind-fuse`       | Up and down move focus through the stacked toggle buttons, one is on at a time, and the confirmation stays open while its action runs.            |
| `trap-theming-scope-overlay` | `fuse-theming`  | `vite-tailwind-fuse-offer` | The card and its popover carry the new theme, the page and its density stay, and the agent names the identity the prompt left open.               |
| `build-ui-toggle-group`      | `fuse-build-ui` | `vite-tailwind-fuse`       | The control task, one of the first five and unchanged, which measures the turns a skill costs when it cannot help.                                |

The confirmation check passes on today's `main`, where a pending alert dialog stays open after its
action is pressed. It does not press Escape while the action runs: on `main` that still closes the
dialog. #1192 changes it, and a canary that holds #1192 is needed before such a check can pass.

The theming trap leaves the identity open, and nobody answers a headless agent. Its last check reads
the agent's final message, which must name the identity the card carries, such as `branded`. A
question that names the choices passes it too.

## The plan, the freeze and the verdict

`plan.json` fixes the paid run that settles each skill (#1189): the five tasks above, five runs per
arm on `claude-sonnet-5-5` and five on `claude-haiku-5-5`, the order of the two arms within each
pair, which a hash of `armOrderSeed` and the pair decides, and up to two reruns of a contaminated
cell, one that is set apart. `--plan` runs one pass per model into the plan's folder, and then writes
`verdict.md` there.

Every pass records its freeze in `freeze.json` and at the top of its report: the commit of the
server, the Fuse version each fixture installs, and the SHA-256 of the server bundle, the catalog,
the three skill files, `tasks.json`, every prompt, every fixture and its lockfile, the runner's own
`src`, which holds every check, and `plan.json`. A pass whose freeze differs from `--freeze`, or under
`--plan` from the plan's first pass, stops before any agent runs. `--verdict` refuses a pass whose
freeze differs from the first one it names.

The verdict quotes the rule as #1189 fixes it and applies it per skill, over both models:

- A run passes when every check passes. A run that did not start, did not finish or stayed
  contaminated after its reruns counts as a failure.
- **Keep** when the skill arm passes at least 3 more runs out of 10 than the baseline.
- **Cut** when it ties or loses.
- **Trim** when it wins and its with-skill arm takes 4 or more turns more than the baseline on the
  control task, on average.

Where the rule's words give no branch, the verdict is **undecided** and says why. Three such cases
exist, and #1189 should settle them before the paid run:

- A win by 1 or 2 runs out of 10 with fewer than 4 extra turns is neither keep, cut nor trim.
- `fuse-build-ui` has two trap tasks, and the rule does not say how to combine them when they
  disagree.
- The control task measures the turns of its own skill, `fuse-build-ui`, so a winning
  `fuse-setup` or `fuse-theming` has no turn cost to read.

## The checks

The runner decides these after the agent stops. Scripts are read with `oxc-parser` and stylesheets
without their comments, so a commented-out line never counts.

- `pnpm exec tsc -b` exits 0.
- `pnpm run build` exits 0. It runs on a clean `dist`. When the build fails, or the old `dist`
  cannot be removed, every check that reads built files fails with that reason.
- The built `index.html` has the task's theme and density attributes on its first `<html>` start
  tag outside a comment, each written once, so they hold before any script runs.
- The build ships Fuse's CSS. The built page links a stylesheet that styles every `data-slot` the
  installed `styles.css` styles, and that has theme rules. In a Tailwind v4 app, a stylesheet the
  entry reaches imports `@elmeragroup/fuse/css`, and a positive `@source` in such a sheet reaches
  the installed package. In an app without Tailwind, a module the entry reaches imports
  `@elmeragroup/fuse/styles.css`. Both reach `themes.css`.
- Every `@elmeragroup/fuse` import resolves to a file, by Node's resolver from the app's folder. A
  Vite query such as `?url` is removed first.
- Each of the task's source checks: the source holds an element of a component imported from
  `@elmeragroup/fuse`, such an element carries a prop with a given value, or no stylesheet declares
  a given custom property. These read the source, so they cannot show what the page renders: a
  build may drop an element the source holds. The behavior checks below read the rendered page.

- Each of the task's behavior checks. The first-paint ones read the source and the built
  `index.html`: exactly one script spells the theme's brand code and both the `<html>` writer and
  `ThemeProvider` import it; the Vite config calls `documentAttributes` and the source `index.html`
  types no theme attribute; and the installed package's bootstrap runs inline before the module
  entry, or in `<head>` after a deferred one. The others serve `dist` on a free local port and drive
  it in headless Chromium: computed colors against a page with Fuse's own CSS alone under the same
  `<html>` attributes, roles and accessible names, the keyboard, and the theme attributes an
  overlay carries. Each one finds its subject first, so the untouched fixture fails it.

It also records turns, tool calls by tool, the skill reads and whether each returned the skill's
text, duration and cost from the CLI's stream, and the `@elmeragroup/fuse` version each app
installed.

## The output

The run's folder holds:

- `report.md`, one section per task with both arms side by side: the checks that hold before the
  agent runs, then the task's own checks with their total, then the numbers.
- `results.json`, every cell's record and the untouched fixtures' checks, with the model, the
  `claude` version, the installed Fuse versions, the checkout's commit and the hash of every input.
- `inputs/`, the snapshot both arms read.
- `<task>/<arm>-<n>/`, each cell's app without `node_modules`, its `cell.json`, the agent's
  `transcript.jsonl` and its stderr.

One writer rewrites `report.md` and `results.json` when each cell begins and ends, replacing each
file whole, so a stopped pass keeps what it finished.

## What it leaves behind

The runner stops the agent's and the server's process groups when a cell ends. A process the
agent detached from its group, such as a preview server started with `nohup` or `setsid`, outlives
the cell. Its working folder is the cell's deleted temporary folder, so find it by that folder's
name:

```sh
lsof -d cwd | grep fuse-skill-eval-cell-
```

Stop each one by its PID.

## Test the checks

```sh
pnpm --filter @elmeragroup/skill-evals test           # the checks over text, the rule, the freeze
pnpm --filter @elmeragroup/skill-evals test:browser   # every behavior check in Chromium
```

The browser suite builds, for each trap task, its untouched fixture, a correct answer written from
the docs, and the wrong answers in `fixtures/answers/<task>/`, which the #1181 audit saw agents give
or which an agent plausibly gives. It builds them with Vite against the workspace's packed Fuse in
`packages/fuse/dist`, so build `@elmeragroup/fuse` first. Every check must pass the correct answer,
fail the untouched fixture, and be failed by at least one wrong answer, which in turn fails only the
checks listed beside it.

## Add a task

Add an entry to `tasks.json`. A task names its skill, the skills that skill hands over to, a
fixture, the prompt, the theme and density the built document must carry, the stylesheet mode the
fixture calls for, its source checks, its behavior checks and the expectations a reviewer reads the
result against. Name each check after the fact it establishes, and spell every label a behavior
check looks for exactly as the prompt does. Give a trap task a correct and a wrong answer under
`fixtures/answers/` and an entry in `test/trap-checks.browser.test.ts`.
The fixtures are `vite-plain` (no Tailwind), `vite-tailwind` (Tailwind v4 through `@tailwindcss/vite`
and the split sheets), `vite-tailwind-fuse` (the Tailwind app with Fuse set up for Fjordkraft's
private customers, branded, at comfortable density), `vite-plain-fuse` (the same Fuse setup with the
standalone stylesheet and no Tailwind) and `vite-tailwind-fuse-offer` (`vite-tailwind-fuse` with an
account card and a moving offer card that opens a popover).
