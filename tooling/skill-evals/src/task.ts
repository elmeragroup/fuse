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

/**
 * A fact of the built output that a script reads reliably, beyond the checks every task runs.
 * `bootstrap-before-entry`: the built `index.html` holds the installed package's color scheme
 * bootstrap inline, where it runs before the module entry.
 */
const ScriptCheck = Schema.Literal("bootstrap-before-entry");

/** A fact of the built output that a script reads reliably, beyond the checks every task runs. */
export type ScriptCheck = typeof ScriptCheck.Type;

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
  /** The task's checks of the built output, beyond the ones every task runs. */
  scriptChecks: Schema.Array(ScriptCheck),
  /** What a person checks by reading the result, beyond what the script decides. A trap task's rubric holds its rules. */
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
    const ids = [...BUILT_IN_CHECK_IDS, ...task.sourceChecks.map((check) => check.id), ...task.scriptChecks];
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
  // A blind reviewer reads the app and the final message, so neither may name what the arm gave.
  "Do not say, in the app's files or in your final message, which tools, documents or instructions you used.",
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
