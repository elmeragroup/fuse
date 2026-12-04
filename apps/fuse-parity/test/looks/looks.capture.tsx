import { afterAll, beforeEach, expect, it, vi } from "vitest";
import { commands, server } from "vitest/browser";

import type { ThemeInput } from "@elmeragroup/fuse/theme";
import { LEGAL_THEMES, themeAxisAttributes, themeSlug } from "@elmeragroup/fuse/theme-catalog";

import "../../../../packages/fuse/test/page-frame-setup";
import { snapshotDocumentTheme } from "../../../../packages/fuse/test/themed-browser-render";
import { documentAttributesOf, stampAttributes } from "../../src/document-theme";
import type { Density } from "../../src/document-theme";
import standaloneCss from "../../src/standalone.css?inline";
import tailwindCss from "../../src/tailwind.css?inline";
import "../browser-commands";
import { mountDefs } from "../fixtures/effect/artwork";
import { renderDefsOracle } from "../fixtures/react/artwork";
import { settled } from "./looks-case";
import type { ColumnsCase, LooksModule, PageCase, SheetName } from "./looks-case";

// Row C records, it does not gate, except that each sheet must style what it draws. For each case it
// screenshots React Fuse and Fuse for Effect UI in the same theme, density and stylesheet, and writes
// them side by side with their pixel difference to `.artifacts/looks/`, and a table of every case to
// `.artifacts/looks-<browser>.md`. Each component's cases live in `cases/<component>.ts`, gathered
// here in their modules' order, and each holds its sides to the recipe before it shoots them, since
// zero differing pixels proves the renderers match, not that either is styled.

const SLUGS = ["neutral-fkas-private", "branded-guen-private"] as const;
const DENSITIES: ReadonlyArray<Density> = ["dense", "comfortable"];
const SHEETS = { tailwind: tailwindCss, standalone: standaloneCss } as const;

const SHEET_NAMES = ["tailwind", "standalone"] as const;

const CASES = SHEET_NAMES.flatMap((sheet) =>
  SLUGS.flatMap((slug) => DENSITIES.map((density) => ({ sheet, slug, density }) as const))
);

/** Every module's cases, in their modules' order, ties broken by path. */
const LOOKS = Object.entries(
  import.meta.glob<{ readonly looks?: LooksModule }>("./cases/*.ts", { eager: true })
)
  .map(([path, exports]) => {
    if (exports.looks === undefined) throw new Error(`${path} exports no \`looks\``);
    return { path, module: exports.looks };
  })
  .sort((a, b) => a.module.order - b.module.order || a.path.localeCompare(b.path))
  .flatMap(({ module }) => module.cases);

const named = new Set<string>();
for (const { name } of LOOKS) {
  if (named.has(name)) throw new Error(`Two looks cases share the name ${name}`);
  named.add(name);
}

const rows: Array<string> = [];
let restoreTheme: () => void = () => undefined;
const style = document.createElement("style");
document.head.append(style);

// The reset waits for the test's end, after every `afterEach`, so a case that throws before its own
// disposers still has its React roots and Effect fibers unmounted by the imported teardown hooks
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
  style.textContent = SHEETS[sheet];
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

async function compare(name: string, reactShot: string, effectShot: string): Promise<void> {
  const result = await commands.diffShots(reactShot, effectShot, `looks/${name}.png`);
  const pixels = result.differentPixels === null ? "sizes differ" : String(result.differentPixels);
  const exact = result.exactPixels === null ? "sizes differ" : String(result.exactPixels);
  rows.push(
    `| ${name} | ${result.reactSize} | ${result.effectSize} | ${pixels} | ${exact} | ${result.image} |`
  );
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
  entry.check(sheet);
  const reactShot = await commands.shoot(`#react-side ${entry.subject}`, `looks/shots/${name}-react.png`);
  const effectShot = await commands.shoot(`#effect-side ${entry.subject}`, `looks/shots/${name}-effect.png`);
  await compare(name, reactShot, effectShot);
  await dispose();
  react.remove();
  effect.remove();
}

/**
 * Draws one case on the page, React Fuse's side and then Effect UI's, and compares each pair of shots
 * at the same place in the two lists.
 */
async function onPage(name: string, theme: ThemeInput, entry: PageCase): Promise<void> {
  const undo = entry.setup();
  const oracle = entry.oracle(theme);
  const reactShots = await entry.shoot(name, "react");
  oracle.unmount();
  const adapter = entry.effect();
  const effectShots = await entry.shoot(name, "effect");
  await adapter.stop();
  undo();
  for (const [index, [suffix, reactShot]] of reactShots.entries()) {
    const effectShot = effectShots[index];
    if (effectShot === undefined || effectShot[0] !== suffix)
      throw new Error(`${name}: the two sides' shots differ at ${String(index)}`);
    await compare(`${name}${suffix}`, reactShot, effectShot[1]);
  }
}

it.each(CASES)("$sheet $slug $density", async ({ sheet, slug, density }) => {
  const prefix = `${server.browser}/${sheet}/${slug}-${density}`;
  const theme = themeOf(slug);
  prepare(sheet, slug, density);
  for (const entry of LOOKS)
    if (entry._tag === "columns") await sideBySide(`${prefix}/${entry.name}`, slug, sheet, entry);
    else await onPage(`${prefix}/${entry.name}`, theme, entry);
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
    const alone = await shots(`defs-${renderer}-alone`, draw(false));
    const after = await shots(`defs-${renderer}-after-hidden`, draw(true));
    const result = await commands.diffShots(alone, after, `looks/${server.browser}/defs-${renderer}.png`);
    rows.push(
      `| ${server.browser}/defs-${renderer} (alone against after a hidden copy) | ${result.reactSize} | ${result.effectSize} | ${String(result.differentPixels)} | ${String(result.exactPixels)} | ${result.image} |`
    );
    expect(result.exactPixels, `${renderer} paints its defs after a hidden copy`).toBe(0);
  }
});
