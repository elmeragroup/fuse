/**
 * Ranks the docs catalog's sections against a free-text query. The index is built once at startup,
 * so a query reads maps, plus a substring search for an identifier it names in the fields that
 * hold that identifier's terms.
 *
 * A document scores on its keywords and on a query that names its whole title, and each of its
 * sections on its heading and its prose, with BM25 weights. A query term in a section's code makes
 * the section a match without adding to its score. A hit is one document with its best section, so
 * a page appears once, and the agent's next `read_doc` call can ask for that section alone.
 * A section the catalog marks `searched: false`, such as a block's source file, is not indexed.
 *
 * Pages and sections compare on an ordered list of ranks, {@link PAGE_RANKS} and
 * {@link SECTION_RANKS}. The first rank that tells two candidates apart decides, so a new rule is
 * one more entry in a list.
 */

import type { CatalogDocument, CatalogKind } from "@elmeragroup/docs-catalog";

import type { Query } from "./query.ts";
import { readQuery, terms } from "./query.ts";

/** One ranked result, a document with the section that matched it best. */
export type Hit = {
  /** The document's title, with the section's heading after it when the hit is not the lead section. */
  readonly title: string;
  /** The site-relative href, with the section's fragment when the document has sections. */
  readonly href: string;
  /** Text around the match that picked the section, at most {@link EXCERPT_LENGTH} characters. */
  readonly excerpt: string;
  /**
   * The query's words, as written, that neither the page's title, keywords and description nor the
   * section holds. Empty when the hit matches the whole query. Stop words and the words that ask
   * for the API never count.
   */
  readonly missing: readonly string[];
};

/** The ranked hits for a query, and whether the catalog could match the whole of it. */
export type Results = {
  /** Up to the limit's hits, best first. */
  readonly hits: readonly Hit[];
  /**
   * Whether some page, among the hits or not, holds every term of the query's written words in its
   * title, keywords or description or in any of its sections. When none does, every hit has a
   * `missing` word.
   */
  readonly anyPageHoldsAll: boolean;
};

/** The most characters of an excerpt. */
export const EXCERPT_LENGTH = 300;

/** The id the docs site gives the heading over a page's API parts. */
const API_REFERENCE_ID = "api-reference";

/** How often each term occurs in a text. */
function frequencies(words: readonly string[]): ReadonlyMap<string, number> {
  const counts = new Map<string, number>();
  for (const word of words) counts.set(word, (counts.get(word) ?? 0) + 1);
  return counts;
}

/** One kind of text in a section, ready to score and to cut an excerpt from. */
type Field = {
  readonly counts: ReadonlyMap<string, number>;
  readonly length: number;
  /** The text with whitespace collapsed, for excerpts and for identifiers written in a query. */
  readonly text: string;
};

/** One section, ready to score. */
type IndexedSection = {
  readonly id: string;
  readonly heading: string;
  readonly headingTerms: ReadonlySet<string>;
  /** The part an API section documents, such as `Select.Root`, lowercased. */
  readonly partName: string | undefined;
  /** The text outside code fences: paragraphs, lists and API tables. */
  readonly prose: Field;
  /**
   * The text inside code fences, which is mostly demo source. It admits a section and gives no
   * score, so it keeps no length and no lowercased copy.
   */
  readonly code: Pick<Field, "counts" | "text">;
};

/** One document, ready to score. */
type IndexedDocument = {
  readonly document: CatalogDocument;
  readonly titleTerms: ReadonlySet<string>;
  /** The title lowercased without spaces, so `Button group` reads as the identifier `ButtonGroup`. */
  readonly titleName: string;
  readonly keywordTerms: ReadonlySet<string>;
  readonly descriptionTerms: ReadonlySet<string>;
  /**
   * The terms of the title, of every keyword and of the description. Unlike {@link keywordTerms},
   * it keeps dotted keywords, so a hit holds a part name that its page lists.
   */
  readonly ownTerms: ReadonlySet<string>;
  /** {@link ownTerms} with every section's heading, prose and code. */
  readonly allTerms: ReadonlySet<string>;
  readonly sections: readonly IndexedSection[];
};

/** The search index over a catalog's documents. */
export type SearchIndex = {
  readonly documents: readonly IndexedDocument[];
  /** In how many sections each term occurs, in any field. */
  readonly sectionFrequency: ReadonlyMap<string, number>;
  /** In how many documents' titles, keywords or descriptions each term occurs. */
  readonly documentFrequency: ReadonlyMap<string, number>;
  readonly sectionCount: number;
  /** The mean length in terms of a section's prose, for BM25's length normalization. */
  readonly averageProseLength: number;
  /**
   * The section that documents each re-exported part, by the part's name lowercased, such as
   * `/components/chart#api-chart-marker` for `areachart.marker`. The docs generator resolves them.
   */
  readonly reexports: ReadonlyMap<string, string>;
};

