# Working on Fuse

Fuse publishes two renderers: `@elmeragroup/fuse` (React) and `@elmeragroup/fuse-effect`
(Effect UI). Keep implementation helpers private.
`@elmeragroup/fuse-core` holds what both share, framework-free: recipes, `styles` helpers,
sheets, the theme generator, `PART_DENSITY` and string tables. It stays private: each renderer's
build emits the core modules it imports into its own `dist/core`, and no published file names it.
Put a module both renderers need in core, under the path it had in `fuse`.
In `fuse`, the root barrel exposes permanent components and theme APIs; icons, illustrations,
flags, optional-peer entries and the chart entry stay opt-in subpaths.
Preserve the React peer lower bound when choosing runtime APIs.

The kit of `effect/ui` is to `fuse-effect` what Base UI is to `fuse`. The kit owns behavior,
accessibility and state, and Fuse adds recipes, tokens, density, strings and part names. Where
the kit has a module, wrap it, even when React Fuse's model differs, and record the difference.
Each wrapper is a plain function that returns the kit call's own result. It keeps the kit's names,
parts, messages and identity, and draws its parts from core's recipes and `PART_DENSITY` slots.
A wrapper that holds state, such as a draft, focus or a drag, and reads its locale or labels
returns its `LocaleReader` around the kit call on every render instead, so a locale or label
override cannot remount it.
Where the kit has no module, build the component as the kit builds its own. Keep its value and
open state in the consumer's model, send its events as messages, and give it parts that take the
consumer's builders. Prefer any kit module, such as `Positioning`, `ListNavigation` or
`VirtualList`, over a hand-built equivalent. Write it as idiomatic Effect with no React import. It peers `effect` within
one minor (`~4.2.1`), and its browser floor is Fuse's raised to the Popover API (Chrome 114,
Safari 17, Firefox 128). Each component's module JSDoc keeps its compatibility record with React Fuse.

## Effect UI shapes and contracts

Each `fuse-effect` component takes one of six shapes:

1. A kit view function's wrapper, such as `Button` or `Switch`.
2. A kit headless component's wrapper, such as `Collapsible` or `Sheet`.
3. A kit Schema factory's wrapper, `make<Name>({ value })` with a string default, such as `Tabs`.
4. Stateless markup with no kit module: a namespace of `(h, { element?, ... })` functions that
   return the styled builder.
5. A headless component of Fuse's own, `Html.component` with `p.part` layers, such as `Carousel`.
6. A widget over a state engine, `DataTable` and `DataTableFilter`.

Four contracts hold across them:

- A part owns its builder and the consumer owns the rest. Wrap the consumer's element in
  documented Fuse markup through `forward`, and append decorative children through `children`.
  Pass facts through a part's options or a `p.part` layer, and leave the consumer's subtree as it
  came. Build a node only to draw it, and read a kit part's state from its parts record rather
  than from a part built and dropped.
- A Fuse part substitutes for the kit part of its name: it takes every builder the kit's takes and
  keeps its signature and `"~R"`, through `View.wrapPart`. `internal/styled.ts` is the one bridge
  between `View.PartTarget` and `View.ElementBuilder`; type the rest without casts.
  `test/signatures/parts-compat.test-d.ts` checks each kit-backed component.
- A wrapper returns the kit call or, when it reads a locale or provider, a Fuse reader declared at
  module scope around it, as the stateful wrappers above return their `LocaleReader`. Behavior on
  a consumer's builder, `onMount` or `on`, goes in a `p.part` layer of an `Html.component`; a
  builder Fuse made, `h.div`, takes it directly. A `shares` or `reads` reader that re-renders on
  its own stays outside a kit component's `view`, whose parts belong to one render.
  `fuse/no-effect-reader-in-kit-view` checks the locale and overlay readers and local components
  with `reads` or `shares`. A Fuse layer in a kit call's `view`, such as `Positioner`, runs the
  consumer's view, so it takes the kit call's `fallback` and `onFailure` by spreading
  `failureBoundary(kit)` from `internal/failure-boundary.ts`, and a helper the view calls, such as
  `menuFrame`, takes the same options. `fuse/no-effect-unforwarded-failure` checks each call with
  inline options that name a `view` in a kit call's `view`. It fails kit options, a kit `view` or
  the binding the options spread that it cannot read as written.
- A shortcut that draws several parts, such as `dialog.content`, composes the same decorated parts
  the consumer receives.

