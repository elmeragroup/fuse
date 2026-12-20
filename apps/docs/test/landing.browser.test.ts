import { chromium, webkit } from "playwright";
import type { Locator, Page } from "playwright";
import { describe, expect, it } from "vitest";

import { DESKTOP_VIEWPORT } from "./demo-page";
import { DASHBOARD_FIRST, dashboard, PHONE_VIEWPORT, row, searchTable } from "./landing-dashboard";
import { collectPageErrors, launchLandingSuite, settleFrames, TARGET_FLOOR_PX } from "./landing-page";
import { decodePng } from "./png";
import { box, isFocused } from "./studio/page";
import type { Box } from "./studio/page";

const { openLanding } = launchLandingSuite();

/** The sides of a box, in the order the side checks report them. */
const ALL_SIDES = ["top", "right", "bottom", "left"] as const;

type Side = (typeof ALL_SIDES)[number];

/** Both forced-colors modes, for the checks that hold in each. */
const FORCED_COLORS = ["none", "active"] as const;

type ForcedColors = (typeof FORCED_COLORS)[number];

/**
 * How far past a box a frame reaches. The picked brand tile's focus outline is 2px wide at a 6px
 * offset, so it ends 8px out.
 */
const FRAME_MARGIN_PX = 10;

/** How far into a box the `insideSides` band reaches, the width of the picked tile's border. */
const INSIDE_BAND_PX = 4;

/**
 * How far from each corner the side checks start. A focus outline follows the mark's 12px corner
 * radius, so near a corner it crosses the box's square edge. On a side shorter than three times
 * this, the check skips a third of the side at each end and samples the middle third.
 */
const CORNER_PX = 16;

/**
 * The smallest channel difference that counts as a change. Moving focus between rows shifts
 * antialiased text by one or two levels; an outline or a border in a system color moves a
 * channel by far more.
 */
const CHANGE_FLOOR = 40;

/**
 * The frames after which a check sees any scroll the landing makes for a focused control that has
 * stopped moving. The landing reads the control's box once a frame and scrolls in the frame after a
 * read that found the same box, so in the second frame. WebKit scrolls an inner pane to the control
 * a frame after focus reaches it, which moves that to the third, and the check runs a frame later.
 * A count of frames holds on a slow runner, where the landing's frames slow down with the test's.
 */
const REVEAL_FRAMES = 4;

/**
 * Waits until the animations and transitions in `element` and in each of `others` have ended, such
 * as an overlay's entry, then `REVEAL_FRAMES` more. A case checks that the page stayed where it was
 * after this.
 */
async function afterMotion(element: Locator, ...others: readonly Locator[]): Promise<void> {
  for (const moving of [element, ...others]) {
    await expect
      .poll(async () => moving.evaluate((node) => node.getAnimations({ subtree: true }).length))
      .toBe(0);
  }
  await settleFrames(element.page(), REVEAL_FRAMES);
}

/** The room the landing leaves for a focus outline below its sticky bar, 0.5rem at a 16px root. */
const OUTLINE_ROOM_PX = 8;

/** A short laptop window, where 25 rows of Order search run past the window's bottom edge. */
const SHORT_VIEWPORT = { width: 1024, height: 480 } as const;

/** The landing's brand picker tiles. */
function brandTiles(page: Page): Locator {
  return page.getByRole("region", { name: /^Try it yourself/u }).getByRole("button");
}

/** The mark at the top of a brand tile, the box that draws the tile's focus and its picked cue. */
function tileMark(tile: Locator): Locator {
  return tile.locator("span").first();
}

/** Emulates `forcedColors` and checks that the page sees it. */
async function emulateForcedColors(page: Page, forcedColors: ForcedColors): Promise<void> {
  await page.emulateMedia({ forcedColors });
  expect(await page.evaluate(() => window.matchMedia("(forced-colors: active)").matches)).toBe(
    forcedColors === "active"
  );
}

/**
 * Focuses `control` after a key press, so it matches `:focus-visible` as a Tab would make it, and
 * checks that it does.
 */
async function focusByKeyboard(control: Locator): Promise<void> {
  await control.page().keyboard.press("Shift");
  await focusInView(control);
  expect(await control.evaluate((element) => element.matches(":focus-visible"))).toBe(true);
}

/** Clicks `control` from a script, so no pointer leaves a hover face in a later shot. */
async function clickWithoutPointer(control: Locator): Promise<void> {
  await control.dispatchEvent("click");
}

/** Opens the Dashboard's Order search and waits for its table to load. */
async function openOrderSearch(page: Page): Promise<void> {
  const app = dashboard(page);
  await app.scrollIntoViewIfNeeded();
  await app.getByRole("button", { name: "Order search", exact: true }).click();
  await expect.poll(async () => searchTable(app).getAttribute("aria-busy")).toBeNull();
}

/** The button in Order search that opens the order numbered `id`. */
function searchOpener(page: Page, id: string): Locator {
  return searchTable(dashboard(page)).getByRole("button", { name: id, exact: true });
}

/** The Order search row an opener sits in. */
function tableRow(opener: Locator): Locator {
  return opener.locator("xpath=ancestor::tr[1]");
}

/** Makes an Order search opener's order current: it opens the detail Sheet, which Escape dismisses. */
async function pickOrder(opener: Locator): Promise<void> {
  await clickWithoutPointer(opener);
  const detail = opener.page().getByRole("dialog");
  await detail.waitFor();
  await opener.page().keyboard.press("Escape");
  await expect.poll(async () => detail.count()).toBe(0);
}

/**
 * Scrolls the table that holds `target`, a table row, to its far end, and returns the part of the
 * row the scroller still shows, in whole pixels.
 */
async function scrollRowToEnd(target: Locator): Promise<Box> {
  return target.evaluate((element) => {
    element.scrollIntoView({ block: "center", inline: "nearest" });
    let scroller = element.parentElement;
    while (scroller !== null && !["auto", "scroll"].includes(getComputedStyle(scroller).overflowX)) {
      scroller = scroller.parentElement;
    }
    if (scroller === null) throw new Error("expected the table inside a sideways scroller");
    scroller.scrollLeft = scroller.scrollWidth;
    const view = scroller.getBoundingClientRect();
    const bounds = element.getBoundingClientRect();
    const x = Math.ceil(Math.max(view.left, bounds.left));
    const y = Math.ceil(bounds.top);
    return {
      x,
      y,
      width: Math.floor(Math.min(view.right, bounds.right)) - x,
      height: Math.floor(bounds.bottom) - y,
    };
  });
}

/**
 * How much of an order number the panned-table checks hide before a key reaches it. Along the
 * table, Chromium scrolls to a focus target only when none of it shows, so the rest of the number
 * stays in view. Down the rows it scrolls to a partly hidden one too, flush with the edge.
 */
const PANNED_CLIP_PX = 8;

/** A scroller edge the panned-table checks hide an order number behind. */
type ClipEdge = "left" | "top" | "bottom";

/**
 * How many pixels of `target` the scroller around it hides behind `edge`: the table's sideways
 * scroller for the left edge, Order search's or the queue's own for the top and bottom. The count
 * is negative when the target sits clear of the edge. Given `panTo`, it first pans the scroller to
 * hide that many pixels, as near as a whole pixel of scroll gets.
 */
async function hiddenBehind(target: Locator, edge: ClipEdge, panTo?: number): Promise<number> {
  return target.evaluate(
    (element, { edge, panTo }) => {
      const sideways = edge === "left";
      // A sideways scroller computes `overflow-y: auto` too, so the check asks for room to scroll.
      const scrolls = (candidate: HTMLElement): boolean =>
        ["auto", "scroll"].includes(getComputedStyle(candidate)[sideways ? "overflowX" : "overflowY"]) &&
        (sideways
          ? candidate.scrollWidth > candidate.clientWidth
          : candidate.scrollHeight > candidate.clientHeight);
      let scroller = element.parentElement;
      while (scroller !== null && !scrolls(scroller)) {
        scroller = scroller.parentElement;
      }
      if (scroller === null) throw new Error(`expected the target inside a scroller with a ${edge} edge`);
      const view = scroller.getBoundingClientRect();
      const hidden = (): number => {
        const bounds = element.getBoundingClientRect();
        return edge === "bottom" ? bounds.bottom - view.bottom : view[edge] - bounds[edge];
      };
      if (panTo !== undefined) {
        const delta = (hidden() - panTo) * (edge === "bottom" ? 1 : -1);
        scroller.scrollBy(sideways ? { left: delta } : { top: delta });
      }
      return hidden();
    },
    { edge, panTo }
  );
}

/** An order number the panned-table checks hide behind an edge, and the key that reaches it. */
type ClippedOrder = {
  readonly edge: ClipEdge;
  readonly key: "Tab" | "Shift+Tab";
  readonly order: string;
  /** The order whose checkbox holds keyboard focus before the key press. */
  readonly from: string;
};

/** The table is wider than a 390px phone, so it scrolls sideways. */
const CLIPPED_LEFT: ClippedOrder = { edge: "left", key: "Tab", order: "284133", from: "284133" };
/**
 * Ten rows are taller than the pane, so Order search scrolls them. Shift+Tab reaches a number from
 * the next row's checkbox.
 */
const CLIPPED_TOP: ClippedOrder = { edge: "top", key: "Shift+Tab", order: "284134", from: "284132" };
const CLIPPED_BOTTOM: ClippedOrder = { edge: "bottom", key: "Tab", order: "284126", from: "284126" };

/**
 * Opens Order search on a phone, pans it until an edge hides `PANNED_CLIP_PX` of an order number,
 * and moves keyboard focus to the number with the key press.
 */
async function reachClippedOrder(page: Page, { edge, key, order, from }: ClippedOrder): Promise<Locator> {
  await openOrderSearch(page);
  await page.setViewportSize(PHONE_VIEWPORT);
  const opener = searchOpener(page, order);
  await focusByKeyboard(tableRow(searchOpener(page, from)).getByRole("checkbox"));
  // The rows sit on half pixels down the table and a scroller moves by whole ones.
  expect(Math.abs((await hiddenBehind(opener, edge, PANNED_CLIP_PX)) - PANNED_CLIP_PX)).toBeLessThan(1);
  await page.keyboard.press(key);
  expect(await isFocused(opener)).toBe(true);
  return opener;
}

/** How far above the bottom edge of its list the bulk action bar floats, its `offset`. */
const BAR_OFFSET_PX = 24;

/** A window size and page size for Order search, and an order number `j` reaches from another. */
type SearchStage = {
  readonly viewport: { readonly width: number; readonly height: number };
  readonly rowsPerPage: 10 | 25;
  readonly from: string;
  readonly target: string;
};

/** Ten rows on a phone are taller than the rows' pane. */
const PHONE_SEARCH: SearchStage = {
  viewport: PHONE_VIEWPORT,
  rowsPerPage: 10,
  from: "284127",
  target: "284125",
};

/** On a desktop the pane holds ten rows whole, so the rows scroll only at 25 to a page. */
const DESKTOP_SEARCH: SearchStage = {
  viewport: DESKTOP_VIEWPORT,
  rowsPerPage: 25,
  from: "284102",
  target: "284119",
};

/**
 * Opens Order search at `stage`'s window and page size and focuses its `from` order. The rows then
 * show its `target`, the number `j` reaches from there, whole with its bottom edge where the bulk
 * action bar's would be. Returns the target's opener and `hiddenBehind`'s count for it at the rows'
 * bottom edge.
 */
async function stageInBarRoom(
  page: Page,
  stage: SearchStage = PHONE_SEARCH
): Promise<{ readonly target: Locator; readonly shown: number }> {
  await openOrderSearch(page);
  await page.setViewportSize(stage.viewport);
  if (stage.rowsPerPage !== 10) {
    const table = searchTable(dashboard(page));
    await dashboard(page).getByRole("combobox", { name: "Rows per page" }).click();
    await page.getByRole("option", { name: String(stage.rowsPerPage), exact: true }).click();
    // The header row comes first.
    await expect.poll(async () => table.getByRole("row").count()).toBe(stage.rowsPerPage + 1);
  }
  const target = searchOpener(page, stage.target);
  // Script focus does not match `:focus-visible` in WebKit. Every caller moves focus on with a key.
  await focusInView(searchOpener(page, stage.from));
  // The rows sit on half pixels down the table and a scroller moves by whole ones.
  const shown = await hiddenBehind(target, "bottom", -BAR_OFFSET_PX);
  expect(Math.abs(shown + BAR_OFFSET_PX)).toBeLessThan(1);
  return { target, shown };
}