/** The heading text of a section, which is its first line without the leading hashes. */
function headingOf(markdown: string): string {
  const [first = ""] = markdown.split("\n", 1);
  return first.replace(/^#+\s*/u, "").trim();
}

/** The API part a heading names, such as `Select.Root` in `Select.Root · RSC: client`. */
function partNameOf(id: string, heading: string): string | undefined {
  if (!id.startsWith("api-") || id === API_REFERENCE_ID) return undefined;
  return heading.split(" · ", 1)[0]?.trim().toLowerCase();
}

/** Collapses lines into one line of text, without table cell pipes. */
function flatten(lines: readonly string[]): string {
  return lines
    .join(" ")
    .replace(/(?<!\\)\|/gu, " ")
    .replace(/\\\|/gu, "|")
    .replace(/\s+/gu, " ")
    .trim();
}

/**
 * A fence line, indented or not, as the docs generator reads one: its run of three or more
 * backticks or tildes, then the rest of the line.
 */
const FENCE = /^\s*(`{3,}|~{3,})(.*)$/u;

/**
 * Splits a section's markdown, without its heading line, into prose and code. Fence markers, table
 * rules and the `Source:` line that names a demo's or a part's file belong to neither. As in
 * CommonMark, only a run of the opening fence's character, at least as long and with no info
 * string, closes it, so a four-backtick fence can show a three-backtick one as code. A backtick
 * run followed by another backtick on its line opens no fence, because a backtick fence's info
 * string holds none, so ```` ```foo``` ```` is a code span in prose.
 */
function splitText(markdown: string) {
  const prose: string[] = [];
  const code: string[] = [];
  let open: string | null = null;
  for (const line of markdown.split(/\r\n?|\n/u).slice(1)) {
    const [, run = "", rest = ""] = FENCE.exec(line) ?? [];
    if (open === null) {
      if (run !== "" && !(run.startsWith("`") && rest.includes("`"))) open = run;
      else if (!/^\|[\s|:-]+\|$/u.test(line) && !/^Source: `[^`]*`$/u.test(line)) prose.push(line);
    } else if (run.startsWith(open[0] ?? "") && run.length >= open.length && rest.trim() === "") {
      open = null;
    } else {
      code.push(line);
    }
  }
  return { prose: flatten(prose), code: flatten(code) };
}

function fieldOf(text: string): Field {
  const words = terms(text);
  return {
    counts: frequencies(words),
    length: words.length,
    text,
  };
}

function countInto(counts: Map<string, number>, keys: Iterable<string>): void {
  for (const key of keys) counts.set(key, (counts.get(key) ?? 0) + 1);
}

/**
 * Builds the search index.
 *
 * @param documents - The catalog's documents, in catalog order, which also breaks ties.
 * @returns The index {@link search} reads.
 */
export function buildIndex(documents: readonly CatalogDocument[]): SearchIndex {
  const sectionFrequency = new Map<string, number>();
  const documentFrequency = new Map<string, number>();
  let sectionCount = 0;
  let proseTotal = 0;
  const indexed = documents.map((document): IndexedDocument => {
    const titleTerms = new Set(terms(document.title));
    // A dotted keyword is an API part's name, such as `Autocomplete.List`, which its API section
    // heading already indexes. As a keyword it would rank the page for "list" as a topic.
    const keywordTerms = new Set(
      document.keywords.filter((keyword) => !keyword.includes(".")).flatMap(terms)
    );
    const descriptionTerms = new Set(terms(document.description));
    countInto(documentFrequency, new Set([...titleTerms, ...keywordTerms, ...descriptionTerms]));
    // A section the catalog marks as not searched stays out of every count, so its terms neither
    // admit its page nor weigh on any other.
    const searched = document.sections.filter((section) => section.searched !== false);
    const sections = searched.map((section): IndexedSection => {
      const heading = headingOf(section.markdown);
      const headingTerms = new Set(terms(heading));
      const text = splitText(section.markdown);
      const prose = fieldOf(text.prose);
      const code = { counts: frequencies(terms(text.code)), text: text.code };
      countInto(sectionFrequency, new Set([...headingTerms, ...prose.counts.keys(), ...code.counts.keys()]));
      sectionCount += 1;
      proseTotal += prose.length;
      return {
        id: section.id,
        heading,
        headingTerms,
        partName: partNameOf(section.id, heading),
        prose,
        code,
      };
    });
    const ownTerms = new Set([...titleTerms, ...document.keywords.flatMap(terms), ...descriptionTerms]);
    const allTerms = new Set([
      ...ownTerms,
      ...sections.flatMap((section) => [
        ...section.headingTerms,
        ...section.prose.counts.keys(),
        ...section.code.counts.keys(),
      ]),
    ]);
    return {
      document,
      titleTerms,
      titleName: document.title.replace(/\s+/gu, "").toLowerCase(),
      keywordTerms,
      descriptionTerms,
      ownTerms,
      allTerms,
      sections,
    };
  });
  return {
    documents: indexed,
    sectionFrequency,
    documentFrequency,
    sectionCount,
    averageProseLength: sectionCount === 0 ? 0 : proseTotal / sectionCount,
    reexports: new Map(
      documents.flatMap((document) =>
        document.reexports.map(
          ({ name, href, section }) => [name.toLowerCase(), `${href}#${section}`] as const
        )
      )
    ),
  };
}

