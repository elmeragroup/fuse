/**
 * Unit under test: the line a link in running text draws at rest, where the link takes the color of
 * its sentence and the line is the only mark that tells the two apart. Each case is a link the docs
 * site styles itself, outside the prose styles: one in a JSDoc description, one that names a
 * repeated part's owner, one in a guidance table and one in a table a page prints from library data.
 * Oracle: WCAG 2.2 success criterion 1.4.11, which asks 3:1 of a graphic a user needs to find a
 * control. The ratio comes from the colors Chromium computed for the line and for the fills under
 * it, in the light and the dark scheme.
 */
import type { Page } from "playwright";
import { describe, expect, it } from "vitest";

import { getOrThrow } from "@elmeragroup/color/result";
import * as Wcag from "@elmeragroup/color/wcag";

import { toSrgb } from "../../../packages/fuse/test/computed-srgb";
import { docsBaseUrl } from "./docs-server";
import { paintedFill } from "./painted-fill";
import { launchSuiteBrowser } from "./suite-browser";

/** WCAG 2.2 success criterion 1.4.11, non-text contrast. */
const NON_TEXT_CONTRAST_FLOOR = 3;

/** A link's resting line and the surfaces behind it, as Chromium computed them. */
type RestingLine = {
  /** The computed color of the underline, or of the bottom border when the link has no underline. */
  readonly line: string | null;
  /** The link's computed text color. */
  readonly text: string;
  /** The computed text color of the sentence around the link. */
  readonly sentence: string;
  /** The computed `background-color` under the line, then of each ancestor up to the root element. */
  readonly fills: readonly string[];
};

type LinkCase = {
  readonly name: string;
  readonly route: string;
  /** Finds the link on the page. */
  readonly selector: string;
};

const CASES: readonly LinkCase[] = [
  {
    name: "a link in a prop's JSDoc description",
    // The hash opens the prop's row, which is closed and hides the description until then.
    route: "/components/checkbox#api-checkbox-parent",
    selector:
      'details:has(> summary#api-checkbox-parent) a[href="https://base-ui.com/react/components/checkbox-group"]',
  },
  {
    name: "the link that names a repeated part's owner",
    route: "/components/pie-chart",
    selector: 'p > a[href^="/components/chart#"]:has(> code)',
  },
  {
    name: "a link in a guidance table cell",
    route: "/patterns/destructive-actions",
    selector: 'td a[href="/components/toast"]',
  },
  {
    name: "a link in a data table cell",
    route: "/accessibility",
    selector: 'td a[href="/quick-start"]',
  },
];

/**
 * Reads the first link `selector` matches, once the page shows it. A reader cannot see a link in a
 * closed row, and its computed styles do not prove what the open row paints. The line is the link's
 * underline, or its bottom border when it has no underline. Either paints over what lies behind the
 * link.
 */
async function readRestingLine(page: Page, selector: string): Promise<RestingLine> {
  const locator = page.locator(selector).first();
  await locator.waitFor({ state: "visible" });
  return locator.evaluate((link): RestingLine => {
    const styles = getComputedStyle(link);
    const hasBottomBorder = styles.borderBottomStyle !== "none" && parseFloat(styles.borderBottomWidth) > 0;
    let line: string | null = null;
    if (styles.textDecorationLine.includes("underline")) line = styles.textDecorationColor;
    else if (hasBottomBorder) line = styles.borderBottomColor;
    const fills: string[] = [];
    for (let element: Element | null = link; element !== null; element = element.parentElement) {
      fills.push(getComputedStyle(element).backgroundColor);
    }
    return {
      line,
      text: styles.color,
      sentence: link.parentElement === null ? styles.color : getComputedStyle(link.parentElement).color,
      fills,
    };
  });
}

describe("A link in running text", () => {
  const browser = launchSuiteBrowser();

  it.for(
    CASES.flatMap((linkCase) => [
      { ...linkCase, colorScheme: "light" as const },
      { ...linkCase, colorScheme: "dark" as const },
    ])
  )(
    "draws $name with a resting line at 3:1 in the $colorScheme scheme",
    async ({ route, selector, colorScheme }) => {
      const page = await browser().newPage({ colorScheme });
      await page.goto(new URL(route, docsBaseUrl()).href);
      const resting = await readRestingLine(page, selector);
      await page.context().close();

      // These links keep the surrounding text color, so the underline must identify them at rest.
      expect(resting.text).toBe(resting.sentence);
      expect(resting.line, "the link draws no line at rest").not.toBeNull();
      const ratio = getOrThrow(Wcag.contrastRatio(toSrgb(resting.line ?? ""), paintedFill(resting.fills)));
      expect(ratio, `${resting.line} over ${resting.fills.join(", ")}`).toBeGreaterThanOrEqual(
        NON_TEXT_CONTRAST_FLOOR
      );
    }
  );
});
