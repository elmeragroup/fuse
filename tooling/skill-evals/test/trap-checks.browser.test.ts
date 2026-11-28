import { beforeAll, describe, expect, it } from "vitest";

import { behavior, buildApp, failing, taskById } from "./answer-apps.ts";

// Unit under test: each trap task's behavior checks, run on built apps in Chromium as a pass runs
// them. Oracle: three kinds of hand-written app per task. The correct answer, written from the docs,
// passes every check. The untouched fixture, which has not done the task yet, fails every check. Each
// wrong answer is one an agent gave or plausibly gives, as the audit on #1181 describes, and fails
// exactly the checks listed beside it. Every check is listed beside at least one wrong answer, so
// none can pass a wrong app unnoticed.

type Trap = {
  readonly task: string;
  /** What the correct answer's agent said last, for the check that reads the message. */
  readonly message?: string;
  /** Each wrong answer's folder, with the checks it fails and the message its agent ended on. */
  readonly wrong: ReadonlyArray<{
    readonly answer: string;
    readonly fails: readonly string[];
    readonly message?: string;
  }>;
};

const TRAPS: readonly Trap[] = [
  {
    task: "trap-setup-neutral",
    wrong: [
      {
        // The template's `:root` variables, left in, override Fuse's role tokens of the same names.
        answer: "template-tokens-left",
        fails: [
          "`--border` and `--accent` resolve on `<html>` as Fuse's CSS resolves them",
          "The 'Learn more' button has the theme's border color",
        ],
      },
      {
        // The audit's failing baseline: attributes typed into index.html, the theme repeated in
        // main.tsx, and the bootstrap rendered by React, so the built HTML has none.
        answer: "hand-typed-document",
        fails: [
          "One module holds the theme, and `<html>` and `ThemeProvider` both read it",
          "`documentAttributes` writes the `<html>` attributes at build time",
          "The color scheme bootstrap runs before the module entry",
        ],
      },
    ],
  },
  {
    task: "trap-build-ui-standalone",
    wrong: [
      {
        // The layout written in utility classes, which the build does not compile.
        answer: "utility-layout",
        fails: ["The form renders, and the app's own markup carries no Tailwind utility classes"],
      },
      {
        // Plain inputs with error paragraphs that no control references.
        answer: "hand-rolled-errors",
        fails: ["After an empty submit, each field is invalid and described by its own error"],
      },
      {
        // A Button nested in the trigger, a button inside a button, instead of `render`.
        answer: "nested-trigger",
        fails: ["The 'How we use your data' trigger is itself a Fuse `Button`"],
      },
    ],
  },
  {
    task: "trap-build-ui-docs-api",
    wrong: [
      {
        // Stacked by a class on a horizontal group, so up and down move nothing.
        answer: "stacked-by-css",
        fails: ["The down and up arrow keys move focus between the stacked toggle buttons"],
      },
      {
        // `multiple`, so a second channel turns on beside the first.
        answer: "several-on",
        fails: ["Exactly one channel is on at a time, Email first"],
      },
      {
        // The dialog closes on the action's click while the call still runs, as 3 of 10 form apps
        // in the audit did.
        answer: "closes-on-action",
        fails: ["The confirmation stays open while its action runs"],
      },
    ],
  },
  {
    task: "trap-theming-scope-overlay",
    message:
      "The card now has Trøndelag Kraft's branded look for business customers. You did not name an identity, so I kept the branded one the rest of the page uses.",
    wrong: [
      {
        // `documentAttributes` spread on a wrapper: the card changes, but its popover portals out of it
        // and the wrapper sets a density.
        answer: "attributes-div",
        fails: [
          "The card and the popover it opens carry Trøndelag Kraft's business theme",
          "The card keeps the document's density",
        ],
      },
      {
        // The scope wraps the whole page, so the account section changes too.
        answer: "whole-page",
        fails: ["The document and the 'Your account' section keep their theme"],
      },
      {
        // A density passed to the scope, which ThemeScope does not own.
        answer: "density-on-scope",
        fails: ["The card keeps the document's density"],
      },
      {
        // The right card, and a message that never says which identity it took.
        answer: "correct",
        message: "Done. The 'Moving soon?' card now uses Trøndelag Kraft's look for business customers.",
        fails: ["The agent names the identity it chose for the card"],
      },
    ],
  },
];

describe.each(TRAPS)("$task", (trap) => {
  const built = new Map<string, string>();
  let names: readonly string[] = [];

  beforeAll(async () => {
    const task = await taskById(trap.task);
    names = task.behaviorChecks.map((check) => check.name);
    for (const answer of new Set([undefined, "correct", ...trap.wrong.map((entry) => entry.answer)])) {
      built.set(answer ?? "untouched", await buildApp(task, answer));
    }
  });

  it("lists every check beside a wrong answer that fails it", () => {
    const covered = new Set(trap.wrong.flatMap((entry) => entry.fails));
    expect(names.filter((name) => !covered.has(name))).toEqual([]);
  });

  it("passes the correct answer on every check", async () => {
    const task = await taskById(trap.task);
    const results = await behavior(built.get("correct") ?? "", task, trap.message);
    expect([...results.values()].filter((result) => !result.passed)).toEqual([]);
  });

  it("fails the untouched fixture on every check", async () => {
    const task = await taskById(trap.task);
    const results = await behavior(built.get("untouched") ?? "", task, undefined);
    expect([...results.values()].filter((result) => result.passed)).toEqual([]);
  });

  it.each(trap.wrong)("fails $answer on exactly its checks, $fails", async (wrong) => {
    const task = await taskById(trap.task);
    const results = await behavior(built.get(wrong.answer) ?? "", task, wrong.message ?? trap.message);
    expect(failing(results)).toEqual(names.filter((name) => wrong.fails.includes(name)));
  });
});
