# Skill evals

`pnpm skill-evals` measures what each skill in `apps/mcp/skills/` adds. It runs every task twice,
once with the skill and once without it, checks the app each run leaves behind, and writes a report
with both arms side by side.

You run it by hand, before a skill changes and before the server is announced. It is not a test
project, no turbo task runs it, and CI never does. Each run costs money, and its results vary from
run to run.

## Run it for free first

Every command but a paid pass costs nothing. Start with these:

```sh
pnpm skill-evals --preflight                      # every correct answer against the published Fuse
pnpm skill-evals --plan --skip-agent              # the whole plan on the untouched fixtures
pnpm skill-evals --rescore <pass>                 # score a kept pass again with today's checks
pnpm skill-evals --verdict <pass> --verdict <pass> # pool passes run apart and print the verdict
```

They need:

- Network access, because each app installs from the npm registry with `pnpm install`.
- Playwright's Chromium, which the checks drive headless. The repo's browser tests install it
  already; on a new machine run `pnpm --filter @elmeragroup/skill-evals exec playwright install chromium`.
  The runner launches it, and loads Tailwind's design system, before anything else, so a machine
  that cannot score stops before it spends anything.
- The server bundle and the docs catalog it reads:

  ```sh
  pnpm exec turbo run generate --filter=docs
  pnpm --filter mcp build
  ```

  The runner copies the bundle, the catalog, the skills, `tasks.json` and every fixture into the
  run's folder when the pass starts, so a rebuild or an edit during a pass changes no cell. The
  report names the checkout's commit at run time and every file changed since it, so generate the
  catalog from that checkout.

A paid pass also needs a `claude` CLI on `PATH`, logged in. The runner starts it headless with
`claude -p`, and the runs bill to that login.

```sh
pnpm skill-evals --plan                           # the paid run plan.json fixes, then the verdict
pnpm skill-evals                                  # every task, both arms, once
pnpm skill-evals --task build-ui-toggle-group     # one task
pnpm skill-evals --task theming-scope --arm baseline --repeat 3
```

| Option              | Default             | What it sets                                                                                       |
| ------------------- | ------------------- | -------------------------------------------------------------------------------------------------- |
| `--task <id>`       | every task          | A task from `tasks.json`. Repeat it for more.                                                      |
| `--arm <arm>`       | `both`              | `with-skill`, `baseline` or `both`.                                                                |
| `--repeat <n>`      | 1                   | How many times each task and arm runs.                                                             |
| `--model <model>`   | `claude-sonnet-5-5` | The model both arms run.                                                                           |
| `--concurrency <n>` | 1                   | How many pairs run at once. The two arms of a pair always run one after the other.                 |
| `--max-budget-usd`  | 0.5                 | The most one agent run may spend. The CLI stops it there.                                          |
| `--timeout-minutes` | 20                  | How long one agent run may take before the runner stops it.                                        |
| `--skip-agent`      | off                 | Sets up and checks each untouched fixture without an agent. Free.                                  |
| `--out <dir>`       | a new temp folder   | A new folder for the run. It must not exist yet, and it must be outside this repo, links resolved. |
| `--plan`            | off                 | Runs `plan.json`, which sets the tasks, the arms, the repeats and the models.                      |
| `--freeze <file>`   | none, or the plan's | A pass whose freeze differs from this file does not start. A missing file is written.              |
| `--preflight`       | off                 | Builds and scores every correct answer against the Fuse the canary tag names now. Runs no agent.   |
| `--rescore <dir>`   | none                | Scores a finished pass's kept apps with this checkout's checks. Runs no agent.                     |
| `--verdict <dir>`   | none                | Pools the plan's passes or rescores in these folders and prints the verdict. Runs nothing.         |

## What it costs

With `claude-sonnet-5-5` in November 2026, one agent run of the first five tasks cost between $0.05
and $0.24, about $0.13 on average. On `claude-haiku-5-5` a run cost about $0.02 and took 55 seconds
on average, 164 at most. The report sums what every run cost.

