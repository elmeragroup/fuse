/**
 * Fuse's Code for Effect UI: a syntax-highlighted code block, highlighted by sugar-high as
 * JavaScript and JSX.
 *
 * **Compatibility with React Fuse**
 *
 * - Kit shape: no kit module, built on the consumer's `h.pre` in the shape of the kit's
 *   `Separator`. It is a view function that returns the `<pre>` builder with the `<code>` inside.
 * - Parts: `code` on the `<pre>`, as React Fuse writes it, around one `<code>` that holds a
 *   `sh__line` span per line and a `sh__token--<type>` span per token, the markup sugar-high's
 *   `render` writes. React Fuse sets that markup as HTML. Here it is built as elements from core's
 *   parse, so no source text is ever read as markup.
 * - Name and focus: an `aria-label` or `aria-labelledby` on the element makes the block a `region`
 *   landmark, and an unnamed block has no role. The block is a tab stop unless the element sets
 *   its own `tabindex`, so a keyboard user can scroll it. Both are read when the element is built,
 *   so attributes chained after the call count, as React Fuse's props do.
 * - Colors: the block paints no fill. Its `--sh-*` syntax colors reach 4.5:1 on `background`,
 *   `card`, `card-soft`, `dialog`, `panel` and `muted`.
 */
import type * as Html from "effect/ui/html/Html";
import type * as View from "effect/ui/View";
import { generate } from "sugar-high/core";

import { parseCode } from "@elmeragroup/fuse-core/components/code/code-highlight";
import { cn } from "@elmeragroup/fuse-core/styles/cn";

import { styled } from "./internal/styled";
import type { TagBuilder } from "./internal/styled";

/** The block's classes, React Fuse's. */
const CODE_CLASS = cn("text-xs leading-relaxed max-h-160 overflow-auto font-mono");

/**
 * A `<pre>` builder: what `Code` accepts as `element`, from the consumer's `h.pre`, and what it
 * returns.
 *
 * @template Msg - The message the element's handlers send.
 * @template R - The element's requirements.
 */
export type CodeElement<Msg, R = never> = TagBuilder<Msg, R, "pre">;

/**
 * Options for `Code`: the source text and the element.
 *
 * @template Msg - The message the element's handlers send.
 * @template R - The element's requirements.
 */
export type CodeOptions<Msg, R> = {
  /** The consumer's `h.pre`, to stack a part on it. `h.pre` when left out. */
  readonly element?: CodeElement<Msg, R> | undefined;
  /**
   * The source text, highlighted as JavaScript and JSX. Pass raw text, not HTML: markup shows as
   * text. Place the block on a fill its syntax colors reach 4.5:1 on, such as inside a `bg-card` or
   * `bg-muted` container.
   */
  readonly code: string;
};

/** The inline style text of a sugar-high node, as its `render` writes it, or none when empty. */
const styleText = (style: Readonly<Record<string, string | number>>): string | undefined => {
  const text = Object.entries(style)
    .map(([name, value]) => `${name}:${value}`)
    .join(";");
  return text === "" ? undefined : text;
};

/** The highlighted lines, one span per line and one per token, with a line break between lines. */
const highlighted = <Msg>(h: Html.H<Msg>, source: string): ReadonlyArray<View.Input<Msg>> =>
  generate(parseCode(source)).flatMap((line, index) => {
    const drawn = h.span
      .attrs({ class: line.properties.className, style: styleText(line.properties.style) })
      .children(
        ...line.children.map((token) =>
          h.span
            .attrs({ class: token.properties.className, style: styleText(token.properties.style) })
            .children(...token.children.map((text) => text.value))
        )
      );
    return index === 0 ? [drawn] : ["\n", drawn];
  });

/**
 * Fuse's Code. It returns the `<pre>` builder, with `data-slot="code"`, the block's classes and
 * the highlighted `<code>` inside.
 *
 * @template Msg - The message the element's handlers send.
 * @template R - The element's requirements.
 * @param h - The consumer's view helper.
 * @param options - The source text and `element`.
 * @returns The `<pre>` builder.
 */
export const Code = <Msg, R = never>(h: Html.H<Msg>, options: CodeOptions<Msg, R>): CodeElement<Msg, R> => {
  const base: CodeElement<Msg, R> = options.element ?? h.pre;
  const code = h.code.children(...highlighted(h, options.code));
  return styled(base.attrs({ "data-slot": "code" }), CODE_CLASS).forward((node) => {
    const own = node.elementAttrs;
    const named = own["aria-label"] !== undefined || own["aria-labelledby"] !== undefined;
    const focusable = own.tabindex === undefined ? node.attr("tabindex", "0") : node;
    const landmark = named && own.role === undefined ? focusable.attr("role", "region") : focusable;
    return landmark.children(code);
  });
};
