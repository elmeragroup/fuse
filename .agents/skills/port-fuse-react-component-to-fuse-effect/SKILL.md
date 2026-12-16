---
name: port-fuse-react-component-to-fuse-effect
description: Port one React Fuse component to fuse-effect, from core extraction to parity and the packed consumer.
disable-model-invocation: true
---

# Port a React Fuse component to fuse-effect

These steps take one component from `packages/fuse/src/components/<name>` to `packages/fuse-effect/src/<name>.ts`. The "Effect UI shapes and contracts" section of `AGENTS.md` owns the shapes and the contracts. This skill orders the work, names the exemplar to copy and the helper that meets each contract, and lists the gates. Run every command from the repo root unless a step names a package.

## 1. Read the React component

Read the component's modules, its tests and its docs page under `apps/docs/src/app/(docs)/components/<name>`.

Done when you have listed every part with its `data-slot`, every prop with its default, the state it holds, the strings it reads, the density role of each part and the behaviors its tests pin.

## 2. Extract what both renderers share into core

Move each framework-free module the port needs into `packages/fuse-core/src`, under the path it had in `packages/fuse/src`: recipes, variants, class helpers, density roles and string tables. Point React Fuse at the moved module and delete the copy in `fuse`. Core stays private and imports no framework.

A part's density role lives in `packages/fuse-core/src/theme/tokens/density-roles/<name>.ts`. After changing one, run `pnpm --filter @elmeragroup/fuse-core generate:density-roles`.

Done when React Fuse and the Effect port import every shared fact from `@elmeragroup/fuse-core`, and `vitest related <moved files> --run --project unit` passes in `packages/fuse`.

## 3. Check the kit and the existing ports

List the kit's modules with `ls packages/fuse-effect/node_modules/effect/dist/ui/kit`, and read the `.d.ts` of any module that overlaps the component. Where the kit has a module, wrap it, and keep its names, parts, messages and identity. Record each difference from React Fuse's model in the module JSDoc.

Grep `packages/fuse-effect/src` for a port that already solves the same problem before writing a new pattern, such as `rg -l "from \"effect/ui/kit\"" packages/fuse-effect/src` for kit wrappers or `rg -n "makeLocaleReader" packages/fuse-effect/src` for readers.

Done when you can name the kit module you wrap, or state that the kit has none.

## 4. Pick the shape

Copy the exemplar of the shape that fits. No rule in `oxlint.config.ts` exempts an exemplar of shapes 1 to 5. Shape 6 walks the nodes of its own composition through `internal/data-table-content.ts` and `internal/filter-bar.ts`, which `EFFECT_NODE_BUILDERS` lists. A new widget earns an entry there only for a walk over nodes Fuse made.

| Shape | Pick it when | Signature | Exemplars in `packages/fuse-effect/src` |
|---|---|---|---|
| 1. Kit view function wrapper | The kit draws the component as one view function. | `Name(h, options)` returns the kit call. | `button.ts`, `switch.ts`, `separator.ts` |
| 2. Kit headless component wrapper | The kit has a headless component with a `view` over its parts. | `Name(h, { ...kit, view })` returns the kit call, or a reader around it, as `dialog.ts` returns its `OverlayExclusionReader`. | `collapsible.ts`, `dialog.ts`, `accordion.ts`, `sheet.ts` |
| 3. Kit Schema factory wrapper | The kit builds the component from a value Schema. | `make<Name>({ value })` with a string default. | `tabs.ts`, `select.ts`, `radio-group.ts` |
| 4. Stateless markup | The kit has no module and the component holds no state and reads no provider. | A namespace of `(h, { element?, ... })` functions that each return the styled builder. | `card.ts`, `empty.ts`, `frame.ts`, `description-list.ts`, `alert.ts` |
| 5. Fuse headless component | The kit has no module and the component holds state or sends messages. | `Html.component` whose `parts` are `p.part` layers. | `carousel.ts` with `internal/carousel-core.ts`, `search-field.ts` |
| 6. Widget over a state engine | The component drives a table engine and its own composition. | `DataTable` and `DataTableFilter`. | `data-table.ts`, `data-table-filter.ts` |

In shape 4, a part with one tag types `element` as `TagBuilder<Msg, R, Tag>` and draws on `options.element ?? h.<tag>`, as `frame.ts` does. A part that takes any tag, or one of a few tags such as a heading, comes from `elementPart` in `internal/element-part.ts`, whose last type argument names the tags, as `card.ts` and `alert.ts` do. Both take the three call forms: with no `element` the part returns the default tag's builder, with one it returns that builder's type, and with `element?: B | undefined` it returns either, so the consumer's builder keeps its own type without a cast. Add each form to the module's signature test.