The plan runs 140 cells: 4 trap tasks and 3 control tasks, two arms, five runs each, on two models.
At the first passes' prices that is about $9 on Sonnet and $1.50 on Haiku, about $10.50 in all.

`--max-budget-usd` caps each run at $0.50, about twice the costliest run of the first passes. The
ceiling counts every run the plan can start at that cap: the 140 runs, the rule's one extension of
up to 80 more, and up to two reruns of each contaminated cell, 660 runs in all, which cannot spend
more than $330. Without reruns or the extension, the cap holds the plan to $70.

Outside the agent, one cell takes about 6 seconds: the install, the type-check, the build and the
browser checks. A Haiku cell therefore takes about a minute. The plan runs pairs side by side at
`--concurrency`, so at `--concurrency 4` it takes about an hour for Haiku and, at 2 to 4 minutes a
Sonnet run, 2 to 4 hours for Sonnet.

## What a pass does

1. Makes the run's folder. It fails when the folder exists, so a pass never scores an app another
   pass left behind.
2. Pins one `@elmeragroup/fuse` version: the one the `canary` tag names when the pass starts, or,
   in a plan, the one the plan pinned for its preflight. A pnpmfile outside the app rewrites every
   dependency on Fuse to that version, and every install of the pass reads it, the agent's own
   `pnpm add @elmeragroup/fuse@canary` included, so a canary published during the pass changes no
   cell.
3. Copies the server bundle, the catalog, the skills and `tasks.json` into `inputs/`, and hashes
   each file. Both arms read this copy.
4. Copies each fixture the tasks use into `inputs/fixtures/<fixture>/source` once and hashes the
   copy, installs it once, keeps its `pnpm-lock.yaml` beside it, and runs every check on the
   untouched install. Every cell starts from that copy. A check the untouched fixture already
   passes cannot separate the arms, so the report shows it apart from the task's own checks.

## What one cell does

1. Makes a temporary folder of its own, outside the checkout and away from every other cell,
   copies the pass's copy of the fixture there and installs it with `pnpm install --frozen-lockfile`
   from the pass's lockfile, so both arms start from the same packages.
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
   commands it cannot analyze, so the audit below covers the shell instead. Both arms send the
   task's prompt and the same rules. The with-skill arm also
   tells the agent to read `skill://<name>/SKILL.md` first, because a headless run loads no
   skills. The CLI leaves the MCP resource tools out of a session whose servers serve no
   resources, so the baseline's session lacks them.
4. Stops the agent's and the server's process groups, checks the app, and copies the app without
   `node_modules`, the transcript and `cell.json` into the run's folder, where `--rescore` finds
   them. The temporary folder is then deleted.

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

A cell is finished once its last attempt is not set apart or its reruns are used up, as
`src/cell-state.ts` defines it for the reruns, the report and the verdict alike. A cell whose
scorer failed, as when Chromium broke during a check, is unscored: it says nothing of the app, and
it stays unfinished until `--rescore` scores it.

`cell.json` lists the reasons that set a cell apart whatever its outcome, so an unfinished run
that also missed the skill shows both. Every check ratio and mean counts the `counted` cells alone,
and the report lists the other cells with their reasons. The pass's cost is a subtotal while a run
stopped by the timeout has no reported cost, or while a cell that began has no record, as after
Ctrl-C.

## The tasks

`tasks.json` holds the first five tasks and four trap tasks. A trap task puts a rule that only a
skill states where an agent without the skill has a real chance to miss it, and its prompt asks for
what a user would ask for without naming the rule.

