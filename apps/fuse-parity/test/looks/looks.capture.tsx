import { afterAll, beforeEach, describe, expect, it, vi } from "vitest";
import { commands, server } from "vitest/browser";

import type { ThemeInput } from "@elmeragroup/fuse/theme";
import { LEGAL_THEMES, themeAxisAttributes, themeSlug } from "@elmeragroup/fuse/theme-catalog";

import "../../../../packages/fuse/test/page-frame-setup";
import "../../../../packages/fuse/test/pointer-setup";
import { snapshotDocumentTheme } from "../../../../packages/fuse/test/themed-browser-render";
import { documentAttributesOf, stampAttributes } from "../../src/document-theme";
import type { Density } from "../../src/document-theme";
import standaloneEffectCss from "../../src/standalone-effect.css?inline";
import standaloneReactCss from "../../src/standalone-react.css?inline";
import tailwindCss from "../../src/tailwind.css?inline";
import "../browser-commands";
import { mountDefs } from "../fixtures/effect/artwork";
import { renderDefsOracle } from "../fixtures/react/artwork";
import { settled } from "./looks-case";
import type { ColumnsCase, LooksModule, PageCase, SheetName, Side } from "./looks-case";
import { classesIn, expectSameRules, sheetRules } from "./sheet-rules";

// Row C records, it does not gate, except that each sheet must style what it draws. For each case it
// screenshots React Fuse and Fuse for Effect UI in the same theme, density and stylesheet, and writes
// them side by side with their pixel difference to `.artifacts/looks/`, and a table of every case to
// `.artifacts/looks-<browser>.md`. Each component's cases live in `cases/<component>.ts`, gathered
// here in their modules' order, and each holds its sides to the recipe before it shoots them, since
// zero differing pixels proves the renderers match, not that either is styled. Each module runs as a
// test of its own in each sheet, theme and density, so a cell's time does not grow with the number of
// components.
//
// The Tailwind-source path compiles both renderers' classes into one sheet, as a consumer's build
// does. The standalone path shoots each side under its own renderer's prebuilt `styles.css` and
// `themes.css` alone, so one renderer's sheet cannot style the other's side and hide a utility its
// own sheet lacks. A two-column case draws, settles, lays out and runs its `check` with both sheets
// on the page, then shoots each side after swapping in that side's sheet alone, with the other column
// hidden; a case drawn on the page loads each side's sheet before it draws that side. Each standalone
// case first holds the two sheets to the same rules for every class both sides carry, so a class a
// fixture or recipe writes cannot render under one renderer's sheet and not the other's.

const SLUGS = ["neutral-fkas-private", "branded-guen-private"] as const;
const DENSITIES: ReadonlyArray<Density> = ["dense", "comfortable"];
/** Each side's sheet in each path. */
const SHEETS = {
  tailwind: { react: tailwindCss, effect: tailwindCss },
  standalone: { react: standaloneReactCss, effect: standaloneEffectCss },
} as const satisfies Readonly<Record<SheetName, Readonly<Record<Side, string>>>>;

/** The standalone sheets' rules, for the check that the two agree. */
const STANDALONE_RULES = {
  react: sheetRules(standaloneReactCss),
  effect: sheetRules(standaloneEffectCss),
} as const;

/**
 * Fails unless the two sides' sheets give the classes both sides carry the same rules in the same
 * order. In the Tailwind path both sides share one sheet, so only the standalone path checks.
 *
 * @param sheet - The path.
 * @param name - The case.
 * @param classes - The classes each side carries.
 */
function expectSheetsAgree(
  sheet: SheetName,
  name: string,
  classes: { readonly react: ReadonlySet<string>; readonly effect: ReadonlySet<string> }
): void {
  if (sheet === "standalone") expectSameRules(name, STANDALONE_RULES, classes);
}

/** Both sides' sheets, for a case that draws both at once: one sheet when the two are the same. */
function bothSheets(sheet: SheetName): string {
  const { react, effect } = SHEETS[sheet];
  return react === effect ? react : `${react}\n${effect}`;
}

/**
 * Puts `css` on the page, and waits for whatever the change starts to finish when it is a change.
 *
 * @param css - The sheet.
 */
async function loadSheet(css: string): Promise<void> {
  if (style.textContent === css) return;
  style.textContent = css;
  await settled();
}

const SHEET_NAMES = ["tailwind", "standalone"] as const;

const CASES = SHEET_NAMES.flatMap((sheet) =>
  SLUGS.flatMap((slug) => DENSITIES.map((density) => ({ sheet, slug, density }) as const))
);

/** Every module, named after its file, in the modules' order, ties broken by path. */
const MODULES = Object.entries(
  import.meta.glob<{ readonly looks?: LooksModule }>("./cases/*.ts", { eager: true })
)
  .map(([path, exports]) => {
    if (exports.looks === undefined) throw new Error(`${path} exports no \`looks\``);
    return { path, module: exports.looks };
  })
  .sort((a, b) => a.module.order - b.module.order || a.path.localeCompare(b.path))
  .map(({ path, module }) => ({ name: path.replace(/^\.\/cases\/|\.ts$/gu, ""), cases: module.cases }));