/** How far `target`'s top edge sits below the landing's sticky bar, negative when the bar covers it. */
async function belowBanner(target: Locator): Promise<number> {
  const sticky = await box(target.page().getByRole("banner"));
  return (await box(target)).y - (sticky.y + sticky.height);
}

/**
 * Scrolls the window so `target`, which the staging left in the bulk action bar's room, starts 8px
 * below the landing's sticky bar. The list moves it up by more than that once the bar opens, and
 * the window counts a target under the sticky bar as in view. Then `j` focuses `target`, `x`
 * checks its row, and the check is that `target` ends below the sticky bar, with `ring` pixels
 * left for a focus ring drawn outside its box, and above the bulk action bar.
 */
async function checkBetweenBars(target: Locator, ring: number): Promise<void> {
  const page = target.page();
  const gap = await belowBanner(target);
  await page.evaluate((top) => {
    window.scrollBy({ top });
  }, gap - 8);
  await page.keyboard.press("j");
  expect(await isFocused(target)).toBe(true);
  // `target` shows whole, so the move of focus leaves it where it was. It sits on a half pixel and
  // the window scrolls by whole ones.
  expect(Math.abs((await belowBanner(target)) - 8)).toBeLessThanOrEqual(1);

  await page.keyboard.press("x");
  const bar = dashboard(page).getByRole("toolbar", { name: "Bulk actions" });
  await bar.waitFor();
  await expect
    .poll(async () => {
      const shown = await box(target);
      return {
        belowSticky: (await belowBanner(target)) >= ring,
        aboveBulk: shown.y + shown.height <= (await box(bar)).y,
      };
    })
    .toEqual({ belowSticky: true, aboveBulk: true });
}

/** A screenshot of a box and the margin around it, with where the box sits in the shot. */
type Frame = {
  readonly shot: Buffer;
  readonly box: Box;
  readonly inset: {
    readonly left: number;
    readonly top: number;
    readonly right: number;
    readonly bottom: number;
  };
};

/**
 * Screenshots `element` with `FRAME_MARGIN_PX` around it. Given an earlier frame, it first checks
 * that the element has not moved, so the two frames show the same pixels.
 */
async function frame(element: Locator, sameAs?: Frame): Promise<Frame> {
  await element.scrollIntoViewIfNeeded();
  const bounds = await box(element);
  if (sameAs !== undefined) {
    expect(bounds).toEqual(sameAs.box);
  }
  const x = Math.round(bounds.x) - FRAME_MARGIN_PX;
  const y = Math.round(bounds.y) - FRAME_MARGIN_PX;
  const right = Math.round(bounds.x + bounds.width) + FRAME_MARGIN_PX;
  const bottom = Math.round(bounds.y + bounds.height) + FRAME_MARGIN_PX;
  const shot = await element
    .page()
    .screenshot({ clip: { x, y, width: right - x, height: bottom - y }, animations: "disabled" });
  return {
    shot,
    box: bounds,
    inset: {
      left: FRAME_MARGIN_PX,
      top: FRAME_MARGIN_PX,
      right: right - x - FRAME_MARGIN_PX,
      bottom: bottom - y - FRAME_MARGIN_PX,
    },
  };
}

/** Where a pixel sits in a shot. */
type Point = { readonly x: number; readonly y: number };

/** The pixels where two same-sized shots differ by at least `CHANGE_FLOOR` in some channel. */
function changedPoints(before: Buffer, after: Buffer): readonly Point[] {
  const a = decodePng(before);
  const b = decodePng(after);
  const points: Point[] = [];
  for (let y = 0; y < a.height; y += 1) {
    for (let x = 0; x < a.width; x += 1) {
      const to = b.pixel(x, y);
      if (
        a.pixel(x, y).some((channel, index) => Math.abs(channel - (to[index] ?? channel)) >= CHANGE_FLOOR)
      ) {
        points.push({ x, y });
      }
    }
  }
  return points;
}

/**
 * The sides of `after`'s box that the change from `before` strokes whole: every column of the top
 * and bottom sides and every row of the left and right sides, corners aside. A changed pixel
 * counts for the side it lies nearest, at any depth inside or outside the box, so an outline
 * passes at any offset and a clipped stretch fails its side.
 */
function strokedSides(before: Frame, after: Frame): readonly Side[] {
  const { inset } = after;
  const along = {
    top: new Set<number>(),
    right: new Set<number>(),
    bottom: new Set<number>(),
    left: new Set<number>(),
  };
  for (const { x, y } of changedPoints(before.shot, after.shot)) {
    const distance = {
      top: Math.abs(y - inset.top),
      right: Math.abs(x - (inset.right - 1)),
      bottom: Math.abs(y - (inset.bottom - 1)),
      left: Math.abs(x - inset.left),
    };
    const nearest = Math.min(...Object.values(distance));
    for (const side of ALL_SIDES) {
      if (distance[side] === nearest) along[side].add(side === "top" || side === "bottom" ? x : y);
    }
  }
  const span = (start: number, end: number) => {
    const trim = Math.min(CORNER_PX, Math.floor((end - start) / 3));
    return { from: start + trim, to: end - trim };
  };
  const across = span(inset.left, inset.right);
  const down = span(inset.top, inset.bottom);
  const spans = { top: across, bottom: across, left: down, right: down };
  return ALL_SIDES.filter((side) => {
    const { from, to } = spans[side];
    if (from >= to) throw new Error(`expected the ${side} side to leave pixels to check`);
    for (let position = from; position < to; position += 1) {
      if (!along[side].has(position)) return false;
    }
    return true;
  });
}

/**
 * The sides of `after`'s box where it differs from `before` in the `INSIDE_BAND_PX` band just
 * inside the box, corners aside.
 */
function insideSides(before: Frame, after: Frame): readonly Side[] {
  const { inset } = after;
  const changed = new Set<Side>();
  for (const { x, y } of changedPoints(before.shot, after.shot)) {
    const inside = x >= inset.left && x < inset.right && y >= inset.top && y < inset.bottom;
    const nearCorner =
      (x < inset.left + CORNER_PX || x >= inset.right - CORNER_PX) &&
      (y < inset.top + CORNER_PX || y >= inset.bottom - CORNER_PX);
    if (!inside || nearCorner) {
      continue;
    }
    if (y < inset.top + INSIDE_BAND_PX) changed.add("top");
    if (x >= inset.right - INSIDE_BAND_PX) changed.add("right");
    if (y >= inset.bottom - INSIDE_BAND_PX) changed.add("bottom");
    if (x < inset.left + INSIDE_BAND_PX) changed.add("left");
  }
  return ALL_SIDES.filter((side) => changed.has(side));
}

