/**
 * The blind reading's arithmetic, over a reading's key and the reviewers' locked score files: what
 * each file must hold, the majority on each rule of each app, and the four reports #1189 asks for
 * before any verdict. Pure functions; the import command reads the files and prints the result.
 */

import * as Schema from "effect/Schema";

import type { Arm } from "./task.ts";

/** One app of a reading, as the key maps its random id. */
export const KeyEntry = Schema.Union([
  Schema.Struct({
    id: Schema.NonEmptyString,
    kind: Schema.Literal("cell"),
    task: Schema.NonEmptyString,
    /** The pass's folder, its real path. */
    pass: Schema.NonEmptyString,
    model: Schema.NonEmptyString,
    arm: Schema.Literals(["with-skill", "baseline"]),
    repeat: Schema.Int,
    attempt: Schema.Int,
  }),
  Schema.Struct({
    id: Schema.NonEmptyString,
    kind: Schema.Literal("planted"),
    task: Schema.NonEmptyString,
    name: Schema.NonEmptyString,
    expect: Schema.Literals(["pass", "fail"]),
    /** The rule a wrong app breaks, or `null` when its label names none yet. */
    breaks: Schema.NullOr(Schema.NonEmptyString),
  }),
]);

/** One app of a reading, as the key maps its random id. */
export type KeyEntry = typeof KeyEntry.Type;

/** The key `--package` writes outside the reading's folder. */
export const ReadingKey = Schema.Struct({
  reading: Schema.NonEmptyString,
  /** The passes whose cells the reading holds. */
  passes: Schema.Array(Schema.NonEmptyString),
  /** Each trap task's rubric rule ids, in rubric order. */
  rules: Schema.Record(Schema.String, Schema.Array(Schema.NonEmptyString)),
  entries: Schema.Array(KeyEntry),
});

/** The key `--package` writes outside the reading's folder. */
export type ReadingKey = typeof ReadingKey.Type;

/** One reviewer's locked scores for one reading. */
export const ScoreFile = Schema.Struct({
  /** The reading's id, from the reading folder's `reading.json`. */
  reading: Schema.NonEmptyString,
  /** Who scored, such as the model and the person who ran it. */
  reviewer: Schema.NonEmptyString,
  scores: Schema.Array(
    Schema.Struct({
      id: Schema.NonEmptyString,
      /** The reviewer's guess of the arm that built the app. A tie-break file may leave it out. */
      armGuess: Schema.optional(Schema.Literals(["with-skill", "baseline"])),
      rules: Schema.Record(
        Schema.String,
        Schema.Struct({ result: Schema.Literals(["pass", "fail"]), evidence: Schema.NonEmptyString })
      ),
    })
  ),
});

/** One reviewer's locked scores for one reading. */
export type ScoreFile = typeof ScoreFile.Type;

/** A reviewer's file and the order it was named in, which decides its role. */
type Scored = { readonly file: string; readonly scores: ScoreFile };

const pairKey = (id: string, rule: string) => `${id}\n${rule}`;

/** Every app and rule a reading scores, as `id\nrule`. */
function readingPairs(key: ReadingKey): readonly string[] {
  return key.entries.flatMap((entry) => (key.rules[entry.task] ?? []).map((rule) => pairKey(entry.id, rule)));
}

/** The pairs a file scores, and its arm guesses. */
function filePairs(scores: ScoreFile) {
  const pairs = new Map<string, "pass" | "fail">();
  const guesses = new Map<string, Arm>();
  const repeated: string[] = [];
  for (const entry of scores.scores) {
    if (entry.armGuess !== undefined) {
      if (guesses.has(entry.id)) repeated.push(entry.id);
      guesses.set(entry.id, entry.armGuess);
    }
    for (const [rule, score] of Object.entries(entry.rules)) {
      if (pairs.has(pairKey(entry.id, rule))) repeated.push(`${entry.id} ${rule}`);
      pairs.set(pairKey(entry.id, rule), score.result);
    }
  }
  return { pairs, guesses, repeated };
}

/** The rules two full files disagree on, as `id\nrule`. */
function disputesOf(first: ScoreFile, second: ScoreFile): readonly string[] {
  const a = filePairs(first).pairs;
  const b = filePairs(second).pairs;
  return [...a].flatMap(([pair, result]) => (b.get(pair) === result ? [] : [pair]));
}

/**
 * Why a reading's score files cannot be imported: the first two files must each score every app
 * of the key on every rule of its task's rubric and guess every app's arm; each later file is a
 * tie-break and must score exactly the rules the first two disagree on.
 *
 * @param key - The reading's key.
 * @param files - The reading's score files, in the order the command line names them.
 * @returns One line per problem, empty when the files import.
 */
