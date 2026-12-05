import { parse } from "sugar-high/core";
import type { ParsedCode } from "sugar-high/core";
import { tokenize } from "sugar-high/lang/javascript";

/**
 * Parses `Code`'s source as JavaScript and JSX into sugar-high's lines and tokens, which each
 * renderer turns into its own markup: React Fuse through sugar-high's `render`, fuse-effect as
 * elements. sugar-high's granular entries keep the other language presets out, as `Code` has no
 * `lang` prop.
 *
 * The preset runs without parse-level overrides. Its own defaults scan JSX, regular expressions
 * and template literals, and its packaged types do not accept `parse`'s options object. The same
 * function is in `apps/docs/src/components/docs-code-block.tsx`.
 *
 * @param source - The raw source text.
 * @returns The parsed lines.
 */
export const parseCode = (source: string): ParsedCode =>
  parse(source, { tokenize: (code) => tokenize(code, undefined) });
