/**
 * Reading the `<DoAndDont>` pairs of a prose page, before `prose-page.ts` reads its sections.
 *
 * A pair is a `<DoAndDont>` that holds one comparison `<Demo>` and the tight bullet list of its
 * cases. The page shows each item as the caption of the card at its position (`do-and-dont.tsx`),
 * and the markdown twin prints the page as if the element were not there. So this module checks
 * that the page can caption each card as the twin lists it, then cuts each pair's tag lines from
 * the text: the opening tag and the blank lines after it, and the blank lines before the closing
 * tag and the tag itself. The section reader reads the cut text, and maps each line it fails back to
 * the page's own line.
 *
 * The page numbers the cards by their position in the demo's one `DoDontGrid`, and reads each item
 * as one paragraph that may open with a lead word (`src/lib/do-and-dont.ts`). A pair the page would
 * caption differently from its list fails here, as does a comparison demo outside a pair.
 */

import * as Result from "effect/Result";
import type { List, ListItem, Nodes, PhrasingContent, Root, RootContent } from "mdast";
import { fromMarkdown } from "mdast-util-from-markdown";
import type { MdxJsxAttribute, MdxJsxFlowElement } from "mdast-util-mdx";
import { parseSync, Visitor } from "oxc-parser";
import type { JSXChild, JSXElement } from "oxc-parser";

import {
  DO_AND_DONT_ELEMENT,
  TONE_WORDS,
  afterBoldLead,
  readBoldLead,
  readLead,
} from "../../src/lib/do-and-dont.ts";
import type { CaseTone } from "../../src/lib/do-and-dont.ts";
import { MDX_GRAMMAR } from "./markdown-grammar.ts";
import { readDemoDeclaration } from "./page-source.ts";
import type { ProseDemo, ProseDemoLocation } from "./prose-page.ts";

/** Why a page's pairs cannot be read, and the line of the page that breaks the rule, when one does. */
export type PairProblem = { readonly line: number | undefined; readonly reason: string };

/** A page's text with its pairs' tag lines cut, and the page line each of its lines comes from. */
export type PairedText = {
  /** The text the section reader reads. */
  readonly text: string;
  /** The page's line for a line of `text`, both counted from 1. */
  readonly pageLine: (line: number) => number;
};

/** A span of the page's text, by offset. */
type Span = { readonly start: number; readonly end: number };

/** A pair's two children: its demo and the list of its cases. */
export type PairContents = { readonly demo: MdxJsxFlowElement; readonly list: List };

/**
 * Reads a `<DoAndDont>`'s children: one `<Demo>` and one list, in either order, and no attributes.
 * Generation and the MDX page checks both hold a pair to this rule.
 *
 * @param pair - The element.
 * @returns The demo and the list, or the reason the element breaks the rule.
 */
export function pairContents(pair: MdxJsxFlowElement): Result.Result<PairContents, string> {
  const [demo] = pair.children.filter((child) => isElement(child, "Demo"));
  const [list] = pair.children.filter((child): child is List => child.type === "list");
  if (pair.attributes.length > 0 || pair.children.length !== 2 || demo === undefined || list === undefined) {
    return Result.fail(
      `wraps other content in <${DO_AND_DONT_ELEMENT}>, which takes no attributes and holds one <Demo> and one list of its cases, in either order`
    );
  }
  return Result.succeed({ demo, list });
}

/**
 * Checks each pair of a page and cuts its tag lines. A page the MDX parser cannot read comes back
 * whole, for the section reader to fail.
 *
 * @param text - The page's text, with its frontmatter blanked as the section reader reads it.
 * @param readDemo - Reads a demo the page renders, or `null` when its file does not exist.
 * @returns The cut text, or the first rule a pair breaks.
 */
export function readPairs(
  text: string,
  readDemo: (location: ProseDemoLocation) => ProseDemo | null
): Result.Result<PairedText, PairProblem> {
  const root = parsed(text);
  const cuts: Span[] = [];
  for (const node of pageChildren(root)) {
    if (isElement(node, "Demo")) {
      const problem = unpairedProblem(node, readDemo);
      if (problem !== null) return Result.fail(problem);
      continue;
    }
    if (!isElement(node, DO_AND_DONT_ELEMENT)) continue;
    const checked = readPair(text, node, readDemo);
    if (Result.isFailure(checked)) return Result.fail(checked.failure);
    cuts.push(...checked.success);
  }
  return Result.succeed(cutText(text, cuts));
}