/** BM25's inverse document frequency, which weighs rare terms more. */
function inverseFrequency(count: number, total: number): number {
  return Math.log(1 + (total - count + 0.5) / (count + 0.5));
}

/** BM25's term-frequency saturation and length normalization. */
const K1 = 1.2;
const B = 0.75;

/** The weights of a match in each field, relative to one BM25 body match. */
const WEIGHTS = { wholeTitle: 4, keyword: 3, heading: 2.5 } as const;

/** A term's inverse frequency over the sections. */
function sectionWeight(index: SearchIndex, term: string): number {
  return inverseFrequency(index.sectionFrequency.get(term) ?? 0, index.sectionCount);
}

/** A term's inverse frequency over the documents' titles, keywords and descriptions. */
function documentWeight(index: SearchIndex, term: string): number {
  return inverseFrequency(index.documentFrequency.get(term) ?? 0, index.documents.length);
}

function bodyScore(index: SearchIndex, field: Field, query: readonly string[]): number {
  const norm = 1 - B + (B * field.length) / Math.max(1, index.averageProseLength);
  let score = 0;
  for (const term of query) {
    const count = field.counts.get(term) ?? 0;
    if (count > 0) score += (sectionWeight(index, term) * count * (K1 + 1)) / (count + K1 * norm);
  }
  return score;
}

function headingScore(index: SearchIndex, section: IndexedSection, query: readonly string[]): number {
  let score = 0;
  for (const term of query) {
    if (section.headingTerms.has(term)) score += WEIGHTS.heading * sectionWeight(index, term);
  }
  return score;
}

function scoreDocument(index: SearchIndex, entry: IndexedDocument, query: readonly string[]): number {
  let score = 0;
  for (const term of query) {
    if (entry.keywordTerms.has(term)) score += WEIGHTS.keyword * documentWeight(index, term);
  }
  // A query that names the whole title asks for this page.
  if (entry.titleTerms.size > 0 && [...entry.titleTerms].every((term) => query.includes(term))) {
    for (const term of entry.titleTerms) score += WEIGHTS.wholeTitle * documentWeight(index, term);
  }
  return score;
}

/**
 * Whether a query word names a section's API part, such as `Select.Root` or `AspectRatio`. A plain
 * word, such as `button`, names a page through its title instead, so it counts only when written
 * as an identifier, with a dot or an inner capital. A re-export written alone names the section
 * that documents the part it repeats, so `AreaChart.Marker` names Chart's `Chart.Marker`.
 */
function namesPart(entry: IndexedDocument, section: IndexedSection, query: Query): boolean {
  return query.identifiers.some((identifier) =>
    identifier.reexport === undefined
      ? identifier.lower === section.partName
      : identifier.reexport === `${entry.document.href}#${section.id}`
  );
}

/**
 * Whether a section's heading holds every one of the terms, as "Frosted tooltip" holds the query
 * terms that Chart's title leaves. A heading names what its section is about. Holding every term
 * anywhere in the section's prose is weaker evidence: a long API table holds "show", "loading",
 * "state" and "button" without being about a button's loading state.
 */
function headsQuery(section: IndexedSection, wanted: readonly string[]): boolean {
  return wanted.every((term) => section.headingTerms.has(term));
}

/**
 * Whether a section's heading holds every one of the terms as {@link headsQuery} reads it, and,
 * on an API part, its prose holds at least one of them. A part's heading is a name, whose words
 * can hold the terms without the part documenting them: `ActionBar.ButtonLabel` holds "button" and
 * "label" and says it has no props of its own, while `ActionBar.Button` explains how to give the
 * label. One term in the prose is enough: `Chart.SlotLabel` documents the label and need not
 * repeat "slot".
 */
function headsSection(section: IndexedSection, rest: readonly string[]): boolean {
  return (
    headsQuery(section, rest) &&
    (section.partName === undefined || rest.some((term) => section.prose.counts.has(term)))
  );
}

