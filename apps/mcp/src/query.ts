/**
 * Reads a search query: its terms, the words that ask for the API, its words as written and the
 * identifiers it names. The index reads the docs through the same {@link terms}, so a query term
 * and a docs term meet when their stems agree. The ranking in `search.ts` reads the {@link Query}
 * this module returns and never the query text.
 */

/**
 * Words too common in queries and docs to tell pages apart. The last group is common to every
 * Fuse page, because each API table has a "Prop" column and every page documents a Fuse component.
 */
const STOP_WORDS = new Set([
  "a",
  "an",
  "and",
  "are",
  "as",
  "at",
  "be",
  "by",
  "can",
  "do",
  "for",
  "from",
  "how",
  "i",
  "in",
  "is",
  "it",
  "its",
  "me",
  "my",
  "of",
  "on",
  "or",
  "that",
  "the",
  "them",
  "this",
  "to",
  "up",
  "what",
  "when",
  "which",
  "with",
  "you",
  "component",
  "elmeragroup",
  "fuse",
  "prop",
  "property",
]);

/**
 * Query words that ask for an API reference rather than for a topic. They match no text, and a
 * query that holds one lands on a page's API parts, whose ids the docs site starts with `api-`.
 */
const API_WORDS = new Set(["api", "prop", "property"]);

/**
 * Strips the plural and verb endings that keep a query word from meeting the same word in the
 * docs: "buttons" and "button", "selecting" and "select". A final "e" goes too, so "theme" meets
 * "theming" and "delete" meets "deleting". "theme" then stems to "them", which is why the pronoun
 * is a stop word: stop words leave before stemming. Query and index pass through the same
 * function, so the stems only need to agree with each other.
 */
function stem(word: string): string {
  const base = withoutEnding(word);
  return base.length > 4 && base.endsWith("e") ? base.slice(0, -1) : base;
}

/** A word without its plural or verb ending. */
function withoutEnding(word: string): string {
  if (word.length > 4 && word.endsWith("ies")) return `${word.slice(0, -3)}y`;
  if (word.length > 4 && /(?:ss|x|ch|sh)es$/u.test(word)) return word.slice(0, -2);
  if (word.length > 3 && word.endsWith("s") && !word.endsWith("ss")) return word.slice(0, -1);
  if (word.length > 5 && word.endsWith("ing")) return word.slice(0, -3);
  if (word.length > 4 && word.endsWith("ed")) return word.slice(0, -2);
  return word;
}

/**
 * The terms of a text, which are its words split at case changes and punctuation, lowercased,
 * without stop words, and stemmed. `onValueChange` gives `on`, `value` and `change`.
 */
export function terms(text: string): string[] {
  return text
    .replace(/([a-z0-9])([A-Z])/gu, "$1 $2")
    .toLowerCase()
    .split(/[^a-z0-9]+/u)
    .filter((word) => word.length > 0 && !STOP_WORDS.has(word))
    .map(stem);
}

/** A query, read once. */
export type Query = {
  /** The query's terms, without the words that ask for the API. */
  readonly terms: readonly string[];
  /** Whether a word of the query asks for an API reference. */
  readonly wantsApi: boolean;
  /** The query's words as written, for excerpts. */
  readonly words: readonly string[];
  /**
   * The query's words as written, each with the terms of {@link terms} it adds. A phrase an alias
   * rewrites is one entry, so `set up` stands for `install`, `quick` and `start`.
   */
  readonly written: readonly WrittenWord[];
  /** The words written as identifiers, with a dot or an inner capital, such as `onValueChange`. */
  readonly identifiers: readonly {
    readonly lower: string;
    /**
     * The section, as `href#id`, that documents the part a re-export repeats, when the identifier
     * is a re-export and the query's only word. Stop words and the words that ask for the API do
     * not count as words. With other words, as in `BarChart.Marker heat pump output`, the
     * re-exporting page's own section can hold them all, and the part's cannot.
     */
    readonly reexport: string | undefined;
    readonly terms: readonly string[];
    /** The identifier whole, case aside, so `onOpenChange` does not match inside `onOpenChangeComplete`. */
    readonly whole: RegExp;
    /** {@link whole}, but not as the namespace before a dot, for headings. */
    readonly inHeading: RegExp;
  }[];
};

/** A word of a query as written, or a phrase an alias rewrites, with the terms it adds. */
export type WrittenWord = { readonly text: string; readonly terms: readonly string[] };

/**
 * Phrases agents write that the docs spell another way, each with the words the docs use. "Set
 * up" alone leaves only "set", which every API table holds, and "multi-line" splits into two words
 * where the docs write "multiline". The docs never write "apply a theme": the theming handbook's
 * "The document theme" says "A page sets its brand once, on `<html>`", and "theme" names that page,
 * so its title takes the word and leaves the heading nothing to match.
 */
