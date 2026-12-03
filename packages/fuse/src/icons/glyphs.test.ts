import { createElement } from "react";

import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";

import { caretDownGlyph, GLYPH_VIEW_BOX, xGlyph } from "@elmeragroup/fuse-core/icons/glyphs";

import { CaretDown } from "./generated/caret-down";
import { X } from "./generated/x";

// Unit under test: core's glyph path data, which a renderer without React draws. Oracle: the
// `<svg>` Fuse's own icon adapter renders through Phosphor, at the adapter's default weight.
describe("core glyphs", () => {
  it.each([
    ["CaretDown", CaretDown, caretDownGlyph],
    ["X", X, xGlyph],
  ] as const)("draw %s as Fuse's icon adapter does", (_name, Icon, path) => {
    const markup = renderToStaticMarkup(createElement(Icon));
    expect(markup).toContain(`viewBox="${GLYPH_VIEW_BOX}"`);
    expect([...markup.matchAll(/ d="([^"]+)"/gu)].map((match) => match[1])).toEqual([path]);
  });
});