/**
 * Whether a section's heading is the whole query: the same terms in the query's order, as Frame's
 * demo "Collapsible panels" is for `Collapsible panels`. Button Group's demo "Horizontal
 * separator" holds the words of `separator horizontal` but states another topic.
 */
function statesQuery(section: IndexedSection, query: readonly string[]): boolean {
  const heading = [...section.headingTerms];
  return heading.length === query.length && heading.every((term, at) => term === query[at]);
}

/** Whether a section's heading or prose holds every query term that the page's title leaves. */
function answers(section: IndexedSection, rest: readonly string[]): boolean {
  return rest.every((term) => section.headingTerms.has(term) || section.prose.counts.has(term));
}

/**
 * How many of the query's identifiers a section holds whole and as written, case aside, in its
 * heading or its prose, or, when `titled` is true, through the page's title. A heading counts, so
 * `TanStack Start` lands on the section of that name, unless the identifier only opens a part's
 * name: the heading `DateRangePicker.StartInput` holds no `DateRangePicker`, so that part does not
 * tie with the sections whose prose names the component. The title holds the identifier it spells,
 * as "Button group" spells `ButtonGroup`. An identifier whose terms the prose lacks cannot occur in
 * it, so only prose that holds them all is searched.
 */
function literalsIn(entry: IndexedDocument, section: IndexedSection, query: Query, titled: boolean): number {
  return query.identifiers.filter(
    (identifier) => (titled && identifier.lower === entry.titleName) || spells(section, identifier)
  ).length;
}

/** Whether a section's heading or prose holds the identifier whole and as written, case aside. */
function spells(section: IndexedSection, identifier: Query["identifiers"][number]): boolean {
  const { prose } = section;
  return (
    identifier.inHeading.test(section.heading) ||
    (identifier.terms.every((term) => prose.counts.has(term)) && identifier.whole.test(prose.text))
  );
}

/** The scores one section earns for the query terms the page's title does not cover. */
type SectionCandidate = {
  readonly section: IndexedSection;
  readonly namedPart: boolean;
  /**
   * How many of the query's identifiers, such as `onValueChange`, the heading or prose holds as
   * written or the page's title spells, counted only when the heading and prose hold every query
   * term the title leaves. Zero for a section that lacks one of those terms.
   */
  readonly answered: number;
  /**
   * Whether the heading holds every query term that the page's title leaves, and, on an API part,
   * the prose holds them too.
   */
  readonly headed: boolean;
  /** How many of the query's identifiers the heading or prose holds as written. */
  readonly spelled: number;
  readonly prose: number;
};

/**
 * How a page's sections compare, first rank first. Equal sections keep page order.
 *
 * 1. A section the query names as an API part, so `Widget.Root state` lands on that part rather than
 *    on a demo headed "Root state".
 * 2. More identifiers held by a section that also holds every other query term. The page's title
 *    counts as holding the identifier it spells, so in `ButtonGroup vertical` the "Vertical" demo
 *    competes with the API section whose prose spells `ButtonGroup`. A section that lacks one of
 *    the other terms gets nothing here, so in `DataTable hide column` the `DataTable.ColumnToggle`
 *    part, which holds "hide", outranks `DataTable.ResizeHandle`, whose prose spells `DataTable`
 *    but never says "hide". An identifier is exact where a term is only stemmed, so this rank
 *    comes before the heading. With the heading first, Button lands on its "Pending" demo, which does not spell
 *    `isPending`, and the query leads with `Command.Back`, which repeats Button's prop.
 * 3. A heading that holds every query term the title leaves, so `ButtonGroup vertical` then picks
 *    the "Vertical" demo and `Halo dots` Chart's demo of that name over the `Chart.Dots` table. An
 *    API part's heading counts only when its prose holds those terms too, so in `Action Bar button
 *    label prop` the part `ActionBar.ButtonLabel`, whose name holds both words and whose section
 *    says it has no props of its own, does not outrank `ActionBar.Button`, which explains the label.
 * 4. More identifiers the heading or prose spells, without the title's credit, so in `DateRangePicker
 *    start day name` the section whose prose names the component outranks `DateRangePicker.StartInput`,
 *    which holds the words but not the name.
 * 5. The stronger BM25 match in heading and prose.
 */
const SECTION_RANKS: readonly ((candidate: SectionCandidate) => number)[] = [
  (candidate) => (candidate.namedPart ? 1 : 0),
  (candidate) => candidate.answered,
  (candidate) => (candidate.headed ? 1 : 0),
  (candidate) => candidate.spelled,
  (candidate) => candidate.prose,
];