describe("landing page", () => {
  it("swaps the Components menu's stage as its entry links take hover or keyboard focus", async () => {
    const page = await openLanding(DESKTOP_VIEWPORT);

    await page.getByRole("button", { name: "Components", exact: true }).click();
    // The menu panel has no role, so it is found by its slot. The density demo in
    // the page has its own "Save reading" button, so the stage is looked up inside the panel.
    const panel = page.locator("[data-slot='navigation-menu-content']");
    const buttonStage = panel.getByRole("button", { name: "Save reading" });
    await buttonStage.waitFor();

    const entry = (name: string) => panel.getByRole("link", { name: new RegExp(`^${name}`, "u") });
    expect(await entry("Button").getAttribute("href")).toBe("/components/button");

    await entry("Button").focus();
    await page.keyboard.press("ArrowDown");
    await expect.poll(async () => panel.getByRole("switch", { name: "Price alerts" }).isVisible()).toBe(true);
    await expect.poll(async () => buttonStage.count()).toBe(0);

    await page.keyboard.press("Tab");
    await expect
      .poll(async () => panel.getByRole("meter", { name: "Monthly budget" }).isVisible())
      .toBe(true);

    await entry("Badge").hover();
    await expect.poll(async () => panel.getByText("Overdue", { exact: true }).isVisible()).toBe(true);
    await page.context().close();
  });

  it.each([
    { layout: "in one row on a desktop", viewport: DESKTOP_VIEWPORT, wrapped: false },
    { layout: "wrapped to two rows on a phone", viewport: PHONE_VIEWPORT, wrapped: true },
  ])(
    "floats the bulk action bar above Order search's pagination $layout and returns focus when it clears",
    async ({ viewport, wrapped }) => {
      const page = await openLanding(DESKTOP_VIEWPORT, { search: DASHBOARD_FIRST });
      await openOrderSearch(page);
      await page.setViewportSize(viewport);
      const app = dashboard(page);

      // Row 0 is the header, whose checkbox selects the whole page.
      const checkbox = searchTable(app).getByRole("row").nth(1).getByRole("checkbox");
      await checkbox.click();
      const bar = app.getByRole("toolbar", { name: "Bulk actions" });
      await bar.waitFor();
      expect(await bar.textContent()).toContain("1\u00a0selected");
      const pageSize = await box(app.getByRole("combobox", { name: "Rows per page" }));
      const nextPage = await box(app.getByRole("button", { name: "Go to next page" }));
      expect(pageSize.y + pageSize.height <= nextPage.y).toBe(wrapped);
      // The bar ends above the pagination's first row, so it covers none of its controls.
      const barBox = await box(bar);
      expect(barBox.y + barBox.height).toBeLessThanOrEqual(Math.min(pageSize.y, nextPage.y));

      await bar.getByRole("button", { name: "Clear selection" }).click();
      await expect.poll(async () => bar.count()).toBe(0);
      expect(await checkbox.isChecked()).toBe(false);
      expect(await checkbox.evaluate((element) => element === document.activeElement)).toBe(true);
      await page.context().close();
    }
  );

  it("gives every invoice row's button a target at least 24px tall", async () => {
    const page = await openLanding(DESKTOP_VIEWPORT);
    await page.getByRole("tab", { name: "Invoices" }).click();
    const invoices = page.getByRole("button", { name: /^\d{4}$/u });
    await expect.poll(async () => invoices.count()).toBeGreaterThan(0);

    // A press 1/4px inside each edge of a 24px band centred on the button must still land on it.
    const reach = TARGET_FLOOR_PX / 2 - 0.25;
    const misses = await invoices.evaluateAll(
      (buttons, offset) =>
        buttons.flatMap((button) => {
          // elementFromPoint only sees the viewport.
          button.scrollIntoView({ block: "center" });
          const rect = button.getBoundingClientRect();
          const x = rect.left + rect.width / 2;
          const y = rect.top + rect.height / 2;
          return [y - offset, y + offset].flatMap((probe) => {
            const hit = document.elementFromPoint(x, probe);
            return hit !== null && button.contains(hit)
              ? []
              : [`${button.textContent} at y=${String(probe)}`];
          });
        }),
      reach
    );
    expect(misses).toEqual([]);
    await page.context().close();
  });

  it("reports a refused clipboard write instead of raising an unhandled rejection", async () => {
    let errors: string[] = [];
    const page = await openLanding(DESKTOP_VIEWPORT, {
      prepare: async (target) => {
        errors = collectPageErrors(target);
        await target.addInitScript(() => {
          navigator.clipboard.writeText = () => Promise.reject(new DOMException("denied", "NotAllowedError"));
        });
      },
    });

    await page.getByRole("button", { name: "Copy", exact: true }).click();
    await page.getByRole("region", { name: "Notifications" }).getByText("Could not copy").waitFor();
    expect(await page.getByRole("button", { name: "Copy", exact: true }).isVisible()).toBe(true);
    expect(errors).toEqual([]);
    await page.context().close();
  });

  it("confirms a copy, then restores the Copy label", async () => {
    const page = await openLanding(DESKTOP_VIEWPORT, {
      prepare: async (target) => {
        await target.context().grantPermissions(["clipboard-read", "clipboard-write"]);
        await target.clock.install();
      },
    });
    // A paused clock keeps "Copied" up until the test moves time on, however busy the page is.
    await page.clock.pauseAt(Date.now() + 1000);

    await page.getByRole("button", { name: "Copy", exact: true }).click();
    await page.getByRole("button", { name: "Copied", exact: true }).waitFor();
    // landing-install.tsx shows "Copied" for 1600ms.
    await page.clock.runFor(1600);
    await page.getByRole("button", { name: "Copy", exact: true }).waitFor();
    expect(await page.evaluate(async () => navigator.clipboard.readText())).toBe(
      "pnpm add @elmeragroup/fuse@canary"
    );
    await page.context().close();
  });

  // Each row is a focus an ancestor can clip: the phone's brand rail scrolls sideways and clips
  // its block axis too, and the product shot's window clips its tab panel. `indicator` is the box
  // that draws the focus, when that is not the control. The current-row test below checks the
  // focus of a Dashboard queue row, which its list clips.
  it.each<{
    readonly control: string;
    readonly forcedColors: ForcedColors;
    readonly viewport: { readonly width: number; readonly height: number };
    readonly target: (page: Page) => Locator;
    readonly indicator?: (target: Locator) => Locator;
  }>([
    // The landing opens on Elmera, the first tile, so it is picked.
    ...FORCED_COLORS.map((forcedColors) => ({
      control: "the picked brand tile on a phone",
      forcedColors,
      viewport: PHONE_VIEWPORT,
      target: (page: Page) => brandTiles(page).first(),
      indicator: tileMark,
    })),
    {
      control: "a brand tile",
      forcedColors: "active",
      viewport: DESKTOP_VIEWPORT,
      target: (page) => brandTiles(page).nth(1),
      indicator: tileMark,
    },
    // The panel is taller than the desktop viewport less the sticky header, so the viewport is taller here.
    ...FORCED_COLORS.map((forcedColors) => ({
      control: "the product shot's tab panel",
      forcedColors,
      viewport: { width: 1280, height: 1000 },
      target: (page: Page) => page.getByRole("tabpanel", { name: "Overview" }),
    })),
  ])(
    "shows the full keyboard focus indicator on $control (forced colors: $forcedColors)",
    async ({ forcedColors, viewport, target, indicator }) => {
      const page = await openLanding(viewport);
      await emulateForcedColors(page, forcedColors);
      const control = target(page);
      const drawn = indicator?.(control) ?? control;

      const resting = await frame(drawn);
      await focusByKeyboard(control);
      const focused = await frame(drawn, resting);

      expect(strokedSides(resting, focused)).toEqual(ALL_SIDES);
      await page.context().close();
    }
  );

  it.each(FORCED_COLORS)(
    "scrolls the brand tile Tab reaches on a phone into the rail and shows its full keyboard focus indicator (forced colors: %s)",
    async (forcedColors) => {
      const page = await openLanding(PHONE_VIEWPORT);
      await emulateForcedColors(page, forcedColors);
      const tiles = brandTiles(page);
      const next = tileMark(tiles.nth(1));
      await focusByKeyboard(tiles.first());
      // On a 390px phone the second tile starts 316px in, so 74px of it shows before the Tab.
      await page.keyboard.press("Tab");
      expect(await isFocused(tiles.nth(1))).toBe(true);

      // The frame around the mark holds its focus outline, so the rail must show all of it.
      const inRail = await next.evaluate((mark, margin) => {
        const rail = mark.closest(".landing-rail")?.getBoundingClientRect();
        const bounds = mark.getBoundingClientRect();
        return rail !== undefined && bounds.left - margin >= rail.left && bounds.right + margin <= rail.right;
      }, FRAME_MARGIN_PX);
      expect(inRail).toBe(true);

      const focused = await frame(next);
      await tiles.nth(1).blur();
      const resting = await frame(next, focused);
      expect(strokedSides(resting, focused)).toEqual(ALL_SIDES);
      await page.context().close();
    }
  );

  it.each(FORCED_COLORS)(
    "shows separate selection and keyboard focus indicators on the picked brand tile (forced colors: %s)",
    async (forcedColors) => {
      const page = await openLanding(DESKTOP_VIEWPORT);
      await emulateForcedColors(page, forcedColors);
      const tiles = brandTiles(page);
      // The landing opens on Elmera, the first tile.
      const picked = tiles.first();
      expect(await picked.getAttribute("aria-pressed")).toBe("true");
      expect(await tiles.nth(1).getAttribute("aria-pressed")).toBe("false");

      const pickedResting = await frame(tileMark(picked));
      const unpicked = await frame(tileMark(tiles.nth(1)));
      // The suite blocks the brand mark artwork in both modes, so each mark is an empty box. Forced
      // colors also drop the picked tile's fill, so there only a cue of its own sets it apart.
      expect(insideSides(unpicked, pickedResting)).toEqual(ALL_SIDES);

      await focusByKeyboard(picked);
      const pickedFocused = await frame(tileMark(picked), pickedResting);
      // Focus adds an outline and leaves the picked cue inside the mark as it was.
      expect(strokedSides(pickedResting, pickedFocused)).toEqual(ALL_SIDES);
      expect(insideSides(pickedResting, pickedFocused)).toEqual([]);
      await page.context().close();
    }
  );

  // Order search's current row is the table row holding the opener with `aria-current`. Each view
  // has a `control` that takes focus and opens the order, and a `current` box that carries the cue.
  it.each<{
    readonly view: string;
    readonly colorScheme: "light" | "dark";
    readonly prepare?: (page: Page) => Promise<void>;
    readonly target: (page: Page) => Locator;
    readonly current?: (target: Locator) => Locator;
    readonly pick: (control: Locator) => Promise<void>;
  }>(
    (["light", "dark"] as const).flatMap((colorScheme) => [
      {
        view: "the Dashboard queue",
        colorScheme,
        // The landing opens with the first row current, so this one is not.
        target: (page: Page) => row(dashboard(page), "Camilla Røed"),
        pick: clickWithoutPointer,
      },
      {
        view: "Order search",
        colorScheme,
        prepare: openOrderSearch,
        target: (page: Page) => searchOpener(page, "284133"),
        current: tableRow,
        pick: pickOrder,
      },
    ])
  )(
    "shows the current row of $view and its keyboard focus apart in forced-colors mode ($colorScheme)",
    async ({ colorScheme, prepare, target, current, pick }) => {
      const page = await openLanding(DESKTOP_VIEWPORT, { search: DASHBOARD_FIRST, colorScheme });
      await prepare?.(page);
      await emulateForcedColors(page, "active");
      const control = target(page);
      const cue = current?.(control) ?? control;
      expect(await control.getAttribute("aria-current")).toBe("false");

      // Where the row is the control, one frame shows both, so the row reuses the control's.
      const shoot = async (sameAs?: { readonly control: Frame; readonly row: Frame }) => {
        const shot = await frame(control, sameAs?.control);
        return { control: shot, row: current === undefined ? shot : await frame(cue, sameAs?.row) };
      };
      const resting = await shoot();
      await focusByKeyboard(control);
      const focused = await shoot(resting);
      await control.blur();
      // Order search's detail Sheet opens with its top edge behind the sticky bar, and the page
      // scrolls to show it. The shots compare the control at one place, so the page goes back.
      const scrolled = await page.evaluate(() => window.scrollY);
      await pick(control);
      await afterMotion(control);
      await page.evaluate((top) => {
        window.scrollTo(0, top);
      }, scrolled);
      expect(await control.getAttribute("aria-current")).toBe("true");
      await control.blur();
      const currentResting = await shoot(resting);
      await focusByKeyboard(control);
      const currentFocused = await shoot(resting);

      // Focus outlines the control whole, whether its order is current or not.
      expect(strokedSides(resting.control, focused.control)).toEqual(ALL_SIDES);
      expect(strokedSides(currentResting.control, currentFocused.control)).toEqual(ALL_SIDES);
      // Forced colors drop the current row's fill, so only a cue of its own tells the two apart,
      // and the cue still shows while the row has focus.
      expect(changedPoints(resting.row.shot, currentResting.row.shot).length).toBeGreaterThan(0);
      expect(changedPoints(focused.row.shot, currentFocused.row.shot).length).toBeGreaterThan(0);
      await page.context().close();
    }
  );

  it("keeps the current Order search row's cue in view when the table scrolls sideways on a phone", async () => {
    const page = await openLanding(DESKTOP_VIEWPORT, { search: DASHBOARD_FIRST });
    await openOrderSearch(page);
    await page.setViewportSize(PHONE_VIEWPORT);
    await emulateForcedColors(page, "active");
    const opener = searchOpener(page, "284133");
    await pickOrder(opener);
    expect(await opener.getAttribute("aria-current")).toBe("true");
    const currentClip = await scrollRowToEnd(tableRow(opener));
    // The opener's column scrolls out of view, and the row's last columns stay.
    expect(await opener.evaluate((element) => element.getBoundingClientRect().right)).toBeLessThan(
      currentClip.x
    );
    const current = await page.screenshot({ clip: currentClip, animations: "disabled" });

    await pickOrder(searchOpener(page, "284127"));
    expect(await opener.getAttribute("aria-current")).toBe("false");
    const clip = await scrollRowToEnd(tableRow(opener));
    expect(clip).toEqual(currentClip);
    const notCurrent = await page.screenshot({ clip, animations: "disabled" });
    expect(changedPoints(notCurrent, current).length).toBeGreaterThan(0);
    await page.context().close();
  });

  it.each([CLIPPED_LEFT, CLIPPED_TOP, CLIPPED_BOTTOM])(
    "scrolls the order number $key reaches at the $edge edge of Order search's panned table on a phone into view and shows its full keyboard focus indicator",
    async (clipped) => {
      const page = await openLanding(DESKTOP_VIEWPORT, { search: DASHBOARD_FIRST });
      const opener = await reachClippedOrder(page, clipped);
      // `frame` scrolls a clipped element into view itself, so the page's own scroll is read first.
      expect(await hiddenBehind(opener, clipped.edge)).toBeLessThanOrEqual(0);
      const revealed = await box(opener);

      const focused = await frame(opener);
      expect(focused.box).toEqual(revealed);
      await opener.blur();
      const resting = await frame(opener, focused);
      expect(strokedSides(resting, focused)).toEqual(ALL_SIDES);
      await page.context().close();
    }
  );

  it("keeps the order number Tab reaches at the bottom edge of Order search's table on a phone clear of the bulk action bar that x opens", async () => {
    const page = await openLanding(DESKTOP_VIEWPORT, { search: DASHBOARD_FIRST });
    const opener = await reachClippedOrder(page, CLIPPED_BOTTOM);

    // `x` checks the focused row and focus stays on the order number, so no move of focus scrolls
    // it out of the bar's room. The rows do once the bar has opened.
    await page.keyboard.press("x");
    const bar = dashboard(page).getByRole("toolbar", { name: "Bulk actions" });
    await bar.waitFor();
    expect(await isFocused(opener)).toBe(true);
    await expect
      .poll(async () => {
        const shown = await box(opener);
        return shown.y + shown.height - (await box(bar)).y;
      })
      .toBeLessThanOrEqual(0);
    await page.context().close();
  });

  it("keeps the focused order number between the landing's sticky bar and the bulk action bar when x checks a row on a phone", async () => {
    const page = await openLanding(DESKTOP_VIEWPORT, { search: DASHBOARD_FIRST });
    const { target } = await stageInBarRoom(page);
    // The opener draws a 2px focus ring outside its box.
    await checkBetweenBars(target, 2);
    await page.context().close();
  });

  it("leaves Order search's rows where they are on a phone as j reaches an order number that shows whole in the bar's room with no row checked", async () => {
    const page = await openLanding(DESKTOP_VIEWPORT, { search: DASHBOARD_FIRST });
    const { target, shown } = await stageInBarRoom(page);

    await page.keyboard.press("j");
    expect(await isFocused(target)).toBe(true);
    expect(await hiddenBehind(target, "bottom")).toBe(shown);
    await page.context().close();
  });

  it("keeps Order search's panned table still under a press on a partly hidden order number", async () => {
    const page = await openLanding(DESKTOP_VIEWPORT, { search: DASHBOARD_FIRST });
    await openOrderSearch(page);
    await page.setViewportSize(PHONE_VIEWPORT);
    const opener = searchOpener(page, "284133");
    await opener.scrollIntoViewIfNeeded();
    expect(await hiddenBehind(opener, "left", PANNED_CLIP_PX)).toBe(PANNED_CLIP_PX);
    const bounds = await box(opener);

    // The press lands on the part of the number that still shows. A table that scrolled now would
    // move the number from under the pointer before the release.
    await page.mouse.move(bounds.x + bounds.width - PANNED_CLIP_PX, bounds.y + bounds.height / 2);
    await page.mouse.down();
    expect(await isFocused(opener)).toBe(true);
    expect(await box(opener)).toEqual(bounds);
    await page.context().close();
  });

  it("checks a current Order search row's checkbox from a press at the edge of its target in forced-colors mode", async () => {
    const page = await openLanding(DESKTOP_VIEWPORT, { search: DASHBOARD_FIRST });
    await openOrderSearch(page);
    await emulateForcedColors(page, "active");
    const opener = searchOpener(page, "284133");
    await pickOrder(opener);
    const checkbox = tableRow(opener).getByRole("checkbox");
    const bounds = await box(checkbox);
    // A press that opens the detail Sheet hides the table from roles, so the check reads the
    // element it found before the press.
    const element = await checkbox.elementHandle();

    // The checkbox is 16px wide and its target `TARGET_FLOOR_PX`, so a press half a pixel inside
    // the target's left edge misses the checkbox and still lands on its target.
    const edge = TARGET_FLOOR_PX / 2 - 0.5;
    await page.mouse.click(bounds.x + bounds.width / 2 - edge, bounds.y + bounds.height / 2);
    expect(await element.getAttribute("aria-checked")).toBe("true");
    expect(await page.getByRole("dialog").count()).toBe(0);
    await page.context().close();
  });

  it("keeps the Dashboard's sidebar inside the window, out of the cookie and off the page's ⌘B", async () => {
    const page = await openLanding(DESKTOP_VIEWPORT, { search: DASHBOARD_FIRST });
    const app = dashboard(page);
    // The rail and its state markers have no role, so they are found by their slots.
    const rail = app.locator("[data-slot='sidebar-container']");
    const state = () => app.locator("[data-slot='sidebar'][data-state]").getAttribute("data-state");
    const appBox = await app.boundingBox();
    const railBox = await rail.boundingBox();
    expect(railBox?.y).toBe(appBox?.y);
    expect(railBox?.height).toBe(appBox?.height);
    expect(await state()).toBe("expanded");

    await page.getByRole("button", { name: "Copy", exact: true }).focus();
    await page.keyboard.press("ControlOrMeta+b");
    expect(await state()).toBe("expanded");

    await row(app, "Jonas Eide").focus();
    await page.keyboard.press("ControlOrMeta+b");
    await expect.poll(state).toBe("collapsed");
    const cookies = await page.context().cookies();
    expect(cookies.map((cookie) => cookie.name)).not.toContain("sidebar:state");
    await page.context().close();
  });
});

