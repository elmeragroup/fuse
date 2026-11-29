import { describe, expect, it } from "vitest";

import { binomialAtLeast, readingStops, scoreFileProblems, scoreReading } from "../src/scores.ts";
import type { KeyEntry, ReadingKey, ScoreFile } from "../src/scores.ts";

// Unit under test: the import of the reviewers' locked score files. Oracle: #1189's instrument, as
// the test applies it by hand to a key and score files it writes: two full reviewers, a third for a
// rule they disagree on, the majority deciding, every planted app scored as its label says, and arm
// guesses compared with chance.

const RULES = ["one", "two"] as const;
const cell = (id: string, arm: "with-skill" | "baseline"): KeyEntry => ({
  id,
  kind: "cell",
  task: "trap",
  pass: "/runs/plan/sonnet",
  model: "sonnet",
  arm,
  repeat: 1,
  attempt: 0,
});
const KEY: ReadingKey = {
  reading: "r1",
  passes: ["/runs/plan/sonnet"],
  rules: { trap: RULES },
  entries: [
    cell("c1", "with-skill"),
    cell("c2", "baseline"),
    cell("c3", "with-skill"),
    cell("c4", "baseline"),
    { id: "p-good", kind: "planted", task: "trap", name: "good", expect: "pass", breaks: null },
    { id: "p-bad", kind: "planted", task: "trap", name: "bad", expect: "fail", breaks: "two" },
  ],
};

type Results = Readonly<Record<string, Readonly<Record<string, "pass" | "fail">>>>;

/** What the reviewers agree a careful reading gives: every cell passes, and the wrong planted app fails `two`. */
const TRUE = {
  c1: { one: "pass", two: "pass" },
  c2: { one: "pass", two: "pass" },
  c3: { one: "pass", two: "pass" },
  c4: { one: "pass", two: "pass" },
  "p-good": { one: "pass", two: "pass" },
  "p-bad": { one: "pass", two: "fail" },
} satisfies Results;

/** Guesses that match the arm on half the cells, as chance would. */
const CHANCE = {
  c1: "with-skill",
  c2: "with-skill",
  c3: "baseline",
  c4: "baseline",
  "p-good": "baseline",
  "p-bad": "with-skill",
} satisfies Readonly<Record<string, "with-skill" | "baseline">>;

function file(
  reviewer: string,
  results: Results,
  guesses: Readonly<Record<string, "with-skill" | "baseline">> = CHANCE
) {
  const scores: ScoreFile = {
    reading: "r1",
    reviewer,
    scores: Object.entries(results).map(([id, rules]) => {
      const scored = Object.fromEntries(
        Object.entries(rules).map(([rule, result]) => [rule, { result, evidence: "seen" }])
      );
      const armGuess = guesses[id];
      return armGuess === undefined ? { id, rules: scored } : { id, armGuess, rules: scored };
    }),
  };
  return { file: `${reviewer}.json`, scores };
}

const withResult = (id: keyof typeof TRUE, rule: string, result: "pass" | "fail") => ({
  ...TRUE,
  [id]: { ...TRUE[id], [rule]: result },
});

describe("scoreFileProblems", () => {
  it("imports two full files", () => {
    expect(scoreFileProblems(KEY, [file("a", TRUE), file("b", TRUE)])).toEqual([]);
  });

  it.each([
    [
      "an unknown id",
      { ...TRUE, zz: { one: "pass", two: "pass" } } satisfies Results,
      "scores the unknown app zz",
    ],
    ["an unknown rule", withResult("c1", "three", "pass"), "scores c1 on the unknown rule three"],
    ["a left-out rule", { ...TRUE, c1: { one: "pass" } } satisfies Results, "leaves out c1 two"],
    [
      "a left-out app",
      Object.fromEntries(Object.entries(TRUE).filter(([id]) => id !== "c2")),
      "leaves out c2 one",
    ],
  ])("refuses a file with %s", (_, results, problem) => {
    expect(scoreFileProblems(KEY, [file("a", results), file("b", TRUE)])).toContain(`a.json ${problem}`);
  });

  it("refuses a full file without an arm guess for every app", () => {
    expect(scoreFileProblems(KEY, [file("a", TRUE, {}), file("b", TRUE)])).toContain(
      "a.json guesses no arm for c1"
    );
  });

  it("refuses one file", () => {
    expect(scoreFileProblems(KEY, [file("a", TRUE)])).toEqual([
      "reading r1 has 1 score file(s), and needs two",
    ]);
  });

  it("takes a tie-break file that scores exactly the disputed rules, and refuses one that scores more", () => {
    const disputed = [file("a", TRUE), file("b", withResult("c1", "two", "fail"))];
    expect(scoreFileProblems(KEY, [...disputed, file("c", { c1: { two: "pass" } }, {})])).toEqual([]);
    expect(
      scoreFileProblems(KEY, [...disputed, file("c", { c1: { one: "pass", two: "pass" } }, {})])
    ).toEqual(["c.json is a tie-break and scores c1 one, which the first two agree on"]);
  });
});

