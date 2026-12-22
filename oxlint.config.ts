import { fileURLToPath } from "node:url";
import { defineConfig } from "oxlint";

import props from "./oxlint.props.config.ts";
import { outsideDirectory } from "./tooling/oxlint-plugin-fuse/src/rules/restricted-imports.ts";
import type {
  RestrictedImportsOptions,
  RestrictedModule,
} from "./tooling/oxlint-plugin-fuse/src/rules/restricted-imports.ts";

/*
 * The repo's lint config. Each import restriction is defined once below and composed into the
 * overrides that need it: an override's options replace the inherited ones, so an override that
 * keeps a restriction lists it again, and composing from one definition keeps those lists from
 * drifting apart.
 *
 * This file depends on oxlint's TypeScript config format (`oxlint.config.ts` with `defineConfig`),
 * which oxlint 1.93 marks experimental and loads only under the Node runtime (the JS plugins below
 * need Node too). Composition needs it: JSON cannot share one definition between overrides, so a
 * `.oxlintrc.json` would have to copy each restriction into every override that keeps it.
 *
 * On an oxlint upgrade, check that:
 * - `oxlint --print-config` still resolves this file, with every override's rules and options;
 * - the `defineConfig` types still accept the shapes below (`pnpm type-check:scripts`);
 * - `pnpm lint` still rejects a deep `packages/fuse/src` import from an app and a
 *   `writeSourceExports` access in `packages/fuse/scripts/build.ts`, static and dynamic;
 * - the catalog's `@effect/tsgo` supports the new oxlint, since `pnpm lint:effect` runs its
 *   patched build of the installed one.
 */

/**
 * The Effect UI renderer's internal modules that build nodes by hand, for `fuse/no-effect-vnode-build`.
 * Each draws or walks nodes Fuse made itself, or builds an element only to draw it. Upstream debt
 * goes in `EFFECT_UI_BASELINE` instead.
 */
const EFFECT_NODE_BUILDERS: ReadonlyArray<string> = [
  // Walk nodes Fuse made: DataTable's and DataTableFilter's walks over their own composition.
  "packages/fuse-effect/src/internal/view-tree.ts",
  "packages/fuse-effect/src/internal/data-table-content.ts",
  "packages/fuse-effect/src/internal/filter-bar.ts",
  // Builds ConfirmButton's label to find its runs of text, which it draws whole as the children.
  "packages/fuse-effect/src/internal/confirm-button-label.ts",
];

/** The Effect UI contract rules a baseline entry turns off. */
type EffectUiRule =
  | "fuse/no-effect-type-assertion"
  | "fuse/no-effect-owned-access"
  | "fuse/no-effect-reader-in-kit-view"
  | "fuse/no-effect-unforwarded-failure"
  | "fuse/no-effect-element-builder-check"
  | "fuse/no-effect-vnode-build"
  | "fuse/no-effect-vnode-weak-channel"
  | "fuse/no-consumer-layer-behavior";

/**
 * The modules that still break an Effect UI contract rule, by rule, each a path relative to the
 * repo root. Every entry is upstream debt, which a later `effect/ui` release lets Fuse pay.
 */
type EffectUiBaseline = Readonly<Record<EffectUiRule, ReadonlyArray<string>>>;

const EFFECT_UI_BASELINE: EffectUiBaseline = {
  // Upstream debt (#1433): `effect/ui`'s calendar day exposes no state on its part, so
  // `calendar-grid.ts` reads a built kit day back through a cast and an element-builder check.
  "fuse/no-effect-type-assertion": ["packages/fuse-effect/src/internal/calendar-grid.ts"],
  "fuse/no-effect-owned-access": [],
  "fuse/no-effect-reader-in-kit-view": [],
  "fuse/no-effect-unforwarded-failure": [],
  "fuse/no-effect-element-builder-check": ["packages/fuse-effect/src/internal/calendar-grid.ts"],
  "fuse/no-effect-vnode-build": [
    // Upstream debt (#1434): an `effect/ui` `forward` hook adds children only after the consumer's,
    // so `timeline-status.ts` builds a timeline item to put its hidden status text before its
    // children, for a screen reader to read the status before the title, and
    // `range-calendar-grid.ts` builds its root to put its prompt before the root's children.
    "packages/fuse-effect/src/internal/timeline-status.ts",
    "packages/fuse-effect/src/internal/range-calendar-grid.ts",
    // Upstream debt (#1433): `effect/ui`'s calendar day exposes no state on its part, so
    // `calendar-grid.ts` edits the day and the cell `editBuilt` built and builds a kit day to read
    // its state back.
    "packages/fuse-effect/src/internal/calendar-grid.ts",
  ],
  "fuse/no-effect-vnode-weak-channel": [],
  "fuse/no-consumer-layer-behavior": [],
};

/** One override per baselined rule, which turns the rule off in its baseline's modules. */
function effectUiBaseline(baseline: EffectUiBaseline) {
  return Object.entries(baseline).flatMap(([rule, files]) =>
    files.length === 0 ? [] : [{ files: [...files], rules: { [rule]: "off" as const } }]
  );
}

/** One `no-restricted-imports` path entry. */
type RestrictedPath = {
  readonly name: string;
  readonly message: string;
  readonly importNames?: string[];
  readonly allowImportNames?: string[];
  readonly allowTypeImports?: boolean;
};

/** One `no-restricted-imports` pattern entry, a gitignore-style group of specifiers. */
type RestrictedPattern = {
  readonly group: string[];
  readonly message: string;
  readonly allowTypeImports?: boolean;
};

const LOCALIZED_STRING_DICTIONARY: RestrictedPath = {
  name: "@internationalized/string",
  importNames: ["LocalizedStringDictionary"],
  allowTypeImports: true,
  message:
    "Assemble dictionaries with createStringDictionary; do not construct LocalizedStringDictionary outside the factory.",
};

const TANSTACK_TABLE: RestrictedPath = {
  name: "@tanstack/react-table",
  allowTypeImports: true,
  message:
    "Import only types from the optional TanStack peer. Plain parts render through table.FlexRender and read structural slices; only the data-table contexts, the table hook factory and their tests call into TanStack.",
};

const TANSTACK_VIRTUAL: RestrictedPath = {
  name: "@tanstack/react-virtual",
  allowTypeImports: true,
  message:
    "Import only types from the optional virtualizer peer. Only the command-virtual list calls into TanStack Virtual, so the core command entry never loads it.",
};

const BASE_UI_COMBOBOX: RestrictedPath = {
  name: "@base-ui/react/combobox",
  allowTypeImports: true,
  message:
    "Import Combobox from the @base-ui/react package root. The subpath type-checks but crashes at runtime with a null React context.",
};