const named = new Set<string>();
for (const { name } of MODULES.flatMap(({ cases }) => cases)) {
  if (named.has(name)) throw new Error(`Two looks cases share the name ${name}`);
  named.add(name);
}

const rows: Array<string> = [];
let restoreTheme: () => void = () => undefined;
const style = document.createElement("style");
document.head.append(style);

// The reset waits for the test's end, after every `afterEach`, so a case that throws before its own
// disposers still has its React roots and Effect fibers unmounted by the setup file's teardown hooks
// before the DOM they drew into goes.
beforeEach(({ onTestFinished }) => {
  onTestFinished(() => {
    restoreTheme();
    document.documentElement.removeAttribute("data-density");
    document.body.replaceChildren();
  });
});

afterAll(async () => {
  await commands.writeArtifact(
    `looks-${server.browser}.md`,
    [
      `# Row C in ${server.browser}`,
      "",
      "| Case | React size | Effect size | Differing pixels (0.1 threshold) | Differing pixels (exact) | Image |",
      "| --- | --- | --- | --- | --- | --- |",
      ...rows,
      "",
    ].join("\n")
  );
});

function themeOf(slug: string) {
  const theme = LEGAL_THEMES.find((candidate) => themeSlug(candidate) === slug);
  if (theme === undefined) throw new Error(`${slug} is not a legal theme`);
  return theme;
}

function prepare(sheet: SheetName, slug: string, density: Density): void {
  style.textContent = bothSheets(sheet);
  restoreTheme = snapshotDocumentTheme();
  const attributes = documentAttributesOf(slug, density);
  if (attributes === undefined) throw new Error(`${slug} is not a legal theme`);
  stampAttributes(document.documentElement, attributes);
}

/** A fixed-width column, themed as a ThemeScope is, for one side of a case. */
function column(id: string, slug: string): HTMLElement {
  const element = document.createElement("div");
  element.id = id;
  element.style.cssText =
    "width: 360px; padding: 12px; background: var(--background); color: var(--foreground)";
  for (const [name, value] of Object.entries(themeAxisAttributes(themeOf(slug))))
    element.setAttribute(name, value);
  document.body.append(element);
  return element;
}

/**
 * Rounds each column's height up to a whole pixel, top to bottom. The columns stack, so a column of
 * fractional height, such as a heading's 24.75px, would start the next one off the pixel grid, where
 * its text rasterizes differently from the same text on a whole pixel.
 *
 * @param columns - The columns, top to bottom.
 */
function onPixelGrid(columns: ReadonlyArray<HTMLElement>): void {
  for (const column of columns) {
    const { height } = column.getBoundingClientRect();
    const style = getComputedStyle(column);
    const outside =
      style.boxSizing === "border-box"
        ? 0
        : [style.paddingTop, style.paddingBottom, style.borderTopWidth, style.borderBottomWidth].reduce(
            (sum, length) => sum + Number.parseFloat(length),
            0
          );
    column.style.height = `${String(Math.ceil(height) - outside)}px`;
    const box = column.getBoundingClientRect();
    expect(Number.isInteger(box.top) && Number.isInteger(box.bottom), `${column.id} on the pixel grid`).toBe(
      true
    );
  }
}

async function compare(name: string, reactShot: string, effectShot: string): Promise<void> {
  const result = await commands.diffShots(reactShot, effectShot, `looks/${name}.png`);
  const pixels = result.differentPixels === null ? "sizes differ" : String(result.differentPixels);
  const exact = result.exactPixels === null ? "sizes differ" : String(result.exactPixels);
  rows.push(
    `| ${name} | ${result.reactSize} | ${result.effectSize} | ${pixels} | ${exact} | ${result.image} |`
  );
}

/**
 * Shoots one column under its side's sheet. When the two sides' sheets differ, the other column is
 * hidden for the shot: under this side's sheet, the other side loses the utilities only its own
 * sheet has, and its parts can then paint over this column, as the ActionBar below does over the
 * column above it.
 *
 * @param sheet - The path.
 * @param side - The column to shoot.
 * @param columns - Both columns.
 * @param subject - A selector inside the column to shoot, the whole column when empty.
 * @param name - The case.
 * @returns The shot's path.
 */
async function shootColumn(
  sheet: SheetName,
  side: Side,
  columns: Readonly<Record<Side, HTMLElement>>,
  subject: string,
  name: string
): Promise<string> {
  const other = columns[side === "react" ? "effect" : "react"];
  const hidden = SHEETS[sheet].react !== SHEETS[sheet].effect;
  if (hidden) other.style.visibility = "hidden";
  await loadSheet(SHEETS[sheet][side]);
  const shot = await commands.shoot(`#${side}-side ${subject}`, `looks/shots/${name}-${side}.png`);
  if (hidden) other.style.visibility = "";
  return shot;
}

