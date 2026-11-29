import { describe, expect, it } from "vitest";

import { armGuessTail, binomialTwoSided } from "../src/exact-test.ts";
import { readingStops, scoreFileProblems, scoreReading } from "../src/scores.ts";
import type { KeyEntry, ReadingKey, ScoreFile } from "../src/scores.ts";

// Unit under test: the import of the reviewers' locked score files. Oracle: #1189's instrument and
// the five gates its last comment fixed, applied by hand to keys and score files the test writes:
// two full reviewers, a third for a rule they disagree on, the majority deciding, at least 85%
// agreement, no disagreements clustered on one arm, arm guesses no better than the packaged arms
// dealt again, every planted app scored as its label says, and a different reviewer per file.

const RULES = ["one", "two"] as const;
const RUBRICS = "rubrics-digest";
const cell = (id: string, arm: "with-skill" | "baseline", task = "trap"): KeyEntry => ({
  id,
  kind: "cell",
  task,
  pass: "/runs/plan/sonnet",
  model: "sonnet",
  arm,
  repeat: 1,
  attempt: 0,
});
const KEY: ReadingKey = {
  reading: "r1",
  contents: "cells-and-planted",
  rubrics: RUBRICS,
  markers: [],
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
type Guesses = Readonly<Record<string, "with-skill" | "baseline">>;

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
} satisfies Guesses;

