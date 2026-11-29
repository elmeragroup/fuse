/**
 * The rubric a blind reviewer scores a trap task's app against, as `rubrics/<task>.md` holds it:
 * a heading that names the task, then an ordered list of three to six rules. Each rule has an id,
 * one sentence that asks a yes or no question about what the user gets, and a line that says what
 * counts as evidence:
 *
 * ```md
 * # trap-setup-neutral
 *
 * 1. `rule-id` Does the page …?
 *    Evidence: what the reviewer looks at, and what answers yes.
 * ```
 *
 * The rubrics are frozen inputs, so the decoder refuses anything it cannot read exactly.
 */

import * as Effect from "effect/Effect";
import * as FileSystem from "effect/FileSystem";
import * as Path from "effect/Path";
import * as Schema from "effect/Schema";

/** One rule of a rubric. */
export type RubricRule = {
  /** The rule's id, lowercase words joined by hyphens, unique in its rubric. */
  readonly id: string;
  /** The yes or no question about what the user gets, ending in `?`. */
  readonly question: string;
  /** What counts as evidence for the answer. */
  readonly evidence: string;
};

/** One trap task's rubric. */
export type Rubric = {
  readonly task: string;
  /** The rules, in the order a reviewer scores them. */
  readonly rules: readonly RubricRule[];
};

/** A rubric file is missing, unreadable or malformed. */
export class RubricInvalid extends Schema.TaggedError<RubricInvalid>()("RubricInvalid", {
  message: Schema.String,
}) {}

const HEADING = /^# (?<task>[a-z0-9-]+)$/u;
const RULE = /^(?<number>\d+)\. `(?<id>[a-z0-9]+(?:-[a-z0-9]+)*)` (?<question>\S.*)$/u;
const EVIDENCE = /^ {3}Evidence: (?<evidence>\S.*)$/u;
const CONTINUATION = /^ {3}(?<text>\S.*)$/u;
const MIN_RULES = 3;
const MAX_RULES = 6;

/**
 * Parses a rubric's text.
 *
 * @param text - The file's text.
 * @param task - The task the file is named after, which its heading must name.
 * @returns The rubric, or a list of what is wrong with the text, line by line.
 */
export function parseRubric(
  text: string,
  task: string
):
  | { readonly _tag: "ok"; readonly rubric: Rubric }
  | { readonly _tag: "err"; readonly problems: readonly string[] } {
  const lines = text.replace(/\r\n/gu, "\n").split("\n");
  const problems: string[] = [];
  const content = lines.flatMap((line, index) => (line.trim() === "" ? [] : [{ line, number: index + 1 }]));
  const [heading, ...body] = content;
  const named = heading === undefined ? undefined : HEADING.exec(heading.line)?.groups?.task;
  if (named === undefined) problems.push("line 1: the rubric starts with `# <task id>`");
  else if (named !== task)
    problems.push(`line ${String(heading?.number ?? 1)}: the heading names ${named}, the file ${task}`);

  const rules: Array<{ id: string; question: string; evidence: string[]; number: number }> = [];
  let inEvidence = false;
  for (const { line, number } of body) {
    const rule = RULE.exec(line)?.groups;
    if (rule !== undefined) {
      if (Number(rule.number) !== rules.length + 1)
        problems.push(`line ${String(number)}: rule ${rule.number ?? ""} is numbered out of order`);
      rules.push({ id: rule.id ?? "", question: rule.question ?? "", evidence: [], number });
      inEvidence = false;
      continue;
    }
    const current = rules.at(-1);
    const evidence = EVIDENCE.exec(line)?.groups?.evidence;
    if (current !== undefined && evidence !== undefined && current.evidence.length === 0) {
      current.evidence.push(evidence);
      inEvidence = true;
      continue;
    }
    const continued = CONTINUATION.exec(line)?.groups?.text;
    if (current !== undefined && inEvidence && continued !== undefined) {
      current.evidence.push(continued);
      continue;
    }
    problems.push(
      `line ${String(number)}: expected a rule, \`1. \`id\` Question?\`, or its \`   Evidence: …\` line`
    );
  }
  if (rules.length < MIN_RULES || rules.length > MAX_RULES)
    problems.push(
      `it has ${String(rules.length)} rules, and a rubric has ${String(MIN_RULES)} to ${String(MAX_RULES)}`
    );
  const seen = new Set<string>();
  for (const rule of rules) {
    if (seen.has(rule.id)) problems.push(`line ${String(rule.number)}: the id ${rule.id} is used twice`);
    seen.add(rule.id);
    if (!rule.question.endsWith("?"))
      problems.push(`line ${String(rule.number)}: the rule ${rule.id} is no yes or no question ending in ?`);
    if (rule.evidence.length === 0)
      problems.push(`line ${String(rule.number)}: the rule ${rule.id} says nothing of its evidence`);
  }
  return problems.length > 0
    ? { _tag: "err", problems }
    : {
        _tag: "ok",
        rubric: {
          task,
          rules: rules.map((rule) => ({
            id: rule.id,
            question: rule.question,
            evidence: rule.evidence.join(" "),
          })),
        },
      };
}

/**
 * Reads the rubric of each task from a rubrics folder.
 *
 * @param directory - The folder, `rubrics/` in the package or in a pass's inputs.
 * @param tasks - The trap tasks, each of which needs `<task>.md`.
 * @returns Each task's rubric, or `RubricInvalid` naming every missing or malformed file.
 */
export const loadRubrics = Effect.fn("rubric.load")(function* (directory: string, tasks: readonly string[]) {
  const fs = yield* FileSystem.FileSystem;
  const path = yield* Path.Path;
  const problems: string[] = [];
  const rubrics = new Map<string, Rubric>();
  for (const task of tasks) {
    const file = path.join(directory, `${task}.md`);
    const text = yield* fs.readFileString(file).pipe(Effect.option);
    if (text._tag === "None") {
      problems.push(`${file} is missing`);
      continue;
    }
    const parsed = parseRubric(text.value, task);
    if (parsed._tag === "err") problems.push(...parsed.problems.map((problem) => `${file}, ${problem}`));
    else rubrics.set(task, parsed.rubric);
  }
  if (problems.length > 0)
    return yield* new RubricInvalid({ message: `The rubrics cannot be read:\n- ${problems.join("\n- ")}` });
  return rubrics;
});