export function scoreFileProblems(key: ReadingKey, files: readonly Scored[]): readonly string[] {
  const problems: string[] = [];
  const expected = new Set(readingPairs(key));
  const ids = new Set(key.entries.map((entry) => entry.id));
  if (files.length < 2)
    problems.push(`reading ${key.reading} has ${String(files.length)} score file(s), and needs two`);
  const [first, second, ...tiebreaks] = files;
  for (const scored of [first, second]) {
    if (scored === undefined) continue;
    const { pairs, guesses, repeated } = filePairs(scored.scores);
    for (const entry of scored.scores.scores)
      if (!ids.has(entry.id)) problems.push(`${scored.file} scores the unknown app ${entry.id}`);
    for (const pair of pairs.keys()) {
      const [id = "", rule = ""] = pair.split("\n");
      if (ids.has(id) && !expected.has(pair))
        problems.push(`${scored.file} scores ${id} on the unknown rule ${rule}`);
    }
    for (const pair of expected)
      if (!pairs.has(pair)) problems.push(`${scored.file} leaves out ${pair.replace("\n", " ")}`);
    for (const id of ids) if (!guesses.has(id)) problems.push(`${scored.file} guesses no arm for ${id}`);
    for (const twice of repeated) problems.push(`${scored.file} scores ${twice} twice`);
  }
  if (first !== undefined && second !== undefined) {
    const disputed = new Set(disputesOf(first.scores, second.scores));
    for (const scored of tiebreaks) {
      const { pairs, repeated } = filePairs(scored.scores);
      for (const pair of pairs.keys())
        if (!disputed.has(pair))
          problems.push(
            `${scored.file} is a tie-break and scores ${pair.replace("\n", " ")}, which the first two agree on`
          );
      for (const pair of disputed)
        if (!pairs.has(pair))
          problems.push(`${scored.file} is a tie-break and leaves out ${pair.replace("\n", " ")}`);
      for (const twice of repeated) problems.push(`${scored.file} scores ${twice} twice`);
    }
  }
  return problems;
}

/** The probability that a binomial count with `n` trials and chance `p` reaches at least `k`. */
export function binomialAtLeast(k: number, n: number, p: number): number {
  if (k <= 0) return 1;
  if (k > n) return 0;
  let term = (1 - p) ** n;
  let tail = 0;
  for (let i = 1; i <= n; i += 1) {
    term *= ((n - i + 1) / i) * (p / (1 - p));
    if (i >= k) tail += term;
  }
  return Math.min(1, tail);
}

/** The arm guesses above chance that void a reading: a one-sided binomial test below this p. */
export const ARM_LEAK_P = 0.05;

/** What one reading's scores give, before and after the key is opened. */
export type ReadingResult = {
  readonly reading: string;
  /** Each app's result on each rule by majority, `undefined` for a rule still disputed. */
  readonly majority: ReadonlyMap<string, ReadonlyMap<string, "pass" | "fail" | undefined>>;
  /** Each planted app, with its expected and its scored result. */
  readonly planted: ReadonlyArray<{
    readonly id: string;
    readonly name: string;
    readonly expect: "pass" | "fail";
    readonly scored: "pass" | "fail" | "unsettled";
    readonly correct: boolean;
  }>;
  /** Each full reviewer's arm guesses on the cells. */
  readonly guesses: ReadonlyArray<{
    readonly reviewer: string;
    readonly right: number;
    readonly cells: number;
    readonly p: number;
  }>;
  /** How often the two full reviewers agreed, over every app and rule. */
  readonly agreement: { readonly agreed: number; readonly pairs: number; readonly kappa: number | undefined };
  /** The rules the two full reviewers disagreed on, by the arm of the cell, after the key is opened. */
  readonly disagreementsByArm: Readonly<Record<Arm | "planted", number>>;
  /** The rules still disputed: the first two disagree and no tie-break settles them. */
  readonly disputed: readonly string[];
};

/**
 * Scores one reading: the majority on every rule, then the planted apps, the arm guesses, the
 * agreement and the disputes. The files must have passed `scoreFileProblems`.
 *
 * @param key - The reading's key.
 * @param files - The reading's score files, the two full ones first.
 * @returns The reading's result.
 */