const BASE_UI_AUTOCOMPLETE: RestrictedPath = {
  name: "@base-ui/react/autocomplete",
  allowTypeImports: true,
  message:
    "Import Autocomplete from the @base-ui/react package root. It shares the combobox internals, so the subpath type-checks but crashes at runtime with a null React context.",
};

/** One `no-restricted-imports` option: its path entries and its pattern entries. */
type ImportRestrictions = {
  readonly paths: ReadonlyArray<RestrictedPath>;
  readonly patterns: ReadonlyArray<RestrictedPattern>;
};

/**
 * tailwind-variants under one message, as path entries for its root and `/lite` and one pattern for
 * every other subpath, `/dist/*` included. Types stay importable, since they emit no code. Each
 * value either bundles tailwind-variants' own merge engine, a second copy beside tailwind-merge
 * that merges differently, or joins classes without merging. `/lite` is a path entry so the module
 * that builds a `tv` can import its factories.
 */
function tailwindVariants(message: string): ImportRestrictions {
  return {
    paths: ["tailwind-variants", "tailwind-variants/lite"].map((name) => ({
      name,
      allowTypeImports: true,
      message,
    })),
    patterns: [
      {
        group: ["tailwind-variants/**", "!tailwind-variants/lite"],
        allowTypeImports: true,
        message,
      },
    ],
  };
}

/** The restrictions with the named lite factories allowed, for the module that builds a `tv`. */
function allowLiteFactories(restrictions: ImportRestrictions, names: string[]): ImportRestrictions {
  return {
    ...restrictions,
    paths: restrictions.paths.map((path) =>
      path.name === "tailwind-variants/lite" ? { ...path, allowImportNames: names } : path
    ),
  };
}

const TAILWIND_VARIANTS = tailwindVariants(
  "Import tv from styles/tv and cn from styles/cn. Both merge with Fuse's one tailwind-merge instance, so a consumer's rounded-* class replaces rounded-inner in a recipe."
);

/** The docs app's `tv` and `cn` in `src/lib/tv.ts` merge with tailwind-merge's default instance. */
const DOCS_TAILWIND_VARIANTS = tailwindVariants(
  "Import tv and cn from src/lib/tv. They merge with tailwind-merge, so the docs app loads one merge engine."
);

/** Every library module's import restrictions. */
const LIBRARY_IMPORTS: ImportRestrictions = {
  paths: [
    LOCALIZED_STRING_DICTIONARY,
    TANSTACK_TABLE,
    TANSTACK_VIRTUAL,
    BASE_UI_COMBOBOX,
    BASE_UI_AUTOCOMPLETE,
    ...TAILWIND_VARIANTS.paths,
  ],
  patterns: TAILWIND_VARIANTS.patterns,
};

/**
 * The package build never reaches the writer of the tracked source exports, statically or
 * dynamically, under any spelling of its module's path: the exports-map drift gate compares
 * against a fresh generation, so it cannot see a build that rewrites them.
 */
const SOURCE_EXPORT_WRITER: RestrictedModule = {
  pattern: "(?:^|/)packages/fuse/scripts/generate-exports(?:\\.[cm]?[jt]sx?)?$",
  names: ["writeSourceExports"],
  message:
    "the package build leaves the tracked package.json exports and root barrel alone; only the exports script writes them, and the exports-map drift gate cannot see a build that rewrites them.",
};

/** Apps consume Fuse through its package exports, never its source. */
const APP_DEEP_IMPORT: RestrictedModule = {
  pattern: "(?:^|/)packages/fuse/src(?:/|$)",
  message:
    "apps consume @elmeragroup/fuse through its package exports, the way a consumer does; a deep import of packages/fuse/src skips the build and its exports map.",
};

/**
 * Every landing link is a plain anchor. A theme pick writes the address through Next's patched
 * `replaceState`, which discards a client navigation still loading its route (#1046).
 */
const LANDING_NEXT_LINK: RestrictedModule = {
  pattern: "^next/link(?:\\.js)?$",
  message:
    "every landing link is a plain anchor, because a theme pick discards a client navigation still loading its route (#1046).",
};

const LANDING_ROUTER: RestrictedModule = {
  pattern: "^next/navigation(?:\\.js)?$",
  names: ["useRouter"],
  message:
    "landing files never import useRouter. Every landing link is a plain anchor, because a theme pick discards a client navigation still loading its route (#1046). To open another page, call window.location.assign(), or window.location.replace() to replace the current history entry.",
};

const DOCS_CHROME_SIDEBAR_MESSAGE =
  "docs chrome never composes the library Sidebar; only the Sidebar page's demos, the landing's app-shell demo and the blocks' demos demonstrate it.";

/** Docs chrome never composes the library Sidebar. */
const DOCS_CHROME_SIDEBAR: ReadonlyArray<RestrictedModule> = [
  { pattern: "^@elmeragroup/fuse/sidebar$", message: DOCS_CHROME_SIDEBAR_MESSAGE },
  { pattern: "^@elmeragroup/fuse$", names: ["Sidebar"], message: DOCS_CHROME_SIDEBAR_MESSAGE },
];

const TEMPORAL_POLYFILL: RestrictedModule = {
  pattern: "(?:^|/)temporal-polyfill(?:\\.[cm]?[jt]sx?)?(?:/|$)",
  message:
    "the polyfill replaces Intl.DateTimeFormat when it installs, so only the opt-in temporal-polyfill entry loads it.",
};

const COLOR_PACKAGE: RestrictedModule = {
  pattern: "^@elmeragroup/color(?:/|$)",
  message:
    "the Temporal core's declarations stay self-contained; @elmeragroup/color is a dev dependency published files may not import.",
};

/**
 * `@elmeragroup/fuse` and the core it inlines import no Effect, type imports included: the package
 * does not depend on `effect`, so a declaration that names it would not resolve for a consumer.
 * `@elmeragroup/fuse-effect` is the renderer that depends on Effect.
 */
const EFFECT_IN_PUBLISHED: RestrictedModule = {
  pattern: "^(?:effect|@effect/[^/]+)(?:/|$)",
  message:
    "@elmeragroup/fuse does not depend on effect, so its published code and declarations may not name it.",
};

/**
 * Core is framework-free, so both renderers can inline it: no React, no Base UI, no React icon or
 * table package, type imports included. It never imports a renderer either.
 */
const CORE_FRAMEWORK_FREE: ReadonlyArray<RestrictedModule> = [
  {
    pattern: "^(?:react|react-dom|@base-ui/react|@phosphor-icons/react|@tanstack/react-[^/]+)(?:/|$)",
    message:
      "@elmeragroup/fuse-core is framework-free, so both renderers can inline it. Keep React code in @elmeragroup/fuse.",
  },
  {
    pattern: "^@elmeragroup/fuse(?:-effect)?(?:/|$)",
    message: "@elmeragroup/fuse-core is the renderers' base, so it imports neither renderer.",
  },
];

