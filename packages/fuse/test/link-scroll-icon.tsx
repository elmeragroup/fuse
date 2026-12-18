// A Link with a marked icon in a scroll box, for the Link tests in Chromium alone and in both
// engines. Oracle: the recipe's JSDoc, "sits `0.25em` from the text" and "The icon scrolls with its
// text in a scroll container in either direction". The scroll box is not positioned, so the icon's
// containing block is the link.
import { expect } from "vitest";
import { page } from "vitest/browser";

import { Link } from "../src/components/link/link";
import { renderThemed } from "./themed-browser-render";

/** One staging: the box's direction, the paragraph's, the icon's side and the text around it. */
export type ScrollIconCase = {
  readonly page: "ltr" | "rtl";
  readonly paragraph: "inherited" | "ltr";
  readonly side: "inline-end" | "inline-start";
  readonly before: string;
  readonly label: string;
};

/**
 * Renders `row` and checks that the icon sits 0.25em from its text, then that it keeps its place
 * on the link as the box scrolls.
 */
export async function expectIconBesideTextAsBoxScrolls(row: ScrollIconCase): Promise<void> {
  const { page: dir, paragraph, side, before, label } = row;
  renderThemed(
    <div dir={dir} data-testid="box" style={{ width: 200, height: 80, overflow: "auto" }}>
      <p dir={paragraph === "ltr" ? "ltr" : undefined} style={{ margin: 0, paddingBlock: 20, height: 400 }}>
        {before}{" "}
        <Link href="#help">
          {side === "inline-start" && <svg data-icon="inline-start" aria-hidden viewBox="0 0 16 16" />}
          {label}
          {side === "inline-end" && <svg data-icon="inline-end" aria-hidden viewBox="0 0 16 16" />}
        </Link>
      </p>
    </div>
  );
  // Not `roleNamed`: Vitest's name computation reads the end room's `content: "\2060" / ""` as one
  // quoted string, so it names the link `help articles⁠" / "` and an exact query misses it.
  // Chromium's accessibility tree and Playwright's own `getByRole` name it `help articles`.
  const link = page.getByTestId("box").element().querySelector("a");
  const icon = link?.querySelector("svg");
  const text = link?.querySelector("svg") === link?.firstChild ? link?.lastChild : link?.firstChild;
  if (!link || !icon || !text) throw new Error("Expected the link, its icon and its text");
  const words = document.createRange();
  words.selectNodeContents(text);
  const word = words.getBoundingClientRect();
  const i = icon.getBoundingClientRect();
  const iconOnRight = (getComputedStyle(link).direction === "rtl") === (side === "inline-start");
  const gap = iconOnRight ? i.left - word.right : word.left - i.right;
  expect(gap, "the icon's gap from its text, 0.25em").toBeCloseTo(
    Number.parseFloat(getComputedStyle(link).fontSize) * 0.25,
    0
  );
  const offset = () => {
    const at = icon.getBoundingClientRect();
    const l = link.getBoundingClientRect();
    return [at.top - l.top, at.left - l.left];
  };
  const resting = offset();
  const top = link.getBoundingClientRect().top;
  page.getByTestId("box").element().scrollTop = 30;
  await expect.poll(() => link.getBoundingClientRect().top).toBeLessThan(top);
  expect(offset()).toEqual(resting);
}