/** One page with the section it lands on and the evidence for both. */
type PageCandidate = {
  readonly entry: IndexedDocument;
  readonly section: IndexedSection | undefined;
  /** The query terms the page's title leaves for the sections to match. */
  readonly rest: readonly string[];
  /** Whether a query word names one of the page's API parts, such as `Chart.Line`. */
  readonly namedPart: boolean;
  /**
   * Whether a reference page documents one of the query's identifiers as an export: names it as an
   * API part, or holds it as written in an API section, whichever section the page lands on.
   */
  readonly documentsExport: boolean;
  /** Whether the query's terms are exactly the page's title, such as `Line chart`. */
  readonly namedTitle: boolean;
  /**
   * Whether the query's written words name every term of the page's title, whatever else they
   * hold, as `button label` names Button. {@link search} and the `namedPage` rank both read it.
   */
  readonly wholeTitle: boolean;
  /**
   * How many of the query's identifiers, such as `ColorSchemeScript`, the section's heading or prose
   * holds as written, or the page's title spells, as "Button group" spells `ButtonGroup`.
   */
  readonly literals: number;
  /**
   * Whether the query holds every term of the page's title and the section's heading or prose holds
   * every other term, as Button's API section holds "label" for `button label`.
   */
  readonly namedPage: boolean;
  /** Whether the page's title and description hold every query term, as Span's "Inline text." does. */
  readonly described: boolean;
  /**
   * Whether the section's heading is the whole query, the same terms in the same order, as Frame's
   * demo "Collapsible panels" is.
   */
  readonly entitled: boolean;
  /**
   * Whether the page's title and its section's heading hold every query term, as the theming
   * handbook's section "TanStack Start" does.
   */
  readonly headed: boolean;
  /**
   * How many of the query's terms the page's title and description hold. Keywords do not count,
   * because most of them are demo titles, such as the charts' "Step before".
   */
  readonly coverage: number;
  /** How many of the query's terms the page's title holds. */
  readonly titled: number;
  /** The page's own fields and its section's heading and prose, scaled by the share of terms they hold. */
  readonly prose: number;
};

/**
 * How pages compare, first rank first. The sort is stable, so equal pages keep catalog order.
 *
 * 1. A page with an API part the query names, so `Chart.Line` lands on the Chart part rather than
 *    on the Line chart page, whose title holds both words.
 * 2. A page the query names by its title.
 * 3. More of the query's identifiers held as written by the section, or spelled by the title, so
 *    an export's own section outranks a page whose title shares its words. An identifier is exact
 *    where a term is only stemmed, so this rank comes before the ranks that count terms. With rank
 *    4 above it, `isPending` lands on Loader's lead section, whose description holds "pending".
 * 4. A page whose title and description hold every query term, as Span's "Inline text." does,
 *    and Toggle group's "A set of buttons" does for `set button`.
 * 5. A page whose title the query's written words name whole, when the section holds every other
 *    term, so `button label` lands on Button's API section, which documents `aria-label`, rather
 *    than on another component's demo headed "Label". A page whose title and description state the
 *    whole query stays above it. {@link search} turns this rank off when a section's heading is the
 *    whole query in its order.
 * 6. A page whose title and section heading hold every query term, so `Frosted tooltip` lands on
 *    Chart's demo of that name rather than on Tooltip, whose title holds one word. It comes after
 *    ranks 4 and 5, which ask more of the page than one heading: with it above rank 3, and so above
 *    them, `inline text` lands on Text Field's demo "Inline" rather than on Span, whose description
 *    is "Inline text.", and `button label` on Popover Info Button's demo "Label".
 * 7. More of the query's terms in the title and description, so one word in a demo heading cannot
 *    lift a page past one that is about the query, and then more of them in the title.
 * 8. The stronger match in titles, keywords, headings and prose.
 */
const PAGE_RANKS: readonly ((candidate: PageCandidate) => number)[] = [
  (candidate) => (candidate.namedPart ? 1 : 0),
  (candidate) => (candidate.namedTitle ? 1 : 0),
  (candidate) => candidate.literals,
  (candidate) => (candidate.described ? 1 : 0),
  (candidate) => (candidate.namedPage ? 1 : 0),
  (candidate) => (candidate.headed ? 1 : 0),
  (candidate) => candidate.coverage,
  (candidate) => candidate.titled,
  (candidate) => candidate.prose,
];

/** Compares two candidates on ranks, higher first, and on the first rank that differs. */
function byRanks<C>(ranks: readonly ((candidate: C) => number)[]) {
  return (left: C, right: C): number => {
    for (const rank of ranks) {
      const difference = rank(right) - rank(left);
      if (difference !== 0) return difference;
    }
    return 0;
  };
}

const compareSections = byRanks(SECTION_RANKS);
const comparePages = byRanks(PAGE_RANKS);

