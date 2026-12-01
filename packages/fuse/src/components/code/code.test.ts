import { createElement } from "react";

import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";

import { Code } from "./code";

const SNIPPET = "const answer = 42;";
const CONCAT_SNIPPET = 'const html = "<div>" + a + "</div>";';

const JSX_SNIPPET = "<Dialog.Trigger render={<Button />}>Open</Dialog.Trigger>";

const NAMED_ENTITIES = new Map([
  ["lt", "<"],
  ["gt", ">"],
  ["amp", "&"],
  ["quot", '"'],
]);

/** Decodes the named and numeric character references an HTML serializer writes into text. */
function decodeHtmlText(escaped: string): string {
  return escaped.replaceAll(
    /&(?:#x([\da-f]+)|#(\d+)|(\w+));/gi,
    (reference, hex: string | undefined, decimal: string | undefined, name: string) => {
      if (hex !== undefined) {
        return String.fromCodePoint(Number.parseInt(hex, 16));
      }
      if (decimal !== undefined) {
        return String.fromCodePoint(Number(decimal));
      }
      return NAMED_ENTITIES.get(name) ?? reference;
    }
  );
}

/** The rendered source text and the token class of each of its characters, index for index. */
type CharacterClasses = { readonly text: string; readonly classes: readonly string[] };

/**
 * Renders one line of `code` through `Code` and reads back the token class of each source
 * character, so a check holds however the highlighter splits a run of characters into spans.
 */
function characterClasses(code: string): CharacterClasses {
  const html = renderToStaticMarkup(createElement(Code, { code }));
  let text = "";
  const classes: string[] = [];
  for (const [, type = "", escaped = ""] of html.matchAll(
    /<span\b[^>]*\bclass="sh__token--(\w+)"[^>]*>([^<]*)<\/span>/g
  )) {
    const raw = decodeHtmlText(escaped);
    text += raw;
    // One class per UTF-16 unit, the unit `indexOf` counts in.
    classes.push(...Array.from({ length: raw.length }, () => type));
  }
  return { text, classes };
}

/** The classes of `part`'s characters at its first match at or after `from` in the rendered text. */
function classesOf(rendered: CharacterClasses, part: string, from = 0): readonly string[] {
  const start = rendered.text.indexOf(part, from);
  expect(start).toBeGreaterThanOrEqual(0);
  return rendered.classes.slice(start, start + part.length);
}

describe("Code highlight output", () => {
  it("renders highlighted token spans whose text equals the input source", () => {
    const html = renderToStaticMarkup(createElement(Code, { code: SNIPPET, "aria-label": "Snippet" }));
    expect(html).toContain('data-slot="code"');
    expect(html).toContain('role="region"');
    expect(html).toContain('tabindex="0"');
    expect(html).toContain("sh__token");
    expect(html).toContain("<pre");
    expect(html).toContain("<code");
    expect(html.replaceAll(/<[^>]+>/g, "")).toBe(SNIPPET);
  });

  // ECMAScript: the name a `const` declaration binds is a BindingIdentifier, not a property name.
  it("classes a declared name as an identifier", () => {
    expect(new Set(classesOf(characterClasses(SNIPPET), "answer"))).toEqual(new Set(["identifier"]));
  });

  // ECMAScript: `a`, an operand of `+` here, is an IdentifierReference, a name the code reads, not a
  // property name.
  it("classes a name used as an operand of `+` as an identifier", () => {
    expect(classesOf(characterClasses(CONCAT_SNIPPET), " a ")[1]).toBe("identifier");
  });

  // JSX: the text between an element's tags is JSXText, and a closing element repeats its opening
  // element's JSXElementName, so an element-valued attribute before it must not change either.
  it("keeps child text and the closing tag in JSX after an element-valued attribute", () => {
    const rendered = characterClasses(JSX_SNIPPET);
    expect(rendered.text).toBe(JSX_SNIPPET);
    expect(new Set(classesOf(rendered, "Open"))).toEqual(new Set(["jsxliterals"]));
    expect(classesOf(rendered, "Dialog.Trigger", rendered.text.indexOf("</"))).toEqual(
      classesOf(rendered, "Dialog.Trigger")
    );
  });

  it("merges className onto the pre and forwards id and aria-label", () => {
    const html = renderToStaticMarkup(
      createElement(Code, {
        code: SNIPPET,
        className: "rounded-md",
        id: "answer",
        "aria-label": "Answer snippet",
      })
    );
    expect(html).toContain('id="answer"');
    expect(html).toContain('aria-label="Answer snippet"');
    expect(html).toContain("rounded-md");
    expect(html).toContain("max-h-160");
  });
});
