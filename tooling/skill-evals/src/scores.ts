/**
 * The blind reading's arithmetic, over a reading's key and the reviewers' locked score files: what
 * each file must hold, the majority on each rule of each app, and the five gates #1189 fixed before
 * any reading. Pure functions; the import command reads the files and prints the result.
 */

import * as Schema from "effect/Schema";

import { armGuessTail, binomialTwoSided } from "./exact-test.ts";
import type { GuessStratum } from "./exact-test.ts";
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
    /** The rule a wrong app breaks, `null` for a correct one. */
    breaks: Schema.NullOr(Schema.NonEmptyString),
  }),
]);

/** One app of a reading, as the key maps its random id. */
export type KeyEntry = typeof KeyEntry.Type;

/** The key `--package` writes outside the reading's folder. */
export const ReadingKey = Schema.Struct({
  reading: Schema.NonEmptyString,
  /**
   * What `--package` was asked for: `planted-only` for a dry reading, which gives no verdict, and
   * `cells-and-planted` for a reading of a run, which gives one even when no cell was eligible.
   */
  contents: Schema.Literals(["cells-and-planted", "planted-only"]),
  /** The digest of the rubrics the reviewers score against, which every score file must name. */
  rubrics: Schema.NonEmptyString,
  /** The texts the packaging scan looks for, which `--scan` looks for again. */
  markers: Schema.Array(Schema.NonEmptyString),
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
  /** The rubrics' digest, from the reading folder's `reading.json`. */
  rubrics: Schema.NonEmptyString,
  /** Who scored, such as the model and the person who ran it. Each file of a reading names another. */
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

/** Gate 1: the first two reviewers agree on at least this share of the rule scores they both gave. */
export const AGREEMENT_FLOOR = 0.85;

/**
 * Gate 2: a two-sided exact binomial test of the with-skill count among the disagreements on the
 * run's apps, against the with-skill share of their rule scores, below this p voids the reading.
 * The test sums every count no more likely than the observed one, as R's `binom.test` does.
 */
export const ARM_CLUSTER_P = 0.05;

/**
 * Gate 3: a one-sided p below this for a reviewer's right arm guesses, against every way of dealing
 * the packaged arm labels again within each task and model and within that reviewer's passes and
 * fails, voids the reading.
 */
export const ARM_LEAK_P = 0.05;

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
 * Why a reading's score files cannot be imported. Each file must name the reading's rubrics and a
 * reviewer no other file names (gate 5), and score only apps the key holds, each on at least one
 * rule. The first two files must each score every app of the key on every rule of its task's
 * rubric and guess every app's arm; each later file is a tie-break and must score exactly the
 * rules the first two disagree on.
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
  const reviewers = new Map<string, string>();
  for (const scored of files) {
    const earlier = reviewers.get(scored.scores.reviewer);
    if (earlier !== undefined)
      problems.push(
        `${scored.file} and ${earlier} both come from the reviewer ${scored.scores.reviewer}, and each file needs another reviewer`
      );
    else reviewers.set(scored.scores.reviewer, scored.file);
    if (scored.scores.rubrics !== key.rubrics)
      problems.push(
        `${scored.file} scores the rubrics ${scored.scores.rubrics}, and the reading packaged ${key.rubrics}`
      );
    for (const entry of scored.scores.scores) {
      if (!ids.has(entry.id)) problems.push(`${scored.file} scores the unknown app ${entry.id}`);
      if (Object.keys(entry.rules).length === 0)
        problems.push(`${scored.file} scores ${entry.id} on no rule`);
    }
  }
  const [first, second, ...tiebreaks] = files;
  for (const scored of [first, second]) {
    if (scored === undefined) continue;
    const { pairs, guesses, repeated } = filePairs(scored.scores);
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
    /** The rule a wrong app's label names, `null` for a correct app or a label that names none. */
    readonly breaks: string | null;
    readonly scored: "pass" | "fail" | "unsettled";
    readonly correct: boolean;
  }>;
  /** Each full reviewer's arm guesses on the cells, with the chance of as many right by gate 3. */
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
  /**
   * Gate 2's test: the with-skill share of the rule scores on the run's apps, and the p of the
   * with-skill count among their disagreements.
   */
  readonly armCluster: { readonly withSkillShare: number; readonly p: number };
  /** The rules still disputed: the first two disagree and no tie-break settles them. */
  readonly disputed: readonly string[];
};

/**
 * Scores one reading: the majority on every rule, then the planted apps, the arm guesses, the
 * agreement, the disagreements by arm and the disputes. The files must have passed
 * `scoreFileProblems`.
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
  const scoresByArm = { "with-skill": 0, baseline: 0, planted: 0 };
  const pairs = readingPairs(key);
  const entryOf = new Map(key.entries.map((entry) => [entry.id, entry]));
  for (const pair of pairs) {
    const [id = "", rule = ""] = pair.split("\n");
    const entry = entryOf.get(id);
    const arm = entry?.kind === "cell" ? entry.arm : "planted";
    scoresByArm[arm] += 1;
    const a = first?.pairs.get(pair);
    const b = second?.pairs.get(pair);
    if (a === "pass") firstPass += 1;
    if (b === "pass") secondPass += 1;
    let result: "pass" | "fail" | undefined = a;
    if (a === b) {
      agreed += 1;
    } else {
      disagreementsByArm[arm] += 1;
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
  // Gate 4: a wrong planted app counts only when the majority fails it on the rule its label names.
  const planted = key.entries.flatMap((entry) => {
    if (entry.kind !== "planted") return [];
    const scored = appResult(entry);
    const correct =
      entry.expect === "pass"
        ? scored === "pass"
        : entry.breaks !== null && majority.get(entry.id)?.get(entry.breaks) === "fail";
    return [{ id: entry.id, name: entry.name, expect: entry.expect, breaks: entry.breaks, scored, correct }];
  });
  const cells = key.entries.flatMap((entry) => (entry.kind === "cell" ? [entry] : []));
  // Gate 3's strata: one task on one model, split by whether this reviewer passed the cell on every
  // rule. A reviewer with no tell guesses from their own scores, and when a skill helps, that guess
  // is right more often than a deal over all cells allows. Within one of their own outcomes such a
  // guess is constant, so only a guess that tells the arms apart among apps scored alike counts.
  const strataOf = (file: {
    readonly guesses: ReadonlyMap<string, Arm>;
    readonly pairs: ReadonlyMap<string, "pass" | "fail">;
  }): readonly GuessStratum[] => {
    const strata = new Map<string, { cells: number; withSkill: number; guessedWithSkill: number }>();
    for (const entry of cells) {
      const passed = (key.rules[entry.task] ?? []).every(
        (rule) => file.pairs.get(pairKey(entry.id, rule)) === "pass"
      );
      const name = `${entry.task}\n${entry.model}\n${passed ? "pass" : "fail"}`;
      const stratum = strata.get(name) ?? { cells: 0, withSkill: 0, guessedWithSkill: 0 };
      stratum.cells += 1;
      if (entry.arm === "with-skill") stratum.withSkill += 1;
      if (file.guesses.get(entry.id) === "with-skill") stratum.guessedWithSkill += 1;
      strata.set(name, stratum);
    }
    return [...strata.values()];
  };
  const guesses = [first, second].flatMap((file) => {
    if (file === undefined) return [];
    const right = cells.filter((entry) => file.guesses.get(entry.id) === entry.arm).length;
    return [
      {
        reviewer: file.reviewer,
        right,
        cells: cells.length,
        p: armGuessTail(strataOf(file), right),
      },
    ];
  });
  const cellScores = scoresByArm["with-skill"] + scoresByArm.baseline;
  const withSkillShare = cellScores === 0 ? 0 : scoresByArm["with-skill"] / cellScores;
  const armCluster = {
    withSkillShare,
    p: binomialTwoSided(
      disagreementsByArm["with-skill"],
      disagreementsByArm["with-skill"] + disagreementsByArm.baseline,
      withSkillShare
    ),
  };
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
    armCluster,
    disputed,
  };
}

const percent = (part: number, whole: number) =>
  whole === 0 ? "–" : `${((100 * part) / whole).toFixed(1)}%`;

/**
 * Why a reading does not count yet: each of the gates 1 to 4 it fails, by number, and the rules
 * still disputed. Gate 5 is `scoreFileProblems`'s, before any score is read.
 *
 * @param result - The reading's result.
 * @returns One line per reason, empty when the reading counts.
 */
export function readingStops(result: ReadingResult): readonly string[] {
  const { agreed, pairs } = result.agreement;
  const byArm = result.disagreementsByArm;
  const onCells = byArm["with-skill"] + byArm.baseline;
  return [
    ...(pairs > 0 && agreed / pairs < AGREEMENT_FLOOR
      ? [
          `gate 1, agreement: the first two reviewers agreed on ${String(agreed)} of ${String(pairs)} rule scores (${percent(agreed, pairs)}), below ${String(100 * AGREEMENT_FLOOR)}%, so the reading is void`,
        ]
      : []),
    ...(result.armCluster.p < ARM_CLUSTER_P
      ? [
          `gate 2, disagreements by arm: ${String(byArm["with-skill"])} of the ${String(onCells)} disagreements on the run's apps fall on the with-skill arm, which holds ${percent(result.armCluster.withSkillShare, 1)} of their rule scores, two-sided exact binomial p = ${result.armCluster.p.toFixed(3)}, so the reading is void`,
        ]
      : []),
    ...result.guesses.flatMap((guess) =>
      guess.p < ARM_LEAK_P
        ? [
            `gate 3, arm guesses: ${guess.reviewer} guessed the arm of ${String(guess.right)} of ${String(guess.cells)} cells, p = ${guess.p.toFixed(3)} against the packaged arms dealt again within each task and model and within the reviewer's passes and fails, so the arm leaked`,
          ]
        : []
    ),
    ...result.planted.flatMap((entry) => {
      if (entry.correct) return [];
      if (entry.expect === "pass")
        return [`gate 4, planted apps: ${entry.name} (${entry.id}) expects pass and scored ${entry.scored}`];
      return [
        entry.breaks === null
          ? `gate 4, planted apps: ${entry.name} (${entry.id}) expects fail and its label names no rule it breaks`
          : `gate 4, planted apps: ${entry.name} (${entry.id}) expects a fail on ${entry.breaks}, and the majority did not fail it there`,
      ];
    }),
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
  const byArm = result.disagreementsByArm;
  return [
    `## Reading \`${result.reading}\``,
    "",
    "### Planted apps",
    "",
    "A wrong planted app counts as scored right only when the majority fails it on the rule its label names.",
    "",
    "| App | Expects | Breaks | Scored | Right |",
    "|---|---|---|---|---|",
    ...result.planted.map(
      (entry) =>
        `| ${entry.name} | ${entry.expect} | ${entry.breaks ?? "–"} | ${entry.scored} | ${entry.correct ? "yes" : "**no**"} |`
    ),
    "",
    "### Arm guesses",
    "",
    `Chance is every way of dealing the packaged arm labels again within each task and model, and within the apps that reviewer passed and the apps they failed. A reviewer whose right guesses have a one-sided p below ${String(ARM_LEAK_P)} voids the reading.`,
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
    `The first two reviewers agreed on ${String(result.agreement.agreed)} of ${String(result.agreement.pairs)} rules (${percent(result.agreement.agreed, result.agreement.pairs)}); below ${String(100 * AGREEMENT_FLOOR)}% voids the reading. Cohen's kappa ${result.agreement.kappa === undefined ? "–" : result.agreement.kappa.toFixed(2)}, printed and gating nothing.`,
    `Their disagreements fall on ${String(byArm["with-skill"])} with-skill cell rule(s), ${String(byArm.baseline)} baseline cell rule(s) and ${String(byArm.planted)} planted app rule(s). On the run's apps, against a with-skill share of ${percent(result.armCluster.withSkillShare, 1)}, a two-sided exact binomial p of ${result.armCluster.p.toFixed(3)}; below ${String(ARM_CLUSTER_P)} voids the reading.`,
    "",
    "### Rules for a third reviewer",
    "",
    ...(result.disputed.length === 0 ? ["None."] : result.disputed.map((pair) => `- ${pair}`)),
  ];
}