/**
 * The ids of the demos a page pairs with their lists. Their headings stay in the page and its
 * markdown, and the cards show the list, so the page's On this page column leaves them out.
 *
 * @param text - The body of the page's `page.mdx`, without its frontmatter, which the MDX parser
 *   would read as markdown. Generation has read the page, and fails it when the body is not valid MDX.
 * @returns The `id` of each paired `<Demo>`, none when the body is not valid MDX.
 */
export function pairedDemoIds(text: string): ReadonlySet<string> {
  const ids = new Set<string>();
  for (const pair of pageChildren(parsed(text))) {
    if (!isElement(pair, DO_AND_DONT_ELEMENT)) continue;
    const contents = pairContents(pair);
    if (Result.isFailure(contents)) continue;
    const id = stringAttributes(contents.success.demo).get("id");
    if (id !== undefined) ids.add(id);
  }
  return ids;
}

/** The page parsed as MDX, or `null` when it is not valid MDX. */
function parsed(text: string): Root | null {
  try {
    return fromMarkdown(text, MDX_GRAMMAR);
  } catch {
    return null;
  }
}

/** The children of the page's `<DocsPage>` elements, where a pair stands. */
function pageChildren(root: Root | null): readonly RootContent[] {
  return (root?.children ?? []).flatMap((node) => (isElement(node, "DocsPage") ? node.children : []));
}

/** The problem of a `<Demo>` outside a pair whose file renders comparison cards, or `null`. */
function unpairedProblem(
  demo: MdxJsxFlowElement,
  readDemo: (location: ProseDemoLocation) => ProseDemo | null
): PairProblem | null {
  const shown = demoSource(demo, readDemo);
  if (shown === null || comparison(shown.file, shown.source) === null) return null;
  return problem(
    demo,
    `renders the comparison demo ${shown.file} outside a <${DO_AND_DONT_ELEMENT}>; wrap the <Demo> and the list of its cases in one, so each card shows its case as its caption`
  );
}

/**
 * Checks one pair and returns the spans that cut its tag lines. A failure of the `<Demo>` itself,
 * such as a file that does not exist, is left to the section reader.
 */
function readPair(
  text: string,
  pair: MdxJsxFlowElement,
  readDemo: (location: ProseDemoLocation) => ProseDemo | null
): Result.Result<readonly Span[], PairProblem> {
  const contents = pairContents(pair);
  if (Result.isFailure(contents)) return Result.fail(problem(pair, contents.failure));
  const { demo, list } = contents.success;
  const spans = tagSpans(text, pair);
  if (Result.isFailure(spans)) {
    return Result.fail({
      line: spans.failure,
      reason: `writes a <${DO_AND_DONT_ELEMENT}> tag beside other text; write each tag unindented on a line of its own, with a blank line between it and the demo or list, and a blank line between it and the text around the pair, which starts at the margin`,
    });
  }
  const tags = spans.success;
  if (!isLevelThree(demo)) {
    return Result.fail(
      problem(
        demo,
        "gives a paired <Demo> a level other than level={3}; it sits under its section's heading, which the On this page column lists in its place"
      )
    );
  }
  const shown = demoSource(demo, readDemo);
  if (shown === null) return Result.succeed(tags);
  const tones = comparison(shown.file, shown.source);
  if (tones === null) {
    return Result.fail(
      problem(demo, `pairs the demo ${shown.file}, which renders no DoDontGrid of DoDontCard cases`)
    );
  }
  if (Result.isFailure(tones)) return Result.fail(problem(demo, tones.failure));
  const listProblem = captionsProblem(demo, list, tones.success, shown.file);
  return listProblem === null ? Result.succeed(tags) : Result.fail(listProblem);
}

/** The opening tag line and the blank lines after it, and the closing tag and the blank lines before it. */
const OPENING_TAG = new RegExp(`^<${DO_AND_DONT_ELEMENT}>\\n\\n+$`, "u");
const CLOSING_TAG = new RegExp(`^\\n\\n+</${DO_AND_DONT_ELEMENT}>$`, "u");
/** The text before an opening tag: none, or text that ends in a blank line, so the tag is unindented. */
const BLANK_BEFORE = /(?:^|\n)[ \t]*\n$|^$/u;
/**
 * The text after a closing tag: none, or the end of the tag's line, then blank lines up to the end or
 * to a line that starts at the margin.
 */
