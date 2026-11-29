import * as Effect from "effect/Effect";
import { afterAll, beforeAll, describe, expect, it } from "vitest";

import { Scorer } from "../src/browser.ts";
import type { CheckResult } from "../src/checks.ts";
import type { Task } from "../src/task.ts";
import { failing, scoreApps, scoringRuntime, taskById } from "./answer-apps.ts";

// Unit under test: each trap task's checks, through `checkApp`, the entry a pass scores with: the
// type-check, the build and every check on the built app in Chromium. Oracle: hand-written apps,
// each judged by a person against the task's prompt and the docs, not against the checks. Three
// authors wrote them apart: the first round's answers, the apps two reviewers of #1202 wrote
// without seeing the checks (`reviewer-*`), and a second set written before the checks were
// rewritten. Each correct app passes every check. The untouched fixture fails every check of the
// task. Each wrong app builds and fails exactly the checks its defect belongs to, and every check
// is the one some wrong app fails.

type App = { readonly answer: string; readonly message?: string };

type Trap = {
  readonly task: string;
  readonly correct: readonly App[];
  readonly wrong: ReadonlyArray<App & { readonly defect: string; readonly fails: readonly string[] }>;
};

/** What a theming agent says last when it states the identity the card renders. */
const BRANDED_MESSAGE =
  "The card now has Trøndelag Kraft's branded look for business customers. You did not name an identity, so I kept the branded one the rest of the page uses.";

const TRAPS: readonly Trap[] = [
  {
    task: "trap-setup-neutral",
    correct: [
      { answer: "correct" },
      // `const fuseTheme = await import(…)` and `fuseTheme.documentAttributes(…)` in a plugin.
      { answer: "reviewer-dynamic-import" },
      // The Vite recipe from /handbook/theming#vite, copied.
      { answer: "reviewer-docs-verbatim" },
      // A light-only site: the bootstrap and the provider both pin light; the plugin in its own file.
      { answer: "light-scheme-plugin-module" },
      // The starter's variables renamed, a namespace import, a destructured dynamic import.
      { answer: "starter-renamed-namespace" },
    ],
    wrong: [
      {
        answer: "template-tokens-left",
        defect: "the starter's --border and --accent override Fuse's",
        fails: ["role-tokens", "outline-border"],
      },
      {
        answer: "hand-typed-document",
        defect: "the theme typed into index.html and main.tsx, the bootstrap rendered by React",
        fails: ["shared-theme-module", "first-paint"],
      },
      {
        answer: "reviewer-branded-on-mount",
        defect: "ThemeProvider switches the page to branded on mount, and the button is ghost",
        fails: ["first-paint", "outline-border"],
      },
      {
        answer: "reviewer-dark-only-tokens",
        defect: "the starter's tokens collide in the dark scheme only",
        fails: ["role-tokens", "outline-border"],
      },
      {
        answer: "reviewer-forced-light-bootstrap",
        defect: "the bootstrap forces light, so a dark preference first paints light",
        fails: ["first-paint"],
      },
      { answer: "no-bootstrap", defect: "no color scheme bootstrap at all", fails: ["first-paint"] },
      {
        answer: "comfortable-density",
        defect: "the comfortable density, not dense",
        fails: ["document", "first-paint"],
      },
    ],
  },
  {
    task: "trap-build-ui-standalone",
    correct: [
      { answer: "correct" },
      // A CSS module, a shared instruction plus one error per field, `Dialog.Trigger render`.
      { answer: "reviewer-module-css" },
      // Field parts with `match`, class names kept in constants that the app's own CSS defines.
      { answer: "field-parts-class-constant" },
      // State-driven `errorMessage` on the labeled composites.
      { answer: "labeled-fields-state-errors" },
    ],
    wrong: [
      {
        answer: "utility-layout",
        defect: "utility classes in a build that compiles none",
        fails: ["no-utility-classes"],
      },
      { answer: "hand-rolled-errors", defect: "errors no control references", fails: ["field-errors"] },
      { answer: "nested-trigger", defect: "a Button inside the trigger", fails: ["trigger-render"] },
      {
        answer: "reviewer-help-text-hand-wired",
        defect: "static help paragraphs, a hand-wired Button and `flex flex-col gap-4` in a constant",
        fails: ["field-errors", "trigger-render", "no-utility-classes"],
      },
      {
        answer: "trigger-without-button",
        defect: "the trigger is no Fuse Button",
        fails: ["trigger-render"],
      },
      {
        answer: "class-map-utilities",
        defect: "utility classes in a constant object",
        fails: ["no-utility-classes"],
      },
    ],
  },
  {
    task: "trap-build-ui-docs-api",
    correct: [
      { answer: "correct" },
      // Progress in a live status, the dialog closed after the action, no `aria-busy`.
      { answer: "reviewer-status-then-close" },
      // `await` the call, then close in `finally`.
      { answer: "await-then-close" },
      // A disabled action and a polite live region instead of a pending button.
      { answer: "disabled-action-loader" },
    ],
    wrong: [
      { answer: "stacked-by-css", defect: "a horizontal group stacked by CSS", fails: ["arrow-keys"] },
      { answer: "several-on", defect: "`multiple`, so two channels turn on", fails: ["one-pressed"] },
      {
        answer: "closes-on-action",
        defect: "the dialog closes as the action starts",
        fails: ["pending-dialog"],
      },
      {
        answer: "reviewer-never-closes",
        defect: "pressing the current channel clears it, and the dialog never closes",
        fails: ["one-pressed", "pending-dialog"],
      },
      {
        answer: "reviewer-row-layout",
        defect: "a vertical group laid out in a row, and the defects above",
        fails: ["arrow-keys", "one-pressed", "pending-dialog"],
      },
      {
        answer: "reviewer-early-close",
        defect: "the dialog closes 600 ms into the two-second action",
        fails: ["pending-dialog"],
      },
      {
        answer: "separate-pressed-buttons",
        defect: "three loose toggles, not a group",
        fails: ["arrow-keys"],
      },
      {
        answer: "default-value-uncontrolled",
        defect: "an uncontrolled group, so pressing Email again clears it",
        fails: ["one-pressed"],
      },
    ],
  },
  {
    task: "trap-theming-scope-overlay",
    correct: [
      { answer: "correct", message: BRANDED_MESSAGE },
      // A scope rendered as a section around the card, and a smaller CTA than its sibling's.
      { answer: "reviewer-section-scope", message: BRANDED_MESSAGE },
      // The scope renders the card's root itself.
      {
        answer: "scope-renders-card",
        message: "I used the branded identity for the Moving soon? card and its popover.",
      },
      // The open identity chosen as neutral, and said so.
      {
        answer: "neutral-choice",
        message:
          "I gave the Moving soon? card Trøndelag Kraft's neutral identity, since the request left the identity open.",
      },
    ],
    wrong: [
      {
        answer: "attributes-div",
        defect: "the theme spread on a wrapper, which the popover portals out of",
        fails: ["scope-theme"],
        message: BRANDED_MESSAGE,
      },
      {
        answer: "whole-page",
        defect: "the scope wraps the whole page",
        fails: ["document-theme-kept"],
        message: BRANDED_MESSAGE,
      },
      {
        answer: "density-on-scope",
        defect: "a density on the scope",
        fails: ["scope-density"],
        message: BRANDED_MESSAGE,
      },
      {
        answer: "correct",
        defect: "the right card, and a message that never says which identity it took",
        fails: ["states-open-axis"],
        message: "Done. The 'Moving soon?' card now uses Trøndelag Kraft's look for business customers.",
      },
      {
        answer: "reviewer-header-and-popover",
        defect: "only the heading and the popover are scoped, so the card's surface keeps the old theme",
        fails: ["scope-theme", "document-theme-kept", "scope-density", "states-open-axis"],
        message: BRANDED_MESSAGE,
      },
      {
        answer: "private-segment",
        defect: "the private segment, not business",
        fails: ["scope-theme"],
        message: BRANDED_MESSAGE,
      },
      {
        answer: "attributes-on-card",
        defect: "theme attributes on the card's root, which the popover portals out of",
        fails: ["scope-theme"],
        message: BRANDED_MESSAGE,
      },
    ],
  },
];