Done when the module's first JSDoc line and its exports match one row.

## 5. Write the module against the contracts

Meet each contract of `AGENTS.md` through its helper, and let its rule catch a slip.

- **Styling the consumer's builder.** Draw every part through `packages/fuse-effect/src/internal/styled.ts`: `styled` for the recipe and the attributes, `attributed` for attributes alone, where an `undefined` value removes one, `withForward` to read the attributes the consumer chained and append decorative markup, `withFinished` to read the element after the consumer's own `forward` hooks, such as a default that yields to a consumer's `disabled(false)` or children, `decorativeElement` and `decorativeVoidElement` for that markup, and `guardAriaDisabled` for a link or button marked `aria-disabled`. A decorative Phosphor glyph comes from `decorativeIcon` in `internal/phosphor-icon.ts`. Narrow a builder through these helpers alone. `fuse/no-effect-type-assertion`, `fuse/no-effect-element-builder-check`, `fuse/no-effect-owned-access`, `fuse/no-effect-vnode-build` and `fuse/no-effect-vnode-weak-channel` fail a cast or an `instanceof` check outside `internal/styled.ts`, an `.owned` read, a `View.build`, `View.children` or `View.toNode` call, and a `WeakMap` or `WeakSet` keyed by a view value.
- **Drawing a button.** Draw any part that looks like Fuse's button through `internal/button-surface.ts`: `buttonStatus` resolves the disabled, focusable and pending options into one state, `drawButton` draws the recipe and that state's attributes on any builder a kit part takes, and `nativeButtonAttributes` writes the native state where the kit's `Button` does not draw the element, as the toast's action and ActionBar's button do.
- **Substituting a kit part.** Wrap each kit part a Fuse part decorates with `View.wrapPart`, so it takes every builder the kit part takes and keeps its `"~R"`. Add each kit-backed component's parts to `packages/fuse-effect/test/signatures/parts-compat.test-d.ts`. Every row there must read `never`.
- **Behavior on the consumer's builder.** Put an `onMount` or `on` for a consumer's builder in a `p.part` layer, so the consumer's own `onMount` keeps its slot. Pick the helper from `internal/element-mount.ts` by what the behavior sends:
  - It sends nothing and needs nothing from the view: `mountPart(name, elementMount(...))`, as `StillPointerGuard` in `internal/still-pointer-guard.ts` does.
  - It sends the consumer a message: a `Html.component` of the module's own with a `p.part` that takes the message, as `PagePresses` in `pagination.ts` and `SearchFieldOwner` in `search-field.ts` do.
  - It sits on a builder Fuse made, such as `h.div`: chain `onMount` with a `listenerMount` or `onceMount`, or `on`, on that builder directly, as `WatchScrollStop` in `internal/table-root.ts` does.

  `fuse/no-consumer-layer-behavior` fails an `onMount` or `on` chained on a consumer's builder.
- **Layers inside a kit view.** Write the kit call's options inline, with one spread of a binding, such as `...kit`, before `view`. Spread `failureBoundary(kit)` from `internal/failure-boundary.ts`, called with that binding, into the inline options of every Fuse layer drawn in its `view`, such as `Positioner` or a `mountPart` component, and set no `fallback`, `onFailure` or spread after it. The layer runs the consumer's view, so without the pair a throw there leaves it blank and the consumer's `fallback` and `onFailure` never run. A helper the view calls that draws such layers takes the same options, `(h, { ...failureBoundary(kit), view, … })`, as `menuFrame` in `internal/kit-overlay-frame.ts` does, and a seam test in `test/failure-boundary.test.ts` covers the layers inside it. Let the kit call infer its type arguments, and annotate what returns the kit call with the kit call's `ReturnType`, so the public type keeps the kit's requirements: the wrapper, as `collapsible.ts` does, a binding it returns, as `field.ts` does, or the reader's `view`, as `select.ts` does. `fuse/no-effect-unforwarded-failure` fails a layer or helper that a kit call's `view` draws without that forward, and options or a `view` it cannot read as written. Write each layer's options inline in its call. Pass the kit call's `view` as an inline function, a `const` bound to one, or the consumer's view passed through as a parameter or a destructured key, with no default. Bind the spread binding once, as a parameter, a `const` or a rest element whose pattern takes out neither `fallback` nor `onFailure`, and write neither it nor the kit options after declaring them.
- **Reading a locale or a provider.** Make the reader once at module scope with `makeLocaleReader("<Name>")` from `internal/locale-reader.ts`, or `makeOverlayExclusionReader("<Name>")` from `internal/overlay-exclusion.ts`, named after the module. A stateful wrapper returns its reader around the kit call on every render, so a locale or label change does not remount it. Keep a `shares` or `reads` reader that re-renders on its own outside a kit component's `view`. `fuse/reader-family` fails a reader made elsewhere or named after another module.
- **Shortcuts.** Draw a shortcut that renders several parts, such as `dialog.content`, from the same decorated parts the consumer receives.