export function scoreReading(key: ReadingKey, files: readonly Scored[]): ReadingResult {
  const [first, second, ...tiebreaks] = files.map((scored) => ({
    reviewer: scored.scores.reviewer,
    ...filePairs(scored.scores),
  }));
  const majority = new Map<string, Map<string, "pass" | "fail" | undefined>>();
  const disputed: string[] = [];
  let agreed = 0;
  let firstPass = 0;
  let secondPass = 0;
  const disagreementsByArm = { "with-skill": 0, baseline: 0, planted: 0 };
  const pairs = readingPairs(key);
  const entryOf = new Map(key.entries.map((entry) => [entry.id, entry]));
  for (const pair of pairs) {
    const [id = "", rule = ""] = pair.split("\n");
    const a = first?.pairs.get(pair);
    const b = second?.pairs.get(pair);
    if (a === "pass") firstPass += 1;
    if (b === "pass") secondPass += 1;
    let result: "pass" | "fail" | undefined = a;
    if (a === b) {
      agreed += 1;
    } else {
      const entry = entryOf.get(id);
      disagreementsByArm[entry?.kind === "cell" ? entry.arm : "planted"] += 1;
      const third = tiebreaks.map((file) => file.pairs.get(pair)).find((value) => value !== undefined);
      result = third;
      if (third === undefined) disputed.push(`${id} ${rule}`);
    }
    const rules = majority.get(id) ?? new Map<string, "pass" | "fail" | undefined>();
    rules.set(rule, result);
    majority.set(id, rules);
  }
  const appResult = (entry: KeyEntry): "pass" | "fail" | "unsettled" => {
    const rules = [...(majority.get(entry.id)?.values() ?? [])];
    if (rules.includes("fail")) return "fail";
    return rules.includes(undefined) ? "unsettled" : "pass";
  };
  const planted = key.entries.flatMap((entry) => {
    if (entry.kind !== "planted") return [];
    const scored = appResult(entry);
    const brokenRule = entry.breaks === null ? undefined : majority.get(entry.id)?.get(entry.breaks);
    const correct =
      entry.expect === "pass"
        ? scored === "pass"
        : entry.breaks === null
          ? scored === "fail"
          : brokenRule === "fail";
    return [{ id: entry.id, name: entry.name, expect: entry.expect, scored, correct }];
  });
  const cells = key.entries.filter((entry) => entry.kind === "cell");
  const guesses = [first, second].flatMap((file) => {
    if (file === undefined) return [];
    const right = cells.filter(
      (entry) => entry.kind === "cell" && file.guesses.get(entry.id) === entry.arm
    ).length;
    return [
      { reviewer: file.reviewer, right, cells: cells.length, p: binomialAtLeast(right, cells.length, 0.5) },
    ];
  });
  // Cohen's kappa for two raters and two outcomes; `undefined` when chance agreement is certain.
  const n = pairs.length;
  const expectedAgreement =
    n === 0 ? 1 : (firstPass / n) * (secondPass / n) + (1 - firstPass / n) * (1 - secondPass / n);
  const kappa =
    n === 0 || expectedAgreement === 1
      ? undefined
      : (agreed / n - expectedAgreement) / (1 - expectedAgreement);
  return {
    reading: key.reading,
    majority,
    planted,
    guesses,
    agreement: { agreed, pairs: n, kappa },
    disagreementsByArm,
    disputed,
  };
}

/**
 * Why a reading does not count yet: a planted app scored against its label, arm guesses above
 * chance, or rules still disputed.
 *
 * @param result - The reading's result.
 * @returns One line per reason, empty when the reading counts.
 */
export function readingStops(result: ReadingResult): readonly string[] {
  return [
    ...result.planted.flatMap((entry) =>
      entry.correct
        ? []
        : [`the planted app ${entry.name} (${entry.id}) expects ${entry.expect} and scored ${entry.scored}`]
    ),
    ...result.guesses.flatMap((guess) =>
      guess.p < ARM_LEAK_P
        ? [
            `${guess.reviewer} guessed the arm of ${String(guess.right)} of ${String(guess.cells)} cells, p = ${guess.p.toFixed(3)} against chance, so the arm leaked`,
          ]
        : []
    ),
    ...(result.disputed.length === 0
      ? []
      : [`${String(result.disputed.length)} rule(s) need a third reviewer: ${result.disputed.join(", ")}`]),
  ];
}

/**
 * The reading's result as markdown, for the import's report.
 *
 * @param result - The reading's result.
 * @returns Its lines.
 */
export function renderReading(result: ReadingResult): readonly string[] {
  const percent = (part: number, whole: number) =>
    whole === 0 ? "–" : `${((100 * part) / whole).toFixed(1)}%`;
  const byArm = result.disagreementsByArm;
  return [
    `## Reading \`${result.reading}\``,
    "",
    "### Planted apps",
    "",
    "| App | Expects | Scored | Right |",
    "|---|---|---|---|",
    ...result.planted.map(
      (entry) => `| ${entry.name} | ${entry.expect} | ${entry.scored} | ${entry.correct ? "yes" : "**no**"} |`
    ),
    "",
    "### Arm guesses",
    "",
    `A reviewer who guesses above chance with a one-sided binomial p below ${String(ARM_LEAK_P)} voids the reading.`,
    "",
    "| Reviewer | Right | Of | p against chance |",
    "|---|---|---|---|",
    ...result.guesses.map(
      (guess) =>
        `| ${guess.reviewer} | ${String(guess.right)} | ${String(guess.cells)} | ${guess.p.toFixed(3)} |`
    ),
    "",
    "### Agreement",
    "",
    `The first two reviewers agreed on ${String(result.agreement.agreed)} of ${String(result.agreement.pairs)} rules (${percent(result.agreement.agreed, result.agreement.pairs)}), Cohen's kappa ${result.agreement.kappa === undefined ? "–" : result.agreement.kappa.toFixed(2)}.`,
    `Their disagreements fall on ${String(byArm["with-skill"])} with-skill cell rule(s), ${String(byArm.baseline)} baseline cell rule(s) and ${String(byArm.planted)} planted app rule(s).`,
    "",
    "### Rules for a third reviewer",
    "",
    ...(result.disputed.length === 0 ? ["None."] : result.disputed.map((pair) => `- ${pair}`)),
  ];
}