/**
 * Whether one of a page's API sections holds one of the query's identifiers as written, as
 * ConfirmButton's `#api-confirmbutton` holds `onConfirm`: the page documents it as an export. The
 * identifier the page's title spells, such as `DatePicker`, names the page itself, whose lead
 * section answers it.
 */
function holdsExport(entry: IndexedDocument, section: IndexedSection, query: Query): boolean {
  return (
    section.id.startsWith("api-") &&
    query.identifiers.some(
      (identifier) => identifier.lower !== entry.titleName && spells(section, identifier)
    )
  );
}

/**
 * The section a page lands on. A query that asks for the API picks among the API parts, and lands
 * on `#api-reference` when no part matches. Any other query with nothing left to match lands on the
 * lead section, unless an API section holds one of its identifiers as written: `onConfirm` leaves
 * ConfirmButton's title no term to match, and lands on the part that documents the prop.
 * `titleSpells` says whether the page's title spells one of the query's identifiers, so a page whose
 * title spells none counts each section's identifiers once.
 */
function bestSection(
  index: SearchIndex,
  entry: IndexedDocument,
  query: Query,
  rest: readonly string[],
  titleSpells: boolean
): SectionCandidate | undefined {
  let best: SectionCandidate | undefined;
  for (const section of entry.sections) {
    if (query.wantsApi && !section.id.startsWith("api-")) continue;
    const namedPart = namesPart(entry, section, query);
    const prose = headingScore(index, section, rest) + bodyScore(index, section.prose, rest);
    const inCode = rest.some((term) => section.code.counts.has(term));
    if (!namedPart && prose === 0 && !inCode && !holdsExport(entry, section, query)) continue;
    const spelled = literalsIn(entry, section, query, false);
    const credited = titleSpells ? literalsIn(entry, section, query, true) : spelled;
    const candidate = {
      section,
      namedPart,
      answered: answers(section, rest) ? credited : 0,
      headed: headsSection(section, rest),
      spelled,
      prose,
    };
    if (best === undefined || compareSections(candidate, best) < 0) best = candidate;
  }
  return best;
}

/** Whether a page's fields, or its section's heading and prose, hold the term. */
function holds(entry: IndexedDocument, section: IndexedSection | undefined, term: string): boolean {
  return (
    entry.titleTerms.has(term) ||
    entry.keywordTerms.has(term) ||
    entry.descriptionTerms.has(term) ||
    (section !== undefined && (section.headingTerms.has(term) || section.prose.counts.has(term)))
  );
}

/**
 * Whether the query's written words name every term of the page's title, counting only the words
 * whose terms all lie in the title. `button` names Button in `button label`, and the glued
 * `themeSET` in `apply the brand themeSET UP` names no Theming page, though its terms hold "theme".
 */
function namesWholeTitle(entry: IndexedDocument, query: Query): boolean {
  const named = new Set(
    query.written
      .filter((word) => word.terms.every((term) => entry.titleTerms.has(term)))
      .flatMap((word) => word.terms)
  );
  return entry.titleTerms.size > 0 && [...entry.titleTerms].every((term) => named.has(term));
}

function rankPage(index: SearchIndex, entry: IndexedDocument, query: Query): PageCandidate | undefined {
  // The words of the page's title pick the page, and its sections compete on the rest, so
  // "date picker" lands on the lead section and "button pending" on the section about pending.
  const rest = query.terms.filter((term) => !entry.titleTerms.has(term));
  const titleSpells = query.identifiers.some((identifier) => identifier.lower === entry.titleName);
  const found = bestSection(index, entry, query, rest, titleSpells);
  // A query whose terms are exactly the page's title, such as `DatePicker`, names the page.
  const namesTitle =
    entry.titleTerms.size > 0 && rest.length === 0 && query.terms.length === entry.titleTerms.size;
  const namedPart = found?.namedPart === true;
  const proseRaw = scoreDocument(index, entry, query.terms) + (found?.prose ?? 0);
  // A page with no sections, such as `/releases`, matches on its title and description alone.
  const coverage = query.terms.filter(
    (term) => entry.titleTerms.has(term) || entry.descriptionTerms.has(term)
  ).length;
  if (found === undefined && proseRaw === 0 && coverage === 0) return undefined;
  // A page that matches every query word ranks above one that matches a rare word alone.
  const share = query.terms.filter((term) => holds(entry, found?.section, term)).length / query.terms.length;
  const fallback = query.wantsApi
    ? entry.sections.find((section) => section.id === API_REFERENCE_ID)
    : undefined;
  const section = found?.section ?? fallback ?? entry.sections[0];
  const wholeTitle = namesWholeTitle(entry, query);
  return {
    entry,
    section,
    rest,
    namedPart,
    documentsExport:
      entry.document.kind === "reference" &&
      (namedPart || entry.sections.some((candidate) => holdsExport(entry, candidate, query))),
    namedTitle: namesTitle,
    wholeTitle,
    literals:
      found === undefined ? 0 : titleSpells ? literalsIn(entry, found.section, query, true) : found.spelled,
    namedPage: section !== undefined && wholeTitle && answers(section, rest),
    described: query.terms.every((term) => entry.titleTerms.has(term) || entry.descriptionTerms.has(term)),
    entitled: section !== undefined && statesQuery(section, query.terms),
    headed: section !== undefined && headsQuery(section, rest),
    coverage,
    titled: query.terms.length - rest.length,
    prose: proseRaw * share,
  };
}