/** The overlay classes only core's `overlay-classes.ts` spells, for both renderers. */
const OVERLAY_OWNED_TOKENS = {
  owner: "fuse-core's components/overlay/overlay-classes.ts",
  spellings: [
    "z-50",
    "z-60",
    "origin-(--transform-origin)",
    "text-xl font-medium",
    "bg-popover text-popover-foreground",
    "bg-dialog text-dialog-foreground",
    "shadow-md ring-1 ring-foreground/10",
  ],
};

/** The overlay spellings, and the menu-row spellings both renderers' menus take from core. */
const OVERLAY_AND_MENU_OWNED_TOKENS = {
  ...OVERLAY_OWNED_TOKENS,
  superseded: [
    {
      spelling: "pointer-events-none absolute right-2 flex items-center justify-center",
      replacement: "menuItemIndicatorClass from fuse-core's components/overlay/menu-row-classes.ts",
    },
    {
      spelling: "-mx-1 my-1 h-px bg-border",
      replacement: "menuSeparatorClass from fuse-core's components/overlay/menu-row-classes.ts",
    },
  ],
};

/** `@elmeragroup/fuse-effect` renders through Effect UI, with no React in its tree. */
const EFFECT_RENDERER_NO_REACT: ReadonlyArray<RestrictedModule> = [
  {
    pattern: "^(?:react|react-dom|@base-ui/react|@phosphor-icons/react|@tanstack/react-[^/]+)(?:/|$)",
    message:
      "@elmeragroup/fuse-effect renders through Effect UI and depends on no React; a React import would put React in its consumers' tree.",
  },
  {
    pattern: "^@elmeragroup/fuse(?:/|$)",
    message:
      "@elmeragroup/fuse-effect shares Fuse's base through @elmeragroup/fuse-core, never the React renderer.",
  },
];

/**
 * d3 in the Effect UI renderer. Its charts draw from fuse-core's chart modules, which own every d3
 * call both renderers share, so a scale or a shape built here would drift from React Fuse's.
 */
const EFFECT_RENDERER_NO_D3: RestrictedModule = {
  pattern: "^d3-[^/]+(?:/|$)",
  message:
    "@elmeragroup/fuse-effect draws charts from fuse-core's chart modules, which own every d3 call, so both renderers place marks alike. Add the helper to fuse-core instead.",
};

/**
 * `tailwind-variants-3` is a dev-only alias of tailwind-variants 3.3.1, the oracle of the recipe
 * differential test until #1260 removes it. Tests may import it. Published source and the apps may
 * not, type imports included. The published package does not depend on it, so a declaration that
 * names it would not resolve for a consumer, and no app installs it.
 */
const TAILWIND_VARIANTS_ORACLE: RestrictedModule = {
  pattern: "^tailwind-variants-3(?:/|$)",
  message:
    "tailwind-variants-3 is the dev-only oracle of one test (#1260); the published package does not depend on it, and no app installs it.",
};

/**
 * Restrictions for every landing file. The broad landing override and the app-shell override both
 * use this list, because a later override replaces the rule's options rather than adding to them.
 */
const LANDING_IMPORTS: ReadonlyArray<RestrictedModule> = [
  APP_DEEP_IMPORT,
  LANDING_NEXT_LINK,
  LANDING_ROUTER,
  TAILWIND_VARIANTS_ORACLE,
];

/** The curated icons import Phosphor's per-icon SSR modules only. */
const PHOSPHOR_SSR_ONLY: ReadonlyArray<RestrictedModule> = [
  {
    pattern: "^@phosphor-icons/react(?:/ssr)?$",
    message:
      "the package root and its ssr barrel load every icon. Import the one icon's module from @phosphor-icons/react/dist/ssr/<Name>, so /icons stays server-safe and per-icon.",
  },
  {
    pattern: "^@phosphor-icons/react/dist/csr(?:/|$)",
    message:
      "csr modules run only on the client. Import from @phosphor-icons/react/dist/ssr/<Name>, so a server component can render the icon.",
  },
  {
    pattern: "^lucide-react(?:/|$)",
    message: "the curated icons are Phosphor's, through the generated per-icon adapters.",
  },
];

/**
 * tooling/infra can move to its own repository at any time. Lint fails a file in it, tests included,
 * that imports an `@elmeragroup/*` specifier or a relative path that resolves outside its folder.
 */
const INFRA_BOUNDARY: ReadonlyArray<RestrictedModule> = [
  {
    pattern: "^@elmeragroup/",
    message: "tooling/infra imports no workspace package, so it can move to its own repository.",
  },
  {
    pattern: outsideDirectory(fileURLToPath(new URL("tooling/infra", import.meta.url)).replaceAll("\\", "/")),
    message:
      "a relative import in tooling/infra stays inside the package, so it can move to its own repository.",
  },
];

/** The restrictions with one path entry left out, for the module that owns what it restricts. */
function without(restrictions: ImportRestrictions, owned: RestrictedPath): ImportRestrictions {
  return { ...restrictions, paths: restrictions.paths.filter((path) => path !== owned) };
}

/** The `no-restricted-imports` setting for a set of restrictions. */
function restrictImports(
  restrictions: ImportRestrictions
): ["error", { paths: RestrictedPath[]; patterns: RestrictedPattern[] }] {
  return ["error", { paths: [...restrictions.paths], patterns: [...restrictions.patterns] }];
}

/**
 * The `fuse/restricted-imports` setting for a set of modules. Library overrides skip test files,
 * which may import what they check; app overrides check them too.
 */
function restrictModules(
  modules: RestrictedImportsOptions["modules"],
  tests: NonNullable<RestrictedImportsOptions["tests"]> = "skip"
): ["error", RestrictedImportsOptions] {
  return ["error", { modules, tests }];
}

/** A fake-clock helper the published test rules recognize, and the clock APIs it fakes. */
type FakeClockHelper = { name: string; fakes: string[] };

/** The repo's fake clock: `useFakeTimeouts()` (`packages/fuse/test/animation-frames.ts`) fakes `setTimeout` only. */
const FAKE_CLOCK_HELPERS: FakeClockHelper[] = [{ name: "useFakeTimeouts", fakes: ["setTimeout"] }];

/**
 * `tests/no-fixed-delay` with the repo's helpers. `wait(ms)` (`packages/fuse/test/animation-frames.ts`)
 * spins on animation frames and `performance.now()`, which `useFakeTimeouts()` leaves alone, so it
 * waits for real under any fake timers.
 */
