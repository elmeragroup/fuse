/**
 * The grammar a page's markdown twin is read with: CommonMark and GitHub's extensions, tables and
 * autolink literals among them. The twin reader (`prose-page.ts`) and the catalog's link scan
 * (`catalog.ts`) both parse with it, so a bare URL in prose or a table cell is a link to both.
 */

import { gfmFromMarkdown } from "mdast-util-gfm";
import { gfm } from "micromark-extension-gfm";

/** The `fromMarkdown` options for a markdown twin. */
export const MARKDOWN_GRAMMAR = { extensions: [gfm()], mdastExtensions: [gfmFromMarkdown()] };
