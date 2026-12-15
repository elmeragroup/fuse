# Contributing

Fuse is the shared component library for Elmera Group's brands. Before opening a PR,
establish why the change belongs in Fuse and complete the review and verification below.

These rules apply to every PR, including drafts. A PR into `main` needs no formal
approval, but only a code owner listed in [CODEOWNERS](.github/CODEOWNERS) may merge it.
Meeting this guide makes a PR eligible for merge. The code owner decides whether to
merge it.

## Setup and workflow

Follow the [README prerequisites](README.md#prerequisites) to set up the repo and its
[contribution flow](README.md#contribution-flow) to implement and verify changes.
Read [AGENTS.md](AGENTS.md) for the code, styling, documentation and test conventions.

### Effect diagnostics in the editor

`pnpm lint` checks Effect code with the rules of `@effect/tsgo`, which
`tooling/typescript/effect.json` decides. The committed editor settings start the stock tsrs,
which reports none of them. To see them as you edit, start your editor's TypeScript 7 language
server as `node_modules/.bin/effect-tsgo tsrs --lsp --stdio`, the Effect-patched build of the
installed tsrs. Set it in your user settings and leave the committed ones on the stock server.

<a id="fuse-or-consumer"></a>

## Ask first: Fuse or the consumer app?

Before adding a component, prop, variant or token, ask: "Is this a good addition to
Fuse, or should it live in the consumer app?"

A Fuse addition should meet these criteria:

- Two or more apps need it now.
- It works across brands, segments, variants and both densities, and uses role tokens
  for theming.
- Its API describes shared UI behavior. `Select` belongs in Fuse. A customer picker
  tied to one app's data model belongs in that app.

Build a one-off in the consumer app using Fuse parts. When another app needs it,
reconsider it for Fuse using both apps as evidence.

The rule has exceptions. An addition only one app needs today can still belong in Fuse
when the need is general, such as a missing accessible control or a pattern the design
system already specifies. Explain the general need in the PR.

<a id="agreed-scope"></a>

## Agree the scope before adding public API

Before starting a new component, a new public API or a change to public behavior, agree
on the scope with a code owner in a GitHub issue. Public API is whatever a consumer can
use by name, such as an export, a prop, a part, a token or a CSS variable consumers set.
Once a package reaches 1.0, removing or renaming a public addition takes a major
release, so settle the scope before the work starts.

The scope is agreed when a code owner comments on the issue and names what the change
covers. An issue a code owner wrote is agreed as written. Link the issue in the PR's
Problem section. Get a code owner's agreement on the issue before expanding the scope.

Bug fixes and internal work need no issue. A bug fix restores documented or plainly
intended behavior. Internal work includes tests, CI, docs and refactors that leave
public behavior unchanged.

<a id="one-problem"></a>

## Solve one problem per PR

Split a PR that solves several independent problems, even when each fix is useful
on its own. Count the underlying problems, not the linked issues.

Include the source, tests, demos, documentation and generated artifacts the problem
requires. Follow the [contribution flow](README.md#contribution-flow) for changesets
and PR labels, and the [release runbook](scripts/RELEASE.md#changesets-and-channels)
for the bump a breaking change takes. Put unrelated cleanup and other fixes in
separate PRs.

<a id="pr-title"></a>

## Title the PR in Title Case

Write the PR title as a plain-language sentence in Title Case: capitalize every word,
and keep code names and brand names in their own casing, such as
"Floor Text-Entry Type On iOS WebKit As Well As Touch". Wrap an all-lowercase code
or brand name in backticks, such as `` `ngfi` ``. Leave out the conventional commit
prefix. The PR title becomes the squash commit subject on `main` and the PR body its
description, and the `pr-title` check enforces the casing. Commit messages on the
branch keep the conventional commit format.

<a id="review-before-submitting"></a>

## Review it before you open it

Complete a full review pass before opening a PR, or before marking a draft ready for
review. Review bot-created release and dependency PRs before merging them. The code
owner who merges one records that review in a PR comment.

Use a reviewer other than the code's author: another person, or an agent with a fresh
context. When an agent wrote the change, the person who directed it can review it.
The reviewer checks the complete proposed diff and relevant surrounding code against
the agreed scope, this guide and [AGENTS.md](AGENTS.md), and each Test value answer
against its test, as the [test-audit skill](.agents/skills/test-audit/SKILL.md) reviews.

<a id="verification"></a>

## Show that it works

Explain how you established the problem and checked the change. Record the focused
test commands or manual checks you ran, the results and anything you could not
check.

- The [authoring gate](.agents/skills/test-audit/SKILL.md#authoring-gate) decides
  whether a change gets a test, and the PR's Test value section holds its answers.
  Verification follows [AGENTS.md](AGENTS.md#tests), including `pnpm check` before the
  final review pass.
- Visual changes include before and after screenshots. For new UI, show the
  result. Add a short recording when motion, timing or interaction is part of the
  change. Upload screenshots and recordings to the PR and keep them out of the
  repository.

## Merging and closing

Before merging, a code owner checks the problem, the Fuse-or-consumer decision, the
scope and the verification evidence.

A code owner may close a PR or request changes when it belongs in a consumer app,
lacks the agreed scope it needs, solves several independent problems, lacks a completed
review or lacks evidence.
The closing comment names the rule and explains what would change the outcome.

Address the reason and reopen the PR, or open focused replacement PRs and link them
to the original.

## Review packed changes

Fetch the target branch and run `pnpm ci:checks` for formatting, the Turbo CI tasks and the
packed comparison. The default target is `origin/main`. For a stacked PR, pass its target
branch, for example `pnpm ci:checks origin/parent`. To run only the comparison, use
`pnpm packed:compare` with the same optional target. Both commands compare your checkout,
including uncommitted edits, with the merge base of HEAD and the target. CI compares the PR
head with its merge base even when the workflow checks out a synthetic merge.

The comparison installs and packs the archived revision in a temporary directory
and reuses Turbo's package cache. It checks each renderer against its own previous package.

For each renderer, compare `.cache/packed/<renderer>.base.txt` and
`.cache/packed/<renderer>.head.txt` with `git diff --no-index`. CI uploads these reports as
`packed-differences` on failure. Review the export conditions, dependency ranges, runtime names,
types, stylesheets, Tailwind output and React server markup. The type check includes declarations
reachable from entries, so a moved declaration can appear even when callers need no edits.
The server probe also records exceptions for parts that require application context.

Fix unexpected changes and rerun. For intended changes copy `.cache/packed/packed-changes.json`
to `scripts/packed-changes.json`, explain the affected entries in the PR, and rerun the check.
Each entry pins both sides of one difference. Only entries added or changed since the merge base
count as approvals. Replace the previous list when recording a new PR's changes.

## Review bundle size

Run `pnpm exec turbo run size-limit` from the root. Turbo packs React first and restores
the measurement with its inputs. Each JS entry and selected import is bundled separately
for the browser with peers external, minified and gzipped. CSS entries use their shipped bytes.
The initial ceilings allow 5% growth or 256 bytes, whichever is larger, over main at
`af6cd60aa`. The PR summary shows changed rows against the merge base. On same-repository
PRs the bot updates one comment with the same numbers.

When a row fails, check imports and tree shaking before raising its ceiling. For intentional
growth, take the new gzip count from `packages/fuse/.cache/size/head.json`, add the same margin
(round up), and change only the affected rows in `packages/fuse/scripts/size-budgets.json`.
Add a row for a new entry and remove a retired entry's row. Explain the delta and why it is
worth shipping in the PR. Rerun the Turbo command to verify the new limits.
