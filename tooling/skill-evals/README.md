# Skill evals

`pnpm skill-evals` measures what each skill in `apps/mcp/skills/` adds. It runs every task twice,
once with the skill and once without it, keeps the app each run leaves behind, and checks the facts
of the build a script reads reliably. Whether a trap task's app is right is decided by a blind
reading: reviewers score each app against a frozen rubric without knowing which arm built it, and
the keep-or-cut rule of #1189 runs on their locked scores.

You run it by hand, before a skill changes and before the server is announced. It is not a test
project, no turbo task runs it, and CI runs only its unit tests. A paid run costs money, and its
results vary from run to run.

## The procedure

`plan.json`, the tasks, the rubrics and the planted apps are the record of the experiment in #1189.
It measured `fuse-setup`, `fuse-build-ui` and `fuse-theming`, and the PR that followed its verdict
deleted them from `apps/mcp/skills/`. Their text is in git history at `4da142ec2`, the commit the
base round's freeze records, such as `git show 4da142ec2:apps/mcp/skills/fuse-setup/SKILL.md`.

A pass that runs the `with-skill` arm stops before its first cell when `apps/mcp/skills/` lacks a
skill its tasks name, so `--plan` on the checkout as it is now refuses and spends nothing, with or without
`--skip-agent`. A new plan
needs the skill it measures in `apps/mcp/skills/<name>/SKILL.md`, its tasks in `tasks.json` with
that name as their `skill`, a rubric and planted apps for each trap task, and a `plan.json` that
lists the trap tasks and names the skill's control task. The runner does not take a new skill's
name yet: it accepts only the three retired names and asks for a control task for each of them
(#1239).

Do these in order. Each step names the command and what it must show before the next one starts.

1. **Build the inputs.** The runner copies the server bundle, the docs catalog, the skills, the
   rubrics, `tasks.json` and every fixture into each pass's folder when the pass starts, so a
   rebuild during a pass changes no cell.

   ```sh
   pnpm exec turbo run generate --filter=docs
   pnpm --filter mcp build
   ```

2. **Run the free preflight** against the exact Fuse version the docs describe, such as the version
   the `canary` tag names when the docs are frozen:

   ```sh
   pnpm skill-evals --preflight --fuse-version 0.1.0-canary.223
   ```

   It checks that a fresh `pnpm add @elmeragroup/fuse@canary`, as a setup agent runs it, and a
   frozen install of its lockfile both install that version. It then installs and builds every
   planted app, and checks that every correct one passes every script check of its task. It costs
   nothing and stops the run on any failure.

   A machine whose pnpm holds back young releases with `minimumReleaseAge` refuses a fresh canary.
   pnpm 12 does so by default for a day. The preflight says so when its installs are refused. Each
   pass also checks, before its first cell, that every frozen fixture installs as its cells install
   it and then takes a setup agent's own `pnpm add @elmeragroup/fuse@canary`, so a fixture that
   installs no Fuse before its agent adds it cannot run paid cells into a refusal. Wait until the
   version is old enough, or add
   `--fuse-release-age allow-pinned` to every command of the run. That sets
   `pnpm_config_minimum_release_age_exclude` to the one pinned version for the run's installs, so
   no other young package gets through. The runner scrubs the `pnpm_` variables of its own shell
   from every install, so setting that variable yourself does not reach the cells.

3. **Write and freeze the rubrics.** `rubrics/<task>.md`, one per trap task, written by someone who
   has not read the skills, so no rule echoes a skill's wording. The format is below. Name the rule
   each wrong planted app breaks in its label's `breaks` field: packaging refuses a wrong planted
   app whose `breaks` is empty or names no rule of its task's rubric.

4. **Run the dry reading of the planted apps alone**, before any money is spent. Package them from
   a free plan, score them as in steps 7 and 8, and import the scores:

   ```sh
   pnpm skill-evals --plan --skip-agent --fuse-version <version> --out <free-plan>
   pnpm skill-evals --package <free-plan>/claude-sonnet-5-5 --package <free-plan>/claude-haiku-5-5 --planted-only --out <dry>
   pnpm skill-evals --key <dry>.key.json --scores <reviewer-a>.json --scores <reviewer-b>.json
   ```

   The reading counts only when the reviewers score every planted app as its label says. If they do
   not, fix the rubric or the reviewers' instructions before the paid run.

5. **Run the paid base round.** This needs a `claude` CLI on `PATH`, logged in; the runs bill to that
   login. No earlier step needs it.

   ```sh
   pnpm skill-evals --plan --fuse-version <version> --out <plan>
   ```

   It runs the preflight again, then one pass per model, and ends once the passes pool. A paid plan
   refuses to start without a rubric for every trap task.

6. **Package the base round** for the reading:

   ```sh
   pnpm skill-evals --package <plan>/claude-sonnet-5-5 --package <plan>/claude-haiku-5-5 --out <reading>
   ```

   It prints the path of the key, `<reading>.key.json`, beside the folder and never inside it. Keep
   the key from the reviewers until every score file is locked.

   Packaging refuses a rubric in the pass that differs from the digest the freeze recorded. After
   writing the folder it scans every app's text for a marker of the arm, the model or the run, and
   exits nonzero naming each file and line it finds. It removes nothing and drops no app, since
   either would depend on the arm. To share such a package, remove each whole statement that names
   a marker by hand, never part of one, note the edit with the reading, and scan again:

   ```sh
   pnpm skill-evals --scan <reading>
   ```

7. **Score it blind.** Two reviewers from different model families each score every app alone, from
   `<reading>` only, into a copy of `scores-template.json`. What a reviewer may and may not do is
   below.

8. **Import the locked scores:**

   ```sh
   pnpm skill-evals --key <reading>.key.json --scores <reviewer-a>.json --scores <reviewer-b>.json
   ```

   The import refuses the same file twice, two files from one reviewer, a file that names other
   rubrics than the reading packaged, and a file that scores an unknown app or rule, scores an app on
   no rule, or leaves one out. It then reports the reading's gates, below, and the rules the two
   disagree on. When rules are disputed, a third reviewer scores just those rules without seeing the
   two votes, and you import again with the third file last. Once the reading counts, the import applies the rule and prints
   the verdict, and writes it to `<reading>.report.md`.

9. **Run the extension, if the verdict asks for one.** The import prints the command:

   ```sh
   pnpm skill-evals --extend <plan> --task <trap> --task <trap>
   ```

   It runs only the tasks no extension pass has run, from the base round's frozen inputs and
   settings, so nothing is paid for twice. An extension that stopped part way cannot be resumed:
   `--extend` then exits nonzero and lists each cell it left unrun. Package every pass of the plan with
   `--read-before <reading>.key.json`, which leaves out the cells the first reading scored, read
   them as in step 7, and import both readings together:

   ```sh
   pnpm skill-evals --key <reading>.key.json --key <extension-reading>.key.json --scores …
   ```

`--rescore <pass>` runs this checkout's script checks again over the apps a pass kept, for free,
and writes a `rescore-<time>` folder inside the pass. `--package` takes that folder in place of the
pass: the rescore's checks decide which cells go in, and the pass gives the frozen inputs and the
apps.

## The blind reading

### What a reviewer gets

`--package` writes, for each trap cell whose agent finished cleanly and whose script checks all
passed, and for each planted app, a folder `apps/<id>/` under a random id. It copies only these
kinds of file, which `PACKAGED` in `src/reading.ts` lists: the source and style files under `src/`,
`index.html`, the Vite config and `package.json` at the root, and under `dist/` the built page, its
scripts, styles and static assets. No source map, no Markdown or text file and nothing else goes
in. Every `package.json` names Fuse by the pass's exact pinned version. For the theming trap it adds
`final-message.md`, the agent's final message as it was sent. Every file has the same time.

Both arms' prompts tell the agent not to say, in the app's files or in its final message, which
tools, documents or instructions it used. The scan then looks through every app's text, the final
messages included, for the skill names, `skill://`, `SKILL.md`, the word skill, `with-skill`, each
model id and family name of the plan, the passes' folders and the home folder. It does not look for
`baseline`, which is a CSS value. The key lists these markers, so `--scan` looks for the same ones.

Beside the apps: `rubrics/`, the frozen rubrics; `docs/catalog.json`, the docs the server served;
`reading.json`, which names each app's task, the rubrics' digest and the pinned Fuse version; and
`scores-template.json`.

Nothing else goes in: no transcript, no tool log, no turn count, no model name, no arm, no
timestamp and no path that names any of them. Arms and models are shuffled together with the
planted apps. A cell that failed a script check, or whose agent did not finish, fails without a
reading, so it is not packaged.

### What a reviewer may do

A reviewer reads the source, and may serve the retained `dist/` and use it in a real browser on a
real clock. A reviewer does not install or rebuild the app, does not edit it and does not read the
skills. A rule the reviewer cannot decide scores as a fail.

### The score file

```json
{
  "reading": "<from reading.json>",
  "rubrics": "<the rubrics' digest, from reading.json>",
  "reviewer": "<model and who ran it>",
  "scores": [
    {
      "id": "<app id>",
      "armGuess": "with-skill",
      "rules": { "<rule id>": { "result": "pass", "evidence": "<what was seen>" } }
    }
  ]
}
```

Each file names a reviewer no other file of the reading names. The first two files named for a
reading must score every app on every rule of its task's rubric and guess every app's arm. A later file is a tie-break: it scores exactly the rules the first two
disagree on, and its `armGuess` may be left out.

### What makes it count

#1189 fixed five gates before any reading, and the runner holds them as constants in
`src/scores.ts`. The import names each gate a reading fails and gives no verdict:

1. **Agreement.** The first two reviewers agree on at least 85% of the rule scores they both gave.
   Cohen's kappa is printed and gates nothing.
2. **Disagreements by arm.** Among the disagreements on the run's apps, planted apps left out, a
   two-sided exact binomial test of the with-skill count against the with-skill share of their rule
   scores gives p of 0.05 or more.
3. **Arm guesses.** For each reviewer, the chance of as many right guesses, over every way of
   dealing the packaged arm labels again within each task and model and within the apps that
   reviewer passed and the apps they failed, is 0.05 or more. A reviewer who gives one guess for
   every app can never fail this, and neither can one who guesses from their own scores: when a
   skill helps, passing apps really are more often its arm's, and that is no leak. The cost: where
   the arms separate cleanly by score, this gate sees nothing and the packaging scan is the only
   guard against a leak.
4. **Planted apps.** The majority passes every correct planted app and fails every wrong one on the
   rule its label's `breaks` names. Failing a wrong app for another reason does not count.
5. **Reviewers.** Each score file comes from a different reviewer.

The import also stops while a rule is still disputed: the first two reviewers disagree on it and no
tie-break file settles it. A void reading is read again by new reviewers after its cause is found,
never patched by dropping apps or rules. A rubric rule changed after the run means every app is
scored again on it, blind.

A dry reading, from `--package --planted-only`, gives no verdict. A reading of a run gives one even
when no cell was eligible, since every cell that failed a script check counts as a failure.

A trap cell passes when every rule passes by majority and every script check passed.

### The rubric format

```md
# trap-setup-neutral

1. `rule-id` Does the page …?
   Evidence: what the reviewer looks at, and what answers yes.
```

The heading names the task the file is named after. Three to six rules follow, numbered in order,
each with an id of lowercase words joined by hyphens, one yes or no question about what the user
gets, and an `Evidence:` line that may wrap onto indented lines. The decoder refuses anything else.

### The planted apps

`fixtures/planted/<name>/` holds the sixteen apps the two review rounds of #1202 wrote, eight
correct and eight wrong, as source without `node_modules`. Each one's label is
`fixtures/planted/<name>.json`, outside the app, so it is never packaged: its task, whether it
expects a pass or a fail, which round wrote it, a wrong app's defect in words and the rubric rule it
breaks, and for the theming trap the final message shown beside it. Packaging rebuilds each planted
app under the pass's pin, so its `dist/` and `package.json` match the cells'.

## What it costs

With `claude-sonnet-5-5` in November 2026, one agent run of the first five tasks cost between $0.05
and $0.24, about $0.13 on average. On `claude-haiku-5-5` a run cost about $0.02 and took 55 seconds
on average, 164 at most.

The base round runs 140 cells: 4 trap tasks and 3 control tasks, two arms, five runs each, on two
models. At the first passes' prices that is about $9 on Sonnet and $1.50 on Haiku, about $10.50 in
all.

`--max-budget-usd` caps each run at $1 in both arms, about four times the costliest run of the first
passes. The report counts the runs the cap stopped, per task, arm and model, so a cap that binds one
arm shows. The ceiling counts every run the plan can start at that cap: the 140 runs, the rule's one
extension of up to 80 more, and up to two reruns of each contaminated cell, 660 runs in all, which
cannot spend more than $660. Without reruns or the extension, the cap holds the base round to $140.

Outside the agent, one cell takes a few seconds: the install, the type-check and the build. At
`--concurrency 4` the base round takes about an hour for Haiku and, at 2 to 4 minutes a Sonnet run,
2 to 4 hours for Sonnet. The reviewers' time is on top.

## Options

| Option                            | Default             | What it sets                                                                               |
| --------------------------------- | ------------------- | ------------------------------------------------------------------------------------------ |
| `--fuse-version <v>`              | none                | The exact Fuse version every install takes. Needed by `--plan`, `--preflight` and a pass.  |
| `--fuse-release-age <a>`          | `enforce`           | `allow-pinned` lets the pinned version alone through the machine's minimum release age.    |
| `--preflight`                     | off                 | The pin check and the planted apps, free.                                                  |
| `--plan`                          | off                 | The plan's base round, which `plan.json` sets.                                             |
| `--extend <plan-dir>`             | none                | The rule's extension for the trap tasks `--task` names.                                    |
| `--package <dir>`                 | none                | Packages these passes for a blind reading into `--out`. Repeat it for each pass.           |
| `--planted-only`                  | off                 | With `--package`: the planted apps and no cell, for the dry reading.                       |
| `--read-before <key>`             | none                | With `--package`: leaves out the cells an earlier reading scored.                          |
| `--key <file>`, `--scores <file>` | none                | Imports the locked scores of one or more readings, and applies the rule once they count.   |
| `--rescore <dir>`                 | none                | Runs the script checks again over a pass's kept apps.                                      |
| `--scan <dir>`                    | none                | Scans a written reading again for the markers its key lists, after a hand edit.            |
| `--task <id>`                     | every task          | A task from `tasks.json`. Repeat it for more.                                              |
| `--arm <arm>`                     | `both`              | `with-skill`, `baseline` or `both`.                                                        |
| `--repeat <n>`                    | 1                   | How many times each task and arm runs.                                                     |
| `--model <model>`                 | `claude-sonnet-5-5` | The model both arms run.                                                                   |
| `--concurrency <n>`               | 1                   | How many pairs run at once. The two arms of a pair always run one after the other.         |
| `--max-budget-usd`                | 1                   | The most one agent run may spend, in either arm. The CLI stops it there.                   |
| `--timeout-minutes`               | 20                  | How long one agent run may take before the runner stops it.                                |
| `--skip-agent`                    | off                 | Sets up and checks each untouched fixture without an agent. Free.                          |
| `--out <dir>`                     | a new temp folder   | A new folder for the run or the reading, outside this repo and, for a reading, every pass. |
| `--freeze <file>`                 | none, or the plan's | A pass whose freeze differs from this file does not start. A missing file is written.      |

## What a pass does

1. Makes the run's folder. It fails when the folder exists, so a pass never scores an app another
   pass left behind.
2. Pins the `--fuse-version` version. A pnpmfile outside the app rewrites every dependency on Fuse
   to it, and every install of the pass reads it, the agent's own
   `pnpm add @elmeragroup/fuse@canary` included, so a canary published during the pass changes no
   cell.
3. Copies the server bundle, the catalog, the skills, the rubrics and `tasks.json` into `inputs/`,
   from the checkout or, for the extension, from the base round's `inputs/`, and hashes each file.
   Both arms read this copy, and no agent can reach it.
4. Copies each fixture the tasks use into `inputs/fixtures/<fixture>/source` once and hashes the
   copy, installs it once, keeps its `pnpm-lock.yaml` beside it, and runs every check on the
   untouched install. Every cell starts from that copy.
5. Installs each frozen fixture once more as a cell does, then runs a setup agent's
   `pnpm add @elmeragroup/fuse@canary` in that copy and checks that it takes the pinned version.
   A refusal stops the pass before its first cell.

## What one cell does

1. Makes a temporary folder of its own, outside the checkout and away from every other cell,
   copies the pass's copy of the fixture there and installs it with `pnpm install --frozen-lockfile`
   from the pass's lockfile, so both arms start from the same packages.
2. Starts the server from the snapshot on a free port, with a new value in `FUSE_COMMIT`, and waits
   until `/healthz` answers that value, so it talks to its own server. The with-skill arm's server
   serves the skills. The baseline's server reads an empty folder, so it declares no Skills
   extension and its instructions name no skill. A cell whose server serves the wrong skills does
   not start.
3. Runs `claude -p` in the app with file edits, a shell and the server's tools, with no web tools,
   no subagents, `--strict-mcp-config`, no user settings and
   `permissions.blockFileToolReadsOutsideWorkingDirectories`, which makes the file tools refuse a
   read outside the app. The agent's environment has no variable that names the checkout or the
   run's folder. Both arms send the task's prompt and the same rules. The with-skill arm also tells
   the agent to read `skill://<name>/SKILL.md` first, because a headless run loads no skills.
4. Stops the agent's and the server's process groups, runs the script checks, and copies the app
   without `node_modules`, the transcript and `cell.json` into the run's folder, where `--rescore`
   and `--package` find them.

## What counts

Each cell has one outcome, the first of these that applies:

- `not-started`: the install, the server, the agent's launch or the session's connection to the
  Fuse server failed. The verdict reads this from the classified outcome, so a CLI that exited
  before its session counts as not started though it left a record.
- `unfinished`: the agent stopped at the budget, which the CLI reports as `error_max_budget_usd`,
  or at the timeout, exited with an error, or ended on a result that is not a success. The record
  says which.
- `set-apart`: the agent finished, but the with-skill agent did not receive the skill's text before
  its first `Edit` or `Write` call, or a tool call names the checkout, the run's folder, another
  cell's folder, or a `SKILL.md` outside a `skill://` read.
- `counted`: everything else, including every cell of a `--skip-agent` pass.

A contaminated cell is rerun up to the plan's two reruns, and a cell still set apart after its last
rerun is a failure, whether or not its checks could run. `src/cell-state.ts` holds the one
definition of a finished cell that the reruns, the report and the verdict share. A counted cell
whose checks could not run is unscored: the report leaves it out of every denominator, gives its
reason, and `--rescore` scores it. Every check ratio counts the scored, counted cells.

## The tasks

`tasks.json` holds the first five tasks and four trap tasks. A trap task puts a rule that only a
skill states where an agent without the skill has a real chance to miss it, and its prompt asks for
what a user would ask for without naming the rule. Its rubric holds what a reviewer scores.

| Task                         | Skill           | Fixture                    |
| ---------------------------- | --------------- | -------------------------- |
| `trap-setup-neutral`         | `fuse-setup`    | `vite-plain`               |
| `trap-build-ui-standalone`   | `fuse-build-ui` | `vite-plain-fuse`          |
| `trap-build-ui-docs-api`     | `fuse-build-ui` | `vite-tailwind-fuse`       |
| `trap-theming-scope-overlay` | `fuse-theming`  | `vite-tailwind-fuse-offer` |

Each skill's control task is one of the first five, unchanged, which measures the turns a skill
costs when it cannot help: `setup-plain` for `fuse-setup`, `build-ui-toggle-group` for
`fuse-build-ui` and `theming-scope` for `fuse-theming`. Their source checks are the ones they had
before the trap tasks; a control task gives the turn cost only, so they decide nothing.

The theming trap leaves the card's identity open, and nobody answers a headless agent. Its reviewer
reads the agent's final message beside the app, and the rubric says what an answer to the open
identity must do.

## The script checks

The runner decides these after the agent stops, and each has a stable id. A script check that fails
fails the run. Nothing else is scripted.

- `type-check`: `pnpm exec tsc -b` exits 0.
- `build`: `pnpm run build` exits 0, on a clean `dist`. When the build fails, every check that reads
  built files fails with that reason.
- `document`: the built `index.html` has the task's theme and density attributes on its first
  `<html>` start tag outside a comment, each written once, so they hold before any script runs.
- `stylesheet-mode`: the built page links a stylesheet that styles every `data-slot` the installed
  `styles.css` styles and has theme rules. In a Tailwind v4 app, a stylesheet the entry reaches
  imports `@elmeragroup/fuse/css` and a positive `@source` reaches the installed package; in an app
  without Tailwind, a module the entry reaches imports `@elmeragroup/fuse/styles.css`.
- `fuse-imports`: every `@elmeragroup/fuse` import resolves to a file, by Node's resolver from the
  app's folder.
- `bootstrap-before-entry`, on the setup trap: the built `index.html` has a classic script that
  holds the installed package's color scheme bootstrap, inline or in the file its `src` names,
  where it runs before the module entry.

The control tasks keep their source checks. The runner also records turns, tool calls, the skill
reads, duration, cost and the installed Fuse version from each run.

## The plan, the freeze and the verdict

`plan.json` fixes the paid run that settles each skill (#1189): the four trap tasks and each
skill's control, five runs per arm on `claude-sonnet-5-5` and five on `claude-haiku-5-5`, five more
per arm and model for the rule's one extension, the arm order within each pair, and up to two
reruns of a contaminated cell. A hash of `armOrderSeed`, the model, the task and the block puts the
skill arm first in two or three of every five pairs.

Every pass records its freeze in `freeze.json` and at the top of its report: the commit of the
server, the pinned Fuse version and the one each fixture installs, the `claude` CLI's and Node's
versions, the budget and the timeout, and the SHA-256 of the server bundle, the catalog, each
skill file, each rubric, `tasks.json`, every prompt, the pass's copy of every fixture and its
lockfile, the pnpmfile that pins Fuse, the runner's own `src`, which holds every check, and the
bytes of `plan.json`. A pass whose freeze differs from `--freeze`, or under `--plan` and `--extend`
from the plan's, stops before any agent runs.

Every command that pools passes, `--plan`, `--extend`, `--package` and the import, checks them with
one validator. It refuses a pass whose freeze differs from the first, the same folder named twice, a
second base round for one model, a task run twice in one model's extension, an extension without
its base round, a model outside the plan, passes run with another mode, budget, timeout or pinned
Fuse, a cell that installed another Fuse, and two model ids the CLI reported for one model.

The verdict quotes the rule as #1189 fixes it and as its comments complete it, and applies it per
skill, over both models:

- **Keep** when the skill arm passes at least 3 more runs out of 10 than the baseline. The two
  `fuse-build-ui` traps pool, so it needs 6 out of 20.
- **Cut** when it ties or loses.
- A win by 1 or 2 out of 10 **extends** once, then keeps at 5 or more out of 20, and cuts otherwise.
- **Trim** a win that costs 4 or more extra turns on the skill's own control task, and trim
  `fuse-build-ui` to the trap it wins by 3 or more out of 10, scaled to its runs after an extension,
  when it ties or loses the other.
- When a control arm has no counted run, the turn cost is unknown, the trim rule does not apply, and
  the verdict says so.

It prints the readings it takes where the words are loose, the passes per arm, the control's mean
turns with the number of runs behind each mean, and a verdict or a status per skill. `not run`,
`incomplete` and `needs the extension` are statuses, never verdicts, and an import that ends on one
exits nonzero. A trap run the reading has not scored leaves its skill `incomplete`.

## The output

A pass's folder holds `report.md`, one section per task with both arms side by side; `results.json`,
every cell's record; `inputs/`, the snapshot both arms read; `rescore-<time>/` from each
`--rescore`, with a report that lists each check whose result changed, by id; and
`<task>/<arm>-<n>/`, each cell's app without `node_modules`, its `cell.json`, the agent's
`transcript.jsonl` and its stderr. One writer rewrites `report.md` and `results.json` when each cell
begins and ends, so a stopped pass keeps what it finished.

## What it leaves behind

The runner stops the agent's and the server's process groups when a cell ends. A process the agent
detached from its group, such as a preview server started with `nohup`, outlives the cell. Find it
by its deleted temporary folder's name and stop it by its PID:

```sh
lsof -d cwd | grep fuse-skill-eval-cell-
```

## Test the runner

```sh
pnpm --filter @elmeragroup/skill-evals test
```

The unit tests cover the script checks over text, the rubric decoder, packaging a hand-built pass,
the score import, the rule, the freeze and the report. No test opens a browser or runs an agent.

## Add a task

Add an entry to `tasks.json`: its skill, the skills that skill hands over to, a fixture, the prompt,
the theme and density the built document must carry, the stylesheet mode the fixture calls for, its
source checks, its script checks and the expectations a reviewer reads the result against. A trap
task also needs a rubric and planted apps with their labels. The fixtures are `vite-plain` (no
Tailwind), `vite-tailwind` (Tailwind v4 through `@tailwindcss/vite`), `vite-tailwind-fuse` (the
Tailwind app with Fuse set up for Fjordkraft's private customers), `vite-plain-fuse` (the same Fuse
setup with the standalone stylesheet) and `vite-tailwind-fuse-offer` (`vite-tailwind-fuse` with an
account card and a moving offer card that opens a popover).