/**
 * Draws one case in two columns, compares their shots, then disposes both mounts before it removes
 * the columns, so no React root or Effect fiber outlives the elements it drew into.
 */
async function sideBySide(name: string, slug: string, sheet: SheetName, entry: ColumnsCase): Promise<void> {
  const react = column("react-side", slug);
  const effect = column("effect-side", slug);
  const dispose = entry.draw(react, effect, themeOf(slug));
  await vi.waitFor(() => {
    expect(effect.querySelector(entry.ready)).not.toBeNull();
    expect(react.querySelector(entry.ready)).not.toBeNull();
  });
  await settled();
  onPixelGrid([react, effect]);
  entry.check(sheet);
  expectSheetsAgree(sheet, name, { react: classesIn(react), effect: classesIn(effect) });
  const reactShot = await shootColumn(sheet, "react", { react, effect }, entry.subject, name);
  const effectShot = await shootColumn(sheet, "effect", { react, effect }, entry.subject, name);
  await loadSheet(bothSheets(sheet));
  await compare(name, reactShot, effectShot);
  await dispose();
  react.remove();
  effect.remove();
}

/**
 * Draws one case on the page, React Fuse's side and then Effect UI's, and compares each pair of shots
 * at the same place in the two lists.
 */
async function onPage(name: string, theme: ThemeInput, sheet: SheetName, entry: PageCase): Promise<void> {
  const undo = entry.setup();
  style.textContent = SHEETS[sheet].react;
  const oracle = entry.oracle(theme);
  const reactShots = await entry.shoot(name, "react");
  const reactClasses = classesIn(document.body);
  oracle.unmount();
  style.textContent = SHEETS[sheet].effect;
  const adapter = entry.effect();
  const effectShots = await entry.shoot(name, "effect");
  expectSheetsAgree(sheet, name, { react: reactClasses, effect: classesIn(document.body) });
  await adapter.stop();
  style.textContent = bothSheets(sheet);
  undo();
  for (const [index, [suffix, reactShot]] of reactShots.entries()) {
    const effectShot = effectShots[index];
    if (effectShot === undefined || effectShot[0] !== suffix)
      throw new Error(`${name}: the two sides' shots differ at ${String(index)}`);
    await compare(`${name}${suffix}`, reactShot, effectShot[1]);
  }
}

describe.each(CASES)("$sheet $slug $density", ({ sheet, slug, density }) => {
  it.each(MODULES)("$name", async ({ cases }) => {
    const prefix = `${server.browser}/${sheet}/${slug}-${density}`;
    const theme = themeOf(slug);
    prepare(sheet, slug, density);
    for (const entry of cases)
      if (entry._tag === "columns") await sideBySide(`${prefix}/${entry.name}`, slug, sheet, entry);
      else await onPage(`${prefix}/${entry.name}`, theme, sheet, entry);
  });
});

// The drawings that define ids paint the same after a copy of each inside `display: none` as they
// do alone, in each renderer: every instance has ids of its own, so no `url(#…)` reaches the hidden
// copy's defs, which Chromium does not paint.
it("paints a drawing that defines ids after a hidden copy of it, in each renderer", async () => {
  const slug = "neutral-fkas-private";
  prepare("standalone", slug, "comfortable");
  const shots = async (name: string, draw: (parent: HTMLElement) => () => Promise<void>) => {
    const side = column("side", slug);
    const dispose = draw(side);
    await vi.waitFor(() => {
      expect(side.querySelectorAll('[data-testid="defs"] svg')).toHaveLength(3);
    });
    await settled();
    const shot = await commands.shoot(
      '#side [data-testid="defs"]',
      `looks/shots/${server.browser}/${name}.png`
    );
    await dispose();
    side.remove();
    return shot;
  };
  for (const [renderer, draw] of [
    [
      "react",
      (hiddenFirst: boolean) => (parent: HTMLElement) => {
        const oracle = renderDefsOracle(hiddenFirst);
        parent.append(oracle.host);
        return () => {
          oracle.unmount();
          return Promise.resolve();
        };
      },
    ],
    [
      "effect",
      (hiddenFirst: boolean) => (parent: HTMLElement) => {
        const fixture = mountDefs(hiddenFirst, parent);
        return async () => fixture.stop();
      },
    ],
  ] as const) {
    style.textContent = SHEETS.standalone[renderer];
    const alone = await shots(`defs-${renderer}-alone`, draw(false));
    const after = await shots(`defs-${renderer}-after-hidden`, draw(true));
    const result = await commands.diffShots(alone, after, `looks/${server.browser}/defs-${renderer}.png`);
    rows.push(
      `| ${server.browser}/defs-${renderer} (alone against after a hidden copy) | ${result.reactSize} | ${result.effectSize} | ${String(result.differentPixels)} | ${String(result.exactPixels)} | ${result.image} |`
    );
    expect(result.exactPixels, `${renderer} paints its defs after a hidden copy`).toBe(0);
  }
});