Done when `pnpm lint` passes with no new entry in `EFFECT_UI_BASELINE` in `oxlint.config.ts`, and none in `EFFECT_NODE_BUILDERS` outside a shape 6 walk.

## 6. Check the cross-cutting guards

Check each guard against the React component and its tests:

1. **Density and slots.** Each part writes the `data-slot` React Fuse writes and the density role core declares. Pass a slot through `styled`'s attributes, or through `defaultSlot` to keep a slot an inner part wrote. Never write an attribute whose value may be `undefined`.
2. **Locale and strings.** Strings come from core's string tables through the locale reader. A string the consumer passes wins over the dictionary default.
3. **Focus, overlays and motion.** Focus moves as React Fuse moves it. An overlay draws nothing inside an `OverlayExclusion` scope, through its overlay exclusion reader. Motion respects reduced motion, and every target keeps the 24px floor at both densities.
4. **Form and Field wiring.** A control joins a `Field` when the consumer draws it on the field's `control` part, such as `field.control(h.button)`, as `checkbox.ts` documents. A disabled `<button>` takes native `disabled` unless React Fuse keeps it focusable, in which case pass the kit's `focusableWhenDisabled`. A `<button>` gets `type="button"` unless the consumer names its own `type`.
5. **Server rendering and hydration.** Keep module scope free of mutable state and DOM registries. Take an id from the reader's `id`, which is the same on every render, and give each repeated child a `key`. Add an `*.engines.browser.test.ts` file when text formatting or input events differ between Chromium and WebKit.

Done when each guard holds or the module JSDoc records the difference.

## 7. Verify

1. Write the module JSDoc under the `fuse-jsdoc` skill, with its `**Compatibility with React Fuse**` and `**Decided differences from React Fuse**` records.
2. Run `pnpm --filter @elmeragroup/fuse-effect generate:exports`, which writes `packages/fuse-effect/src/index.ts`.
3. Add `packages/fuse-effect/test/signatures/<name>.test-d.ts` for each public type constraint, then run `pnpm --filter @elmeragroup/fuse-effect type-check`, which compiles the signature tests.
4. Run `pnpm --filter @elmeragroup/fuse-effect build`. The browser tests and the parity app import `dist/styles.css` and `dist/themes.css`, so a stale or missing build fails them or tests old CSS.
5. Write `packages/fuse-effect/test/<name>.browser.test.ts` from React Fuse's browser test, through the authoring gate of `.agents/skills/test-audit/SKILL.md`. Run `pnpm --filter @elmeragroup/fuse-effect test` and `pnpm --filter @elmeragroup/fuse-effect test:browser`.
6. Add the parity fixture pair `apps/fuse-parity/test/fixtures/effect/<name>.ts` and `apps/fuse-parity/test/fixtures/react/<name>.tsx`, the case `apps/fuse-parity/test/parity/cases/<name>.ts`, and the entry in `apps/fuse-parity/test/gallery/registry.ts`. Run `pnpm --filter @elmeragroup/fuse build` first, since the parity app's stylesheets import `@elmeragroup/fuse/styles.css` from its `dist`. Then run `pnpm --filter fuse-parity type-check` and `pnpm --filter fuse-parity exec vitest run test/parity.browser.test.ts test/consumer-class.browser.test.ts`.
7. Add the packed family `packages/fuse-effect/test/packed-consumer/app/families/<name>.ts` and its check `packages/fuse-effect/scripts/packed-checks/<name>.ts`. Run `run pack`, `package:check` and `test:packed-consumer` through `pnpm --filter @elmeragroup/fuse-effect`, after a fresh `build` if a step since step 4 changed `src`. Write `run pack`, because a bare `pack` runs pnpm's own command.
8. Run `pnpm lint` and `pnpm format:check`.

Done when every command above exits 0 on the same tree.