const BLANK_AFTER = /^(?:\n(?:[ \t]*\n)+(?=[^ \t\n]|$)|\n[ \t]*$|$)/u;

/**
 * The spans of a pair's tag lines, or the line of the tag that breaks their rule. Each tag stands
 * unindented on a line of its own, with a blank line between it and the pair's content, and a blank
 * line, or the page's edge, between it and the text around the pair, which starts at the margin. The
 * cut takes the blank lines inside, so the one outside keeps the content apart from that text:
 * without it, a line under the closing tag would continue the list's last item in the twin, and stand
 * apart from it on the site. An indented block after the blank line would do the same, as a second
 * block of that item.
 */
function tagSpans(text: string, pair: MdxJsxFlowElement): Result.Result<readonly Span[], number | undefined> {
  const first = pair.children[0];
  const last = pair.children.at(-1);
  const openingLine = pair.position?.start.line;
  if (first === undefined || last === undefined) return Result.fail(openingLine);
  const firstStart = offset(first, "start");
  const opening = { start: offset(pair, "start"), end: text.lastIndexOf("\n", firstStart - 1) + 1 };
  const closing = { start: offset(last, "end"), end: offset(pair, "end") };
  if (
    !OPENING_TAG.test(text.slice(opening.start, opening.end)) ||
    !BLANK_BEFORE.test(text.slice(0, opening.start))
  ) {
    return Result.fail(openingLine);
  }
  if (
    !CLOSING_TAG.test(text.slice(closing.start, closing.end)) ||
    !BLANK_AFTER.test(text.slice(closing.end))
  ) {
    return Result.fail(pair.position?.end.line);
  }
  return Result.succeed([opening, closing]);
}

/** Whether a demo names `level={3}`, the level of a comparison under its section's heading. */
function isLevelThree(demo: MdxJsxFlowElement): boolean {
  const level = demo.attributes.find(
    (attribute): attribute is MdxJsxAttribute =>
      attribute.type === "mdxJsxAttribute" && attribute.name === "level"
  )?.value;
  // oxlint-disable-next-line anti-slop/no-runtime-typeof -- parsed-source I/O: an MDX attribute's value is absent, a string or an expression node
  return level !== null && level !== undefined && typeof level !== "string" && level.value.trim() === "3";
}

/** The demo's file and source, or `null` when the element or its file cannot be read here. */
function demoSource(
  demo: MdxJsxFlowElement,
  readDemo: (location: ProseDemoLocation) => ProseDemo | null
): { readonly file: string; readonly source: string } | null {
  const declaration = readDemoDeclaration(stringAttributes(demo), "page");
  if (Result.isFailure(declaration)) return null;
  const { owner, file } = declaration.success;
  const shown = readDemo({ route: owner.slice(1), file });
  return shown === null ? null : { file, source: shown.source };
}

/**
 * The tones of a comparison demo's cards in the order the page numbers them, or `null` when the
 * file renders no comparison. The page gives each element child of the one `DoDontGrid` the caption
 * at its position, so every `DoDontCard` is a direct child of that grid, and every child is a card
 * or no case at all (see {@link isBlank}).
 */
function comparison(file: string, source: string): Result.Result<readonly CaseTone[], string> | null {
  if (!source.includes("DoDontGrid") && !source.includes("DoDontCard")) return null;
  const grids: JSXElement[] = [];
  let cards = 0;
  new Visitor({
    JSXElement: (element) => {
      const name = elementName(element);
      if (name === "DoDontGrid") grids.push(element);
      if (name === "DoDontCard") cards += 1;
    },
  }).visit(parseSync(file, source).program);
  if (grids.length === 0 && cards === 0) return null;
  const [grid] = grids;
  if (grid === undefined || grids.length > 1) {
    return Result.fail(
      `renders ${String(grids.length)} DoDontGrid elements in ${file}; a comparison demo renders its cards in one DoDontGrid`
    );
  }
  const children = grid.children.filter((child) => !isBlank(child));
  const tones: CaseTone[] = [];
  for (const child of children) {
    const tone = child.type === "JSXElement" && elementName(child) === "DoDontCard" ? cardTone(child) : null;
    if (tone === null) {
      return Result.fail(
        `renders something other than a DoDontCard, such as a fragment, a component or an expression, as a child of the DoDontGrid in ${file}, or a card whose tone is not written as "do" or "dont"; write each card as a direct child of the grid, which captions it by its position`
      );
    }
    tones.push(tone);
  }
  if (tones.length !== cards) {
    return Result.fail(
      `renders a DoDontCard outside its DoDontGrid in ${file}; write each card as a direct child of the grid, which captions it by its position`
    );
  }
  return Result.succeed(tones);
}