/**
 * The second row of the queue's "Ready to send" group. The group's header sticks over it once the
 * group's first row, Erlend Bø's, has scrolled above the queue.
 */
const GROUP_SECOND = "Ola Nordmann";

/** The row after `GROUP_SECOND`, where Shift+Tab starts on its way back to that row's checkbox. */
const GROUP_THIRD = "Tiril Aune";

/**
 * How far a queue checkbox's keyboard focus indicator reaches beyond its box. The ring is 2px
 * wide. In forced colors the outline is 2px wide at a 2px offset.
 */
const CHECKBOX_RING_PX = { none: 2, active: 4 } as const satisfies Record<ForcedColors, number>;

/** The checkbox beside a queue row. */
function rowCheckbox(target: Locator): Locator {
  return target.locator("xpath=..").getByRole("checkbox");
}

/** The sticky header of the group a queue row is in. */
function groupHeader(target: Locator): Locator {
  return target.locator("xpath=ancestor::ul[1]/preceding-sibling::div[1]");
}

/** How far `target`'s top edge sits below the bottom edge of `header`, negative when it covers it. */
async function belowHeader(target: Locator, header: Locator): Promise<number> {
  const stuck = await box(header);
  return (await box(target)).y - (stuck.y + stuck.height);
}

/**
 * Scrolls the window so the bottom edge of the queue that holds `target` meets the window's. The
 * queue is shorter than the window, so all of it shows below the landing's sticky bar.
 */
async function showQueue(target: Locator): Promise<void> {
  await target.evaluate((element) => {
    element.closest("[data-slot=scroll-area-viewport]")?.scrollIntoView({ block: "end" });
  });
}

/**
 * Root font sizes for the queue checks: the browser default and a smaller one a visitor's font
 * setting gives. Lengths in rem follow it and lengths in px do not, so a room or margin in rem
 * stops matching a bar or a ring in px.
 */
const ROOT_FONT_SIZES = [16, 12] as const;

type RootFontSize = (typeof ROOT_FONT_SIZES)[number];

/**
 * Gives the page `size` as its root font size. A browser's font setting sets the root's initial
 * font size, and the landing's CSS sets none of its own, so a `:root` rule resolves every rem
 * length as that setting does. The default needs no rule.
 */
async function setRootFontSize(page: Page, size: RootFontSize): Promise<void> {
  if (size !== 16) {
    await page.addStyleTag({ content: `:root { font-size: ${String(size)}px }` });
  }
  expect(await page.evaluate(() => getComputedStyle(document.documentElement).fontSize)).toBe(
    `${String(size)}px`
  );
  await settleFrames(page);
}

/**
 * Focuses Maja Johansen's row and scrolls the queue until the next row, Ida Hagen's, shows whole
 * with its bottom edge where the bulk action bar's will be, the bar's `offset` above the queue's
 * bottom edge, and shows the queue. Returns Ida Hagen's row and its count from `hiddenBehind`
 * there.
 */
async function stageQueueInBarRoom(
  page: Page
): Promise<{ readonly target: Locator; readonly shown: number }> {
  const app = dashboard(page);
  const target = row(app, "Ida Hagen");
  await focusInView(row(app, "Maja Johansen"));
  // The rows sit on quarter pixels at a smaller root font size, and the queue scrolls by whole ones.
  const shown = await hiddenBehind(target, "bottom", -BAR_OFFSET_PX);
  expect(Math.abs(shown + BAR_OFFSET_PX)).toBeLessThan(1);
  await showQueue(target);
  return { target, shown };
}

