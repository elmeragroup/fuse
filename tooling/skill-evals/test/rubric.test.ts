import { NodeServices } from "@effect/platform-node";
import * as Effect from "effect/Effect";
import { readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";

import { loadRubrics, parseRubric } from "../src/rubric.ts";

// Unit under test: the rubric decoder. Oracle: the format the decoder's module comment states,
// applied by hand to a fixture rubric and to one-line edits of it that each break one rule.

const FIXTURES = path.join(import.meta.dirname, "fixtures/rubrics");
const TEXT = readFileSync(path.join(FIXTURES, "example-task.md"), "utf8");

describe("parseRubric", () => {
  it("reads each rule's id, question and evidence, a wrapped evidence line joined", () => {
    expect(parseRubric(TEXT, "example-task")).toEqual({
      _tag: "ok",
      rubric: {
        task: "example-task",
        rules: [
          {
            id: "greeting-shown",
            question: "Does the page greet the user by name?",
            evidence: "the heading the built page renders, read in a browser.",
          },
          {
            id: "button-works",
            question: "Does the Send button send the form?",
            evidence: "what happens after pressing Send with every field filled in, on a real clock.",
          },
          {
            id: "errors-own",
            question: "Does each empty field show an error of its own after an empty submit?",
            evidence: "the text beside each field after pressing Send on an empty form.",
          },
        ],
      },
    });
  });

  it.each([
    [
      "a heading that names another task",
      TEXT.replace("# example-task", "# other-task"),
      "the heading names other-task",
    ],
    [
      "a rule numbered out of order",
      TEXT.replace("2. `button-works`", "3. `button-works`"),
      "numbered out of order",
    ],
    ["an id used twice", TEXT.replace("`errors-own`", "`greeting-shown`"), "used twice"],
    ["a rule that is no question", TEXT.replace("by name?", "by name."), "no yes or no question"],
    [
      "a rule without evidence",
      TEXT.replace("   Evidence: the heading the built page renders, read in a browser.\n", ""),
      "says nothing of its evidence",
    ],
    ["two rules", TEXT.slice(0, TEXT.indexOf("3. `errors-own`")), "it has 2 rules"],
    [
      "a line of prose between rules",
      TEXT.replace("2. `button-works`", "Some notes.\n2. `button-works`"),
      "line 5",
    ],
    ["an id that is not kebab-case", TEXT.replace("`greeting-shown`", "`Greeting`"), "expected a rule"],
  ])("refuses %s", (_, text, problem) => {
    const parsed = parseRubric(text, "example-task");
    expect(parsed._tag).toBe("err");
    expect(parsed._tag === "err" ? parsed.problems.join("\n") : "").toContain(problem);
  });
});

describe("loadRubrics", () => {
  const load = (tasks: readonly string[]) =>
    Effect.runPromise(loadRubrics(FIXTURES, tasks).pipe(Effect.result, Effect.provide(NodeServices.layer)));

  it("reads one rubric per task", async () => {
    const result = await load(["example-task"]);
    expect(result._tag === "Success" ? [...result.success.keys()] : result).toEqual(["example-task"]);
  });

  it("names a task that has no rubric", async () => {
    const result = await load(["example-task", "trap-setup-neutral"]);
    expect(result._tag === "Failure" ? result.failure.message : "").toContain(
      "trap-setup-neutral.md is missing"
    );
  });
});