/** An element's name when it is a plain identifier, such as `DoDontCard`. */
function elementName(element: JSXElement): string | null {
  const { name } = element.openingElement;
  return name.type === "JSXIdentifier" ? name.name : null;
}

/**
 * Whether a child of the grid is no case: white space, a comment in braces, or white space in
 * braces, such as the `{" "}` oxfmt writes between two cards that share a line. `DoDontGrid` numbers
 * its element children only, so none of these moves a card's caption.
 */
function isBlank(child: JSXChild): boolean {
  if (child.type === "JSXText") return child.value.trim() === "";
  if (child.type !== "JSXExpressionContainer") return false;
  const { expression } = child;
  if (expression.type === "JSXEmptyExpression") return true;
  if (expression.type !== "Literal") return false;
  // oxlint-disable-next-line anti-slop/no-runtime-typeof -- parsed-source I/O: a JSX literal's value is a string, a number, a boolean, null, a RegExp or a bigint
  return typeof expression.value === "string" && expression.value.trim() === "";
}

/** The tone a card's `tone` attribute writes as a literal, or `null`. */
function cardTone(card: JSXElement): CaseTone | null {
  const attribute = card.openingElement.attributes.find(
    (candidate) =>
      candidate.type === "JSXAttribute" &&
      candidate.name.type === "JSXIdentifier" &&
      candidate.name.name === "tone"
  );
  const value = attribute?.type === "JSXAttribute" ? attribute.value : null;
  return value?.type === "Literal" && (value.value === "do" || value.value === "dont") ? value.value : null;
}

/**
 * The first problem with a pair's list as the cards' captions, or `null`. The cards run Do, Don't,
 * pair after pair; the list is a tight bullet list with one item per card, each one paragraph; and an
 * item's lead word names its card's tone and is followed by a word the caption can uppercase.
 */
function captionsProblem(
  demo: MdxJsxFlowElement,
  list: List,
  tones: readonly CaseTone[],
  file: string
): PairProblem | null {
  // Two columns put each Do beside the Don't after it, so the left column holds every Do.
  const unpaired = tones.some((tone, index) => tone !== (index % 2 === 0 ? "do" : "dont"));
  if (unpaired || tones.length % 2 === 1) {
    return problem(
      demo,
      `renders the DoDontCard cases of ${file} as ${tones.map((tone) => TONE_WORDS[tone]).join(", ")}; order them Do, Don't, pair after pair`
    );
  }
  if (list.ordered === true) {
    return problem(list, "numbers the list of cases; write it as a bullet list, one item per card");
  }
  if (list.spread === true || list.children.some((item) => item.spread === true)) {
    return problem(
      list,
      "separates the cases with blank lines; write the list tight, one item per line, so each card shows its item as one line of text"
    );
  }
  if (list.children.length !== tones.length) {
    return problem(
      list,
      `lists ${String(list.children.length)} items for the ${String(tones.length)} DoDontCard cases in ${file}; write one item per case, in the cards' order`
    );
  }
  for (const [index, item] of list.children.entries()) {
    const itemProblem = captionProblem(item, tones[index] ?? "do", index, file);
    if (itemProblem !== null) return itemProblem;
  }
  return null;
}