// Script focus does not match `:focus-visible` in WebKit, so each case moves focus with real keys.
// It starts from a control focused by a script and reaches the control under test with Tab,
// Shift+Tab or `j`. WebKit matches an emulated `forced-colors: active` but paints no forced
// colors, so the forced-colors cases run in Chromium alone.
describe.each([
  ["Chromium", chromium, FORCED_COLORS],
  ["WebKit", webkit, ["none"]],
] as const)("keyboard focus in the Dashboard's scrollers in %s", (_, engine, forcedModes) => {
  const { openLanding } = launchLandingSuite({ engine });

  it("scrolls the queue checkbox Shift+Tab reaches under a group's sticky header to below the header", async () => {
    const page = await openLanding(DESKTOP_VIEWPORT, { search: DASHBOARD_FIRST });
    const app = dashboard(page);
    const second = row(app, GROUP_SECOND);
    const checkbox = rowCheckbox(second);
    const header = groupHeader(second);
    await focusInView(row(app, GROUP_THIRD));
    // The row starts at the queue's top edge, so the header stuck there covers the row's checkbox
    // whole.
    await hiddenBehind(second, "top", 0);
    await showQueue(second);
    expect(await belowBanner(header)).toBeGreaterThanOrEqual(0);
    const cover = await box(header);
    const covered = await box(checkbox);
    expect(covered.y).toBeGreaterThanOrEqual(cover.y);
    expect(covered.y + covered.height).toBeLessThanOrEqual(cover.y + cover.height);

    // From the third row to its checkbox, to the second row, to the second row's checkbox.
    for (let stop = 0; stop < 3; stop += 1) {
      await page.keyboard.press("Shift+Tab");
    }
    expect(await isFocused(checkbox)).toBe(true);
    await expect.poll(async () => belowHeader(checkbox, header)).toBeGreaterThanOrEqual(0);
    await page.context().close();
  });

  it.each(forcedModes.flatMap((forcedColors) => ROOT_FONT_SIZES.map((root) => ({ forcedColors, root }))))(
    "shows the full keyboard focus indicator on the queue checkbox Shift+Tab reaches partly under a group's sticky header on a phone (forced colors: $forcedColors, root font size: $root px)",
    async ({ forcedColors, root }) => {
      const page = await openLanding(PHONE_VIEWPORT, { search: DASHBOARD_FIRST });
      await setRootFontSize(page, root);
      await emulateForcedColors(page, forcedColors);
      const app = dashboard(page);
      const second = row(app, GROUP_SECOND);
      const checkbox = rowCheckbox(second);
      const header = groupHeader(second);
      await focusInView(second);
      // The checkbox sits partway down the row, so with the row this far below the queue's top
      // edge the header covers the top 4px of the checkbox.
      const inRow = (await box(checkbox)).y - (await box(second)).y;
      await hiddenBehind(second, "top", inRow + 4 - (await box(header)).height);
      await showQueue(second);
      expect(await belowHeader(checkbox, header)).toBeLessThan(0);

      await page.keyboard.press("Shift+Tab");
      expect(await isFocused(checkbox)).toBe(true);
      // The header is opaque, so the indicator shows whole only below it.
      await expect
        .poll(async () => belowHeader(checkbox, header))
        .toBeGreaterThanOrEqual(CHECKBOX_RING_PX[forcedColors]);

      // The pointer rests on the row in both shots, so its checkbox shows after the blur, and only
      // the focus indicator tells the shots apart.
      const shown = await box(second);
      await page.mouse.move(shown.x + shown.width / 2, shown.y + shown.height / 2);
      const focused = await frame(checkbox);
      await checkbox.blur();
      expect(
        await checkbox.evaluate((element) => getComputedStyle(element.parentElement ?? element).opacity)
      ).toBe("1");
      const resting = await frame(checkbox, focused);
      expect(strokedSides(resting, focused)).toEqual(ALL_SIDES);
      await page.context().close();
    }
  );

  it.each(ROOT_FONT_SIZES)(
    "keeps the queue row j reaches in the bar's room where it is, and clear of the bulk action bar that x opens (root font size: %i px)",
    async (root) => {
      const page = await openLanding(DESKTOP_VIEWPORT, { search: DASHBOARD_FIRST });
      await setRootFontSize(page, root);
      const { target, shown } = await stageQueueInBarRoom(page);

      // With no row checked the row shows whole, so the move of focus leaves the queue where it was.
      await page.keyboard.press("j");
      expect(await isFocused(target)).toBe(true);
      expect(await hiddenBehind(target, "bottom")).toBe(shown);

      // `x` checks the focused row and focus stays on it, so no move of focus scrolls it out of the
      // bar's room. The queue does once the bar has opened.
      await page.keyboard.press("x");
      const bar = dashboard(page).getByRole("toolbar", { name: "Bulk actions" });
      await bar.waitFor();
      expect(await isFocused(target)).toBe(true);
      await expect
        .poll(async () => {
          const row = await box(target);
          return row.y + row.height - (await box(bar)).y;
        })
        .toBeLessThanOrEqual(0);
      await page.context().close();
    }
  );

  it.each([
    // A queue row draws its focus inside its box and takes no scroll margin.
    { list: "the queue", stage: stageQueueInBarRoom, clear: 5 },
    // An order number takes an 8px scroll margin while it has keyboard focus.
    { list: "Order search's rows on a phone", stage: stageInBarRoom, clear: 13 },
  ])(
    "leaves $list and the window where they are as j reaches a control that clears the open bulk action bar",
    async ({ stage, clear }) => {
      const page = await openLanding(DESKTOP_VIEWPORT, { search: DASHBOARD_FIRST });
      const { target } = await stage(page);
      // `x` checks the focused control's row, the one before the target's.
      await page.keyboard.press("x");
      const bar = dashboard(page).getByRole("toolbar", { name: "Bulk actions" });
      await bar.waitFor();
      await settleFrames(page);

      // The list then shows the target clear of the bar by 5px more than its scroll margin, the
      // room a scroll to it would leave. It sits on a half pixel and the list scrolls by whole ones.
      const above = async (): Promise<number> => {
        const shown = await box(target);
        return (await box(bar)).y - (shown.y + shown.height);
      };
      await hiddenBehind(target, "bottom", (await hiddenBehind(target, "bottom")) + (await above()) - clear);
      expect(Math.abs((await above()) - clear)).toBeLessThanOrEqual(1);
      const before = await box(target);
      const scrollY = await page.evaluate(() => window.scrollY);

      await page.keyboard.press("j");
      expect(await isFocused(target)).toBe(true);
      await settleFrames(page);
      expect(await box(target)).toEqual(before);
      expect(await page.evaluate(() => window.scrollY)).toBe(scrollY);
      await page.context().close();
    }
  );

  it.each([
    { list: "the queue", stage: stageQueueInBarRoom },
    { list: "Order search's rows", stage: async (page: Page) => stageInBarRoom(page, DESKTOP_SEARCH) },
  ])(
    "keeps the control j reaches in $list clear of the open bulk action bar when the window narrows",
    async ({ stage }) => {
      const page = await openLanding(DESKTOP_VIEWPORT, { search: DASHBOARD_FIRST });
      const { target } = await stage(page);
      await page.keyboard.press("j");
      expect(await isFocused(target)).toBe(true);
      await page.keyboard.press("x");
      const bar = dashboard(page).getByRole("toolbar", { name: "Bulk actions" });
      await bar.waitFor();
      const above = async (): Promise<number> => {
        const shown = await box(target);
        return (await box(bar)).y - (shown.y + shown.height);
      };
      const paneHeight = async (): Promise<number> =>
        target.evaluate((element) => element.closest("[data-slot=scroll-area-viewport]")?.clientHeight ?? 0);
      await expect.poll(above).toBeGreaterThanOrEqual(0);
      const clearance = await above();
      const tall = await paneHeight();

      await page.setViewportSize({ width: 640, height: DESKTOP_VIEWPORT.height });
      // The list's pane loses more height than the target cleared the bar by, and the bar keeps its
      // place above the pane's bottom edge, so the bar reaches the target unless the list scrolls.
      expect(tall - (await paneHeight())).toBeGreaterThan(clearance);
      await expect.poll(above).toBeGreaterThanOrEqual(0);
      await page.context().close();
    }
  );

  it("keeps the focused queue row between the landing's sticky bar and the bulk action bar when x checks it on a phone", async () => {
    const page = await openLanding(PHONE_VIEWPORT, { search: DASHBOARD_FIRST });
    const { target } = await stageQueueInBarRoom(page);
    // The row draws its focus ring inside its box.
    await checkBetweenBars(target, 0);
    await page.context().close();
  });

  it("leaves the queue and the window where they are when a press checks a row in the bar's room", async () => {
    const page = await openLanding(DESKTOP_VIEWPORT, { search: DASHBOARD_FIRST });
    const { target } = await stageQueueInBarRoom(page);
    const checkbox = rowCheckbox(target);
    const before = await box(target);
    const scrollY = await page.evaluate(() => window.scrollY);

    await checkbox.click();
    await dashboard(page).getByRole("toolbar", { name: "Bulk actions" }).waitFor();
    expect(await checkbox.isChecked()).toBe(true);
    expect(await isFocused(checkbox)).toBe(true);
    // The reveal would run in the frame after the bar opens.
    await settleFrames(page);
    expect(await box(target)).toEqual(before);
    expect(await page.evaluate(() => window.scrollY)).toBe(scrollY);
    await page.context().close();
  });

  it("scrolls the facet Tab reaches at the end of Order search's facet row on a phone into view and shows its full keyboard focus indicator", async () => {
    const page = await openLanding(DESKTOP_VIEWPORT, { search: DASHBOARD_FIRST });
    await openOrderSearch(page);
    await page.setViewportSize(PHONE_VIEWPORT);
    const app = dashboard(page);
    // The column headers share the facets' names, so the facets are found outside the table.
    const facet = (name: string) =>
      app.getByRole("button", { name, exact: true }).and(app.locator(":not(table *)"));
    const before = facet("Product");
    const target = facet("Price area");
    // The facets share one row that scrolls sideways, and the last one starts inside its end.
    const rail = await box(before.locator("xpath=.."));
    const railEnd = rail.x + rail.width;
    const clipped = await box(target);
    expect(clipped.x).toBeLessThan(railEnd);
    expect(clipped.x + clipped.width).toBeGreaterThan(railEnd);

    await focusInView(before);
    await page.keyboard.press("Tab");
    expect(await isFocused(target)).toBe(true);
    // The trigger draws a 2px focus ring outside its box, which the row clips at its end.
    await expect
      .poll(async () => {
        const shown = await box(target);
        return shown.x + shown.width + 2;
      })
      .toBeLessThanOrEqual(railEnd);

    // `frame` scrolls a clipped element into view itself, so it must find the facet where the row
    // left it.
    const revealed = await box(target);
    const focused = await frame(target);
    expect(focused.box).toEqual(revealed);
    await target.blur();
    const resting = await frame(target, focused);
    expect(strokedSides(resting, focused)).toEqual(ALL_SIDES);
    await page.context().close();
  });
});

/** The highest a focused control shows: the sticky bar's bottom edge plus the room for its outline. */
async function shownFrom(page: Page): Promise<number> {
  const bar = await box(page.getByRole("banner"));
  return bar.y + bar.height + OUTLINE_ROOM_PX;
}

/** The window's scroll position. */
async function windowTop(page: Page): Promise<number> {
  return page.evaluate(() => window.scrollY);
}

/** Scrolls the window by `top` pixels, as a reader's scroll would. */
async function scrollWindow(page: Page, top: number): Promise<void> {
  await page.evaluate((by) => {
    window.scrollBy(0, by);
  }, top);
}

/**
 * Focuses `control` from a script and waits until it shows whole, top to bottom, inside the window
 * and the scrollers around it. WebKit scrolls a focused element into view a task after `focus()`
 * returns, so a box read before then finds it where it was, and a scroll from that read misses.
 */
async function focusInView(control: Locator): Promise<void> {
  await control.focus();
  await expect
    .poll(async () =>
      control.evaluate((element) => {
        const bounds = element.getBoundingClientRect();
        let view = { top: 0, bottom: window.innerHeight };
        for (let scroller = element.parentElement; scroller !== null; scroller = scroller.parentElement) {
          if (
            scroller.scrollHeight > scroller.clientHeight &&
            getComputedStyle(scroller).overflowY !== "visible"
          ) {
            const clip = scroller.getBoundingClientRect();
            view = { top: Math.max(view.top, clip.top), bottom: Math.min(view.bottom, clip.bottom) };
          }
        }
        // Rows sit on fractional pixels, and a scroller stops on whole ones.
        return bounds.top >= view.top - 1 && bounds.bottom <= view.bottom + 1;
      })
    )
    .toBe(true);
}

/**
 * Scrolls the window until `control` sits 3px below `shown`, the bar's room, and checks that it
 * shows whole there.
 */
async function stageBelowBarRoom(control: Locator, shown: number): Promise<void> {
  const page = control.page();
  await scrollWindow(page, (await box(control)).y - shown - 3);
  const staged = await box(control);
  expect(Math.abs(staged.y - shown - 3)).toBeLessThanOrEqual(1);
  expect(staged.y + staged.height).toBeLessThanOrEqual(await page.evaluate(() => window.innerHeight));
}

/**
 * Counts the window's scroll events from now on and returns a reader of the count. The window fires
 * one in each frame it scrolled in, so a scroll that lands in one frame counts once. It fires it in
 * the frame after the scroll, so the count starts once the frames after a case's own scroll have
 * passed.
 */
async function countScrolls(page: Page): Promise<() => Promise<number>> {
  await settleFrames(page);
  const scrolls = await page.evaluateHandle(() => {
    const counted = { count: 0 };
    window.addEventListener("scroll", () => {
      counted.count += 1;
    });
    return counted;
  });
  return async () => scrolls.evaluate(({ count }) => count);
}

/**
 * How far `control` sits from `shown`, the place the least scroll leaves a control below the bar.
 * A modal hides the bar from a query, so a case reads `shownFrom` before it opens one.
 */
async function offsetFromShown(control: Locator, shown: number): Promise<number> {
  return Math.abs((await box(control)).y - shown);
}

/** Scrolls the window until the sticky bar covers `control` whole, and returns its box there. */
async function coverWithBar(control: Locator): Promise<Box> {
  const page = control.page();
  const bar = await box(page.getByRole("banner"));
  const below = await box(control);
  await scrollWindow(page, below.y - bar.y - (bar.height - below.height) / 2);
  const covered = await box(control);
  expect(covered.y).toBeGreaterThanOrEqual(bar.y);
  expect(covered.y + covered.height).toBeLessThanOrEqual(bar.y + bar.height);
  return covered;
}

/**
 * Scrolls Order search's number `CLIPPED_TOP.order` under the sticky bar, with keyboard focus left
 * on the checkbox Shift+Tab reaches it from, and returns the number.
 */
async function coverOpener(page: Page): Promise<Locator> {
  const opener = searchOpener(page, CLIPPED_TOP.order);
  await focusInView(tableRow(searchOpener(page, CLIPPED_TOP.from)).getByRole("checkbox"));
  await coverWithBar(opener);
  return opener;
}

/** Opens Order search and turns it to `size` rows a page with presses, so no key comes before the test's. */
async function showRows(page: Page, size: string): Promise<void> {
  await openOrderSearch(page);
  await dashboard(page).getByRole("combobox", { name: "Rows per page" }).click();
  await page.getByRole("option", { name: size, exact: true }).click();
  await expect.poll(async () => searchTable(dashboard(page)).locator("tbody tr").count()).toBe(Number(size));
}

/** Scrolls the window until the sticky bar covers the top half of `control`, and returns its box there. */
async function halfUnderBar(control: Locator): Promise<Box> {
  const page = control.page();
  const bar = await box(page.getByRole("banner"));
  const below = await box(control);
  await scrollWindow(page, below.y + below.height / 2 - bar.y - bar.height);
  const bounds = await box(control);
  expect(bounds.y).toBeLessThan(bar.y + bar.height);
  return bounds;
}

/**
 * Scrolls the window until the sticky bar covers the top half of `control`, presses a key so the
 * press comes after one, and presses the pointer down on the part of `control` below the bar.
 * Returns `control`'s box before the press.
 */
async function pressUnderBar(control: Locator): Promise<Box> {
  const page = control.page();
  const bounds = await halfUnderBar(control);
  await page.keyboard.press("Shift");
  await page.mouse.move(bounds.x + bounds.width / 2, bounds.y + bounds.height - 3);
  await page.mouse.down();
  return bounds;
}

/**
 * Animates `element`'s maximum height from its value to the same value, which moves nothing, until
 * the returned function finishes the animation. The landing waits for an animation that can move a
 * focused control in `element` to end, as it waits for an overlay's entry, so a key a case presses
 * before the finish comes while the landing still waits, however slow the runner.
 */