const NO_FIXED_DELAY: ["error", { realWaitHelpers: string[]; fakeClockHelpers: FakeClockHelper[] }] = [
  "error",
  { realWaitHelpers: ["wait"], fakeClockHelpers: FAKE_CLOCK_HELPERS },
];

/** `tests/no-wall-clock` with the repo's fake clock. */
const NO_WALL_CLOCK: ["error", { fakeClockHelpers: FakeClockHelper[] }] = [
  "error",
  { fakeClockHelpers: FAKE_CLOCK_HELPERS },
];

/**
 * The repository pass runs separately from the inherited-props checker. Starting
 * its native TypeScript process from a whole-workspace type-aware run can fail
 * with ENOMEM on Linux (#1467).
 */
export const repository = defineConfig({
  plugins: ["typescript", "oxc", "import", "unicorn"],
  jsPlugins: [
    "eslint-plugin-turbo",
    "@shadcn/lint",
    {
      name: "elmera",
      specifier: "@elmeragroup/internal/oxlint",
    },
    {
      name: "anti-slop",
      specifier: "@elmeragroup/internal/oxlint/anti-slop",
    },
    {
      name: "tests",
      specifier: "@elmeragroup/internal/oxlint/tests",
    },
    {
      name: "fuse",
      specifier: "./tooling/oxlint-plugin-fuse/src/plugin.ts",
    },
  ],
  categories: {
    correctness: "error",
  },
  rules: {
    "turbo/no-undeclared-env-vars": "error",
    "elmera/require-disable-reason": "error",
    "no-unused-vars": [
      "error",
      {
        argsIgnorePattern: "^_",
        varsIgnorePattern: "^_",
      },
    ],
    "typescript/no-unnecessary-parameter-property-assignment": "off",
    "typescript/no-misused-promises": [
      "error",
      {
        checksVoidReturn: {
          attributes: false,
        },
      },
    ],
    "typescript/no-unnecessary-condition": [
      "error",
      {
        allowConstantLoopConditions: true,
      },
    ],
    "typescript/no-non-null-assertion": "error",
    "typescript/dot-notation": "error",
    "typescript/prefer-find": "error",
    "typescript/prefer-regexp-exec": "error",
    "typescript/prefer-string-starts-ends-with": "error",
    "typescript/prefer-optional-chain": "error",
    "typescript/prefer-nullish-coalescing": "error",
    "typescript/no-explicit-any": "error",
    "typescript/no-unsafe-assignment": "error",
    "typescript/no-unsafe-member-access": "error",
    "typescript/no-unsafe-call": "error",
    "typescript/no-unsafe-return": "error",
    "typescript/no-unsafe-argument": "error",
    "typescript/no-empty-object-type": "error",
    "typescript/no-empty-function": "error",
    "typescript/require-await": "error",
    "typescript/promise-function-async": "off",
    "typescript/non-nullable-type-assertion-style": "error",
    "typescript/only-throw-error": "error",
    "typescript/restrict-template-expressions": "error",
    "typescript/no-floating-promises": "error",
    "typescript/no-unused-expressions": "error",
    "typescript/consistent-type-definitions": ["warn", "type"],
    "typescript/consistent-type-imports": [
      "warn",
      {
        prefer: "type-imports",
        fixStyle: "separate-type-imports",
      },
    ],
    "typescript/array-type": "off",
    "typescript/ban-types": "off",
    "typescript/prefer-readonly": "off",
    "typescript/no-duplicate-enum-values": "off",
    "typescript/no-misused-spread": "error",
    "typescript/no-meaningless-void-operator": "off",
    "typescript/require-array-sort-compare": "error",
    "no-constant-binary-expression": "error",
    "typescript/no-redundant-type-constituents": "error",
    "import/consistent-type-specifier-style": ["warn", "prefer-top-level"],
    "import/no-cycle": "error",
    "unicorn/filename-case": [
      "error",
      {
        case: "kebabCase",
        ignore: ["^[a-z]{2}-[A-Z]{2}\\."],
      },
    ],
    "unicorn/no-await-in-promise-methods": "off",
    "unicorn/no-empty-file": "off",
    "unicorn/no-invalid-fetch-options": "off",
    "unicorn/no-invalid-remove-event-listener": "off",
    "unicorn/no-new-array": "off",
    "unicorn/no-single-promise-in-promise-methods": "off",
    "unicorn/no-thenable": "off",
    "unicorn/no-unnecessary-await": "off",
    "unicorn/no-useless-fallback-in-spread": "off",
    "unicorn/no-useless-length-check": "off",
    "unicorn/no-useless-spread": "off",
    "unicorn/prefer-set-size": "off",
    "unicorn/prefer-string-starts-ends-with": "off",
    "anti-slop/no-chained-type-assertions": "error",
    "anti-slop/no-widen-then-assert": "error",
    "anti-slop/no-known-value-widening": "error",
    "anti-slop/no-conditional-empty-object-spread": "error",
    "anti-slop/no-reflect-apply": "error",
    "anti-slop/no-reflect-get": "error",
    "anti-slop/no-object-parameters": "error",
    "anti-slop/no-unknown-type-aliases": "error",
    "anti-slop/no-unsafe-dictionary-type": "error",
    "anti-slop/no-unknown-returns": "error",
    "anti-slop/no-unknown-parameters": "error",
    "anti-slop/no-module-mocking": "error",
    "anti-slop/require-safety-comment-for-type-assertion": "warn",
    "anti-slop/no-runtime-typeof": "warn",
    "anti-slop/no-shape-in-symbol-names": "warn",
    "anti-slop/no-slop-comments": [
      "warn",
      {
        ticketPattern: "ELM-\\d+",
      },
    ],
    "anti-slop/no-narration-comments": "warn",
  },
  env: {
    builtin: true,
  },
  settings: {
    react: {
      version: "19",
    },
    shadcn: {
      ui: "@elmeragroup/fuse",
      ignoreImports: ["^@elmeragroup/fuse/(icons|emoji|illustrations|flags|theme)(/|$)"],
      mergeFunctions: ["mergeClassName"],
    },
  },
  ignorePatterns: [
    "**/dist/**",
    "**/coverage/**",
    "**/.turbo/**",
    "**/.next/**",
    "apps/docs/src/generated/**",
    "plop-templates/**",
    // The skill evals copy these apps out of the repo and install them there.
    "tooling/skill-evals/fixtures/**",
    // TanStack Router writes the route tree on every build and asks for it to go unlinted.
    "apps/first-paint-tanstack-start/src/routeTree.gen.ts",
    // React Router writes its route types here on every build.
    "apps/first-paint-react-router/.react-router/**",
    "**/.artifacts/**",
    // A link to core's flag folder, linted there.
    "packages/fuse/flags/**",
    "**/.cache/**",
    "**/node_modules/**",
    ".ref/**",
    "packages/fuse/scripts/*.mjs",
    ".agent/**",
    ".agents/**",
    ".claude/**",
    ".codex/**",
    ".continue/**",
    ".cursor/**",
    ".gemini/**",
    ".opencode/**",
    ".pi/**",
    ".roo/**",
    ".windsurf/**",
  ],
  options: {
    typeAware: true,
  },
  overrides: [
    {
      files: ["apps/**/*.{ts,tsx}", "packages/fuse/**/*.{ts,tsx}"],
      // The MCP server renders no React. Its Effect code calls `HttpRouter.use` and the like, which
      // the hook rules would read as React hooks.
      excludeFiles: ["apps/mcp/**"],
      globals: {
        React: "writable",
      },
      plugins: ["typescript", "oxc", "react", "unicorn", "jsx-a11y"],
      rules: {
        "react/react-in-jsx-scope": "off",
        "react/no-children-prop": "off",
        "react/exhaustive-deps": "error",
        "react-hooks/rules-of-hooks": "error",
        "react-hooks/exhaustive-deps": "error",
        "react/no-unstable-nested-components": "error",
        // The rule asks for each role's native tag, which is wrong for most hits: `<output>` resets with
        // its form, `<img>` cannot contain inline SVG, and no `<select>` can replace a chart's listbox.
        "jsx-a11y/prefer-tag-over-role": "off",
        // The rule checks the element passed to `render` on its own, but the part names it
        // with its children or `aria-label`. Browser role/name tests and the docs axe sweep check names.
        "jsx-a11y/control-has-associated-label": "off",
      },
    },
    {
      // Core is Fuse's published source too: each renderer's build emits it into its own dist.
      files: ["packages/fuse/src/**/*.{ts,tsx}", "packages/fuse-core/src/**/*.ts"],
      rules: {
        "fuse/jsdoc-voice": "error",
        "fuse/no-bare-has": "error",
        "elmera/no-primitive-colors": "error",
        "elmera/no-tailwind-dark-variant": "error",
        "elmera/enforce-variant-standard": "error",
        "elmera/no-local-focus-ring": "error",
        "elmera/restrict-focus-ring-call": "error",
        "elmera/restrict-browser-helper-copy": "error",
        "elmera/no-field-part-jsx": "error",
        "elmera/require-icon-button-label": "error",
        "elmera/restrict-process-env": "error",
        "elmera/no-internal-dynamic-import": "error",
        "elmera/facade-reexport-grammar": "error",
        "elmera/no-hardcoded-density-metrics": "warn",
        "elmera/no-raw-class-map": "error",
        "no-restricted-imports": restrictImports(LIBRARY_IMPORTS),
        "shadcn/no-raw-colors": "error",
        "shadcn/no-inline-styles": "error",
        "shadcn/no-unknown-classes": "error",
        "fuse/container-surface": "error",
        "fuse/defined-props-wiring": "error",
        "fuse/forced-state-arm": "error",
        "fuse/declared-density-role": [
          "error",
          {
            roles: "packages/fuse-core/src/theme/tokens/density-roles.ts",
          },
        ],
        "fuse/motion-safe-transform": "error",
        "fuse/no-base-ui-preview-menu": "error",
        "fuse/no-data-slot-selector": "error",
        "fuse/no-host-in-check": "error",
        "fuse/no-kept-window-cleanup": "error",
        "fuse/overlay-root-override-last": "error",
        "fuse/skeleton-part-marker": [
          "error",
          {
            roles: "packages/fuse-core/src/theme/tokens/skeleton-roles.ts",
          },
        ],
        "fuse/owned-class-tokens": ["error", OVERLAY_AND_MENU_OWNED_TOKENS],
        "fuse/restricted-imports": restrictModules([
          TEMPORAL_POLYFILL,
          EFFECT_IN_PUBLISHED,
          TAILWIND_VARIANTS_ORACLE,
        ]),
        "fuse/starting-transform-both-axes": "error",
        "fuse/state-face": "error",
        "fuse/surface-muted-foreground": "error",
      },
    },
    {
      // The Effect UI renderer writes its slots from core's table, as the React renderer does, and
      // spells only classes Tailwind knows.
      files: ["packages/fuse-effect/src/**/*.ts"],
      rules: {
        "fuse/jsdoc-voice": "error",
        "fuse/no-bare-has": "error",
        "fuse/declared-density-role": [
          "error",
          {
            roles: "packages/fuse-core/src/theme/tokens/density-roles.ts",
          },
        ],
        "fuse/restricted-imports": restrictModules([
          TEMPORAL_POLYFILL,
          TAILWIND_VARIANTS_ORACLE,
          EFFECT_RENDERER_NO_D3,
          ...EFFECT_RENDERER_NO_REACT,
        ]),
        "fuse/no-kept-window-cleanup": "error",
        "fuse/reader-family": "error",
        "fuse/no-realm-instanceof": "error",
        "elmera/no-primitive-colors": "error",
        "elmera/no-local-focus-ring": "error",
        "elmera/no-raw-class-map": "error",
        "shadcn/no-raw-colors": "error",
        // Reads JSX and plain calls; `fuse/effect-ui-classes` runs it on `.class(...)` calls.
        "shadcn/no-unknown-classes": "error",
        "fuse/effect-ui-classes": "error",
        "fuse/starting-transform-both-axes": "error",
        "fuse/state-face": "error",
        "fuse/owned-class-tokens": ["error", OVERLAY_AND_MENU_OWNED_TOKENS],
      },
    },
    {
      // The Effect UI renderer's contracts with the kit, in AGENTS.md: typed parts with no casts, no
      // reads of the kit's layers or built nodes, no facts passed past the view, behavior on a
      // consumer's builder only in a `p.part` layer of Fuse's own, and the kit call's `fallback` and
      // `onFailure` on each layer in its view.
      files: ["packages/fuse-effect/src/**/*.ts"],
      rules: {
        "fuse/no-effect-type-assertion": "error",
        "fuse/no-effect-owned-access": "error",
        "fuse/no-effect-reader-in-kit-view": "error",
        "fuse/no-effect-unforwarded-failure": "error",
        "fuse/no-effect-element-builder-check": "error",
        "fuse/no-effect-vnode-build": "error",
        "fuse/no-effect-vnode-weak-channel": "error",
        "fuse/no-consumer-layer-behavior": "error",
      },
    },
    {
      // The internal modules that build nodes by hand, each with its reason in `EFFECT_NODE_BUILDERS`.
      files: [...EFFECT_NODE_BUILDERS],
      rules: { "fuse/no-effect-vnode-build": "off" },
    },
    {
      // The one bridge between a part's `View.PartTarget` and the builder it is at run time.
      files: ["packages/fuse-effect/src/internal/styled.ts"],
      rules: {
        "fuse/no-effect-type-assertion": "off",
        "fuse/no-effect-element-builder-check": "off",
      },
    },
    {
      // Every cast left in the Effect UI renderer, its tests and scripts states why it holds.
      files: ["packages/fuse-effect/**/*.ts"],
      rules: {
        "anti-slop/require-safety-comment-for-type-assertion": "error",
      },
    },
    ...effectUiBaseline(EFFECT_UI_BASELINE),
    {
      // Core's DOM modules run in both renderers' mounts and listeners, which also serve nodes from a
      // same-origin frame.
      files: ["packages/fuse-core/src/dom/**/*.ts"],
      rules: {
        "fuse/no-realm-instanceof": "error",
      },
    },
    {
      // Every family's check runs on one shared consumer page, so each searches inside its own
      // family element, `CheckContext.root`.
      files: ["packages/fuse-effect/scripts/packed-checks/*.ts"],
      rules: {
        "fuse/packed-check-root": "error",
      },
    },
    {
      // Core's SVG trees write theme classes, such as `fill-secondary-soft`, as `class` entries.
      files: [
        "packages/fuse-core/src/icons/**/*.ts",
        "packages/fuse-core/src/emoji/**/*.ts",
        "packages/fuse-core/src/illustrations/**/*.ts",
      ],
      rules: {
        "fuse/effect-ui-classes": "error",
      },
    },
    {
      // The parity app's page spells its own layout classes through Effect UI's `.class(...)`.
      files: ["apps/fuse-parity/src/**/*.ts"],
      rules: {
        "fuse/effect-ui-classes": "error",
      },
    },
    {
      // This override replaces the list above for core, so it repeats it.
      files: ["packages/fuse-core/src/**/*.ts"],
      rules: {
        "fuse/restricted-imports": restrictModules([
          TEMPORAL_POLYFILL,
          EFFECT_IN_PUBLISHED,
          TAILWIND_VARIANTS_ORACLE,
          ...CORE_FRAMEWORK_FREE,
        ]),
      },
    },
    {
      files: ["apps/docs/src/**/*.{ts,tsx}"],
      rules: {
        "no-restricted-imports": restrictImports(DOCS_TAILWIND_VARIANTS),
        "fuse/surface-muted-foreground": "error",
        "elmera/no-primitive-colors": "error",
        "elmera/no-raw-class-map": "error",
        "shadcn/no-restyle": [
          "error",
          {
            allow: ["layout"],
            contracts: [
              {
                pattern: "^Collapsible(Trigger|Content)$",
                allow: ["layout", "color", "typography", "spacing", "shape", "effects", "motion"],
                message:
                  "Collapsible is a headless passthrough (collapsible.tsx) apart from Content's height transition; style it freely or render a Button via `render`.",
              },
              {
                pattern: "^Card(Content|Header|Footer)$|^Dialog(Header|Footer)$|^Field(Root|Item|Set)$",
                allow: ["layout", "spacing"],
              },
              {
                pattern: "^Skeleton$",
                allow: ["layout", "rounded"],
                message:
                  "Skeleton is a shape-only placeholder: size and radius are yours, colour and motion are its own.",
              },
              {
                pattern: "^ScrollAreaRoot$",
                allow: ["layout", "rounded", "border-w", "border-color"],
              },
            ],
          },
        ],
        "shadcn/no-arbitrary-values": [
          "error",
          {
            // A forced-colors cue names a CSS system color, which no theme token holds. Each
            // `Highlight` entry is a whole class with its `forced-colors:` variant, so normal-mode
            // code cannot use one.
            allow: [
              "layout",
              "rounded-[inherit]",
              "forced-colors:aria-[current=true]:before:bg-[Highlight]",
              "forced-colors:has-[[aria-current=true]]:after:border-[Highlight]",
              "forced-colors:group-aria-pressed:border-[Highlight]",
            ],
          },
        ],
      },
    },
    {
      files: ["apps/docs/src/**/*.{ts,tsx}", "apps/static-theme/src/**/*.{ts,tsx}"],
      rules: {
        "shadcn/no-raw-colors": "error",
        "shadcn/no-inline-styles": "error",
        "shadcn/no-unknown-classes": [
          "error",
          {
            allow: ["not-prose"],
          },
        ],
      },
    },
    {
      files: ["apps/docs/src/og/**/*.{ts,tsx}", "apps/docs/src/app/og/**/*.{ts,tsx}"],
      rules: {
        "shadcn/no-inline-styles": "off",
      },
    },
    {
      files: [
        "packages/fuse/src/icons/**",
        "packages/fuse/src/illustrations/**",
        "packages/fuse/src/components/emoji/**",
      ],
      rules: {
        "shadcn/no-raw-colors": "off",
        "shadcn/no-inline-styles": [
          "error",
          {
            allow: ["maskType"],
          },
        ],
      },
    },
    {
      files: ["apps/docs/src/components/docs-inline-code.tsx"],
      rules: {
        "shadcn/no-arbitrary-values": [
          "error",
          {
            allow: ["py-[0.1em]", "px-[0.35em]"],
          },
        ],
      },
    },
    {
      files: ["apps/docs/src/components/token-swatch-list.tsx"],
      rules: {
        "shadcn/no-arbitrary-values": [
          "error",
          {
            allow: [
              "layout",
              "bg-[repeating-linear-gradient(45deg,transparent,transparent_3px,color-mix(in_oklab,var(--foreground)_14%,transparent)_3px,color-mix(in_oklab,var(--foreground)_14%,transparent)_6px)]",
            ],
          },
        ],
        "shadcn/no-inline-styles": [
          "error",
          {
            allow: ["backgroundColor"],
          },
        ],
      },
    },
    {
      files: ["**/*.test.{ts,tsx}", "**/*.test-d.{ts,tsx}"],
      rules: {
        "shadcn/no-inline-styles": "off",
        "shadcn/no-unknown-classes": "off",
        "shadcn/no-restyle": "off",
        "shadcn/no-arbitrary-values": "off",
      },
    },
    {
      files: ["packages/fuse/test/**/*.{ts,tsx}"],
      rules: {
        "elmera/restrict-browser-helper-copy": "error",
      },
    },
    {
      files: ["packages/fuse/scripts/**"],
      rules: {
        "elmera/restrict-package-root-from-script": "error",
      },
    },
    {
      files: ["apps/docs/src/lib/tv.ts"],
      rules: {
        "no-restricted-imports": restrictImports(
          allowLiteFactories(DOCS_TAILWIND_VARIANTS, ["createTV", "createCN"])
        ),
      },
    },
    {
      files: ["packages/fuse-core/src/styles/tv.ts"],
      rules: {
        "no-restricted-imports": restrictImports(allowLiteFactories(LIBRARY_IMPORTS, ["createTV"])),
      },
    },
    {
      files: ["packages/fuse-core/src/intl/create-string-dictionary.ts"],
      rules: {
        "no-restricted-imports": restrictImports(without(LIBRARY_IMPORTS, LOCALIZED_STRING_DICTIONARY)),
      },
    },
    {
      files: [
        "packages/fuse/src/components/data-table/data-table-contexts.ts",
        "packages/fuse/src/components/data-table/create-fuse-table-hook.ts",
        "packages/fuse/src/components/data-table/*.test*.{ts,tsx}",
        "packages/fuse/src/components/data-table-filter/*.test*.{ts,tsx}",
      ],
      rules: {
        "no-restricted-imports": restrictImports(without(LIBRARY_IMPORTS, TANSTACK_TABLE)),
      },
    },
    {
      files: ["packages/fuse/src/components/command-virtual/command-virtual.tsx"],
      rules: {
        "no-restricted-imports": restrictImports(without(LIBRARY_IMPORTS, TANSTACK_VIRTUAL)),
      },
    },
    {
      files: ["plopfile.mjs"],
      rules: {
        "typescript/no-unsafe-assignment": "off",
        "typescript/no-unsafe-member-access": "off",
        "typescript/no-unsafe-call": "off",
        "typescript/no-unsafe-return": "off",
        "typescript/no-unsafe-argument": "off",
      },
    },
    {
      // The package build also takes `.js` and `.jsx` sources (`SOURCE_EXTENSIONS` in
      // packages/fuse/scripts/entries.ts). The overrides below restate their lists for them too.
      files: ["packages/fuse/src/**/*.{js,jsx}"],
      rules: {
        "fuse/no-data-slot-selector": "error",
        "fuse/restricted-imports": restrictModules([
          TEMPORAL_POLYFILL,
          EFFECT_IN_PUBLISHED,
          TAILWIND_VARIANTS_ORACLE,
        ]),
      },
    },
    {
      files: ["packages/fuse/src/temporal/**/*.{ts,tsx,js,jsx}"],
      rules: {
        "fuse/restricted-imports": restrictModules([
          TEMPORAL_POLYFILL,
          COLOR_PACKAGE,
          EFFECT_IN_PUBLISHED,
          TAILWIND_VARIANTS_ORACLE,
        ]),
      },
    },
    {
      files: ["packages/fuse-core/src/temporal/temporal-polyfill.ts"],
      rules: {
        "fuse/restricted-imports": restrictModules([
          EFFECT_IN_PUBLISHED,
          TAILWIND_VARIANTS_ORACLE,
          ...CORE_FRAMEWORK_FREE,
        ]),
      },
    },
    {
      files: ["packages/fuse-effect/src/temporal-polyfill.ts"],
      rules: {
        "fuse/restricted-imports": restrictModules([
          TAILWIND_VARIANTS_ORACLE,
          EFFECT_RENDERER_NO_D3,
          ...EFFECT_RENDERER_NO_REACT,
        ]),
      },
    },
    {
      files: ["packages/fuse/src/temporal-polyfill.ts"],
      rules: {
        "fuse/restricted-imports": restrictModules([EFFECT_IN_PUBLISHED, TAILWIND_VARIANTS_ORACLE]),
      },
    },
    {
      // Role tables, not classes: `fixed` and `table` are role and slot names there.
      files: ["packages/fuse-core/src/theme/tokens/density-roles/*.ts"],
      rules: {
        "elmera/no-raw-class-map": "off",
      },
    },
    {
      files: ["packages/fuse-core/src/components/overlay/overlay-classes.ts"],
      rules: {
        "fuse/owned-class-tokens": "off",
      },
    },
    {
      files: ["packages/fuse-core/src/styles/state-face.ts"],
      rules: {
        "fuse/state-face": "off",
      },
    },
    {
      files: ["packages/fuse/src/components/data-table-filter/searchable-menu.ts"],
      rules: {
        "fuse/no-base-ui-preview-menu": "off",
      },
    },
    {
      files: ["packages/fuse/src/components/**/*.tsx"],
      rules: {
        "fuse/render-element-wiring": "error",
      },
    },
    {
      // A component a test writes stands for app code, which keeps `useState`.
      files: ["packages/fuse/src/**/*.{ts,tsx,js,jsx}"],
      excludeFiles: ["**/*.test.{ts,tsx}"],
      rules: {
        "fuse/render-adjusted-state": "error",
      },
    },
    {
      files: [
        "packages/fuse/src/components/*/index.ts",
        "packages/fuse/src/components/chart/*-namespace.ts",
        "packages/fuse/src/components/chart/*-parts.ts",
        "packages/fuse/src/components/tour/tour-namespace*.ts",
        "packages/fuse-core/src/components/chart/**/*.ts",
        "packages/fuse-core/src/dom/chart/**/*.ts",
        "packages/fuse/src/components/checkbox/checkbox-item.tsx",
        "packages/fuse/src/components/radio-group/radio-item.tsx",
        "packages/fuse/src/components/selection-item/selection-item-sub-section.tsx",
      ],
      rules: {
        "fuse/no-use-client": "error",
      },
    },
    {
      // A chart warns through its Root's `useIssueWarnings`, which warns once per rule and subject.
      files: [
        "packages/fuse/src/components/chart/**/*.{ts,tsx}",
        "packages/fuse-core/src/components/chart/**/*.ts",
        "packages/fuse-core/src/dom/chart/**/*.ts",
      ],
      rules: {
        "no-console": "error",
      },
    },
    {
      // The warning owner, and Gauge, which warns each time its value turns non-finite. Through the
      // owner it would warn once per Root, a change in how often it warns.
      files: [
        "packages/fuse/src/components/chart/chart-issue-warnings.ts",
        "packages/fuse/src/components/chart/gauge-chart-root.tsx",
      ],
      rules: {
        "no-console": "off",
      },
    },
    {
      files: ["packages/fuse/src/components/*/index.ts"],
      rules: {
        "fuse/namespace-index-exports": "error",
      },
    },
    {
      files: [
        "apps/docs/src/app/(landing)/landing/app-shell/**/*.{ts,tsx}",
        "apps/docs/src/app/(landing)/landing/brand-site/**/*.{ts,tsx}",
      ],
      rules: {
        "fuse/side-overlay-state": "error",
      },
    },
    {
      files: [
        "packages/fuse/src/components/chart/**/*.{ts,tsx}",
        "packages/fuse-core/src/components/chart/**/*.ts",
        "packages/fuse-core/src/dom/chart/**/*.ts",
      ],
      rules: {
        "fuse/no-color-literal": "error",
        "fuse/no-display-name-assignment": "error",
        "fuse/no-theme-color-write": "error",
      },
    },
    {
      // The tour entry's API report reads each part as one declaration, and a `displayName`
      // assignment adds a second one without the part's release tag.
      files: ["packages/fuse/src/components/tour/**/*.{ts,tsx}"],
      rules: {
        "fuse/no-display-name-assignment": "error",
      },
    },
    {
      files: [
        "packages/fuse/src/icons.ts",
        "packages/fuse/src/icons/create-elmera-icon.ts",
        "packages/fuse/src/icons/generated/**/*.{ts,tsx,js,jsx}",
      ],
      rules: {
        "fuse/no-use-client": "error",
        "fuse/restricted-imports": restrictModules([
          TEMPORAL_POLYFILL,
          ...PHOSPHOR_SSR_ONLY,
          EFFECT_IN_PUBLISHED,
          TAILWIND_VARIANTS_ORACLE,
        ]),
      },
    },
    {
      // Fuse's theme modules import the color package from source, so it keeps Effect out as Fuse's
      // own source does.
      files: ["packages/color/src/**/*.{ts,tsx,js,jsx}"],
      rules: {
        "fuse/restricted-imports": restrictModules([EFFECT_IN_PUBLISHED]),
      },
    },
    {
      files: ["packages/fuse/scripts/build.ts"],
      rules: {
        "fuse/restricted-imports": restrictModules([SOURCE_EXPORT_WRITER]),
      },
    },
    {
      files: ["tooling/infra/**/*.{ts,tsx,mts,cts,js,jsx,mjs,cjs}"],
      rules: {
        "fuse/restricted-imports": restrictModules(INFRA_BOUNDARY, "check"),
      },
    },
    {
      files: ["apps/**/*.{ts,tsx,mts,cts,js,jsx,mjs,cjs}"],
      rules: {
        "fuse/restricted-imports": restrictModules([APP_DEEP_IMPORT, TAILWIND_VARIANTS_ORACLE], "check"),
      },
    },
    {
      files: [
        "packages/fuse/src/icons/bespoke/**/*.{ts,tsx}",
        "packages/fuse/src/illustrations/**/*.{ts,tsx}",
      ],
      rules: {
        "fuse/no-use-client": "error",
        "fuse/no-hook-calls": "error",
      },
    },
    {
      files: ["apps/docs/src/**/*.{ts,tsx,mts,cts,js,jsx,mjs,cjs}"],
      rules: {
        "fuse/restricted-imports": restrictModules(
          [...DOCS_CHROME_SIDEBAR, APP_DEEP_IMPORT, TAILWIND_VARIANTS_ORACLE],
          "check"
        ),
      },
    },
    {
      files: ["apps/docs/src/app/(landing)/**"],
      rules: {
        "fuse/restricted-imports": restrictModules([...DOCS_CHROME_SIDEBAR, ...LANDING_IMPORTS], "check"),
      },
    },
    {
      files: ["apps/docs/src/app/(docs)/components/sidebar/**", "apps/docs/src/app/(docs)/blocks/*/demos/**"],
      rules: {
        "fuse/restricted-imports": restrictModules([APP_DEEP_IMPORT, TAILWIND_VARIANTS_ORACLE], "check"),
      },
    },
    {
      files: ["apps/docs/src/app/(landing)/landing/app-shell/**"],
      rules: {
        "fuse/restricted-imports": restrictModules(LANDING_IMPORTS, "check"),
      },
    },
    {
      files: [
        "apps/docs/src/app/(docs)/components/bar-chart/demos/*.tsx",
        "apps/docs/src/app/(docs)/components/chart/demos/*.tsx",
        "apps/docs/src/app/(docs)/components/live-line-chart/demos/*.tsx",
      ],
      rules: {
        "fuse/chart-demo-table": "error",
      },
    },
    {
      // Setup files and clock helpers beside the tests call `vi.useFakeTimers` too. The rule only
      // matches `vi` imported from `vitest`, so it reads every source file.
      files: ["**/*.{ts,tsx,mts,cts,js,jsx,mjs,cjs}"],
      rules: {
        "fuse/no-date-only-fake-timers": "error",
        "fuse/no-all-animations-finished": "error",
      },
    },
    {
      files: ["**/*.test.{ts,tsx,mts,mjs}"],
      rules: {
        "fuse/no-temp-dir-at-collection": "error",
        "tests/no-class-assertions": "error",
        "tests/no-fixed-delay": NO_FIXED_DELAY,
        "tests/no-geometry-assertions": "error",
        "tests/no-source-reading-tests": "error",
        "tests/no-test-retry": "error",
        "tests/no-wall-clock": NO_WALL_CLOCK,
      },
    },
    {
      // Shared test helpers wait and time on the tests' behalf, so they meet the same bar.
      files: ["**/test/**/*.{ts,tsx,mts,mjs}"],
      rules: {
        "tests/no-fixed-delay": NO_FIXED_DELAY,
        "tests/no-wall-clock": NO_WALL_CLOCK,
      },
    },
    {
      files: ["**/vitest.*", "**/vite.config.*", "**/playwright.config.*"],
      rules: {
        "tests/no-test-retry": "error",
      },
    },
    {
      // Vite's native config loader, which it plans to make the default, resolves a relative import only
      // with its file extension.
      files: ["**/vitest.*", "**/vite.config.*"],
      rules: {
        "import/extensions": ["error", "always", { ignorePackages: true }],
      },
    },
    {
      files: [
        "packages/fuse/src/components/**/*.test.{ts,tsx}",
        "packages/fuse-core/src/components/**/*.test.ts",
      ],
      rules: {
        "fuse/no-ring-shadow-read": "error",
      },
    },
    {
      files: ["packages/fuse/src/**/*.browser.test.{ts,tsx}"],
      rules: {
        "fuse/one-browser-test-per-module": "error",
      },
    },
    {
      files: ["**/*.browser.test.{ts,tsx}"],
      rules: {
        "fuse/no-clock-moving-input": "error",
      },
    },
    {
      // A failed browser test's capture reads the page, so every `afterEach` saves it first.
      files: [
        "packages/fuse/src/**/*.browser.test.{ts,tsx}",
        "packages/fuse-effect/test/**/*.browser.test.ts",
      ],
      rules: {
        "fuse/save-failure-first": "error",
      },
    },
    {
      // The shared helpers those tests import. The unit tests beside them run in Node, with no page.
      files: ["packages/fuse/test/**/*.{ts,tsx}", "packages/fuse-effect/test/**/*.ts"],
      excludeFiles: ["**/*.test.ts"],
      rules: {
        "fuse/save-failure-first": "error",
      },
    },
  ],
});

// Editors and direct Oxlint invocations still check both sets of rules.
export default defineConfig({
  ...repository,
  overrides: [...repository.overrides, ...props.overrides],
});
