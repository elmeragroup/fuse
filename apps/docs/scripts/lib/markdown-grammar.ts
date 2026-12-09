/**
 * The grammars a page is read with. A markdown twin is read as CommonMark and GitHub's extensions,
 * tables and autolink literals among them. The twin reader (`prose-page.ts`) and the catalog's link
 * scan (`catalog.ts`) both parse with it, so a bare URL in prose or a table cell is a link to both.
 * A `page.mdx` is read as the site compiles it, with MDX added.
 */

import { gfmFromMarkdown } from "mdast-util-gfm";
import { mdxFromMarkdown } from "mdast-util-mdx";
import { gfm } from "micromark-extension-gfm";
import { mdxjs } from "micromark-extension-mdxjs";

/** The `fromMarkdown` options for a markdown twin. */
export const MARKDOWN_GRAMMAR = { extensions: [gfm()], mdastExtensions: [gfmFromMarkdown()] };

/** The parser options `@next/mdx` compiles a page with: MDX, and GitHub's extensions from `remark-gfm`. */
export const MDX_GRAMMAR = {
  extensions: [mdxjs(), gfm()],
  mdastExtensions: [mdxFromMarkdown(), gfmFromMarkdown()],
};
