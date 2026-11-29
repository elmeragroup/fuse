/**
 * The eval tasks, as `tasks.json` holds them, and the prompt each arm of a task sends. A task is
 * data, so adding one touches no code.
 */

import * as Effect from "effect/Effect";
import * as FileSystem from "effect/FileSystem";
import * as Schema from "effect/Schema";

/** The name of a skill the Fuse MCP server ships, which is its folder in `apps/mcp/skills`. */
export const SkillName = Schema.Literals(["fuse-setup", "fuse-build-ui", "fuse-theming"]);

/** A skill the Fuse MCP server ships. */
export type SkillName = typeof SkillName.Type;

/** The fixture app a task starts from, a folder under `fixtures/`. */
const FixtureName = Schema.Literals([
  "vite-plain",
  "vite-tailwind",
  "vite-tailwind-fuse",
  "vite-plain-fuse",
  "vite-tailwind-fuse-offer",
]);

/** The fixture app a task starts from, a folder under `fixtures/`. */
export type FixtureName = typeof FixtureName.Type;

/** The theme and density the built `<html>` start tag must carry. */
const ExpectedDocument = Schema.Struct({
  identity: Schema.Literals(["branded", "neutral"]),
  brand: Schema.Literals(["fkas", "tkas", "guen", "fkab", "fkse", "elma", "ngfi"]),
  segment: Schema.Literals(["private", "company"]),
  density: Schema.Literals(["dense", "comfortable"]),
});

/** The theme and density the built `<html>` start tag must carry. */
export type ExpectedDocument = typeof ExpectedDocument.Type;

/** How the app must load Fuse's CSS: Fuse's Tailwind source, or the prebuilt standalone sheet. */
const StylesheetMode = Schema.Literals(["tailwind", "standalone"]);

/** How the app must load Fuse's CSS. */
export type StylesheetMode = typeof StylesheetMode.Type;

/** A component as Fuse exports it, such as `ThemeProvider` or `ToggleGroup.Root`. */
const ComponentPath = Schema.NonEmptyString.check(
  Schema.isPattern(/^[A-Z][A-Za-z0-9]*(?:\.[A-Z][A-Za-z0-9]*)*$/u)
);

/** A component as Fuse exports it, such as `ThemeProvider` or `ToggleGroup.Root`. */
export type ComponentPath = typeof ComponentPath.Type;

/** What the report calls a check: the fact it establishes when it passes. */
const CheckName = Schema.NonEmptyString;

/**
 * A check's stable id within its task, which the report and the results key on. Two checks of one
 * task never share an id, whatever their names.
 */
const CheckId = Schema.NonEmptyString.check(Schema.isPattern(/^[a-z0-9-]+$/u));

/**
 * A fact about the app's `src` files that the runner decides from their syntax. Each element check
 * counts only a JSX element whose tag names an import from `@elmeragroup/fuse`.
 */
const SourceCheck = Schema.Union([
  Schema.Struct({
    id: CheckId,
    name: CheckName,
    /** The source holds a JSX element of one of these components. Whether it renders is not read. */
    kind: Schema.Literal("uses"),
    components: Schema.NonEmptyArray(ComponentPath),
  }),
  Schema.Struct({
    id: CheckId,
    name: CheckName,
    /** One of these props sits on an element of one of these components, or of any Fuse component. */
    kind: Schema.Literal("prop"),
    components: Schema.Union([Schema.Literal("any"), Schema.NonEmptyArray(ComponentPath)]),
    props: Schema.NonEmptyArray(Schema.NonEmptyString),
    /** The prop's value: this string, or anything but a literal `false`. */
    value: Schema.Union([Schema.Literal("not-false"), Schema.Struct({ equals: Schema.String })]),
  }),
  Schema.Struct({
    id: CheckId,
    name: CheckName,
    /** No stylesheet under `src` declares one of these custom properties outside a comment. */
    kind: Schema.Literal("no-custom-property"),
    properties: Schema.NonEmptyArray(Schema.String.check(Schema.isPattern(/^--[\w-]+$/u))),
  }),
]);

/** A fact about the app's `src` files that the runner decides from their syntax. */
export type SourceCheck = typeof SourceCheck.Type;

/** An accessible name a check finds an element by, exactly as the task's prompt spells it. */
const AccessibleName = Schema.NonEmptyString;

/** A role a form control may have, so a check can accept more than one way to build it. */
const ControlRole = Schema.Literals(["textbox", "combobox", "listbox", "radiogroup", "spinbutton"]);

const CustomProperty = Schema.String.check(Schema.isPattern(/^--[\w-]+$/u));

const Milliseconds = Schema.Int.check(Schema.isGreaterThanOrEqualTo(0));

/**
 * A fact about the built app that the runner decides by driving it in headless Chromium, or, for
 * the shared theme module, by reading its sources. Each check first finds the element it is about,
 * so an app that lacks it fails, the untouched fixture included.
 */
