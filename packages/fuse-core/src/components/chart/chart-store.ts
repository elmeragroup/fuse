/**
 * The entrance and active-point facts every cartesian Root shares, whichever renderer draws it: the
 * entrance's phase, the `data-intro` rule a mark follows, who moved the active slot, and the slots a
 * Bar emphasizes.
 */
/**
 * Where Root's entrance is. It is `"waiting"` until the entrance starts, or until Root first
 * commits when it has none, and `"started"` from then on.
 */
export type EntrancePhase = "waiting" | "started";

/**
 * What a mark writes on `data-intro`, from the phase it first draws in. While the entrance waits it
 * writes nothing, so the entrance animates it, and "none" when Root has no entrance. A mark that
 * draws after the entrance started writes "fade" in a data update and "none" in any other commit.
 *
 * @param phase - The phase the mark first drew in.
 * @param kind - The commit that mounted it.
 * @param entrance - Whether Root has an entrance, which Root's CSS or the loop, as a bar's grows,
 *   runs.
 * @returns The attribute's value, or undefined to write none.
 */
export function introFor(
  phase: EntrancePhase,
  kind: "initial" | "data" | "range",
  entrance: boolean
): "fade" | "none" | undefined {
  if (phase === "waiting") return entrance ? undefined : "none";
  return kind === "data" ? "fade" : "none";
}

/** Who moved the active slot. */
export type ActiveSource = "pointer" | "keyboard" | "default";

/** The slots one Bar emphasizes, with the word its option appends. */
export type EmphasisEntry = { readonly slots: readonly number[]; readonly label: string | undefined };
