/**
 * How a guidance page pairs a comparison demo with the list of its cases.
 *
 * A page wraps the demo and a tight bullet list in one `<DoAndDont>` element. On the site, each item
 * becomes the caption of the card at the same position, and the list is not shown on its own. The
 * markdown twin prints the list as written. An item may open with a lead word that names its card's
 * tone: `Do …`, `Don't …`, `Do not …`, `**Do.** …` or `**Don't.** …`. The card's header already says
 * it, so the caption drops it and uppercases the first letter after it. Generation reads the list as
 * mdast and the page reads it as React nodes, so both read the lead word through this module.
 */

/** Whether a comparison case shows what to do or what to avoid. */
export type CaseTone = "do" | "dont";

/** The word for each tone, as a card's header, a lead word and a failure name it. */
export const TONE_WORDS = { do: "Do", dont: "Don't" } as const satisfies Record<CaseTone, string>;

/** The MDX element that pairs a comparison demo with its list. */
export const DO_AND_DONT_ELEMENT = "DoAndDont";

/** The lead word of a list item and the text after it. */
export type ItemLead = {
  /** The tone the word names. */
  readonly tone: CaseTone;
  /** The rest of the run, without the word and the space after it, its first letter uppercase. */
  readonly rest: string;
};

/** A tone word as a pattern, with a curly apostrophe read as a straight one. */
function wordPattern(word: string): string {
  return word.replace("'", "['’]");
}

/**
 * A lead word, whole and with an optional period, at the start of a run. `Do not` reads as Don't,
 * as the sentence does, so the alternation tries it before `Do`.
 */
const LEAD_WORD = new RegExp(
  `^(?:(?<dont>${wordPattern(TONE_WORDS.dont)}|Do not)|(?<do>${TONE_WORDS.do}))\\.?(?:\\s+|$)`,
  "u"
);

/**
 * Reads the lead word of an item's first run of text, such as `Don't put actions in it` or the
 * `Don't.` of a bold lead.
 *
 * @param text - The item's first run of text, or a bold lead's whole text.
 * @returns The tone and the rest of the run, or `null` when the run opens with no lead word.
 */
export function readLead(text: string): ItemLead | null {
  const match = LEAD_WORD.exec(text);
  if (match === null) return null;
  const { dont } = match.groups ?? {};
  return { tone: dont === undefined ? "do" : "dont", rest: capitalized(text.slice(match[0].length)) };
}

/**
 * Reads a bold lead, such as `**Don't.**`, whose text is the lead word alone.
 *
 * @param text - The bold run's text.
 * @returns The tone it names, or `null` when it holds more than a lead word.
 */
export function readBoldLead(text: string): CaseTone | null {
  const lead = readLead(text);
  return lead?.rest === "" ? lead.tone : null;
}

/**
 * The run that follows a bold lead, as the caption shows it: without its leading space, its first
 * letter uppercase.
 *
 * @param text - The run after the bold lead.
 * @returns The run as the caption starts.
 */
export function afterBoldLead(text: string): string {
  return capitalized(text.trimStart());
}

/**
 * A run with its first letter uppercase, as a caption starts once its lead word goes.
 *
 * @param text - The run.
 * @returns The run, its first letter uppercase.
 */
export function capitalized(text: string): string {
  return text.charAt(0).toUpperCase() + text.slice(1);
}