/** The problem of one item as its card's caption, or `null`. */
function captionProblem(item: ListItem, tone: CaseTone, index: number, file: string): PairProblem | null {
  if (item.checked !== null && item.checked !== undefined) {
    return problem(
      item,
      "writes a case as a task-list item; a caption shows no checkbox, so drop the brackets"
    );
  }
  const [paragraph, ...more] = item.children;
  if (paragraph?.type !== "paragraph" || more.length > 0) {
    return problem(item, "holds more than one block in a case; a caption is one paragraph of text");
  }
  const lead = leadOf(paragraph.children);
  if (lead === null) return null;
  if (lead.tone !== tone) {
    return problem(
      item,
      `opens with ${TONE_WORDS[lead.tone]}, but card ${String(index + 1)} in ${file} is a ${TONE_WORDS[tone]} case; put the items in the cards' order`
    );
  }
  const start = firstLeaf(lead.next);
  if (start === undefined) return problem(item, "holds its lead word alone; write the case after it");
  if (start.type !== "text") {
    return problem(
      item,
      "follows its lead word with something other than a word, such as code; the caption drops the lead word and uppercases the word after it, so write a word next"
    );
  }
  return null;
}

/**
 * An item's lead word: its tone and the node the caption starts with once the word goes, a text
 * run holding the rest when the word's own run goes on. `null` when the item opens with none.
 */
function leadOf(
  nodes: readonly PhrasingContent[]
): { readonly tone: CaseTone; readonly next: PhrasingContent | undefined } | null {
  const [first, second, third] = nodes;
  if (first?.type === "text") {
    const lead = readLead(first.value);
    if (lead === null) return null;
    return { tone: lead.tone, next: lead.rest === "" ? second : { type: "text", value: lead.rest } };
  }
  if (first?.type !== "strong") return null;
  const tone = readBoldLead(first.children.map((child) => ("value" in child ? child.value : "")).join(""));
  if (tone === null) return null;
  if (second?.type === "text" && afterBoldLead(second.value) === "") return { tone, next: third };
  return { tone, next: second };
}

/** The first node a caption reaches, descending into links and emphasis: text, or what stops it. */
function firstLeaf(node: PhrasingContent | undefined): PhrasingContent | undefined {
  if (node === undefined) return undefined;
  if (node.type === "link" || node.type === "emphasis" || node.type === "strong" || node.type === "delete") {
    return node.children[0] === undefined ? node : firstLeaf(node.children[0]);
  }
  return node;
}

/** The text with each span cut, and a map from its lines back to the page's lines. */
function cutText(text: string, cuts: readonly Span[]): PairedText {
  const kept: Span[] = [];
  let from = 0;
  for (const cut of cuts.toSorted((left, right) => left.start - right.start)) {
    kept.push({ start: from, end: cut.start });
    from = cut.end;
  }
  kept.push({ start: from, end: text.length });
  // The page's line at each offset, and the page's line where each line of the cut text starts.
  const lineAt: number[] = [1];
  for (let at = 0; at < text.length; at += 1) lineAt.push((lineAt[at] ?? 1) + (text[at] === "\n" ? 1 : 0));
  const pageLines: number[] = [];
  let atLineStart = true;
  for (const { start, end } of kept) {
    for (let at = start; at < end; at += 1) {
      if (atLineStart) pageLines.push(lineAt[at] ?? 1);
      atLineStart = text[at] === "\n";
    }
  }
  return {
    text: kept.map(({ start, end }) => text.slice(start, end)).join(""),
    pageLine: (line) => pageLines[line - 1] ?? line,
  };
}

/** The element's attributes whose values are strings, by name. */
function stringAttributes(element: MdxJsxFlowElement): ReadonlyMap<string, string> {
  const attributes = new Map<string, string>();
  for (const attribute of element.attributes) {
    // oxlint-disable-next-line anti-slop/no-runtime-typeof -- parsed-source I/O: an MDX attribute's value is a string or an expression node
    if (attribute.type === "mdxJsxAttribute" && typeof attribute.value === "string") {
      attributes.set(attribute.name, attribute.value);
    }
  }
  return attributes;
}

/** A problem at a node's line. */
function problem(node: Nodes, reason: string): PairProblem {
  return { line: node.position?.start.line, reason };
}

/** Whether a node is the MDX element of this name. */
function isElement(node: RootContent, name: string): node is MdxJsxFlowElement {
  return node.type === "mdxJsxFlowElement" && node.name === name;
}

/** Where a parsed node starts or ends in the page's text. */
function offset(node: Nodes, edge: "start" | "end"): number {
  const value = node.position?.[edge].offset;
  if (value === undefined) throw new Error(`the MDX parser left a ${node.type} without a position`);
  return value;
}