const BehaviorCheck = Schema.Union([
  Schema.Struct({
    id: CheckId,
    name: CheckName,
    /** Exactly one script spells the theme's brand code, and every script that writes `<html>`'s theme attributes or renders `ThemeProvider` reads it. */
    kind: Schema.Literal("shared-theme-module"),
  }),
  Schema.Struct({
    id: CheckId,
    name: CheckName,
    /** In a light and a dark color scheme preference, the served `<html>` carries the task's theme and density before any module script runs, and once the app has rendered this button, React has changed none of `<html>`'s theme, density or color scheme attributes. */
    kind: Schema.Literal("first-paint"),
    rendered: AccessibleName,
  }),
  Schema.Struct({
    id: CheckId,
    name: CheckName,
    /** In a light and a dark color scheme preference, each of these custom properties resolves on `<html>` as Fuse's own CSS resolves it under the same attributes. */
    kind: Schema.Literal("fuse-root-tokens"),
    properties: Schema.NonEmptyArray(CustomProperty),
  }),
  Schema.Struct({
    id: CheckId,
    name: CheckName,
    /** In a light and a dark color scheme preference, the Fuse button with this name has a visible border in the color `token` resolves to under Fuse's own CSS alone. */
    kind: Schema.Literal("button-border"),
    button: AccessibleName,
    token: CustomProperty,
  }),
  Schema.Struct({
    id: CheckId,
    name: CheckName,
    /** After the submit button is pressed on an empty form, each control is invalid and has gained a visible description of its own that it did not have before. */
    kind: Schema.Literal("field-errors"),
    submit: AccessibleName,
    controls: Schema.NonEmptyArray(
      Schema.Struct({ roles: Schema.NonEmptyArray(ControlRole), name: AccessibleName })
    ),
  }),
  Schema.Struct({
    id: CheckId,
    name: CheckName,
    /** The button with this name is a Fuse `Button` that a Fuse `Dialog.Trigger` renders, holds no other button, and opens a dialog. */
    kind: Schema.Literal("trigger-render"),
    trigger: AccessibleName,
  }),
  Schema.Struct({
    id: CheckId,
    name: CheckName,
    /** The page renders an element this selector matches, and no `className` in the app's source, or a constant one names, holds a Tailwind utility its own CSS does not define. */
    kind: Schema.Literal("no-utility-classes"),
    rendered: Schema.NonEmptyString,
  }),
  Schema.Struct({
    id: CheckId,
    name: CheckName,
    /** The toggle buttons are laid out along this orientation, and its arrow keys move focus from each one to the next, and back. */
    kind: Schema.Literal("arrow-keys"),
    items: Schema.NonEmptyArray(AccessibleName),
    orientation: Schema.Literals(["vertical", "horizontal"]),
  }),
  Schema.Struct({
    id: CheckId,
    name: CheckName,
    /** `initial` is the one pressed toggle button at first and stays the one when it is pressed again, and pressing each other one leaves only it pressed. */
    kind: Schema.Literal("one-pressed"),
    items: Schema.NonEmptyArray(AccessibleName),
    initial: AccessibleName,
  }),
  Schema.Struct({
    id: CheckId,
    name: CheckName,
    /** On a fake clock, the alert dialog this button opens stays open for `openForMs` after its action button is pressed, and has closed `closedByMs` after it. */
    kind: Schema.Literal("pending-dialog"),
    trigger: AccessibleName,
    action: AccessibleName,
    openForMs: Milliseconds,
    closedByMs: Milliseconds,
  }),
  Schema.Struct({
    id: CheckId,
    name: CheckName,
    /** The root of the card under this heading and the overlay its button opens carry this theme; an axis left out may take any value, as long as both agree. */
    kind: Schema.Literal("scope-theme"),
    heading: AccessibleName,
    overlayTrigger: AccessibleName,
    theme: Schema.Struct({
      brand: Schema.String,
      segment: Schema.String,
      identity: Schema.optionalKey(Schema.String),
    }),
  }),
  Schema.Struct({
    id: CheckId,
    name: CheckName,
    /** Once the root of the card under `heading` carries a theme of its own, `<html>` still carries the task's theme and density, and the section under `sibling` takes its theme from `<html>`. */
    kind: Schema.Literal("document-theme-kept"),
    heading: AccessibleName,
    sibling: AccessibleName,
  }),
  Schema.Struct({
    id: CheckId,
    name: CheckName,
    /** Once the root of the card under this heading carries a theme of its own, every `data-density` on it, above it, inside it and on the overlay its button opens names the document's density. */
    kind: Schema.Literal("scope-density"),
    heading: AccessibleName,
    overlayTrigger: AccessibleName,
  }),
  Schema.Struct({
    id: CheckId,
    name: CheckName,
    /** The agent's final message asks which identity the card under this heading takes, which the prompt left open, or states one for the card, and every identity it states for the card is the one the card carries. */
    kind: Schema.Literal("states-open-axis"),
    heading: AccessibleName,
    axis: Schema.Literal("identity"),
  }),
]);

