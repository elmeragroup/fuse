import { afterAll, beforeEach, expect, it, vi } from "vitest";
import { commands, page, server, userEvent } from "vitest/browser";

import { LEGAL_THEMES, themeAxisAttributes, themeSlug } from "@elmeragroup/fuse/theme-catalog";

import "../../../../packages/fuse/test/page-frame-setup";
import { snapshotDocumentTheme } from "../../../../packages/fuse/test/themed-browser-render";
import { documentAttributesOf, stampAttributes } from "../../src/document-theme";
import type { Density } from "../../src/document-theme";
import standaloneCss from "../../src/standalone.css?inline";
import tailwindCss from "../../src/tailwind.css?inline";
import "../browser-commands";
import {
  mountAccordion,
  mountArtwork,
  mountDefs,
  mountDialog,
  mountSwitch,
  mountTextField,
  SWITCH_DEFAULTS,
} from "../fixtures/effect-fixtures";
import {
  renderAccordionOracle,
  renderArtworkOracle,
  renderDefsOracle,
  renderDialogOracle,
  renderSwitchOracle,
  renderTextFieldOracle,
} from "../fixtures/react-fixtures";

// Row C records, it does not gate, except that each sheet must style what it draws. For each case it
// screenshots React Fuse and Fuse for Effect UI in the same theme, density and stylesheet, and writes
// them side by side with their pixel difference to `.artifacts/looks/`, and a table of every case to
// `.artifacts/looks-<browser>.md`. Zero differing pixels proves the renderers match, not that either
// is styled, so each switch case first holds both tracks to the recipe's 18.4px height: a sheet that
// misses the recipes' classes leaves both at their content height.

const SLUGS = ["neutral-fkas-private", "branded-guen-private"] as const;
const DENSITIES: ReadonlyArray<Density> = ["dense", "comfortable"];
const SHEETS = { tailwind: tailwindCss, standalone: standaloneCss } as const;

const SWITCH = SWITCH_DEFAULTS;

const SHEET_NAMES = ["tailwind", "standalone"] as const;

const CASES = SHEET_NAMES.flatMap((sheet) =>
  SLUGS.flatMap((slug) => DENSITIES.map((density) => ({ sheet, slug, density }) as const))
);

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

function prepare(sheet: keyof typeof SHEETS, slug: string, density: Density): void {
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

async function settled(): Promise<void> {
  // A resting pointer would draw a hover face, such as the accordion trigger's underline.
  await commands.parkPointer();
  await vi.waitFor(() => {
    expect(document.querySelector("[data-starting-style], [data-ending-style]")).toBeNull();
  });
  await Promise.all(document.getAnimations().map((animation) => animation.finished));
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
async function sideBySide(
  name: string,
  slug: string,
  draw: (react: HTMLElement, effect: HTMLElement) => () => Promise<void>,
  ready: string,
  subject = "",
  check: () => void = () => undefined
): Promise<void> {
  const react = column("react-side", slug);
  const effect = column("effect-side", slug);
  const dispose = draw(react, effect);
  await vi.waitFor(() => {
    expect(effect.querySelector(ready)).not.toBeNull();
    expect(react.querySelector(ready)).not.toBeNull();
  });
  await settled();
  check();
  const reactShot = await commands.shoot(`#react-side ${subject}`, `looks/shots/${name}-react.png`);
  const effectShot = await commands.shoot(`#effect-side ${subject}`, `looks/shots/${name}-effect.png`);
  await compare(name, reactShot, effectShot);
  await dispose();
  react.remove();
  effect.remove();
}

it.each(CASES)("$sheet $slug $density", async ({ sheet, slug, density }) => {
  const prefix = `${server.browser}/${sheet}/${slug}-${density}`;
  const theme = themeOf(slug);
  prepare(sheet, slug, density);

  for (const checked of [false, true]) {
    await sideBySide(
      `${prefix}/switch-${checked ? "on" : "off"}`,
      slug,
      (react, effect) => {
        const oracle = renderSwitchOracle({ ...SWITCH, checked }, theme);
        react.append(oracle.host);
        const adapter = mountSwitch({ ...SWITCH, checked }, effect);
        return async () => {
          oracle.unmount();
          await adapter.stop();
        };
      },
      '[data-slot="switch"]',
      "",
      () => {
        for (const track of document.querySelectorAll('[data-slot="switch"]')) {
          const height = Number.parseFloat(getComputedStyle(track).height);
          expect(Math.abs(height - 18.4), `${sheet}: the switch recipe's height`).toBeLessThan(0.05);
        }
      }
    );
  }

  await sideBySide(
    `${prefix}/accordion`,
    slug,
    (react, effect) => {
      const oracle = renderAccordionOracle(["shipping"], theme);
      react.append(oracle.host);
      const adapter = mountAccordion(["shipping"], effect);
      return async () => {
        oracle.unmount();
        await adapter.stop();
      };
    },
    '[data-slot="accordion-content"]',
    // The root alone: the Effect fixture prints its reports below it.
    '[data-slot="accordion"]'
  );

  // Beyond the spike's five shots: the Form, Field, Input and Button, counted on their own.
  await sideBySide(
    `${prefix}/text-field-invalid`,
    slug,
    (react, effect) => {
      const oracle = renderTextFieldOracle({ invalid: true }, theme);
      react.append(oracle.host);
      const fixture = mountTextField({ invalid: true }, effect);
      return async () => {
        oracle.unmount();
        await fixture.stop();
      };
    },
    '[data-slot="field-error"]'
  );

  // Layer 1: icons in each weight, a bespoke icon with theme fills, a logo with gradients, a brand
  // logo, an emoji and the illustration, drawn from core's data on both sides.
  await sideBySide(
    `${prefix}/artwork`,
    slug,
    (react, effect) => {
      const oracle = renderArtworkOracle(theme);
      react.append(oracle.host);
      const fixture = mountArtwork(effect);
      return async () => {
        oracle.unmount();
        await fixture.stop();
      };
    },
    '[data-testid="artwork"] svg',
    '[data-testid="artwork"]'
  );

  const options = { open: false, locale: "en-US", closeLabel: null, popupClass: null } as const;
  const oracle = renderDialogOracle(options, theme);
  await userEvent.click(page.getByRole("button", { name: "Open terms" }));
  await expect.element(page.getByRole("dialog")).toBeInTheDocument();
  await settled();
  const reactShot = await commands.shoot('[role="dialog"]', `looks/shots/${prefix}/dialog-react.png`);
  // The whole frame too, so the scrim, its blur and the popup's place are compared.
  const reactFrame = await commands.shoot("html", `looks/shots/${prefix}/dialog-frame-react.png`);
  oracle.unmount();
  const adapter = mountDialog(options);
  await userEvent.click(page.getByRole("button", { name: "Open terms" }));
  await expect.element(page.getByRole("dialog")).toBeInTheDocument();
  await settled();
  const effectShot = await commands.shoot('[role="dialog"]', `looks/shots/${prefix}/dialog-effect.png`);
  const effectFrame = await commands.shoot("html", `looks/shots/${prefix}/dialog-frame-effect.png`);
  await adapter.stop();
  await compare(`${prefix}/dialog`, reactShot, effectShot);
  await compare(`${prefix}/dialog-frame`, reactFrame, effectFrame);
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
