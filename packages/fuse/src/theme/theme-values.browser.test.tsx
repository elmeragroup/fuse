import { afterEach, beforeEach, describe, expect, it } from "vitest";

import * as Hex from "@elmeragroup/color/hex";
import { DENSITIES } from "@elmeragroup/fuse-core/theme/density";
import { documentAttributes } from "@elmeragroup/fuse-core/theme/document-attributes";
import { LEGAL_THEMES, themeSlug } from "@elmeragroup/fuse-core/theme/theme-input";

import "../../dist/styles.css";
import "../../dist/themes.css";
import { render } from "../../test/browser-render";
import { toSrgb } from "../../test/computed-srgb";
import { saveFailure } from "../../test/failure-capture";
import { layoutPx, roleNamed, snapshotDocumentTheme } from "../../test/themed-browser-render";
import { Button } from "../components/button/button";
import { Heading } from "../components/heading/heading";
import { buttonValues, headingValues } from "./theme-values";

/** A computed color as the `#RRGGBB` and alpha `buttonValues` reports. */
function colorValue(serialized: string) {
  const srgb = toSrgb(serialized);
  return { hex: Hex.formatOpaque(srgb), alpha: srgb.alpha };
}

const CASES = LEGAL_THEMES.flatMap((theme) =>
  DENSITIES.map((density) => ({ name: `${themeSlug(theme)} ${density}`, theme, density }))
);

/** Every Heading level. */
const LEVELS = [1, 2, 3, 4, 5, 6] as const;

/** Stamps the document as `documentAttributes` names a theme and density, in the light scheme. */
function stampDocument({ theme, density }: (typeof CASES)[number]) {
  for (const [name, value] of Object.entries(documentAttributes({ theme, density }))) {
    document.documentElement.setAttribute(name, value);
  }
  document.documentElement.setAttribute("data-theme", "light");
}

describe("theme-values in the browser", () => {
  let restoreTheme: () => void = () => undefined;
  beforeEach(() => {
    restoreTheme = snapshotDocumentTheme();
  });
  afterEach(async ({ task }) => {
    await saveFailure(task);
    restoreTheme();
    document.documentElement.removeAttribute("data-density");
  });

  // Unit under test: `buttonValues`, which reads the generated table. Oracle: the default Button
  // that the built `styles.css` and `themes.css` draw in Chromium, with the document stamped by
  // `documentAttributes` in the light scheme at the 16px root.
  it.each(CASES)("buttonValues matches the default Button in $name", (testCase) => {
    const { theme, density } = testCase;
    stampDocument(testCase);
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

  // Unit under test: `headingValues`, which reads the generated table. Oracle: the default Heading
  // at each level that the built `styles.css` and `themes.css` draw in Chromium, in the same
  // document as the Button case.
  it.each(CASES)("headingValues matches the default Heading at each level in $name", (testCase) => {
    stampDocument(testCase);
    render(
      <>
        {LEVELS.map((level) => (
          <Heading key={level} level={level}>{`Level ${String(level)}`}</Heading>
        ))}
      </>
    );
    expect(getComputedStyle(document.documentElement).fontSize).toBe("16px");
    const drawn = Object.fromEntries(
      LEVELS.map((level) => {
        const style = getComputedStyle(roleNamed("heading", `Level ${String(level)}`));
        return [
          level,
          {
            fontSize: layoutPx(style.fontSize),
            lineHeight: layoutPx(style.lineHeight),
            fontWeight: Number(style.fontWeight),
          },
        ];
      })
    );
    expect(headingValues(testCase)).toEqual(drawn);
  });
});
