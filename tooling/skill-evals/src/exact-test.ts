/**
 * The two exact tests the blind reading's gates use, computed from counts without sampling: a
 * two-sided binomial test, and the chance of a reviewer's right arm guesses when the packaged arm
 * labels are dealt again within each stratum.
 */

/** `log(i!)` for every `i` up to `n`. */
function logFactorials(n: number): readonly number[] {
  const out = [0];
  for (let i = 1; i <= n; i += 1) out.push((out[i - 1] ?? 0) + Math.log(i));
  return out;
}

/** `log(n choose k)`, from the table `logFactorials` gives. */
const logChoose = (table: readonly number[], n: number, k: number) =>
  (table[n] ?? 0) - (table[k] ?? 0) - (table[n - k] ?? 0);

/** Outcomes whose probability is within this factor of the observed one count as equally likely. */
const TIE = 1 + 1e-7;

/**
 * The two-sided exact binomial test by the method of small probabilities, as R's `binom.test`
 * computes it: the sum of the probabilities of every count no more likely than the observed one.
 *
 * @param k - The observed count.
 * @param n - The trials.
 * @param p - The chance of one trial counting, from 0 to 1.
 * @returns The p-value, 1 when `n` is 0 or `p` leaves only one possible count.
 */
export function binomialTwoSided(k: number, n: number, p: number): number {
  if (n === 0 || p <= 0 || p >= 1) return 1;
  const table = logFactorials(n);
  const probability = (i: number) =>
    Math.exp(logChoose(table, n, i) + i * Math.log(p) + (n - i) * Math.log(1 - p));
  const observed = probability(k);
  let total = 0;
  for (let i = 0; i <= n; i += 1) {
    const here = probability(i);
    if (here <= observed * TIE) total += here;
  }
  return Math.min(1, total);
}

/** One stratum of a reading's cells: one task on one model. */
export type GuessStratum = {
  /** The stratum's cells. */
  readonly cells: number;
  /** The cells the with-skill arm built. */
  readonly withSkill: number;
  /** The cells the reviewer guessed the with-skill arm built. */
  readonly guessedWithSkill: number;
};

/**
 * The chance that a reviewer's guesses get at least `right` arms right, over every way of dealing
 * the packaged arm labels again within each stratum. In a stratum of `n` cells, `k` with-skill,
 * where the reviewer guessed `g` with-skill, the with-skill cells among the guessed ones follow a
 * hypergeometric count `X`, and the right guesses are `2X + n - k - g`. The strata's counts are
 * convolved. A reviewer who gives one guess throughout a stratum gets one count there under every
 * deal, so a constant guess has p = 1.
 *
 * @param strata - The reading's strata.
 * @param right - The reviewer's right guesses over all strata.
 * @returns The one-sided p-value.
 */
export function armGuessTail(strata: readonly GuessStratum[], right: number): number {
  const total = strata.reduce((sum, stratum) => sum + stratum.cells, 0);
  const table = logFactorials(total);
  let distribution: readonly number[] = [1];
  for (const { cells: n, withSkill: k, guessedWithSkill: g } of strata) {
    const next = Array.from({ length: distribution.length + n }, () => 0);
    for (let x = Math.max(0, g - (n - k)); x <= Math.min(g, k); x += 1) {
      const chance = Math.exp(
        logChoose(table, k, x) + logChoose(table, n - k, g - x) - logChoose(table, n, g)
      );
      const shift = 2 * x + n - k - g;
      distribution.forEach((before, index) => {
        next[index + shift] = (next[index + shift] ?? 0) + before * chance;
      });
    }
    distribution = next;
  }
  return Math.min(
    1,
    distribution.reduce((sum, chance, count) => (count >= right ? sum + chance : sum), 0)
  );
}