/** Where a word first occurs in lowercased text, at a word start if it occurs there, or -1. */
function positionOf(lower: string, word: string): number {
  const atStart = lower.search(new RegExp(`(?<![a-z0-9])${RegExp.escape(word)}`, "u"));
  return atStart >= 0 ? atStart : lower.indexOf(word);
}

/**
 * Where a query word as written first occurs in lowercased text, or -1. An identifier counts whole
 * first, as ranking counts it, so `onOpenChange` does not anchor on `onOpenChangeComplete`. Text
 * that holds it only inside a longer identifier, as `onOpenChange` holds `onOpen`, anchors there.
 */
function writtenPosition(lower: string, word: string, query: Query): number {
  const written = word.toLowerCase();
  const identifier = query.identifiers.find((candidate) => candidate.lower === written);
  if (identifier === undefined) return positionOf(lower, written);
  const whole = lower.search(identifier.whole);
  return whole >= 0 ? whole : positionOf(lower, written);
}

/**
 * Text around the match, cut at word edges to at most {@link EXCERPT_LENGTH} characters. The
 * match is the first query word as written that the text holds, longest word first, so
 * `onValueChange` anchors on itself rather than on an earlier `value`. Without one, the earliest
 * term; without that, the text's start.
 */
function excerptOf(text: string, query: Query, matched: readonly string[]): string {
  const lower = text.toLowerCase();
  const written = [...query.words].sort((left, right) => right.length - left.length);
  let first = -1;
  for (const word of written) {
    if (terms(word).some((term) => matched.includes(term))) {
      first = writtenPosition(lower, word, query);
      if (first >= 0) break;
    }
  }
  if (first < 0) {
    const positions = matched.map((term) => positionOf(lower, term)).filter((position) => position >= 0);
    first = positions.length === 0 ? 0 : Math.min(...positions);
  }
  // Start at a word edge, unless the next space comes after the match, as in a long token holding it.
  let start = Math.max(0, first - 80);
  if (start > 0) {
    const space = text.indexOf(" ", start);
    if (space >= 0 && space < first) start = space + 1;
  }
  const lead = start > 0 ? "…" : "";
  const room = EXCERPT_LENGTH - lead.length;
  if (text.length - start <= room) return lead + text.slice(start);
  const cut = text.lastIndexOf(" ", start + room - 1);
  const end = cut > start ? cut : start + room - 1;
  return `${lead}${text.slice(start, end)}…`;
}

/**
 * The hit for a ranked page, with its excerpt cut from the first of the section's prose and code
 * that holds a matched term, else from its prose, else from the page's description.
 */
function hitOf(candidate: PageCandidate, query: Query): Hit {
  const { entry, section, rest } = candidate;
  const { document } = entry;
  const matched = rest.length > 0 ? rest : query.terms;
  const missing = missingWords(entry, section, query);
  if (section === undefined) {
    return {
      title: document.title,
      href: document.href,
      excerpt: excerptOf(document.description, query, matched),
      missing,
    };
  }
  const fields = [section.prose, section.code];
  const text =
    fields.find((field) => matched.some((term) => field.counts.has(term)))?.text ??
    fields.find((field) => field.text !== "")?.text ??
    document.description;
  return {
    title: section === entry.sections[0] ? document.title : `${document.title} › ${section.heading}`,
    href: `${document.href}#${section.id}`,
    excerpt: excerptOf(text, query, matched),
    missing,
  };
}

/**
 * The query's words as written that a hit lacks. A word counts as held when the page's title,
 * keywords or description or the section the hit shows hold each of its terms. The section's code
 * counts, because code admits a section and can hold the excerpt. The ranking never reads this list.
 */
function missingWords(
  entry: IndexedDocument,
  section: IndexedSection | undefined,
  query: Query
): readonly string[] {
  const held = (term: string) =>
    entry.ownTerms.has(term) ||
    (section !== undefined &&
      (section.headingTerms.has(term) || section.prose.counts.has(term) || section.code.counts.has(term)));
  return query.written.filter((word) => !word.terms.every(held)).map((word) => word.text);
}

