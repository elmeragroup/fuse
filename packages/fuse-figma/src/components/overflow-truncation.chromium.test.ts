/**
 * The Chromium behavior `endsInEllipsis` in `label-sizing.ts` and `readLineClamp` in `label-wrap.ts`
 * rest on, which the label mapping's own cases write by hand: a box draws its ellipsis, or its line
 * clamp's cut, exactly as under `overflow: hidden` for every pair of `overflow-x` and `overflow-y`
 * where the reader maps it, and differently where it does not. The ellipsis draws where either axis
 * computes to anything but `visible`, and the clamp's cut where `overflow-y` does. Headless Chromium
 * gives a scroll container no scrollbar, so `auto` and `scroll` take no room from the text. Where it
 * draws no ellipsis, the line runs on past the box's right edge, and where it draws no cut, the lines
 * after the second show below the box. The clamp cuts its lines down the box whatever `overflow-x`
 * says, but a word too long for a line runs past the box's right edge wherever `overflow-x` computes
 * to `visible`: under `overflow: visible clip` Chromium cuts the later lines and paints the long word
 * past the edge, where the kit's Figma frame clips both axes. Oracle: Chromium's rendering of a 120px
 * box built for each pair, after each reference is checked to draw its ellipsis inside the box. It
 * goes red where a Chromium release changes any of these, which the mapping would then draw wrong.
 */
import type { Browser, Page } from "playwright";
import { chromium } from "playwright";
import { PNG } from "pngjs";
import { afterAll, beforeAll, describe, expect, it } from "vitest";

let browser: Browser;
let page: Page;

/** A text far wider than the box on one line, and taller than two lines once it wraps. */
const TEXT = "Lorem ipsum dolor sit amet consectetur adipiscing elit sed do eiusmod tempor";

/**
 * A text whose first line is a word wider than the box, which no line break splits, so it runs past
 * the box's right edge where `overflow-x` lets it, and that wraps to more than two lines. The clamp
 * ends its last line in an ellipsis inside the box, so the word sits on the first.
 */
const UNBREAKABLE =
  "Pneumonoultramicroscopicsilicovolcanoconiosis dolor sit amet consectetur adipiscing elit";

/** The box's styles before its overflow: one line ending in an ellipsis, or a clamp at two lines. */
const ELLIPSIS = "white-space: nowrap; text-overflow: ellipsis";
const CLAMP = "display: -webkit-box; -webkit-box-orient: vertical; -webkit-line-clamp: 2";

/**
 * What each reference would draw without its ellipsis: one line cut at the box's edge, and two lines
 * cut at the box's bottom.
 */
const CUT_LINE = "white-space: nowrap";
const CUT_LINES = `height: ${String(2 * 20)}px`;

/**
 * The box sits 10px in from the page's top left corner, 120px wide, and a line is 20px tall, so its
 * one line ends at x = 130 and its second at y = 50.
 */
const BOX = { left: 10, top: 10, width: 120, line: 20 } as const;

/** The area the shots cover, which holds whatever runs past the box's right and bottom edges. */
const SHOT = { x: 0, y: 0, width: 300, height: 120 } as const;

/**
 * Draw the 120px box with its style and overflow, and return the pixels of the area around it.
 */
async function draw(style: string, x: string, y: string, text = TEXT): Promise<Buffer> {
  await page.setContent(
    `<!doctype html><style>body { margin: 0; font: 16px/20px monospace }</style><div style="padding: ${String(BOX.top)}px"><div style="width: ${String(BOX.width)}px; ${style}; overflow-x: ${x}; overflow-y: ${y}">${text}</div></div>`
  );
  return page.screenshot({ clip: SHOT });
}

/** Whether the shot holds a pixel that is not white in the area given, as text drawn there makes it. */
function inked(
  shot: Buffer,
  area: { readonly x: number; readonly y: number; readonly right: number; readonly bottom: number }
): boolean {
  const png = PNG.sync.read(shot);
  for (let y = area.y; y < area.bottom; y += 1) {
    for (let x = area.x; x < area.right; x += 1) {
      const at = (y * png.width + x) * 4;
      if ([...png.data.subarray(at, at + 3)].some((channel) => channel < 255)) {
        return true;
      }
    }
  }
  return false;
}

/** The area past the box's right edge, beside its one line, which a line with no ellipsis runs into. */
const PAST_RIGHT = { x: BOX.left + BOX.width + 1, y: BOX.top, right: SHOT.width, bottom: BOX.top + BOX.line };