function file(
  reviewer: string,
  results: Results,
  guesses: Guesses = CHANCE,
  options: { readonly reading?: string; readonly rubrics?: string; readonly path?: string } = {}
) {
  const scores: ScoreFile = {
    reading: options.reading ?? "r1",
    rubrics: options.rubrics ?? RUBRICS,
    reviewer,
    scores: Object.entries(results).map(([id, rules]) => {
      const scored = Object.fromEntries(
        Object.entries(rules).map(([rule, result]) => [rule, { result, evidence: "seen" }])
      );
      const armGuess = guesses[id];
      return armGuess === undefined ? { id, rules: scored } : { id, armGuess, rules: scored };
    }),
  };
  return { file: options.path ?? `${reviewer}.json`, scores };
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

  // The review passed one file twice and got a verdict with 100% agreement.
  it("refuses the same file twice, and two files from one reviewer (gate 5)", () => {
    const one = file("a", TRUE);
    expect(scoreFileProblems(KEY, [one, one])).toEqual([
      "a.json and a.json both come from the reviewer a, and each file needs another reviewer",
    ]);
    expect(scoreFileProblems(KEY, [file("a", TRUE), file("a", TRUE, CHANCE, { path: "copy.json" })])).toEqual(
      ["copy.json and a.json both come from the reviewer a, and each file needs another reviewer"]
    );
  });

  it("refuses a file that scores other rubrics than the reading packaged", () => {
    expect(scoreFileProblems(KEY, [file("a", TRUE, CHANCE, { rubrics: "edited" }), file("b", TRUE)])).toEqual(
      ["a.json scores the rubrics edited, and the reading packaged rubrics-digest"]
    );
  });

  it("takes a tie-break file that scores exactly the disputed rules, and refuses one that scores more", () => {
    const disputed = [file("a", TRUE), file("b", withResult("c1", "two", "fail"))];
    expect(scoreFileProblems(KEY, [...disputed, file("c", { c1: { two: "pass" } }, {})])).toEqual([]);
    expect(
      scoreFileProblems(KEY, [...disputed, file("c", { c1: { one: "pass", two: "pass" } }, {})])
    ).toEqual(["c.json is a tie-break and scores c1 one, which the first two agree on"]);
  });

  // The review's extra tie-break row, an unknown app with no rules, slipped through.
  it("validates a tie-break file like the others: an unknown app or an app with no rule is refused", () => {
    const disputed = [file("a", TRUE), file("b", withResult("c1", "two", "fail"))];
    expect(scoreFileProblems(KEY, [...disputed, file("c", { c1: { two: "pass" }, zz: {} }, {})])).toEqual([
      "c.json scores the unknown app zz",
      "c.json scores zz on no rule",
    ]);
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

  it("stops when the majority scores a planted app against its label (gate 4)", () => {
    // Both reviewers fail the correct planted app; and both pass the wrong one's broken rule.
    const wrong = {
      ...TRUE,
      "p-good": { one: "fail", two: "pass" },
      "p-bad": { one: "pass", two: "pass" },
    } satisfies Results;
    expect(readingStops(scoreReading(KEY, [file("a", wrong), file("b", wrong)]))).toEqual([
      "gate 4, planted apps: good (p-good) expects pass and scored fail",
      "gate 4, planted apps: bad (p-bad) expects a fail on two, and the majority did not fail it there",
    ]);
  });

  // Gate 4 of #1189: failing a wrong planted app for another reason does not count.
  it("stops when a wrong planted app fails on another rule than its label names", () => {
    const elsewhere = { ...TRUE, "p-bad": { one: "fail", two: "pass" } } satisfies Results;
    expect(readingStops(scoreReading(KEY, [file("a", elsewhere), file("b", elsewhere)]))).toEqual([
      "gate 4, planted apps: bad (p-bad) expects a fail on two, and the majority did not fail it there",
    ]);
  });

  it("stops when a wrong planted app's label names no rule, though the majority failed it", () => {
    const elsewhere = { ...TRUE, "p-bad": { one: "fail", two: "pass" } } satisfies Results;
    const unnamed: ReadingKey = {
      ...KEY,
      entries: KEY.entries.map((entry) => (entry.id === "p-bad" ? { ...entry, breaks: null } : entry)),
    };
    expect(readingStops(scoreReading(unnamed, [file("a", elsewhere), file("b", elsewhere)]))).toEqual([
      "gate 4, planted apps: bad (p-bad) expects fail and its label names no rule it breaks",
    ]);
  });

  // The review's three-reviewer case: 28.6% initial agreement, all 30 disagreements on the
  // with-skill arm, settled by a third reviewer, and still a verdict of keep.
  it("voids a reading below 85% agreement, and one whose disagreements cluster on one arm (gates 1 and 2)", () => {
    const rules = ["one", "two", "three"] as const;
    const withSkill = Array.from({ length: 10 }, (_, index) => cell(`w${String(index)}`, "with-skill"));
    const baseline = [cell("b0", "baseline"), cell("b1", "baseline")];
    const key: ReadingKey = {
      ...KEY,
      rules: { trap: rules },
      entries: [
        ...withSkill,
        ...baseline,
        { id: "p-good", kind: "planted", task: "trap", name: "good", expect: "pass", breaks: null },
        { id: "p-bad", kind: "planted", task: "trap", name: "bad", expect: "fail", breaks: "two" },
      ],
    };
    const all = (result: "pass" | "fail") => ({ one: result, two: result, three: result });
    const agreed = {
      ...Object.fromEntries(baseline.map((entry) => [entry.id, all("pass")])),
      "p-good": all("pass"),
      "p-bad": { one: "pass", two: "fail", three: "pass" },
    } satisfies Results;
    const first = { ...agreed, ...Object.fromEntries(withSkill.map((entry) => [entry.id, all("pass")])) };
    const second = { ...agreed, ...Object.fromEntries(withSkill.map((entry) => [entry.id, all("fail")])) };
    const third = Object.fromEntries(withSkill.map((entry) => [entry.id, all("pass")]));
    const guesses = Object.fromEntries(key.entries.map((entry) => [entry.id, "baseline" as const]));
    const files = [file("a", first, guesses), file("b", second, guesses), file("c", third, {})];
    expect(scoreFileProblems(key, files)).toEqual([]);
    const result = scoreReading(key, files);
    expect(result.agreement).toMatchObject({ agreed: 12, pairs: 42 });
    expect(result.disagreementsByArm).toEqual({ "with-skill": 30, baseline: 0, planted: 0 });
    const stops = readingStops(result);
    expect(stops).toHaveLength(2);
    expect(stops[0]).toBe(
      "gate 1, agreement: the first two reviewers agreed on 12 of 42 rule scores (28.6%), below 85%, so the reading is void"
    );
    expect(stops[1]).toMatch(
      /^gate 2, disagreements by arm: 30 of the 30 disagreements on the run's apps fall on the with-skill arm/u
    );
  });

  it("stops when a reviewer guesses the arms well above chance, and not at chance (gate 3)", () => {
    const right = { ...CHANCE, c2: "baseline", c3: "with-skill" } as const;
    // Four of four cells right, two of each arm: p = 1 / C(4, 2) = 1/6, so four cells cannot show a leak.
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
    // Every guess right in one stratum of five and five: p = 1 / C(10, 5) = 1/252.
    expect(leak.guesses[0]).toMatchObject({ right: 10, cells: 10 });
    expect(leak.guesses[0]?.p).toBeCloseTo(1 / 252, 12);
    expect(readingStops(leak)[0]).toContain("so the arm leaked");
  });

  // A reviewer who has no tell guesses from what they scored: with-skill for each app they passed,
  // baseline for the rest. When the skill helps, that guess is right far more often than a deal of
  // the labels over all cells allows (here 9 of 10, p = 5/210), though nothing leaked. Dealt within
  // the reviewer's own passes and fails, the guess is constant in each group, so p = 1.
  it("does not take a guess made from the reviewer's own scores for a leak", () => {
    const effect: ReadingKey = {
      ...KEY,
      entries: [
        ...Array.from({ length: 5 }, (_, index) => cell(`w${String(index)}`, "with-skill")),
        ...Array.from({ length: 5 }, (_, index) => cell(`b${String(index)}`, "baseline")),
      ],
    };
    // Every with-skill cell passes, and one baseline cell of five.
    const results = Object.fromEntries(
      effect.entries.map((entry) => [
        entry.id,
        {
          one: "pass" as const,
          two: entry.id.startsWith("w") || entry.id === "b0" ? ("pass" as const) : ("fail" as const),
        },
      ])
    );
    const fromScores = Object.fromEntries(
      effect.entries.map((entry) => [
        entry.id,
        results[entry.id]?.two === "pass" ? ("with-skill" as const) : ("baseline" as const),
      ])
    );
    const result = scoreReading(effect, [file("a", results, fromScores), file("b", results, fromScores)]);
    expect(result.guesses[0]).toMatchObject({ right: 9, cells: 10, p: 1 });
    expect(readingStops(result)).toEqual([]);
  });

  // A reviewer who passes all twelve apps and still guesses every arm right, ten with-skill and two
  // baseline, tells the arms apart by something other than the scores: one deal in C(12, 10) = 66.
  it("still stops on a guess that tells the arms apart among apps the reviewer scored alike", () => {
    const entries = [
      ...Array.from({ length: 10 }, (_, index) => cell(`w${String(index)}`, "with-skill")),
      cell("b0", "baseline"),
      cell("b1", "baseline"),
    ];
    const alike: ReadingKey = { ...KEY, entries };
    const results = Object.fromEntries(
      entries.map((entry) => [entry.id, { one: "pass" as const, two: "pass" as const }])
    );
    const told = Object.fromEntries(
      entries.map((entry) => [entry.id, entry.kind === "cell" ? entry.arm : ("baseline" as const)])
    );
    const result = scoreReading(alike, [file("a", results, told), file("b", results, told)]);
    expect(result.guesses[0]).toMatchObject({ right: 12, cells: 12 });
    expect(result.guesses[0]?.p).toBeCloseTo(1 / 66, 12);
    expect(readingStops(result)[0]).toContain("so the arm leaked");
  });

  // The review's case: 10 with-skill cells and 2 baseline, and a reviewer who guesses with-skill
  // for every app, which matches 10 of 12 under every deal of those labels. It was flagged at p = 0.019.
  it("gives a constant guess p = 1 against the packaged arms, whatever their split", () => {
    const uneven: ReadingKey = {
      ...KEY,
      entries: [
        ...Array.from({ length: 10 }, (_, index) => cell(`w${String(index)}`, "with-skill")),
        cell("b0", "baseline"),
        cell("b1", "baseline"),
      ],
    };
    const results = Object.fromEntries(
      uneven.entries.map((entry) => [entry.id, { one: "pass" as const, two: "pass" as const }])
    );
    const always = Object.fromEntries(uneven.entries.map((entry) => [entry.id, "with-skill" as const]));
    const result = scoreReading(uneven, [file("a", results, always), file("b", results, always)]);
    expect(result.guesses[0]).toMatchObject({ right: 10, cells: 12, p: 1 });
    expect(readingStops(result)).toEqual([]);
  });
});

describe("armGuessTail", () => {
  // The property gate 3 promises: one guess for every app can never fail, at any arm split.
  it("gives p = 1 to either constant guess at every split of up to 16 cells in up to three strata", () => {
    for (let total = 1; total <= 16; total += 1)
      for (let withSkill = 0; withSkill <= total; withSkill += 1)
        for (const guessed of ["with-skill", "baseline"] as const) {
          const strata = [
            { cells: total, withSkill },
            { cells: Math.ceil(total / 2), withSkill: Math.floor(withSkill / 2) },
            { cells: 3, withSkill: withSkill % 4 },
          ].map((stratum) => ({
            ...stratum,
            guessedWithSkill: guessed === "with-skill" ? stratum.cells : 0,
          }));
          const right = strata.reduce(
            (sum, stratum) =>
              sum + (guessed === "with-skill" ? stratum.withSkill : stratum.cells - stratum.withSkill),
            0
          );
          expect(armGuessTail(strata, right)).toBe(1);
        }
  });

  it("gives one in C(n, k) to every guess right in one stratum", () => {
    expect(armGuessTail([{ cells: 6, withSkill: 3, guessedWithSkill: 3 }], 6)).toBeCloseTo(1 / 20, 12);
  });
});

describe("binomialTwoSided", () => {
  // Gate 2's oracle in #1189: six disagreements all on one arm of an even split is the smallest
  // case that fails at 0.05.
  it.each([
    [6, 6, 0.5, 2 / 64],
    [5, 5, 0.5, 2 / 32],
    [0, 6, 0.5, 2 / 64],
    [3, 6, 0.5, 1],
    [0, 0, 0.5, 1],
  ])("gives %i of %i at chance %f a p of %f", (k, n, p, expected) => {
    expect(binomialTwoSided(k, n, p)).toBeCloseTo(expected, 12);
  });
});