/** What narrows a search. */
export type SearchOptions = {
  /**
   * The one kind of page to search: `reference` for the component pages, the Foundations pages and
   * the handbook, `guidance` for the Guidelines and pattern pages. Every page when left out.
   */
  readonly kind?: CatalogKind;
};

/**
 * How pages compare when the query names a reference page or an export: a reference page above any
 * guidance page, then {@link PAGE_RANKS}. A guidance page restates a component's facts in a task's
 * words, so its prose can outscore the component's own page on the component's name.
 */
const compareReferenceFirst = byRanks([
  (candidate: PageCandidate) => (candidate.entry.document.kind === "reference" ? 1 : 0),
  ...PAGE_RANKS,
]);

/**
 * Ranks the catalog against a query.
 *
 * @param index - The index from {@link buildIndex}.
 * @param query - The query text.
 * @param limit - The most hits to return.
 * @param options - The kind of page to search, when the caller wants one.
 * @returns Up to `limit` hits, best first, one per document, and whether any page of that kind holds
 *   every term the query's written words stand for. Equal scores keep catalog order. No hits when
 *   the query has no terms or nothing matches.
 */
export function search(
  index: SearchIndex,
  query: string,
  limit: number,
  options: SearchOptions = {}
): Results {
  const parsed = readQuery(query, index.reexports);
  if (parsed.terms.length === 0) return { hits: [], anyPageHoldsAll: false };
  const ranked: PageCandidate[] = [];
  const named = [...new Set(parsed.written.flatMap((word) => word.terms))];
  let anyPageHoldsAll = false;
  for (const entry of index.documents) {
    if (options.kind !== undefined && entry.document.kind !== options.kind) continue;
    const candidate = rankPage(index, entry, parsed);
    if (candidate !== undefined) ranked.push(candidate);
    anyPageHoldsAll ||= named.every((term) => entry.allTerms.has(term));
  }
  // A query that names a reference page's whole title, such as `button pending`, or an export, such
  // as `isPending`, asks for the reference. A search of every kind then ranks the reference pages
  // first, so a pattern that mentions Button cannot outrank Button. A query that names a longer
  // guidance title whole, such as `Button guidelines`, asks for that page instead, and `form` still
  // asks for Form rather than the Forms pattern, whose title is no longer.
  const longestTitle = (kind: CatalogKind) =>
    Math.max(
      0,
      ...ranked
        .filter((candidate) => candidate.wholeTitle && candidate.entry.document.kind === kind)
        .map((candidate) => candidate.entry.titleTerms.size)
    );
  const referenceTitle = longestTitle("reference");
  const guidanceTitle = longestTitle("guidance");
  // An identifier asks for the reference only when a reference page documents it: names it as an
  // API part, or holds it in an API section, which the page decides across all its API sections
  // before it picks the one it lands on. `log in with BankID` names no export, though the Patterns
  // index quotes the word, so it finds the pattern that covers it.
  const namesExport = ranked.some((candidate) => candidate.documentsExport);
  const referenceFirst =
    options.kind === undefined && guidanceTitle <= referenceTitle && (namesExport || referenceTitle > 0);
  // The guidance page whose longer title the query names whole, such as `SelectField guidelines`,
  // ranks above the component whose API part the query's identifier also names.
  const namedGuidance = (candidate: PageCandidate) =>
    guidanceTitle > referenceTitle &&
    candidate.wholeTitle &&
    candidate.entry.document.kind === "guidance" &&
    candidate.entry.titleTerms.size === guidanceTitle;
  const competes = (candidate: PageCandidate) =>
    !referenceFirst || candidate.entry.document.kind === "reference";
  // A heading that is the whole query, in its order, states it better than a page the query names
  // by one word, so `Collapsible panels` lands on Frame's demo of that name rather than on
  // Collapsible. Button Group's "Horizontal separator" holds the words of `separator horizontal`
  // in another order, so Separator keeps its lead. While reference pages come first, only their
  // headings count.
  const stated = ranked.some((candidate) => candidate.entitled && competes(candidate));
  // Excerpts are built for the returned hits alone.
  const hits = (stated ? ranked.map((candidate) => ({ ...candidate, namedPage: false })) : ranked)
    .sort(
      (left, right) =>
        Number(namedGuidance(right)) - Number(namedGuidance(left)) ||
        (referenceFirst ? compareReferenceFirst : comparePages)(left, right)
    )
    .slice(0, limit)
    .map((candidate) => hitOf(candidate, parsed));
  return { hits, anyPageHoldsAll };
}