async function holdStill(element: Locator): Promise<() => Promise<void>> {
  const animation = await element.evaluateHandle((node) => {
    const { maxHeight } = getComputedStyle(node);
    return node.animate([{ maxHeight }, { maxHeight }], { duration: 3_600_000 });
  });
  return async () => {
    await animation.evaluate((held) => {
      held.finish();
    });
  };
}

describe.each([
  ["Chromium", chromium],
  ["WebKit", webkit],
] as const)("keyboard focus below the landing's sticky bar in %s", (engineName, engine) => {
  const { openLanding } = launchLandingSuite({ engine });

  // A case puts focus where it starts with `focus()` from a script before any key, so the landing
  // leaves the page where the case then scrolls it. Only the key under test moves focus through the
  // landing's keyboard path. A case that presses a key first says why.

  it("scrolls the order number Shift+Tab reaches under the sticky bar to just below the bar and shows its full keyboard focus indicator", async () => {
    const page = await openLanding(DESKTOP_VIEWPORT, { search: DASHBOARD_FIRST });
    await openOrderSearch(page);
    const opener = await coverOpener(page);
    const shown = await shownFrom(page);

    await page.keyboard.press("Shift+Tab");
    expect(await isFocused(opener)).toBe(true);
    // The landing scrolls once the focused control has held still for two frames, so a check of
    // where it ends polls.
    await expect.poll(async () => offsetFromShown(opener, shown)).toBeLessThanOrEqual(1);

    // `frame` scrolls a clipped element into view itself, so it must find the number where the
    // page left it.
    const revealed = await box(opener);
    const focused = await frame(opener);
    expect(focused.box).toEqual(revealed);
    await opener.blur();
    const resting = await frame(opener, focused);
    expect(strokedSides(resting, focused)).toEqual(ALL_SIDES);
    await page.context().close();
  });

  // Each animation holds its element where it is, so it leaves the number's box still.
  it.each<{
    readonly motion: string;
    readonly target: (page: Page) => Locator;
    readonly keyframes: Keyframe[];
    readonly timing: KeyframeAnimationOptions;
    readonly paused?: boolean;
  }>([
    {
      motion: "the heading's transform animates",
      target: (page) => page.getByRole("heading", { level: 1, name: /^One system/u }),
      keyframes: [{ transform: "none" }, { transform: "none" }],
      timing: { duration: 3_600_000 },
    },
    {
      motion: "the table's transform loops",
      target: (page) => searchTable(dashboard(page)),
      keyframes: [{ transform: "none" }, { transform: "none" }],
      timing: { duration: 1000, iterations: Number.POSITIVE_INFINITY },
    },
    {
      motion: "the table's transform is paused",
      target: (page) => searchTable(dashboard(page)),
      keyframes: [{ transform: "none" }, { transform: "none" }],
      timing: { duration: 60_000 },
      paused: true,
    },
    {
      motion: "the table fades",
      target: (page) => searchTable(dashboard(page)),
      keyframes: [{ opacity: 1 }, { opacity: 0.99 }],
      timing: { duration: 3_600_000 },
    },
  ])(
    "scrolls the order number Shift+Tab reaches under the sticky bar to just below the bar while $motion",
    async ({ target, keyframes, timing, paused }) => {
      const page = await openLanding(DESKTOP_VIEWPORT, { search: DASHBOARD_FIRST });
      await openOrderSearch(page);
      const opener = await coverOpener(page);
      const shown = await shownFrom(page);
      await target(page).evaluate(
        (element, { frames, options, pause }) => {
          const animation = element.animate(frames, options);
          if (pause) {
            animation.pause();
          }
        },
        { frames: keyframes, options: timing, pause: paused === true }
      );

      await page.keyboard.press("Shift+Tab");
      expect(await isFocused(opener)).toBe(true);
      await expect.poll(async () => offsetFromShown(opener, shown)).toBeLessThanOrEqual(1);
      await page.context().close();
    }
  );

  it("scrolls once to the order number Shift+Tab reaches under the sticky bar when an entry holds the table still before it moves into place", async () => {
    const page = await openLanding(DESKTOP_VIEWPORT, { search: DASHBOARD_FIRST });
    await openOrderSearch(page);
    const opener = await coverOpener(page);
    const shown = await shownFrom(page);
    const scrolls = await countScrolls(page);
    const table = searchTable(dashboard(page));
    // Like an overlay's entry that starts late, the table holds still 40px below its place, where
    // the bar still covers part of the number, until the case ends the entry.
    const entry = await table.evaluateHandle((element) =>
      element.animate([{ transform: "translateY(40px)" }, { transform: "translateY(40px)" }], {
        duration: 3_600_000,
      })
    );

    await page.keyboard.press("Shift+Tab");
    expect(await isFocused(opener)).toBe(true);
    // The number holds still for these frames, so a landing that measured it now would scroll here.
    await settleFrames(page, REVEAL_FRAMES);
    await entry.evaluate((animation) => {
      animation.finish();
    });
    await expect.poll(async () => offsetFromShown(opener, shown)).toBeLessThanOrEqual(1);
    await afterMotion(table);
    expect(await offsetFromShown(opener, shown)).toBeLessThanOrEqual(1);
    expect(await scrolls()).toBe(1);
    await page.context().close();
  });

  it.each<{
    readonly control: string;
    readonly search?: string;
    readonly prepare?: (page: Page) => Promise<void>;
    readonly target: (page: Page) => Locator;
    readonly from: (page: Page) => Locator;
    readonly move: "Tab" | "Shift+Tab";
    readonly inField: boolean;
  }>([
    {
      control: "the hero's Get started",
      target: (page) => page.getByRole("main").getByRole("button", { name: "Get started" }),
      from: (page) => page.getByRole("banner").getByRole("button", { name: "Get started" }),
      move: "Tab",
      inField: false,
    },
    {
      control: "Order search's field",
      search: DASHBOARD_FIRST,
      prepare: openOrderSearch,
      target: (page) => dashboard(page).getByRole("textbox", { name: "Search orders" }),
      from: (page) => dashboard(page).getByRole("button", { name: "Columns" }),
      move: "Shift+Tab",
      inField: true,
    },
  ])(
    "leaves the page at its end when End follows $move to $control while the landing waits to show it",
    async ({ search, prepare, target, from, move, inField }) => {
      const page = await openLanding(DESKTOP_VIEWPORT, { search });
      await prepare?.(page);
      const control = target(page);
      await focusInView(from(page));
      // The control shows whole below the bar, so only the scroll to the end leaves it out of view.
      await scrollWindow(page, (await box(control)).y - 300);
      const end = await page.evaluate(() => document.documentElement.scrollHeight - window.innerHeight);
      const release = await holdStill(control);

      await page.keyboard.press(move);
      expect(await isFocused(control)).toBe(true);
      await page.keyboard.press("End");
      // macOS sends End in a single-line field to the page. Linux, where CI runs, moves the caret,
      // and WebKit then scrolls the caret into view in the frames that follow. There a script
      // stands in for the reader's scroll to the end once those frames have passed.
      if (inField && !(await page.evaluate(() => navigator.platform.startsWith("Mac")))) {
        await settleFrames(page, REVEAL_FRAMES);
        await page.evaluate((top) => {
          window.scrollTo(0, top);
        }, end);
      }
      await expect.poll(async () => windowTop(page)).toBeGreaterThanOrEqual(end - 1);
      await release();
      await afterMotion(control);
      expect(await windowTop(page)).toBeGreaterThanOrEqual(end - 1);
      await page.context().close();
    }
  );

  const nextPage = {
    control: "the Go to next page button",
    search: DASHBOARD_FIRST,
    prepare: openOrderSearch,
    target: (page: Page) => dashboard(page).getByRole("button", { name: "Go to next page" }),
    from: (page: Page) => dashboard(page).getByRole("button", { name: "Go to last page" }),
    move: "Shift+Tab",
  } as const;
  it.each<{
    readonly control: string;
    readonly action: string;
    readonly press: string;
    readonly search?: string;
    readonly prepare?: (page: Page) => Promise<void>;
    readonly target: (page: Page) => Locator;
    readonly from: (page: Page) => Locator;
    readonly move: "Tab" | "Shift+Tab";
  }>([
    { ...nextPage, action: "Enter presses it", press: "Enter" },
    { ...nextPage, action: "Space presses it", press: " " },
    {
      control: "a notification switch",
      action: "Space flips it",
      press: " ",
      target: (page) => page.getByRole("main").getByRole("switch").nth(1),
      from: (page) => page.getByRole("main").getByRole("switch").nth(0),
      move: "Tab",
    },
    {
      control: "the order's Comment field",
      action: "ArrowDown goes to it",
      press: "ArrowDown",
      search: DASHBOARD_FIRST,
      target: (page) => dashboard(page).getByRole("textbox", { name: "Comment" }),
      from: (page) => dashboard(page).getByRole("button", { name: "Retry Elhub" }),
      move: "Tab",
    },
    {
      control: "the order's Comment field",
      action: "Space types into it",
      press: " ",
      search: DASHBOARD_FIRST,
      target: (page) => dashboard(page).getByRole("textbox", { name: "Comment" }),
      from: (page) => dashboard(page).getByRole("button", { name: "Retry Elhub" }),
      move: "Tab",
    },
  ])(
    "scrolls $control that $move reaches under the sticky bar to just below the bar when $action at once",
    async ({ press, search, prepare, target, from, move }) => {
      const page = await openLanding(DESKTOP_VIEWPORT, { search });
      await prepare?.(page);
      const control = target(page);
      await focusInView(from(page));
      // The control shows in its own scroller, as the Comment field does only once the order
      // detail scrolls to it, so only the sticky bar hides it.
      await control.evaluate((element) => {
        element.scrollIntoView({ block: "nearest" });
      });
      await halfUnderBar(control);
      const shown = await shownFrom(page);
      const release = await holdStill(control);

      await page.keyboard.press(move);
      expect(await isFocused(control)).toBe(true);
      // The key goes to the control, which takes it, so the page does not scroll for it.
      await page.keyboard.press(press);
      expect(await isFocused(control)).toBe(true);
      await release();
      await expect.poll(async () => offsetFromShown(control, shown)).toBeLessThanOrEqual(1);
      await page.context().close();
    }
  );

  // The landing has no sideways page scroll, so neither key scrolls the page.
  it.each<{
    readonly control: string;
    readonly action: string;
    readonly stage: (page: Page) => Promise<Locator>;
  }>([
    {
      control: "the option",
      action: "Enter opens Rows per page",
      stage: async (page) => {
        await openOrderSearch(page);
        const trigger = dashboard(page).getByRole("combobox", { name: "Rows per page" });
        await focusInView(trigger);
        // The trigger shows whole 3px below the bar's room, and the popup opens over it.
        await stageBelowBarRoom(trigger, await shownFrom(page));
        await afterMotion(trigger);
        await page.keyboard.press("Enter");
        return page.getByRole("option", { name: "10", exact: true });
      },
    },
    {
      control: "the queue row",
      action: "j reaches it",
      stage: async (page) => {
        const app = dashboard(page);
        await focusInView(row(app, "Maja Johansen"));
        const target = row(app, "Ida Hagen");
        await coverWithBar(target);
        await page.keyboard.press("j");
        return target;
      },
    },
  ])(
    "shows $control that takes keyboard focus under the sticky bar as $action when ArrowLeft and ArrowRight follow",
    async ({ stage }) => {
      const page = await openLanding(DESKTOP_VIEWPORT, { search: DASHBOARD_FIRST });
      const release = await holdStill(page.getByRole("main"));
      const shown = await shownFrom(page);

      const control = await stage(page);
      await expect.poll(async () => isFocused(control)).toBe(true);
      await page.keyboard.press("ArrowLeft");
      await page.keyboard.press("ArrowRight");
      expect(await isFocused(control)).toBe(true);
      await release();
      await expect.poll(async () => offsetFromShown(control, shown)).toBeLessThanOrEqual(1);
      await page.context().close();
    }
  );

  it("brings the order row j reaches from a row above the window to just below the sticky bar with 25 rows a page", async () => {
    const page = await openLanding(SHORT_VIEWPORT, { search: DASHBOARD_FIRST });
    await showRows(page, "25");
    const start = searchOpener(page, "284130");
    const next = searchOpener(page, "284129");
    await focusInView(start);
    // The start row sits just above the window, and the next row starts at the window's top
    // edge, where the browser's scroll to it stops behind the bar.
    const above = await box(start);
    await scrollWindow(page, above.y + above.height + 10);
    const bar = await box(page.getByRole("banner"));
    const behind = await box(next);
    expect((await box(start)).y + above.height).toBeLessThanOrEqual(0);
    expect(behind.y).toBeGreaterThanOrEqual(0);
    expect(behind.y).toBeLessThan(bar.y + bar.height);
    const shown = await shownFrom(page);

    await page.keyboard.press("j");
    expect(await isFocused(next)).toBe(true);
    await expect.poll(async () => offsetFromShown(next, shown)).toBeLessThanOrEqual(1);
    await page.context().close();
  });

  it("keeps the order row the fourth j reaches below the sticky bar when Order search's rows scroll it there, with 25 rows a page", async () => {
    const page = await openLanding(SHORT_VIEWPORT, { search: DASHBOARD_FIRST });
    await showRows(page, "25");
    const start = searchOpener(page, "284121");
    await focusInView(start);
    // Measured: with the start row this high, the rows pane's top edge sits above the window's,
    // and Chromium scrolls the pane on the fourth `j` until the row lands behind the bar.
    await scrollWindow(page, (await box(start)).y - 188);
    const scrolled = await windowTop(page);

    const rows = ["284122", "284124", "284117"];
    for (const order of rows) {
      await page.keyboard.press("j");
      const reached = searchOpener(page, order);
      expect(await isFocused(reached)).toBe(true);
      await afterMotion(reached);
      // The row shows whole, so the page stays where it is.
      expect(await windowTop(page)).toBe(scrolled);
    }
    await page.keyboard.press("j");
    const fourth = searchOpener(page, "284118");
    expect(await isFocused(fourth)).toBe(true);
    const shown = await shownFrom(page);
    await expect
      .poll(async () => {
        const reached = await box(fourth);
        return reached.y >= shown - 1 && reached.y + reached.height <= SHORT_VIEWPORT.height;
      })
      .toBe(true);
    await page.context().close();
  });

  it("scrolls once to keep the queue row j reaches just below the sticky bar when x opens the bulk action bar over it at once", async () => {
    const page = await openLanding(DESKTOP_VIEWPORT, { search: DASHBOARD_FIRST });
    const { target } = await stageQueueInBarRoom(page);
    // The row shows whole just below the bar, where the bulk action bar will open over it.
    const shown = await shownFrom(page);
    await scrollWindow(page, (await box(target)).y - shown);
    const scrolls = await countScrolls(page);
    const release = await holdStill(target);

    await page.keyboard.press("j");
    expect(await isFocused(target)).toBe(true);
    await page.keyboard.press("x");
    const bar = dashboard(page).getByRole("toolbar", { name: "Bulk actions" });
    // The row holds still until the bulk action bar has opened, so the landing still waits to show
    // the row when the bar asks the page to move as well.
    await afterMotion(bar);
    await release();
    await expect
      .poll(async () => {
        const reached = await box(target);
        return Math.abs(reached.y - shown) <= 1 && reached.y + reached.height <= (await box(bar)).y;
      })
      .toBe(true);
    await afterMotion(target);
    expect(Math.abs((await box(target)).y - shown)).toBeLessThanOrEqual(1);
    expect(await scrolls()).toBe(1);
    await page.context().close();
  });

  it("shows the field of the command palette that / opens under the sticky bar just below the bar, then brings the queue row that takes keyboard focus back on Escape to the window's bottom edge", async () => {
    // In a window this tall, a row at the window's bottom edge leaves the Dashboard's top edge,
    // where the palette opens, above the window's.
    const viewport = { width: DESKTOP_VIEWPORT.width, height: 680 };
    const page = await openLanding(viewport, { search: DASHBOARD_FIRST });
    const invoker = row(dashboard(page), "Ida Hagen");
    const bar = await box(page.getByRole("banner"));
    const shown = await shownFrom(page);
    await focusInView(invoker);
    const resting = await box(invoker);
    await scrollWindow(page, resting.y + resting.height - viewport.height);
    const scrolled = await windowTop(page);
    const staged = await box(invoker);
    expect(Math.abs(staged.y + staged.height - viewport.height)).toBeLessThanOrEqual(1);
    expect((await box(dashboard(page))).y).toBeLessThan(0);

    await page.keyboard.press("/");
    const field = page.getByRole("dialog", { name: "Command palette" }).getByRole("combobox");
    await expect.poll(async () => isFocused(field)).toBe(true);
    await expect.poll(async () => offsetFromShown(field, shown)).toBeLessThanOrEqual(1);
    const reached = await box(field);
    // Where the field opened, before the page moved: behind the bar.
    const moved = scrolled - (await windowTop(page));
    expect(reached.y - moved).toBeGreaterThanOrEqual(bar.y);
    expect(reached.y - moved + reached.height).toBeLessThanOrEqual(bar.y + bar.height);
    // The open palette hides the row from a query. The page moved it as far as the field, out of
    // the window.
    expect(staged.y + moved).toBeGreaterThanOrEqual(viewport.height);

    await page.keyboard.press("Escape");
    await expect.poll(async () => isFocused(invoker)).toBe(true);
    // The least scroll again: the row comes up only as far as the window's bottom edge.
    await expect
      .poll(async () => {
        const returned = await box(invoker);
        return Math.abs(returned.y + returned.height - viewport.height);
      })
      .toBeLessThanOrEqual(1);
    await page.context().close();
  });

  it("scrolls once to the command field when typing and Page Down come during its entry, and once to the queue row that takes keyboard focus back on Escape", async () => {
    // Only motion moves the field after focus reaches it, so this case keeps the reader's motion.
    const page = await openLanding(DESKTOP_VIEWPORT, {
      search: DASHBOARD_FIRST,
      reducedMotion: "no-preference",
    });
    const invoker = row(dashboard(page), "Ida Hagen");
    const shown = await shownFrom(page);
    await focusInView(invoker);
    // From a row at the window's bottom edge, the palette's field opens in view below the bar and
    // its entry animation lifts it behind the bar.
    const resting = await box(invoker);
    await scrollWindow(page, resting.y + resting.height - DESKTOP_VIEWPORT.height);
    const staged = await box(invoker);
    expect(Math.abs(staged.y + staged.height - DESKTOP_VIEWPORT.height)).toBeLessThanOrEqual(1);
    // The entry runs for an hour rather than a tenth of a second, so the typing below lands in it
    // however slow the runner, and the case ends it after the typing.
    const longEntry = await page.addStyleTag({
      content: "[data-slot=command-content] { transition-duration: 3600s !important; }",
    });
    const scrolls = await countScrolls(page);
    const atBottomEdge = async (): Promise<number> => {
      const returned = await box(invoker);
      return Math.abs(returned.y + returned.height - DESKTOP_VIEWPORT.height);
    };

    await page.keyboard.press("/");
    const palette = page.getByRole("dialog", { name: "Command palette" });
    const field = palette.getByRole("combobox");
    await expect.poll(async () => isFocused(field)).toBe(true);
    // The reader types at once, a space among the letters, and the palette's entry still runs.
    await page.keyboard.type("Ida H");
    // Page Down comes once the palette has locked the page's scroll, so it scrolls nothing.
    await expect
      .poll(async () =>
        page.evaluate(() =>
          [document.documentElement, document.body].some(
            (element) => getComputedStyle(element).overflowY === "hidden"
          )
        )
      )
      .toBe(true);
    await page.keyboard.press("PageDown");
    expect(
      await palette.evaluate((element) =>
        element.getAnimations().some(({ playState }) => playState === "running")
      )
    ).toBe(true);
    // The palette's exit takes its usual time.
    await longEntry.evaluate((style) => {
      style.parentNode?.removeChild(style);
    });
    await palette.evaluate((element) => {
      for (const animation of element.getAnimations({ subtree: true })) {
        animation.finish();
      }
    });
    await expect.poll(async () => offsetFromShown(field, shown)).toBeLessThanOrEqual(1);
    await afterMotion(palette);
    expect(await offsetFromShown(field, shown)).toBeLessThanOrEqual(1);
    expect(await scrolls()).toBe(1);

    await page.keyboard.press("Escape");
    await expect.poll(async () => isFocused(invoker)).toBe(true);
    await expect.poll(atBottomEdge).toBeLessThanOrEqual(1);
    // The palette leaves the page once its exit animation ends.
    await palette.waitFor({ state: "detached" });
    await afterMotion(invoker);
    expect(await atBottomEdge()).toBeLessThanOrEqual(1);
    expect(await scrolls()).toBe(2);
    await page.context().close();
  });

  // With 50 chosen, the list opens scrolled to its last option, and the rows it holds back sit above.
  it.each([
    { viewport: DESKTOP_VIEWPORT, reducedMotion: "reduce", size: "10" },
    { viewport: SHORT_VIEWPORT, reducedMotion: "reduce", size: "50" },
    { viewport: PHONE_VIEWPORT, reducedMotion: "reduce", size: "10" },
    { viewport: DESKTOP_VIEWPORT, reducedMotion: "no-preference", size: "10" },
  ] as const)(
    "scrolls once to show the option that takes keyboard focus as Enter opens Rows per page with $size chosen under the sticky bar just below the bar, at $viewport.width×$viewport.height with motion $reducedMotion",
    async ({ viewport, reducedMotion, size }) => {
      const page = await openLanding(DESKTOP_VIEWPORT, { search: DASHBOARD_FIRST, reducedMotion });
      if (size === "10") {
        await openOrderSearch(page);
      } else {
        await showRows(page, size);
      }
      await page.setViewportSize(viewport);
      const app = dashboard(page);
      const trigger = app.getByRole("combobox", { name: "Rows per page" });
      const next = app.getByRole("button", { name: "Next page" });
      await focusInView(next);
      // The trigger shows whole 3px below the bar's room. The popup opens over it with the window's
      // top edge as its limit, so the option opens behind the bar, and the list holds back the rows
      // the limit leaves no room for.
      const shown = await shownFrom(page);
      await stageBelowBarRoom(trigger, shown);
      const scrolled = await windowTop(page);

      await page.keyboard.press("Shift+Tab");
      expect(await isFocused(trigger)).toBe(true);
      await afterMotion(trigger);
      expect(await windowTop(page)).toBe(scrolled);
      const scrolls = await countScrolls(page);

      await page.keyboard.press("Enter");
      const option = page.getByRole("option", { name: size, exact: true });
      await expect.poll(async () => isFocused(option)).toBe(true);
      // As the page moves down, the popup grows up by the rows its list hid below the ones it
      // shows, carrying the option, so one scroll shows the option where it ends.
      await expect.poll(async () => offsetFromShown(option, shown)).toBeLessThanOrEqual(1);
      await afterMotion(page.getByRole("listbox"));
      expect(await offsetFromShown(option, shown)).toBeLessThanOrEqual(1);
      expect(await scrolls()).toBe(1);

      await page.keyboard.press("Escape");
      await expect.poll(async () => isFocused(trigger)).toBe(true);
      await expect
        .poll(async () => {
          const returned = await box(trigger);
          return returned.y >= shown - 1 && returned.y + returned.height <= viewport.height;
        })
        .toBe(true);
      await page.context().close();
    }
  );

  it("leaves the page still as Tab moves keyboard focus to controls the order detail scrolls into view", async () => {
    const page = await openLanding(DESKTOP_VIEWPORT, { search: DASHBOARD_FIRST });
    const app = dashboard(page);
    const copy = app.getByRole("button", { name: "Copy meter point ID" });
    await focusInView(copy);
    // From here Tab reaches two controls below the bottom edge of the detail's scroller. WebKit
    // scrolls the detail to the second a frame after focus reaches it, and until then it sits
    // below the window. The scroller ends 72px above the window's bottom edge, so the field shows
    // whole in the window even where WebKit scrolls only its caret into view, as it does in Linux.
    await scrollWindow(page, (await box(copy)).y - 340);
    const scrolled = await windowTop(page);
    const controls = [
      app.getByRole("button", { name: "Retry Elhub" }),
      app.getByRole("textbox", { name: "Comment" }),
    ];
    const scroller = await box(copy.locator("xpath=ancestor::*[@data-slot='scroll-area-viewport'][1]"));
    const scrollerEnd = scroller.y + scroller.height;
    expect(Math.abs(scrollerEnd - (DESKTOP_VIEWPORT.height - 72))).toBeLessThanOrEqual(1);
    for (const control of controls) {
      expect((await box(control)).y).toBeGreaterThanOrEqual(scrollerEnd);
    }

    for (const control of controls) {
      await page.keyboard.press("Tab");
      expect(await isFocused(control)).toBe(true);
      await afterMotion(control);
      expect(await windowTop(page)).toBe(scrolled);
      const reached = await box(control);
      expect(reached.y + reached.height).toBeLessThanOrEqual(DESKTOP_VIEWPORT.height);
    }
    await page.context().close();
  });

  it("keeps the page still under a press on Order search's field while the sticky bar covers part of it", async () => {
    const page = await openLanding(DESKTOP_VIEWPORT, { search: DASHBOARD_FIRST });
    await openOrderSearch(page);
    const field = dashboard(page).getByRole("textbox", { name: "Search orders" });

    const bounds = await pressUnderBar(field);
    expect(await isFocused(field)).toBe(true);
    await afterMotion(field);
    expect(await box(field)).toEqual(bounds);
    await page.context().close();
  });

  it("keeps the page still under a press on an order number while the sticky bar covers part of it", async () => {
    const page = await openLanding(DESKTOP_VIEWPORT, { search: DASHBOARD_FIRST });
    await openOrderSearch(page);
    const opener = searchOpener(page, "284133");
    // A press focuses the number, except in WebKit in macOS, which focuses no button on a press and
    // focuses the rows' scroller around it instead.
    const pressed =
      engineName === "WebKit" && (await page.evaluate(() => navigator.platform.startsWith("Mac")))
        ? opener.locator("xpath=ancestor::*[@data-slot='scroll-area-viewport'][1]")
        : opener;

    const bounds = await pressUnderBar(opener);
    expect(await isFocused(pressed)).toBe(true);
    await afterMotion(pressed);
    expect(await box(opener)).toEqual(bounds);
    await page.context().close();
  });

  it("leaves a scrolled page where it is as Shift+Tab moves keyboard focus into and along the sticky bar", async () => {
    const page = await openLanding(DESKTOP_VIEWPORT);
    const bar = page.getByRole("banner");
    const firstInContent = page.getByRole("main").getByRole("button", { name: "Get started" });
    // The hero's link stays in view below the bar.
    const linkTop = (await box(firstInContent)).y;
    const barBox = await box(bar);
    await scrollWindow(page, (linkTop - barBox.y - barBox.height) / 2);
    await focusInView(firstInContent);
    const scrolled = await windowTop(page);
    expect(scrolled).toBeGreaterThan(0);

    for (const name of ["Get started", /^Theme/u]) {
      const control = bar.getByRole("button", { name });
      await page.keyboard.press("Shift+Tab");
      expect(await isFocused(control)).toBe(true);
      await afterMotion(control);
      expect(await windowTop(page)).toBe(scrolled);
    }
    await page.context().close();
  });

  it("leaves the page where the reader scrolled it when the window regains focus with a keyboard-focused queue row under the sticky bar", async () => {
    const page = await openLanding(DESKTOP_VIEWPORT, { search: DASHBOARD_FIRST });
    const focused = row(dashboard(page), "Magnus Dahl");
    const bar = await box(page.getByRole("banner"));
    // A key before the focus makes it keyboard focus, which the landing then shows.
    await page.keyboard.press("Shift");
    await focusInView(focused);
    await afterMotion(focused);
    // The reader scrolls on until the bar covers the row.
    await scrollWindow(page, (await box(focused)).y - bar.y);
    const scrolled = await windowTop(page);
    const covered = await box(focused);
    expect(covered.y + covered.height).toBeLessThanOrEqual(bar.y + bar.height);

    // A window that loses focus takes it from the row, and gives it back on its return. No key
    // moved it.
    await page.evaluate(() => window.dispatchEvent(new Event("blur")));
    await focused.blur();
    // The case checks this return of focus with the row under the bar, so no wait for it to show.
    await focused.focus();
    expect(await isFocused(focused)).toBe(true);
    await afterMotion(focused);
    expect(await windowTop(page)).toBe(scrolled);
    await page.context().close();
  });

  it("shows the top edge of a tab panel taller than the window just below the sticky bar when Tab's scroll to it stops behind the bar", async () => {
    const viewport = { width: DESKTOP_VIEWPORT.width, height: 600 };
    const page = await openLanding(viewport);
    const tab = page.getByRole("tab", { name: "Overview" });
    const panel = page.getByRole("tabpanel", { name: "Overview" });
    const resting = await box(panel);
    expect(resting.height).toBeGreaterThan(viewport.height);
    // From above the panel, the browser scrolls to the nearer edge, the top one, which the bar
    // then covers.
    await scrollWindow(page, resting.y - viewport.height / 2);
    const shown = await shownFrom(page);
    await focusInView(tab);

    await page.keyboard.press("Tab");
    expect(await isFocused(panel)).toBe(true);
    await expect.poll(async () => offsetFromShown(panel, shown)).toBeLessThanOrEqual(1);
    await page.context().close();
  });

  it("leaves a tab panel taller than the window where Tab's scroll to its bottom edge stops when the reader is partway down it", async () => {
    const viewport = { width: DESKTOP_VIEWPORT.width, height: 600 };
    const page = await openLanding(viewport);
    const tab = page.getByRole("tab", { name: "Overview" });
    const panel = page.getByRole("tabpanel", { name: "Overview" });
    const resting = await box(panel);
    // The window shows the lower half of the panel, so the bottom edge is the nearer one. The tab
    // sits above the window and takes focus without a scroll.
    await scrollWindow(page, resting.y + resting.height / 2 - viewport.height / 2 + 100);
    await tab.evaluate((element) => {
      if (element instanceof HTMLElement) element.focus({ preventScroll: true });
    });

    await page.keyboard.press("Tab");
    expect(await isFocused(panel)).toBe(true);
    await afterMotion(panel);
    const stopped = await box(panel);
    expect(stopped.y).toBeLessThan(0);
    expect(Math.abs(stopped.y + stopped.height - viewport.height)).toBeLessThanOrEqual(1);
    await page.context().close();
  });

  it("leaves the page still as Enter opens the order detail Sheet, taller than the window, with its top edge in view below the sticky bar", async () => {
    const page = await openLanding(DESKTOP_VIEWPORT, { search: DASHBOARD_FIRST });
    await openOrderSearch(page);
    const app = dashboard(page);
    const opener = searchOpener(page, "284133");
    await focusInView(opener);
    // The Sheet opens at the Dashboard's top edge, which sits in view well below the bar.
    await scrollWindow(page, (await box(app)).y - 200);
    const scrolled = await windowTop(page);

    await page.keyboard.press("Enter");
    const detail = page.getByRole("dialog");
    await expect.poll(async () => isFocused(detail)).toBe(true);
    const opened = await box(detail);
    expect(opened.height).toBeGreaterThan(DESKTOP_VIEWPORT.height);
    await afterMotion(detail);
    expect(await windowTop(page)).toBe(scrolled);
    await page.context().close();
  });

  it("leaves the page where a script scrolls it once keyboard focus shows below the sticky bar", async () => {
    const page = await openLanding(DESKTOP_VIEWPORT, { search: DASHBOARD_FIRST });
    await openOrderSearch(page);
    const opener = await coverOpener(page);
    const shown = await shownFrom(page);
    await page.keyboard.press("Shift+Tab");
    await expect.poll(async () => offsetFromShown(opener, shown)).toBeLessThanOrEqual(1);
    await afterMotion(opener);

    // A script scrolls the number back under the bar, with no key, wheel or press.
    const bar = await box(page.getByRole("banner"));
    await scrollWindow(page, (await box(opener)).y - bar.y);
    const scrolled = await windowTop(page);
    await settleFrames(page, REVEAL_FRAMES);
    expect(await windowTop(page)).toBe(scrolled);
    await page.context().close();
  });

  it("leaves the page still when the control keyboard focus reaches leaves the page before it comes to rest", async () => {
    const page = await openLanding(DESKTOP_VIEWPORT, { search: DASHBOARD_FIRST });
    await openOrderSearch(page);
    // A key comes first, so the focus that follows is keyboard focus. The number leaves the page in
    // the same task, as a new render can take it, and focus falls to the document.
    await page.keyboard.press("Shift");
    const { scrolled, focused } = await searchOpener(page, "284131").evaluate((element) => {
      if (element instanceof HTMLElement) element.focus();
      const held = { scrolled: window.scrollY, focused: document.activeElement === element };
      element.remove();
      return held;
    });
    expect(focused).toBe(true);
    // The number has left the page, so no motion of its own is left to wait for.
    await settleFrames(page, REVEAL_FRAMES);
    expect(await windowTop(page)).toBe(scrolled);
    await page.context().close();
  });

  it("shows only the control keyboard focus reached last when it moves on before the first comes to rest", async () => {
    const page = await openLanding(DESKTOP_VIEWPORT, { search: DASHBOARD_FIRST });
    await openOrderSearch(page);
    const covered = await coverOpener(page);
    const whole = searchOpener(page, "284126");
    const scrolled = await windowTop(page);
    // A key comes first, so both moves of focus are keyboard focus. Focus moves twice before the
    // next frame, so only the second control can move the page.
    await page.keyboard.press("Shift");
    await covered.evaluate(
      (element, next) => {
        if (element instanceof HTMLElement) element.focus();
        if (next instanceof HTMLElement) next.focus();
      },
      await whole.elementHandle()
    );
    expect(await isFocused(whole)).toBe(true);
    // Each number's row fades its other controls in or out as it gains or loses focus, and the
    // check waits for those fades too.
    await afterMotion(tableRow(covered), tableRow(whole));
    expect(await windowTop(page)).toBe(scrolled);
    await page.context().close();
  });

  it.each(["pointerdown", "wheel", "blur"] as const)(
    "leaves the page still when a %s follows keyboard focus that left an order number under the sticky bar and came back before it came to rest",
    async (input) => {
      const page = await openLanding(DESKTOP_VIEWPORT, { search: DASHBOARD_FIRST });
      await openOrderSearch(page);
      // Order search's page buttons fade in as its rows load, so the case starts once they have.
      // The pointer rests on the sticky bar, which holds still as the page scrolls, so no control
      // fades in under it.
      await afterMotion(dashboard(page));
      await page.mouse.move(1, 1);
      const covered = await coverOpener(page);
      const other = searchOpener(page, "284126");
      const away = await other.elementHandle();
      const scrolled = await windowTop(page);
      // A key comes first, so each move of focus is keyboard focus. Focus moves away and back, and
      // the press, the wheel or the window's loss of focus follows, all before the next frame.
      await page.keyboard.press("Shift");
      await covered.evaluate(
        (element, { next, event }) => {
          if (element instanceof HTMLElement) element.focus();
          if (next instanceof HTMLElement) next.focus();
          if (element instanceof HTMLElement) element.focus();
          if (event === "pointerdown") {
            document.dispatchEvent(new PointerEvent("pointerdown"));
          } else if (event === "wheel") {
            document.dispatchEvent(new WheelEvent("wheel"));
          } else {
            window.dispatchEvent(new Event("blur"));
          }
        },
        { next: away, event: input }
      );
      // Each number's row fades its other controls in or out as it gains or loses focus, and the
      // check waits for those fades too.
      await afterMotion(tableRow(covered), tableRow(other));
      expect(await windowTop(page)).toBe(scrolled);
      await page.context().close();
    }
  );
});