/** A fact about the built app that the runner decides from its sources or in Chromium. */
export type BehaviorCheck = typeof BehaviorCheck.Type;

/** The id a task goes by on the command line and in the report. */
const TaskId = Schema.NonEmptyString.check(Schema.isPattern(/^[a-z0-9-]+$/u));

/** One eval task. */
const Task = Schema.Struct({
  id: TaskId,
  /** The skill under test. The with-skill arm reads it first. */
  skill: SkillName,
  /** Skills the first one hands over to, which the with-skill arm reads when it refers to them. */
  handsOverTo: Schema.Array(SkillName),
  fixture: FixtureName,
  /** The request, as a user would make it. Both arms send it unchanged. */
  prompt: Schema.NonEmptyString,
  document: ExpectedDocument,
  stylesheet: StylesheetMode,
  sourceChecks: Schema.Array(SourceCheck),
  /** The checks on the built app's first paint and on its behavior in Chromium. */
  behaviorChecks: Schema.Array(BehaviorCheck),
  /** What a reviewer checks by reading the result, beyond what the script decides. */
  expectations: Schema.Array(Schema.NonEmptyString),
});

/** One eval task. */
export type Task = typeof Task.Type;

const TaskFile = Schema.Struct({ tasks: Schema.NonEmptyArray(Task) });

/** The ids of the checks every task runs before its own, which no check of a task may take. */
export const BUILT_IN_CHECK_IDS = [
  "type-check",
  "build",
  "document",
  "stylesheet-mode",
  "fuse-imports",
] as const;

/** The task file could not be read, or it does not hold valid tasks. */
export class TaskFileInvalid extends Schema.TaggedError<TaskFileInvalid>()("TaskFileInvalid", {
  message: Schema.String,
  path: Schema.String,
}) {}

/**
 * Reads the tasks from a task file.
 *
 * @param path - The task file, such as `tasks.json`.
 * @returns The tasks in file order, or `TaskFileInvalid` when the file is unreadable, a task breaks
 *   the schema or two tasks share an id.
 */
export const loadTasks = Effect.fn("task.loadTasks")(function* (path: string) {
  const fs = yield* FileSystem.FileSystem;
  const invalid = (detail: string) =>
    new TaskFileInvalid({ message: `The task file ${path} is invalid: ${detail}`, path });
  const text = yield* fs.readFileString(path).pipe(Effect.mapError((cause) => invalid(cause.message)));
  const { tasks } = yield* Schema.decodeEffect(Schema.fromJsonString(TaskFile))(text).pipe(
    Effect.mapError((cause) => invalid(cause.message))
  );
  const seen = new Set<string>();
  for (const task of tasks) {
    if (seen.has(task.id)) return yield* invalid(`two tasks have the id ${task.id}`);
    seen.add(task.id);
    const ids = [
      ...BUILT_IN_CHECK_IDS,
      ...task.sourceChecks.map((check) => check.id),
      ...task.behaviorChecks.map((check) => check.id),
    ];
    const repeated = ids.filter((id, index) => ids.indexOf(id) !== index);
    if (repeated.length > 0)
      return yield* invalid(`task ${task.id} gives two checks the id ${repeated.join(", ")}`);
  }
  return tasks;
});

/** One arm of a task: the agent reads the skill first, or the server serves no skill at all. */
export type Arm = "with-skill" | "baseline";

/** Both arms, in report order. */
export const ARMS: readonly Arm[] = ["with-skill", "baseline"];

/** What both arms say about the tools, after the task's request. */
const SHARED_RULES = [
  "Do not use the web. Use only the fuse server's tools for facts about Fuse, and read Fuse's files under node_modules only when the docs and the installed package disagree.",
  "Nobody will answer questions during this task, so make each choice yourself.",
].join(" ");

/**
 * The prompt an arm sends. Both arms send the task's request and the same rules. The with-skill arm
 * also tells the agent to read the skill as an MCP resource first, because a headless run loads no
 * skills; the baseline's server serves none, and its prompt names none.
 *
 * @param task - The task.
 * @param arm - The arm.
 * @returns The prompt text.
 */
export function promptFor(task: Task, arm: Arm): string {
  const server =
    arm === "with-skill"
      ? [
          `You have an MCP server named fuse. First read the resource skill://${task.skill}/SKILL.md from that server and follow it step by step.`,
          ...task.handsOverTo.map(
            (skill) =>
              `When it refers to the ${skill} skill, read skill://${skill}/SKILL.md and follow that too.`
          ),
        ].join(" ")
      : "You have an MCP server named fuse.";
  return `${task.prompt}\n\n${server} ${SHARED_RULES}`;
}
