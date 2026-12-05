import assert from "node:assert/strict";

import type { CheckPage, PackedPageCheck, PageCheckContext } from "../packed-check.ts";

/** The computed value of a theme variable on `<html>`, as a color the browser resolved. */
async function themeColor(page: CheckPage, variable: string): Promise<string> {
  return page.evaluate((name) => {
    const probe = document.createElement("div");
    probe.style.backgroundColor = `var(${name})`;
    document.body.append(probe);
    const color = getComputedStyle(probe).backgroundColor;
    probe.remove();
    return color;
  }, variable);
}

/**
 * The page's width within the viewport, its own stylesheet, the document theme the first-paint script and the theme entry stamp,
 * and a recipe's computed style under that theme: the switch track's height and the submit fill.
 *
 * @param context - Any family's element, and the page as the previous check left it.
 */
async function checkTheme({ page, familyRoot, label, sheet }: PageCheckContext): Promise<void> {
  // The page has no family of its own: it reads the forms family's switch and submit button.
  const forms = familyRoot("forms");
  const alerts = forms.getByRole("switch", { name: "Email me updates" });
  await alerts.waitFor();

  // A page that scrolls sideways gets WebKit's horizontal overlay scrollbar along the viewport's
  // bottom edge after each scroll, and a check's press that lands there clicks nothing. The page's
  // gutter in `main.ts` keeps every part inside the viewport.
  const width = await page.evaluate(() => ({
    scroll: document.documentElement.scrollWidth,
    client: document.documentElement.clientWidth,
  }));
  assert.ok(
    width.scroll <= width.client,
    `${label}: the page scrolls sideways, ${String(width.scroll)}px wide in ${String(width.client)}px`
  );

  // Each page runs its own sheet: the marker its consumer file sets, and whether Tailwind's
  // preflight zeroed a heading's margin, which only the Tailwind-built sheet does and Fuse's
  // preflight-free `styles.css` never does.
  const loaded = await page.evaluate(() => {
    const probe = document.createElement("h2");
    document.body.append(probe);
    const margin = getComputedStyle(probe).marginTop;
    probe.remove();
    return {
      marker: getComputedStyle(document.documentElement).getPropertyValue("--packed-sheet").trim(),
      preflight: margin === "0px",
    };
  });
  assert.deepEqual(
    loaded,
    { marker: sheet, preflight: sheet === "tailwind" },
    `${label}: the page's own sheet`
  );

  // The theme entry stamps the document: the first-paint script's forced dark scheme, and the
  // attributes Fuse's theming guide names for the neutral FKAS private theme at dense density,
  // written out here. The HTML names none, and
  // themes.css gives a bare `:root` a primary of its own, so the fill checks below cannot see this.
  assert.deepEqual(
    await page.evaluate(() =>
      Object.fromEntries(
        [...document.documentElement.attributes]
          .filter(({ name }) => name.startsWith("data-"))
          .map(({ name, value }) => [name, value])
      )
    ),
    {
      "data-theme": "dark",
      "data-theme-identity": "neutral",
      "data-theme-brand": "fkas",
      "data-theme-segment": "private",
      "data-density": "dense",
    },
    `${label}: document theme`
  );

  // A recipe's computed style: the switch track's 18.4px height and the submit button's fill. An
  // uncompiled class leaves the track at its content height and the button unfilled.
  // Layout rounds the 18.4px to the engine's subpixel grid, such as 18.3906px in Chromium.
  const height = Number.parseFloat(await alerts.evaluate((track) => getComputedStyle(track).height));
  assert.ok(Math.abs(height - 18.4) < 0.05, `${label}: track height ${String(height)}px`);
  const save = forms.getByRole("button", { name: "Save" });
  const primary = await themeColor(page, "--primary");
  // A missing token resolves to transparent on both sides, which would compare equal.
  assert.notEqual(primary, "rgba(0, 0, 0, 0)", `${label}: the theme sets --primary`);
  assert.equal(
    await save.evaluate((button) => getComputedStyle(button).backgroundColor),
    primary,
    `${label}: button fill`
  );
}

/** The family's check. The runner runs the checks by `order`, lowest first. */
export const check: PackedPageCheck = { order: 10, scope: "page", run: checkTheme };