/** The area past the box's right edge beside its two lines, which a word too long for a line runs into. */
const PAST_RIGHT_OF_CLAMP = { ...PAST_RIGHT, bottom: BOX.top + 2 * BOX.line };

/** The box's own area, where a reference paints its ellipsis. */
const INSIDE = { x: BOX.left, y: BOX.top, right: BOX.left + BOX.width, bottom: BOX.top + 2 * BOX.line };

/** Whether two shots differ in some pixel of the area given. */
function differsIn(
  left: Buffer,
  right: Buffer,
  area: { readonly x: number; readonly y: number; readonly right: number; readonly bottom: number }
): boolean {
  const one = PNG.sync.read(left);
  const other = PNG.sync.read(right);
  for (let y = area.y; y < area.bottom; y += 1) {
    for (let x = area.x; x < area.right; x += 1) {
      const at = (y * one.width + x) * 4;
      if (!one.data.subarray(at, at + 4).equals(other.data.subarray(at, at + 4))) {
        return true;
      }
    }
  }
  return false;
}

/** The area below the box's second line, which the lines after a clamp that does not cut show in. */
const BELOW_CLAMP = { x: 0, y: BOX.top + 2 * BOX.line + 1, right: SHOT.width, bottom: SHOT.height };

/** Each truncation drawn under `overflow: hidden`, which every pair is compared with. */
type References = { readonly ellipsis: Buffer; readonly clamp: Buffer };

let reference: References;

beforeAll(async () => {
  browser = await chromium.launch();
  page = await browser.newPage({ viewport: { width: 400, height: 300 } });
  reference = {
    ellipsis: await draw(ELLIPSIS, "hidden", "hidden"),
    clamp: await draw(CLAMP, "hidden", "hidden", UNBREAKABLE),
  };
});

afterAll(async () => {
  await browser.close();
});

/** The overflow keywords, which the cases pair up on the two axes. */
const KEYWORDS = ["visible", "hidden", "clip", "auto", "scroll"] as const;

/** Every pair of keywords, `overflow-x` first, but the reference's own. */
const PAIRS = KEYWORDS.flatMap((x) => KEYWORDS.map((y) => [x, y] as const)).filter(
  ([x, y]) => x !== "hidden" || y !== "hidden"
);

/** Whether the axis computes to `visible`: it is `visible` beside `visible` or `clip` (CSS Overflow 3 §3). */
function staysVisible(own: string, other: string): boolean {
  return own === "visible" && (other === "visible" || other === "clip");
}

describe("what Chromium draws for a truncated text under each overflow pair", () => {
  // Each reference must draw its ellipsis inside the box, where the same box without it draws the
  // text cut off bare, and nothing past the box, or no pair compared with it shows a truncation.
  it.each([
    ["one-line ellipsis", "ellipsis", CUT_LINE, TEXT],
    ["two-line clamp", "clamp", CUT_LINES, UNBREAKABLE],
  ] as const)("draws the reference %s inside the box", async (_case, key, bare, text) => {
    const cut = await draw(bare, "hidden", "hidden", text);
    expect([
      differsIn(reference[key], cut, INSIDE),
      inked(reference[key], PAST_RIGHT_OF_CLAMP),
      inked(reference[key], BELOW_CLAMP),
    ]).toEqual([true, false, false]);
  });

  it.each(PAIRS)(
    "draws the one-line ellipsis as overflow: hidden does under overflow-x: %s and overflow-y: %s exactly where either axis does not compute to visible, and runs the line past the box elsewhere",
    async (x, y) => {
      const drawn = await draw(ELLIPSIS, x, y);
      const truncates = !(staysVisible(x, y) && staysVisible(y, x));
      expect([drawn.equals(reference.ellipsis), inked(drawn, PAST_RIGHT)]).toEqual([truncates, !truncates]);
    }
  );

  it.each(PAIRS)(
    "cuts the two-line clamp under overflow-x: %s and overflow-y: %s exactly where overflow-y does not compute to visible, and paints a long word past the box exactly where overflow-x does",
    async (x, y) => {
      const drawn = await draw(CLAMP, x, y, UNBREAKABLE);
      const cuts = !staysVisible(y, x);
      const clipsAcross = !staysVisible(x, y);
      expect([
        drawn.equals(reference.clamp),
        inked(drawn, BELOW_CLAMP),
        inked(drawn, PAST_RIGHT_OF_CLAMP),
      ]).toEqual([cuts && clipsAcross, !cuts, !clipsAcross]);
    }
  );
});
