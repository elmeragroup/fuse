import { afterEach, beforeEach, describe, expect, it } from "vitest";

import * as Hex from "@elmeragroup/color/hex";
import { DENSITIES } from "@elmeragroup/fuse-core/theme/density";
import { documentAttributes } from "@elmeragroup/fuse-core/theme/document-attributes";
import { LEGAL_THEMES, themeSlug } from "@elmeragroup/fuse-core/theme/theme-input";

import "../../dist/styles.css";
import "../../dist/themes.css";
import { render } from "../../test/browser-render";
import { toSrgb } from "../../test/computed-srgb";
import { layoutPx, roleNamed, snapshotDocumentTheme } from "../../test/themed-browser-render";
import { Button } from "../components/button/button";
import { buttonValues } from "./theme-values";
import type { ColorValue } from "./theme-values";

/** A computed color as the `#RRGGBB` and alpha `buttonValues` reports. */
function colorValue(serialized: string): ColorValue {
  const srgb = toSrgb(serialized);
  return { hex: `#${Hex.formatOpaque(srgb).slice(1)}`, alpha: srgb.alpha };
}

const CASES = LEGAL_THEMES.flatMap((theme) =>
  DENSITIES.map((density) => ({ name: `${themeSlug(theme)} ${density}`, theme, density }))
);

// Unit under test: `buttonValues`, which reads the generated table. Oracle: the default Button
// that the built `styles.css` and `themes.css` draw in Chromium, with the document stamped by
// `documentAttributes` in the light scheme at the 16px root.
describe("buttonValues", () => {
  let restoreTheme: () => void = () => undefined;
  beforeEach(() => {
    restoreTheme = snapshotDocumentTheme();
  });
  afterEach(() => {
    restoreTheme();
    document.documentElement.removeAttribute("data-density");
  });

  it.each(CASES)("matches the default Button in $name", ({ theme, density }) => {
    for (const [name, value] of Object.entries(documentAttributes({ theme, density }))) {
      document.documentElement.setAttribute(name, value);
    }
    document.documentElement.setAttribute("data-theme", "light");
    render(<Button>Pay invoice</Button>);
    const style = getComputedStyle(roleNamed("button", "Pay invoice"));
    expect(getComputedStyle(document.documentElement).fontSize).toBe("16px");
    const expected = buttonValues({ theme, density });
    expect({
      height: layoutPx(style.height),
      paddingInline: [layoutPx(style.paddingLeft), layoutPx(style.paddingRight)],
      borderWidth: layoutPx(style.borderTopWidth),
      borderRadius: layoutPx(style.borderTopLeftRadius),
      fontSize: layoutPx(style.fontSize),
      lineHeight: layoutPx(style.lineHeight),
      fontWeight: Number(style.fontWeight),
      background: colorValue(style.backgroundColor),
      foreground: colorValue(style.color),
    }).toEqual({ ...expected, paddingInline: [expected.paddingInline, expected.paddingInline] });
  });
});
