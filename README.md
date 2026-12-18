# Fuse

Whitelabel components for Elmera Group's energy brands and corporate Elmera. Use `@elmeragroup/fuse` for React or `@elmeragroup/fuse-effect` for Effect UI. Both packages are ESM-only and share the 24 theme permutations (identity × brand × segment).

Identity is `neutral` (the grayscale system look) or `branded` (the brand's full look and feel). Density is a document-level control-metric axis, independent of theme: no identity implies a density, so every document names one. Brand is host-owned: spread `documentAttributes({ theme, density })` on `<html>`, which stamps the `data-theme-*` attributes and `data-density` together.

Start with [AGENTS.md](AGENTS.md) for contribution conventions and [CONTEXT.md](CONTEXT.md) for theme vocabulary. Consumer guidance lives in the [docs app](<apps/docs/src/app/(docs)>).

## Install

```sh
pnpm add @elmeragroup/fuse@canary
```

Then follow the [package README](packages/fuse/README.md) to wire up the CSS and theme attributes.

For Effect UI, follow the [`fuse-effect` README](packages/fuse-effect/README.md#install) instead.

## Why Fuse

An electrical fuse connects the name to Elmera's energy business. To fuse means bringing things together, which reflects teams sharing components and solutions across brands and markets.

- **Simplify.** Solve common interface problems once and make those solutions easy to reuse.
- **Be friendly.** Build accessible, understandable interfaces for customers, with approachable tools and documentation for teams.
- **Create value.** Reduce duplicated work so teams can spend more time improving customer experiences.

## Prerequisites

- **Node**: `>=26.15.1 <27`, pinned to `26.15.1` by `devEngines.runtime` in the root [`package.json`](package.json). The build, codegen and docs scripts run their TypeScript files directly with Node, which strips the types. `pnpm install` downloads the pinned release into `node_modules`, and every `pnpm` script and `pnpm exec` runs on it, whatever Node is on your `PATH`. A bare `node` outside pnpm still uses your shell's Node. A bump also updates the root `engines.node` range and the root `Dockerfile`, which `pnpm test:repo-policy` checks.
- **pnpm 11**: `packageManager` pins the exact version. Node 26 ships without Corepack, so install any pnpm 11 globally, for example with `npm install --global pnpm@11`. It switches to the pinned version on its own.
- **macOS, or glibc Linux, on x64 or arm64.** The docs build generates its API tables with `@elmeragroup/internal`, which does not support Windows yet, so `pnpm build` fails there. `@effect/tsgo`, which runs `pnpm lint:effect`, ships no musl build, so `pnpm lint` fails on Alpine and other musl Linux.
- `.ref/` reference checkouts are needed only to lift new reference implementations or artwork. They are not needed to build, test, or run the repo.

```sh
pnpm install
pnpm dev
```

For docs alone, run `pnpm --filter docs dev` and open http://localhost:3000.
Both this command and `pnpm --filter docs generate` build or restore the current Fuse CSS first.

## Scripts

Root scripts fan out through turbo unless noted.

| Script                    | Does                                                                                                                  |
| ------------------------- | --------------------------------------------------------------------------------------------------------------------- |
| `pnpm build`              | Builds every package (`@elmeragroup/fuse` via tsdown, the Next apps, the Vite host apps)                              |
| `pnpm dev`                | Runs the dev servers                                                                                                  |
| `pnpm lint`               | Builds the Fuse dist and docs sources it reads, then the `oxlint` pass and `lint:effect`, the `@effect/tsgo` rules    |
| `pnpm lint:fix`           | The `oxlint` pass with `--fix`, uncached                                                                              |
| `pnpm format`             | `oxfmt` write; `pnpm format:check` is the CI form                                                                     |
| `pnpm test`               | Unit tests (vitest) in every package                                                                                  |
| `pnpm test:browser`       | Fuse's Vitest browser-mode projects and the host apps' Playwright first-paint suites, in the local gate               |
| `pnpm test:e2e`           | End-to-end suites against a built docs app (`next start`) and the `pnpm shots` tool                                   |
| `pnpm test:types`         | Type-level tests (`*.test-d.tsx`)                                                                                     |
| `pnpm test:repo-policy`   | Root-only vitest project in [`test/`](test): the merge task graph and the component generator                         |
| `pnpm type-check`         | `tsrs --noEmit` per package                                                                                           |
| `pnpm gen`                | plop scaffolder — new component (source, entry facade, tests, demos)                                                  |
| `pnpm changeset`          | Adds a changeset; see [Contribution flow](#contribution-flow)                                                         |
| `pnpm release:version`    | `changeset version` + lockfile refresh; the Version Packages PR script                                                |
| `pnpm release`            | Release-engine CLI: `check-pr` validates a Version Packages PR; `publish <commit>` and `retry <record-tag>` run in CI |
| `pnpm type-check:scripts` | `tsrs --noEmit` for the root release scripts                                                                          |
| `pnpm check`              | Checks formatting and runs `turbo run check`, including the gzip budget. Requires no Git base.                        |
| `pnpm ci:checks`          | Checks formatting, runs the Turbo CI tasks, then compares both packs with the merge base of `origin/main`             |

The type-aware lint rules run on the linter built into tsrs, the compiler behind every type-check, so
the workspace does not install `oxlint-tsgolint`. The lint scripts set
`OXLINT_TSGOLINT_PATH=node_modules/.bin/tsrs-lint`; set it too when you run `oxlint` directly, after
`pnpm exec turbo run //#lint:prerequisites` builds the outputs those rules resolve imports against. The
Oxc extensions read the same launcher from `.vscode/settings.json` and `.zed/settings.json`.

Package-scoped scripts worth knowing:

| Script                                             | Does                                                                                  |
| -------------------------------------------------- | ------------------------------------------------------------------------------------- |
| `pnpm --filter @elmeragroup/fuse generate:exports` | Regenerates the root barrel and runtime export names from the entry facades           |
| `pnpm --filter @elmeragroup/fuse pack`             | Produces the single tarball that `package:check` consumes                             |
| `pnpm --filter @elmeragroup/fuse package:check`    | publint / attw / exports-map / emitted-directive checks against that tarball          |
| `pnpm --filter docs generate`                      | Regenerates the docs API tables and each component page's committed API artifacts     |
| `pnpm --filter @elmeragroup/fuse-figma figma:sync` | Writes the tokens into a Figma file; `figma:check` prints the plan and fails on drift |

For a stacked PR, run `pnpm ci:checks origin/parent` with the target branch fetched. The
[packed comparison](CONTRIBUTING.md#review-packed-changes) includes uncommitted edits.
It runs outside Turbo because it needs Git history. Label and publication checks stay in CI.

`@elmeragroup/fuse` has no work of its own to do under `check` or `ci:checks`: its gates are separate turbo tasks that the aggregates already depend on. Its `check` and `ci:checks` scripts are therefore no-op anchors that let `turbo run check` and `turbo run ci:checks` fan out, and they say so; the same note is in [`turbo.json`](turbo.json).

## Package map

| Path                           | Name                                | What it is                                                                               |
| ------------------------------ | ----------------------------------- | ---------------------------------------------------------------------------------------- |
| `packages/fuse`                | `@elmeragroup/fuse`                 | The React renderer: components, `/theme`, `/icons`, `/illustrations`, CSS entries        |
| `packages/fuse-effect`         | `@elmeragroup/fuse-effect`          | The Effect UI renderer: Fuse's parts on `effect/ui`'s kit                                |
| `apps/docs`                    | `docs`                              | Next docs site, generated API reference, demo corpus, llms.txt                           |
| `apps/static-theme`            | `static-theme`                      | Vite host proving standalone-CSS mode and first-paint theme attributes                   |
| `apps/first-paint-*`           | `first-paint-*`                     | Hosts running the theming handbook's Next Pages, React Router and TanStack Start recipes |
| `apps/fuse-parity`             | `fuse-parity`                       | React Fuse as the oracle for `fuse-effect`: element parity, looks, both renderers mixed  |
| `packages/fuse-figma`          | `@elmeragroup/fuse-figma`           | Private CLI that syncs the design tokens into a Figma file's variables                   |
| `packages/fuse-core`           | `@elmeragroup/fuse-core`            | Private framework-free base that each renderer's build emits into its own `dist/core`    |
| `packages/color`               | `@elmeragroup/color`                | Private color parsing, conversion, mixing and WCAG contrast, shared by every workspace   |
| `packages/docs-catalog`        | `@elmeragroup/docs-catalog`         | Private schema of the docs catalog that the docs generation pass writes                  |
| `tooling/typescript`           | `@elmeragroup/typescript-config`    | Shared tsconfig bases                                                                    |
| `tooling/pr-shots`             | `@elmeragroup/pr-shots`             | Private CLI behind `pnpm shots`: before and after docs screenshots for PRs               |
| `tooling/release-announcement` | `@elmeragroup/release-announcement` | Private steps of Publish Release that announce each published release in Slack           |
| `tooling/canary-opt-out`       | `@elmeragroup/canary-opt-out`       | Private merge-workflow step that skips a push's canary when every PR it merged opts out  |
| `tooling/infra`                | `@elmeragroup/infra`                | Private Effect library that plans and converges cloud resources, with no Fuse names      |
| `tooling/deploy`               | `@elmeragroup/deploy`               | Private CLI that deploys Fuse's stacks through infra, so far the test MCP server app     |

The API extractor and the `elmera/*` and `anti-slop/*` lint rules come from [`@elmeragroup/internal`](https://github.com/elmeragroup/internal). The workspace pins it once in the pnpm catalog.

## Contribution flow

1. **Scaffold** — `pnpm gen` for a new component; it writes the source, the entry facade, test files and demo stubs. Before starting a new component, a new public API or a change to public behavior, read [the agreed-scope rule](CONTRIBUTING.md#agreed-scope).
2. **Implement** using [AGENTS.md](AGENTS.md) and the component's source and tests. Update public JSDoc and consumer docs when usage changes; keep implementation rationale beside its owner.
3. **Tests and demos** ship in that same change. A component page follows the shape in [AGENTS.md](AGENTS.md#documentation): a default stage, Usage, one demo file per example, API reference, tokens, and no prose outside an allowlisted Composition section. Record the title and demo files in `apps/docs/test/fixtures/component-inventory.json` and regenerate API artifacts.
4. **Changeset and labels** — `pnpm changeset` for anything user-facing. Internal-only PRs (CI, docs site, tests) carry the `no-changeset` GitHub label instead. Add `no-canary` when the packed package is unchanged and `no-preview` when the docs site is unchanged. A PR that changes only contributor docs, such as this README, carries all three. Never edit an existing changeset to move a gate; edit one only to correct what it says shipped.
5. **Gate** — `pnpm check` green locally before review. The merge workflow runs the full `ci:checks` stages, including the e2e and packed-artifact tier, the PR head comparison and the label-aware changeset check. [AGENTS.md](AGENTS.md#tests) says when to run that tier locally.

**After rebasing, regenerate the generated artifacts before running the gate**: `pnpm --filter docs generate` rewrites the committed per-component `api.json` files, and the `<entry>.api.json` beside a page that documents a second entry. They are derived from the library's public API, so a rebase that picks up an API change leaves them stale and fails the docs drift check on work that is otherwise correct.

## Release

Once publishing is activated, every push to `main` publishes a **canary** and the bot opens or updates the **Version Packages PR** while changesets are pending; merging that PR publishes the **stable** line and is the release action — several canaries can precede a stable. Publishing runs on the [`@elmeragroup/internal` release engine](https://github.com/elmeragroup/internal) and authenticates to npm through trusted publishing (OIDC). The [release runbook](scripts/RELEASE.md) owns the channels, the pack-adapter gates, and the activation prerequisites.

## Reading by task

| Task                              | Start here                                                                                                       |
| --------------------------------- | ---------------------------------------------------------------------------------------------------------------- |
| Change or add a component         | [AGENTS.md](AGENTS.md), then the component's source, tests and docs page                                         |
| Integrate the library into an app | [Package README](packages/fuse/README.md) and [theming](<apps/docs/src/app/(docs)/foundations/theming/page.mdx>) |
| Diagnose build or test failures   | The failing workspace's scripts and [Turbo dependencies](turbo.json)                                             |
| Understand theme vocabulary       | [Domain glossary](CONTEXT.md)                                                                                    |
| Find unfinished work              | [GitHub issues](https://github.com/elmeragroup/fuse/issues)                                                      |
| Prepare a release                 | [Release runbook](scripts/RELEASE.md)                                                                            |
| Sync tokens to Figma              | [fuse-figma README](packages/fuse-figma/README.md)                                                               |

Source and configuration own inventories, versions, values, and measurements. Documentation explains the policies and procedures that govern them.

## Inspired by

- [skullet](https://github.com/lochie/skullet) by Lochie Axon: `SkeletonReveal` ports its idea of
  drawing a skeleton from the real content rendered with sample data, its text-line measuring and
  its reveal planning and height easing.