describe("scoreReading", () => {
  it("counts a reading two reviewers agree on, and decides each app by its rules", () => {
    const result = scoreReading(KEY, [file("a", TRUE), file("b", TRUE)]);
    expect(readingStops(result)).toEqual([]);
    expect(result.agreement).toMatchObject({ agreed: 12, pairs: 12 });
    expect(result.planted.map((entry) => [entry.name, entry.scored, entry.correct])).toEqual([
      ["good", "pass", true],
      ["bad", "fail", true],
    ]);
  });

  it("stops at a disagreement until a third reviewer settles it, and the majority stands", () => {
    const disputed = [file("a", TRUE), file("b", withResult("c1", "two", "fail"))];
    expect(readingStops(scoreReading(KEY, disputed))).toEqual(["1 rule(s) need a third reviewer: c1 two"]);
    const settled = scoreReading(KEY, [...disputed, file("c", { c1: { two: "fail" } }, {})]);
    expect(readingStops(settled)).toEqual([]);
    expect(settled.majority.get("c1")?.get("two")).toBe("fail");
    expect(settled.disagreementsByArm).toEqual({ "with-skill": 1, baseline: 0, planted: 0 });
  });

  it("stops when the majority scores a planted app against its label", () => {
    // Both reviewers fail the correct planted app; and both pass the wrong one's broken rule.
    const wrong = {
      ...TRUE,
      "p-good": { one: "fail", two: "pass" },
      "p-bad": { one: "pass", two: "pass" },
    } satisfies Results;
    expect(readingStops(scoreReading(KEY, [file("a", wrong), file("b", wrong)]))).toEqual([
      "the planted app good (p-good) expects pass and scored fail",
      "the planted app bad (p-bad) expects fail and scored pass",
    ]);
  });

  it("stops when a reviewer guesses the arms well above chance, and not at chance", () => {
    const right = { ...CHANCE, c2: "baseline", c3: "with-skill" } as const;
    // Four of four cells right: p = 1/16 is above 0.05, so four cells cannot show a leak.
    expect(readingStops(scoreReading(KEY, [file("a", TRUE, right), file("b", TRUE)]))).toEqual([]);
    const many: ReadingKey = {
      ...KEY,
      entries: Array.from({ length: 10 }, (_, index) =>
        cell(`c${String(index)}`, index % 2 === 0 ? "with-skill" : "baseline")
      ),
    };
    const results = Object.fromEntries(
      many.entries.map((entry) => [entry.id, { one: "pass" as const, two: "pass" as const }])
    );
    const guessesRight = Object.fromEntries(
      many.entries.map((entry) => [entry.id, entry.kind === "cell" ? entry.arm : "baseline"])
    );
    const leak = scoreReading(many, [file("a", results, guessesRight), file("b", results, guessesRight)]);
    expect(leak.guesses[0]).toMatchObject({ right: 10, cells: 10 });
    expect(readingStops(leak)[0]).toContain("so the arm leaked");
  });
});

describe("binomialAtLeast", () => {
  it.each([
    [0, 4, 1],
    [4, 4, 1 / 16],
    [3, 4, 5 / 16],
    [5, 4, 0],
  ])("gives P(X >= %i) of %i fair trials as %f", (k, n, p) => {
    expect(binomialAtLeast(k, n, 0.5)).toBeCloseTo(p, 12);
  });
});