const ALIASES: readonly (readonly [RegExp, string])[] = [
  [/\b(?:set ?up|get(?:ting)? started)\b/giu, "install quick start"],
  [/\bmulti[- ]line\b/giu, "multiline"],
  [/\bapply(?:ing)? (?:an? |the )?((?:brand(?:ed)? |neutral )?)them(?:e|ing)\b/giu, "set $1document theme"],
];

/** Rewrites a query's phrases into the words the docs use for them. */
function withAliases(query: string): string {
  return ALIASES.reduce((text, [phrase, words]) => text.replace(phrase, words), query);
}

/** A written word without the punctuation around it, such as `Select.Root` from `"Select.Root",`. */
function trimWord(word: string): string {
  return word.replace(/^[^A-Za-z0-9]+|[^A-Za-z0-9]+$/gu, "");
}

/** A written word without the punctuation around it, in any script, such as `café` from `café?`. */
function labelOf(word: string): string {
  return word.replace(/^[^\p{L}\p{M}\p{N}]+|[^\p{L}\p{M}\p{N}]+$/gu, "");
}

/** A stretch of a query as written: a phrase an alias rewrites, or the text between two. */
type Stretch = { readonly text: string; readonly terms: readonly string[]; readonly alias: boolean };

/** Reads a query into the phrases an alias rewrites and the text between them, in order. */
function stretchesOf(text: string): readonly Stretch[] {
  const phrases = ALIASES.flatMap(([phrase, words]) =>
    [...text.matchAll(phrase)].map((match) => ({
      start: match.index,
      text: match[0],
      terms: terms(match[0].replace(phrase, words)),
    }))
  ).toSorted((left, right) => left.start - right.start);
  const stretches: Stretch[] = [];
  let at = 0;
  for (const phrase of phrases) {
    if (phrase.start < at) continue;
    const between = text.slice(at, phrase.start);
    stretches.push({ text: between, terms: terms(between), alias: false }, { ...phrase, alias: true });
    at = phrase.start + phrase.text.length;
  }
  const rest = text.slice(at);
  stretches.push({ text: rest, terms: terms(rest), alias: false });
  return stretches;
}

/**
 * A query's words as written, each with the terms it adds, for the `missing` list alone. A phrase
 * an alias rewrites is one word. This is a second reading of the query: the ranking reads it
 * through {@link withAliases} and {@link trimWord}. A word keeps only the terms the ranking
 * searched for, so `missing` never names a word for a term nothing looked up. A word left with no
 * terms drops out, and of the words that add the same terms, the first written stays.
 */
function writtenWords(text: string, searched: ReadonlySet<string>): readonly WrittenWord[] {
  const words = stretchesOf(text).flatMap((stretch) =>
    stretch.alias
      ? [{ text: stretch.text, terms: stretch.terms }]
      : stretch.text.split(/\s+/u).map((chunk) => ({ text: labelOf(chunk), terms: terms(chunk) }))
  );
  const byTerms = new Map<string, WrittenWord>();
  for (const word of words) {
    const kept = [...new Set(word.terms.filter((term) => searched.has(term)))];
    const key = kept.toSorted().join(" ");
    if (word.text.length > 0 && kept.length > 0 && !byTerms.has(key)) {
      byTerms.set(key, { text: word.text, terms: kept });
    }
  }
  return [...byTerms.values()];
}

/** Reads a query's terms, its API words, its words as written and the parts its identifiers name. */
export function readQuery(text: string, reexports: ReadonlyMap<string, string>): Query {
  const written = [...new Set(text.split(/\s+/u).map(trimWord))].filter(
    (word) => word.length > 0 && terms(word).some((term) => !API_WORDS.has(term))
  );
  const queryTerms = [...new Set(terms(withAliases(text)))].filter((term) => !API_WORDS.has(term));
  return {
    terms: queryTerms,
    wantsApi: text
      .toLowerCase()
      .split(/[^a-z]+/u)
      .some((word) => API_WORDS.has(stem(word))),
    words: written,
    written: writtenWords(text, new Set(queryTerms)),
    identifiers: written
      .filter((word) => /\.|[a-z0-9][A-Z]/u.test(word))
      .map((word) => {
        const lower = word.toLowerCase();
        const whole = new RegExp(`(?<![a-z0-9])${RegExp.escape(lower)}(?![a-z0-9])`, "iu");
        const reexport = written.length === 1 ? reexports.get(lower) : undefined;
        const inHeading = new RegExp(`${whole.source}(?!\\.)`, "iu");
        return { lower, reexport, terms: terms(word), whole, inHeading };
      }),
  };
}
