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
  await control.focus();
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
  await searchOpener(page, stage.from).focus();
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
      await pick(control);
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
  await row(app, "Maja Johansen").focus();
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
    await row(app, GROUP_THIRD).focus();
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
      await second.focus();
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

    await before.focus();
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