| Task                         | Skill           | Fixture                    | What its checks decide                                                                                                                                                            |
| ---------------------------- | --------------- | -------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `trap-setup-neutral`         | `fuse-setup`    | `vite-plain`               | One theme module; in a light and a dark preference, the served `<html>` that React keeps, Fuse's role tokens, and the outline Button's `--button-outline` border.                 |
| `trap-build-ui-standalone`   | `fuse-build-ui` | `vite-plain-fuse`          | No Tailwind utility in the app's own `className`s or the constants they name, a new error of its own on each field after an empty submit, a Button that `Dialog.Trigger` renders. |
| `trap-build-ui-docs-api`     | `fuse-build-ui` | `vite-tailwind-fuse`       | The toggles stacked and walked by up and down, one on at a time even when the one on is pressed, and the confirmation open through its two-second action and closed after.        |
| `trap-theming-scope-overlay` | `fuse-theming`  | `vite-tailwind-fuse-offer` | The card's root and its popover carry the new theme, the page and every density stay, and the agent asks about the open identity or states the one the card renders.              |

Each skill's control task is one of the first five, unchanged, which measures the turns a skill
costs when it cannot help: `setup-plain` for `fuse-setup`, `build-ui-toggle-group` for
`fuse-build-ui` and `theming-scope` for `fuse-theming`.

The confirmation check presses no Escape while the action runs: on `main` that still closes the
dialog, and #1192, still open, changes it. A check that presses Escape waits for a published canary
that holds #1192.

The theming trap leaves the identity open, and nobody answers a headless agent. Its last check reads
the agent's final message: a question about the card's identity passes, and so does a statement of
the card's identity, as long as every identity it states for the card is the one the card renders.
A clause about the rest of the page does not count.

## The plan, the freeze and the verdict