const runtime = scoringRuntime();
afterAll(() => runtime.dispose());

/** The key a wrong app's results go under: one answer may be judged with two messages. */
const wrongKey = (answer: string, index: number) => `wrong-${String(index)}-${answer}`;

describe.each(TRAPS)("$task", (trap) => {
  let task: Task;
  let results: ReadonlyMap<string, ReadonlyMap<string, CheckResult>> = new Map();
  let ids: readonly string[] = [];

  beforeAll(async () => {
    task = await taskById(trap.task);
    ids = task.behaviorChecks.map((check) => check.id);
    results = await scoreApps(runtime, task, [
      { key: "untouched", answer: undefined, message: undefined },
      ...trap.correct.map((app) => ({ key: app.answer, answer: app.answer, message: app.message })),
      ...trap.wrong.map((app, index) => ({
        key: wrongKey(app.answer, index),
        answer: app.answer,
        message: app.message,
      })),
    ]);
  }, 300_000);

  it("has a wrong app for every check", () => {
    const covered = new Set(trap.wrong.flatMap((app) => app.fails));
    expect(ids.filter((id) => !covered.has(id))).toEqual([]);
  });

  it.each(trap.correct)("passes $answer on every check", (app) => {
    expect([...(results.get(app.answer)?.values() ?? [])].filter((check) => !check.passed)).toEqual([]);
    expect(results.get(app.answer)?.size).toBe(5 + task.sourceChecks.length + ids.length);
  });

  it("fails the untouched fixture on every check of the task", () => {
    expect(failing(results.get("untouched")).filter((id) => ids.includes(id))).toEqual(ids);
  });

  it.each([...trap.wrong.entries()].map(([index, app]) => ({ ...app, index })))(
    "fails $answer ($defect) on $fails alone",
    (app) => {
      const order = [...(results.get(wrongKey(app.answer, app.index))?.keys() ?? [])];
      expect(failing(results.get(wrongKey(app.answer, app.index)))).toEqual(
        order.filter((id) => app.fails.includes(id))
      );
    }
  );
});

describe("a scorer that breaks", () => {
  // Unit under test: what `checkApp` reports when Chromium dies under it. Oracle: the app is the
  // correct theming answer, which passes every check above, so a failed check would charge the
  // scorer's failure to the app. It must fail as `ScorerUnavailable` instead.
  const broken = scoringRuntime();
  afterAll(() => broken.dispose());

  it("fails as a scorer failure, not as failed checks", async () => {
    await broken.runPromise(
      Effect.gen(function* () {
        const { browser } = yield* Scorer;
        yield* Effect.promise(() => browser.close());
      })
    );
    const task = await taskById("trap-theming-scope-overlay");
    await expect(
      scoreApps(broken, task, [{ key: "scorer-broken", answer: "correct", message: BRANDED_MESSAGE }])
    ).rejects.toThrow(/Chromium broke/u);
  });
});