The eight rules, `fuse/no-effect-*` and `fuse/no-consumer-layer-behavior`, check the builder, layer
and reader contracts. In `oxlint.config.ts`, `EFFECT_NODE_BUILDERS` lists the four internal modules
that build nodes by design, and `EFFECT_UI_BASELINE` lists only the modules an upstream `effect/ui`
gap still holds back (#1433, #1434).

## Component composition

Use Base UI namespace parts and `render` composition through `useRender` and
`mergeProps`. Keep primitive prop names and the existing labeled-composite API.
Evaluate inherited `className` callbacks before merging classes.
When redeclaring an inherited prop for JSDoc, index the base type to keep its accepted inputs,
including explicit `undefined`. Keep its generated default in the component parameter. The
`fuse/redeclared-props` rule checks documented intersection members.
Write pure wrappers: defaults and `data-slot`, then `className`, then `{...props}`.
A part keeps a defined `data-slot`. The preflight-free resets select `[data-slot]`, so a
forwarded `undefined` can drop them. A renamed part keeps the resets but loses any style
that selects its default name.
Put state and wiring on the part, presentation on its `render` element. Spread
optional props; write an attribute only when its value is always defined. Wrappers
spread raw; a module that renders a Field or Labelable reader, Button or the Sheet
popup spreads `definedProps(props)` so `undefined` cannot erase automatic wiring.

## Styling and accessibility

Style components with role tokens and shared recipes. Theme layers own colors.
Declare each part's density role in its component's `density-roles/<component>.ts` and run
`generate:density-roles`; role metrics follow document density, not subtree theming.
Derive theme axes from `THEME_AXES`; a document names its density through `documentAttributes`.
Take corners from the identity's set in `theme/corners/`, never from a palette layer.
Use Field for label/error wiring and the shared focus, overlay and locale owners.
Parse, convert, mix and measure colors through `@elmeragroup/color`, never ad hoc.
Keep explicit string overrides ahead of dictionary defaults.
Preserve the 24px target-size floor at both densities and central reduced motion.
Hold built CSS to the browser floor: approve each use above it, with its fallback, in
`packages/fuse/test/browser-floor-approvals.ts`, or in `forced-highlight-approvals.ts` beside it
for the `forced-highlight` utility and the Sidebar parts beside a highlighted row.

## Consumer compatibility

Hosts own brand, density, first-paint HTML and code splitting. Preserve both
Tailwind-source and standalone-CSS consumption, including preflight-free output.
Treat server/client compatibility as public behavior. A server component may
render client children; keep directives on the modules that need them.
Review changes to independent RSC expectations in `apps/docs/test/fixtures/`.

## Node scripts

Write every Node script, in `scripts/` and `tooling/`, as idiomatic Effect under the
`coding-standards` skill. A CI job that runs one installs only that script's runtime
dependencies, as `publish-release.yml`'s `notify` job does for `tooling/release-announcement`.
Keep `tooling/infra` portable to its own repository, naming nothing of Fuse. Lint fails a file in
it that imports an `@elmeragroup/*` specifier or a relative path outside its folder. Fuse's stacks
and their names live in `tooling/deploy`.
Write the MCP server in `apps/mcp` as idiomatic Effect under the same skill. It ships as one
bundled file beside `catalog.json` and `skills/`, so it reads nothing else at runtime.

## Shipped skills

The MCP server serves `apps/mcp/skills/<name>/SKILL.md` as `skill://<name>/SKILL.md`. It ships none,
and `.gitkeep` keeps the empty folder in git. To add a skill, write the candidate at that path, run
the [skill evals](tooling/skill-evals/README.md) on it against the docs alone, and ship it only when
it passes the keep rule of #1189. Write it under the `writing-for-agents` skill and the `unslop` rules, for a reader whose
only tools are `search_docs` and `read_doc`. A skill holds the ordered steps and the rules the docs
cannot teach. For a fact the docs own, it names the `read_doc` href with its section, such as
`/quick-start#install`, or `/components/<name>#usage` for every component page; `test:catalog`
checks each one against the generated catalog. Keep skill files static, with no generated text,
version or date, because a client revokes its user's approval of a skill when one byte changes.
Run the skill evals again before changing a shipped skill.

## Documentation

Update public JSDoc, consumer examples and behavior tests when usage changes.
Keep runnable demos beside their page; review scenario coverage in the fixtures.
Every component page runs in this order: intro, an untitled `<DefaultDemo>`,
`## Usage` with one code block, `## Examples` with one `level={3}` `<Demo>` per example, API
reference, tokens. It carries no prose, except a short `## Composition` between Usage and
Examples on a page in `COMPOSITION_PAGES` (`apps/docs/scripts/lib/page-source.ts`). A consumer
rule goes into the JSDoc of the prop it concerns, which the API reference and the markdown
endpoint render.
An authored page written as `page.mdx` holds one `<DocsPage>`. Write each anchored heading as
`<h2 id="…">` or `<h3 id="…">` on its own line, give every fence a language and a
`{/* prettier-ignore */}` line, and write every link inline rather than as a reference. Write a
table of authored prose as a GitHub table, which the markdown twin prints as written, and print
library data only through a data element. A data element, and any other styled
or computed content a page renders, lives in `src/components/page-data.tsx`, or in a module of its
own in `src/components` when it is a client component or renders one, so a page loads only the
client code it renders. `scripts/lib/prose-page.ts` splits the page into its markdown twin
and fails on whatever it cannot print.
An MDX file imports each component it renders, by name or as a default, from its own folder,
`src/components` or a package entry of `@elmeragroup/fuse`, unless `mdx-components.tsx` registers
it, and renders each component it imports. Only the Sidebar page imports the library Sidebar.
Its one export is `export const metadata = pageMetadata("/href")`, with `pageMetadata` imported
from `src/components/docs-page`, `componentMetadata("slug")` imported from `src/lib/component-page`,
or on a guidance page the call its route names. It writes no
`class`, `className` or `style`, no HTML element besides `<h2 id>` and `<h3 id>`, no spread, an attribute
expression only as a number or boolean such as `level={3}`, and braces only around a comment.
Its prose uses US spelling.
`pnpm --filter docs generate` checks each `.mdx` under `src` against these rules. Generation writes
TSX files to `src/generated/mdx-type-checks/`, and the docs `type-check` uses them to check the
props on each MDX page.
Generation owns every `.md` file under `apps/docs/public/` and deletes any that is not a page's
twin, so keep hand-authored markdown out of that folder.
Each example stages one instance of the page's component, with its own parts and plain HTML.
Another Fuse component appears only when the subject cannot work without it. A clickable
control that the subject does not style itself, such as an overlay trigger, is a Fuse `Button`.
The one-subject rule and the no-prose rule apply to a component page, the Code tab.
A guidance page holds design guidance in prose: a component's Guidelines at
`components/<slug>/guidelines/page.mdx`, which `guidelineMetadata("slug")` names, or a pattern at
`patterns/<slug>/page.mdx`, which `patternMetadata("slug")` names. Its route publishes it, so no
manifest lists it. It opens with frontmatter: `title` and `description`, and on a pattern `covers`,
the component slugs it uses, and an optional `order`. Every published page has sections, and
generation fails a route with none. A guidance page links the API part that owns a fact with the
prop as the link text, such as ``[`isPending`](/components/button#api-button)``, and keeps the rule
in the prop's JSDoc. Reserve lower camel case code spans for linked props, including
assignments. Quote string values inside the span, write calls with parentheses and qualify option
members such as `options.getRowName`. Generation fails a link that `read_doc` cannot resolve, and a prop the part has
no row for. Each comparison is one demo in the page's `demos` folder, rendered as
`<Demo page="/route">` with the `file` its children are imported from, staging real Fuse
components, several instances where it compares them. The demo file holds the Fuse setup it shows, because Code view and
the markdown twin print that file alone; only fixture data may sit in a module beside it. A
comparison demo frames each case in a `DoDontCard`, each a direct child of one `DoDontGrid`, both
from `src/components/do-dont-card.tsx`, and the Fuse setup of each case stays in the demo file. Its
grid takes `caseWidth="wide"` when a case cannot shrink to 15.5rem in the Branded preview, such as a
tab strip, a breadcrumb trail or a table. The page wraps that `<Demo level={3}>` and a tight bullet
list of its cases in one `<DoAndDont>`, one item per card in the cards' order, Do then Don't, pair
after pair. Each item is its card's caption: it may open with `Do`, `Don't` or a bold `**Do.**`,
which the caption drops, and must read as a sentence without that word. The markdown twin prints
the list as written.
A pattern lists its `covers` with `<ComponentsUsed />`.
Generate API artifacts and exports through their scripts, including after rebase.
Put implementation rationale beside its owner. Track unresolved work as GitHub
issues, never in a `TODO.md` or other backlog file, and cite the issue number
where code or docs point at open work.
Change these instructions when durable working conventions change.

## Tests

Every new or changed test passes the authoring gate in
[the test-audit skill](.agents/skills/test-audit/SKILL.md#authoring-gate), and its
answers go in the PR's Test value section. A fix gets a test only when one passes the
gate; screenshots and recordings prove visual and motion changes.

Absolutely no tautological tests. Assert behavior against independently defined
expectations. Never compute expected results with the implementation under test
or merely assert that mocks return their configured values. A cross-check between
two representations that must agree is not tautological: name the unit under test
and the oracle its output must reproduce (the CSS emitter's rules against the
composed theme map, a recipe's slots against the upstream recipe it forwards).

A test that flakes is made deterministic or deleted in the same change, never rerun or retried.
When a browser test in `fuse` or `fuse-effect` fails, `packages/fuse/test/failure-capture.ts`
saves its page's DOM and a Playwright trace beside Vitest's screenshot, and CI uploads all three.
Every `afterEach` there starts with `await saveFailure(task)` unless it calls only `vi.*`, as
`fuse/save-failure-first` checks, and a test tears down in one or in `onTestFinished`, never in a
`finally`.
Each test lands in one project; reach for the cheapest that can go red:

- `unit` (Node, Europe/Oslo): pure logic, property tests, recipe cross-checks.
- `browser` (Chromium): one file per component for roles, names, keys, value, Field wiring and focus, through the shared role/label helpers.
- `browser-engines` (`*.engines.browser.test.*`, Chromium and WebKit): only formatted text, hydration, input events whose shape differs by engine, such as Safari's IME-ending Enter, and placement an engine resolves on its own, such as WebKit's static position for an absolutely placed icon right to left.
- `browser-clipboard` (`*.clipboard.browser.test.tsx`): real-clipboard files, one at a time.
- `*.test-d.tsx` (`test:types`): public type constraints.
- Docs `server` (against the production build): name a docs test that makes requests to the docs app or reads its production build `*.server.test.ts`. Docs `unit` runs without a Next.js build.
- Docs `browser` (against the e2e build): `test/routes.browser.test.ts` renders every route error-free and axe-clean in Chromium; one file each covers the landing, studio, theme picker and ⌘K flows.

Write a mechanical source contract, a test shape included, as a rule in
`tooling/oxlint-plugin-fuse`, with a valid/invalid rule test. While editing, run
`vitest related <files> --run --project unit` in the owning package. In `apps/docs`, run
`pnpm exec turbo run generate --filter=docs` first, because unrelated suites import generated
output; `vitest run --project unit <file>` runs a pure test before generation. Lint through
`pnpm lint`, which first builds what the type-aware rules read, then runs `lint:oxlint` and
`lint:effect`. `lint:oxlint` checks inherited props in a separate process before the main
type-aware pass to keep memory use low when TypeScript starts. `lint:effect` runs the
`@effect/tsgo` rules from `tooling/typescript/effect.json`. A direct `oxlint` needs those outputs
and `OXLINT_TSGOLINT_PATH=node_modules/.bin/tsrs-lint`.
An `@effect-diagnostics` directive that turns a rule off carries a `-- reason`, as a disable does.
`@effect/tsgo` ships no musl build, so develop on macOS or glibc Linux, as CI and the docs image do.
Before review, run `pnpm check`. For the CI tasks and packed comparison locally, run
`pnpm ci:checks` with the target fetched. It defaults to `origin/main`. Pass the target
for a stacked PR, as in `pnpm ci:checks origin/parent`. The comparison includes local edits. For docs-app
behavior, run `pnpm exec turbo run build:e2e --filter=docs`, then
`pnpm --filter docs test:e2e test/<file>`.
For exports, packaging or dependencies, run `package:check` and `test:packed-consumer`,
and clear Vitest's `tsconfig.tmp.tsbuildinfo` before trusting type tests.

## Task references

Before starting a new component, a new public API or a change to public behavior, read
[the agreed-scope rule](CONTRIBUTING.md#agreed-scope).
Before opening a PR, read [CONTRIBUTING.md](CONTRIBUTING.md) in full. Write the PR body
from [the PR template](.github/pull_request_template.md), filling each section, in place
of any generic summary format, and attach the screenshots CONTRIBUTING.md asks for.
Apply every label from the [contribution flow](README.md#contribution-flow) that fits.
Take PR screenshots with `pnpm shots`; read [its README](tooling/pr-shots/README.md) first.
For release or changeset work, read [scripts/RELEASE.md](scripts/RELEASE.md).
For palette changes, read the [consumer contrast exceptions](<apps/docs/src/app/(docs)/accessibility/page.mdx>).
For a component docs page or its demos, read [the fuse-component-page skill](.agents/skills/fuse-component-page/SKILL.md).
For porting a React Fuse component to fuse-effect, read [the port-fuse-react-component-to-fuse-effect skill](.agents/skills/port-fuse-react-component-to-fuse-effect/SKILL.md).
For JSDoc in `packages/fuse` or `packages/fuse-effect`, read [the fuse-jsdoc skill](.agents/skills/fuse-jsdoc/SKILL.md).
For theme vocabulary, read [CONTEXT.md](CONTEXT.md).
For Figma variable sync, read [the fuse-figma README](packages/fuse-figma/README.md).