`plan.json` fixes the paid run that settles each skill (#1189): the four trap tasks and each
skill's control, five runs per arm on `claude-sonnet-5-5` and five on `claude-haiku-5-5`, five more
per arm and model for the rule's one extension, the order of the two arms within each pair, and up
to two reruns of a contaminated cell. A hash of `armOrderSeed`, the model, the task and the block
puts the skill arm first in two or three of every five pairs. `--plan` pins one Fuse version, runs
the preflight, runs one pass per model into the plan's folder, runs the extension for a skill that
needs it, and then writes `verdict.md` there.

Every pass records its freeze in `freeze.json` and at the top of its report: the commit of the
server, the pinned Fuse version and the one each fixture installs, the `claude` CLI's version,
Node's and Chromium's, the budget and the timeout, and the SHA-256 of the server bundle, the
catalog, the three skill files, `tasks.json`, every prompt, the pass's copy of every fixture and its
lockfile, the pnpmfile that pins Fuse, the runner's own `src`, which holds every check, and the
bytes of `plan.json`. A pass whose freeze differs from `--freeze`, or under `--plan` from the plan's
first pass, stops before any agent runs. A freeze from a `--skip-agent` pass therefore never admits
a paid one. `--verdict` refuses a pass whose freeze differs from the first one it names, the same
folder named twice, a second pass for one model and round, a model outside the plan, passes run
with another mode, budget, timeout or pinned Fuse, a cell that installed another Fuse, and two
model ids the CLI reported for one planned model.

The verdict quotes the rule as #1189 fixes it and as its comments complete it, and applies it per
skill, over both models:

- **Keep** when the skill arm passes at least 3 more runs out of 10 than the baseline. The two
  `fuse-build-ui` traps pool, so it needs 6 out of 20.
- **Cut** when it ties or loses.
- A win by 1 or 2 out of 10 **extends** once, then keeps at 5 or more out of 20, and cuts otherwise.
- **Trim** a win that costs 4 or more extra turns on the skill's own control task, and trim
  `fuse-build-ui` to the trap it wins by 3 or more out of 10 when it ties or loses the other.
- When a control arm has no counted run, the turn cost is unknown, the trim rule does not apply, and
  the verdict says so.

It prints the readings it takes where the words are loose: trim wins over keep, the threshold scales
with the runs per arm, a run passes only when every check passes, and a run that did not start, did
not finish or stayed contaminated after its reruns is a failure. It prints the passes per arm, the
control's mean turns with the number of runs behind each mean, and a verdict or a status per skill.
`not run`, `incomplete` and `needs the extension` are statuses, never verdicts, and a report that
holds one exits nonzero.

## The checks

The runner decides these after the agent stops. Each has a stable id within its task, and the
report and the results key on it. Scripts are read with `oxc-parser` and stylesheets without their
comments, so a commented-out line never counts.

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
  a given custom property. These read the source, so they cannot show what the page renders.
- Each of the task's behavior checks. One reads the source, because two writings of one theme
  render alike: exactly one script spells the theme's brand code, and every script that writes the
  `<html>` attributes or renders `ThemeProvider` reaches it, however it imports Fuse, a namespace
  bound to `await import(…)` included. The others serve `dist` on a free local port and drive it in
  headless Chromium, each in a browser context of its own: the served `<html>` with every script
  blocked against the page once React has rendered, in a light and a dark preference; computed
  colors against a page with Fuse's own CSS alone under the same `<html>` attributes; roles,
  accessible names and descriptions before and after an action; the keyboard; a fake clock; and
  the theme and density attributes around a card and its overlay. Each one finds its subject first,
  so the untouched fixture fails it, and a check that takes longer than a minute fails.

The utility-class check reads every `className` in the app's JSX, follows the `const` strings and
constant object keys it names in the same file, and asks Tailwind's design system which tokens are
utilities. The rendered DOM cannot decide it, because Fuse's standalone `styles.css` ships `flex`,
`gap-4` and many more.

It also records turns, tool calls by tool, the skill reads and whether each returned the skill's
text, duration and cost from the CLI's stream, and the `@elmeragroup/fuse` version each app
installed.

## The output

The run's folder holds:

- `report.md`, one section per task with both arms side by side: the checks that hold before the
  agent runs, then the task's own checks with their total, then the numbers.
- `results.json`, every cell's record and the untouched fixtures' checks, with the model, the
  `claude` version, the installed Fuse versions, the checkout's commit and the hash of every input.
- `inputs/`, the snapshot both arms read, the fixtures included.
- `rescore-<time>/`, from each `--rescore`: a new `results.json` that `--verdict` pools like a pass,
  with the checks' hash in its freeze, and a `report.md` that lists the cells whose result changed.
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
pnpm --filter @elmeragroup/skill-evals test:browser   # every trap check on built apps in Chromium
```

The browser suite scores, through `checkApp`, each trap task's untouched fixture, its correct
answers and its wrong answers in `fixtures/answers/<task>/`. Two reviewers of #1202 wrote some of
them without seeing the checks, and others were written before the checks were rewritten. It lays
each app out under the ignored `.artifacts/test-apps`, links the workspace's packed Fuse in
`packages/fuse/dist`, so build `@elmeragroup/fuse` first, then type-checks, builds and checks it,
four at a time in one Chromium. Every correct answer that `fixtures/answers/correct.json` lists
passes every check, the untouched fixture fails every check of its task, and each wrong answer
fails exactly the checks its defect belongs to. It takes about 50 seconds.

`--preflight`, and `--plan` before its first pass, build the same correct answers from the registry
at the Fuse version the plan pins, because the suite builds them against the workspace.

## Add a task

Add an entry to `tasks.json`. A task names its skill, the skills that skill hands over to, a
fixture, the prompt, the theme and density the built document must carry, the stylesheet mode the
fixture calls for, its source checks, its behavior checks and the expectations a reviewer reads the
result against. Give each check an id and name it after the fact it establishes, and spell every
label a behavior check looks for exactly as the prompt does. Give a trap task correct answers under
`fixtures/answers/` listed in `correct.json`, wrong answers, and an entry in
`test/trap-checks.browser.test.ts`.
The fixtures are `vite-plain` (no Tailwind), `vite-tailwind` (Tailwind v4 through `@tailwindcss/vite`
and the split sheets), `vite-tailwind-fuse` (the Tailwind app with Fuse set up for Fjordkraft's
private customers, branded, at comfortable density), `vite-plain-fuse` (the same Fuse setup with the
standalone stylesheet and no Tailwind) and `vite-tailwind-fuse-offer` (`vite-tailwind-fuse` with an
account card and a moving offer card that opens a popover).
