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
import { mountAccordion } from "../fixtures/effect/accordion";
import { mountPopover, mountPopoverInfoButton, mountTooltip } from "../fixtures/effect/anchored-popups";
import { mountArtwork, mountDefs } from "../fixtures/effect/artwork";
import { mountAlertDialog, mountDialog } from "../fixtures/effect/dialogs";
import { mountSwitch, mountTextField, SWITCH_DEFAULTS } from "../fixtures/effect/form-controls";
import { mountDropdownMenu, mountSelect } from "../fixtures/effect/menus";
import {
  mountNavigationMenu,
  mountNavigationMenuInline,
  mountNavigationMenuNested,
} from "../fixtures/effect/navigation-menu";
import { mountSheet } from "../fixtures/effect/sheet";
import { mountToast } from "../fixtures/effect/toast";
import {
  renderAccordionOracle,
  renderAlertDialogOracle,
  renderArtworkOracle,
  renderDefsOracle,
  renderDialogOracle,
  renderDropdownMenuOracle,
  renderNavigationMenuInlineOracle,
  renderNavigationMenuNestedOracle,
  renderNavigationMenuOracle,
  renderPopoverInfoButtonOracle,
  renderPopoverOracle,
  renderSelectOracle,
  renderSheetOracle,
  renderSwitchOracle,
  renderTextFieldOracle,
  renderToastOracle,
  renderTooltipOracle,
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
  await Promise.allSettled(document.getAnimations().map((animation) => animation.finished));
}

/**
 * Opens the sheet fixture drawn on the page from its trigger, holds its panel to the recipe's
 * bottom edge, pinned and full width, so an unstyled panel cannot pass, and shoots the panel and
 * the whole frame.
 */
async function openSheet(name: string, side: "react" | "effect") {
  await userEvent.click(page.getByRole("button", { name: "Open details" }));
  await expect.element(page.getByRole("dialog")).toBeInTheDocument();
  await settled();
  const panel = page.getByRole("dialog").element();
  const box = panel.getBoundingClientRect();
  expect(panel.getAttribute("data-side"), `${name} ${side}`).toBe("bottom");
  expect([box.left, box.right, box.bottom], `${name} ${side}`).toEqual([
    0,
    document.documentElement.clientWidth,
    window.innerHeight,
  ]);
  return {
    panel: await commands.shoot('[role="dialog"]', `looks/shots/${name}-${side}.png`),
    frame: await commands.shoot("html", `looks/shots/${name}-frame-${side}.png`),
  };
}

/**
 * Opens the popover fixture drawn on the page from its trigger, holds its popup to the recipe's
 * 288px width, so an unstyled popup cannot pass, and shoots the popup and the whole frame.
 */
async function openPopover(name: string, side: "react" | "effect") {
  await userEvent.click(page.getByRole("button", { name: "Details" }));
  await expect.element(page.getByRole("dialog", { name: "Dimensions" })).toBeInTheDocument();
  await settled();
  const popup = document.querySelector('[data-slot="popover-content"]');
  if (popup === null) throw new Error("Expected the popup");
  expect(popup.getBoundingClientRect().width, `${side}: the popover recipe's width`).toBe(288);
  return {
    popup: await commands.shoot('[data-slot="popover-content"]', `looks/shots/${name}-${side}.png`),
    frame: await commands.shoot("html", `looks/shots/${name}-frame-${side}.png`),
  };
}

/**
 * Opens the PopoverInfoButton fixture drawn on the page from its trigger, holds its popup to the
 * recipe's `max-w-md` cap and the right side, so an unstyled or flipped popup cannot pass, and
 * shoots the popup and the whole frame.
 */
async function openInfo(name: string, side: "react" | "effect") {
  await userEvent.click(page.getByRole("button", { name: "More information" }));
  await expect.element(page.getByRole("dialog", { name: "More information" })).toBeInTheDocument();
  await settled();
  const popup = document.querySelector('[data-slot="popover-content"]');
  if (popup === null) throw new Error("Expected the popup");
  expect(getComputedStyle(popup).maxWidth, `${side}: the info recipe's width cap`).toBe("448px");
  expect(popup.getAttribute("data-side"), `${side}: the popup's side`).toBe("right");
  return {
    popup: await commands.shoot('[data-slot="popover-content"]', `looks/shots/${name}-${side}.png`),
    frame: await commands.shoot("html", `looks/shots/${name}-frame-${side}.png`),
  };
}

/**
 * Opens the dropdown menu fixture drawn on the page, with a press on its trigger, or from the
 * keyboard on into its submenu, holds its popup to the recipe's 128px minimum width and the bottom
 * side, so an unstyled or flipped popup cannot pass, and shoots the popup and the whole frame.
 */
async function openMenu(name: string, side: "react" | "effect", into: "menu" | "submenu") {
  const trigger = page.getByRole("button", { name: "Open" });
  if (into === "menu") await userEvent.click(trigger);
  else {
    await expect.element(trigger).toBeInTheDocument();
    const element = trigger.element();
    if (!(element instanceof HTMLElement)) throw new Error("Expected the trigger");
    element.focus();
    // The focused item is read from the page: the frame's modal menu hides the page around it.
    const focusedItem = () =>
      document.activeElement?.getAttribute("role") === "menuitem" ? document.activeElement.textContent : null;
    await userEvent.keyboard("{ArrowDown}");
    await vi.waitFor(() => {
      expect(focusedItem()).toBe("Profile⌘P");
    });
    await userEvent.keyboard("{End}{ArrowRight}");
    await vi.waitFor(() => {
      expect(focusedItem()).toBe("Team");
    });
  }
  await settled();
  const popup = document.querySelector('[data-slot="dropdown-menu-content"]');
  if (popup === null) throw new Error("Expected the popup");
  expect(getComputedStyle(popup).minWidth, `${side}: the menu recipe's minimum width`).toBe("128px");
  expect(popup.getAttribute("data-side"), `${side}: the menu's side`).toBe("bottom");
  return {
    popup: await commands.shoot('[data-slot="dropdown-menu-content"]', `looks/shots/${name}-${side}.png`),
    frame: await commands.shoot("html", `looks/shots/${name}-frame-${side}.png`),
  };
}

/**
 * Shoots the select fixture drawn on the page closed, then opens it from the keyboard, holds its
 * popup to the recipe's 144px minimum width and over its trigger, so an unstyled popup or one that
 * opened beside the trigger cannot pass, and shoots the popup and the whole frame. The keyboard
 * highlights the selected option in both renderers without the pointer. After a press, parking the
 * pointer off the popup cleared the Effect UI side's highlight in some WebKit runs, so a press-opened
 * shot would not hold still.
 */
async function openSelect(name: string, side: "react" | "effect") {
  const trigger = page.getByRole("combobox", { name: "Fruit" });
  await expect.element(trigger).toBeInTheDocument();
  await settled();
  const closed = await commands.shoot(
    '[data-slot="select-trigger"]',
    `looks/shots/${name}-trigger-${side}.png`
  );
  const element = trigger.element();
  if (!(element instanceof HTMLElement)) throw new Error("Expected the trigger");
  element.focus();
  await userEvent.keyboard("{ArrowDown}");
  await expect.element(page.getByRole("option", { name: "Banana" })).toHaveFocus();
  await settled();
  const popup = document.querySelector('[data-slot="select-content"]');
  if (popup === null) throw new Error("Expected the popup");
  expect(getComputedStyle(popup).minWidth, `${side}: the select recipe's minimum width`).toBe("144px");
  expect(popup.getAttribute("data-side"), `${side}: the popup's place over its trigger`).toBe("none");
  return {
    trigger: closed,
    popup: await commands.shoot('[data-slot="select-content"]', `looks/shots/${name}-${side}.png`),
    frame: await commands.shoot("html", `looks/shots/${name}-frame-${side}.png`),
  };
}

/**
 * Opens the navigation menu fixture drawn on the page from the keyboard, Enter on its Products
 * trigger, holds the popup 8px below the trigger on the bottom side and the panel to the content
 * recipe's padding, so an unstyled or misplaced popup cannot pass, and shoots the popup and the whole
 * frame. The keyboard opens it without a hover, so parking the pointer leaves it open.
 */
async function openNavigation(name: string, side: "react" | "effect") {
  const trigger = page.getByRole("button", { name: "Products" });
  await expect.element(trigger).toBeInTheDocument();
  const element = trigger.element();
  if (!(element instanceof HTMLElement)) throw new Error("Expected the trigger");
  element.focus();
  await userEvent.keyboard("{Enter}");
  await expect.element(page.getByRole("link", { name: "Electricity" })).toBeVisible();
  await settled();
  const popup = document.querySelector('[data-slot="navigation-menu-popup"]');
  const content = document.querySelector('[data-slot="navigation-menu-content"]');
  if (popup === null || content === null) throw new Error("Expected the popup and its panel");
  expect(popup.getAttribute("data-side"), `${side}: the popup's side`).toBe("bottom");
  expect(
    popup.getBoundingClientRect().top - element.getBoundingClientRect().bottom,
    `${side}: the popup's offset`
  ).toBe(8);
  expect(getComputedStyle(content).paddingTop, `${side}: the content recipe's padding`).not.toBe("0px");
  return {
    popup: await commands.shoot('[data-slot="navigation-menu-popup"]', `looks/shots/${name}-${side}.png`),
    frame: await commands.shoot("html", `looks/shots/${name}-frame-${side}.png`),
  };
}

/**
 * `settled` for a menu whose second panel opens while the first one's motion runs: the browser
 * cancels a transition that a later one replaces, and a canceled animation's `finished` rejects,
 * so this waits until none runs.
 */
async function settledThroughCancels(): Promise<void> {
  await commands.parkPointer();
  await vi.waitFor(() => {
    expect(document.querySelector("[data-starting-style], [data-ending-style]")).toBeNull();
  });
  await vi.waitFor(async () => {
    const running = document.getAnimations();
    await Promise.allSettled(running.map((animation) => animation.finished));
    expect(document.getAnimations().filter((animation) => animation.playState === "running")).toEqual([]);
  });
}

/**
 * Opens the nested navigation menu fixture drawn on the page from the keyboard, Enter on Products and
 * then on Business, holds the submenu's popup to the right side, past its trigger's end, and shoots
 * the submenu's popup and the whole frame, which holds both popups.
 */
async function openNavigationNested(name: string, side: "react" | "effect") {
  const products = page.getByRole("button", { name: "Products" });
  await expect.element(products).toBeInTheDocument();
  const outer = products.element();
  if (!(outer instanceof HTMLElement)) throw new Error("Expected the Products trigger");
  outer.focus();
  await userEvent.keyboard("{Enter}");
  await expect.element(page.getByRole("link", { name: "Electricity" })).toBeVisible();
  await settledThroughCancels();
  const inner = page.getByRole("button", { name: "Business" }).element();
  if (!(inner instanceof HTMLElement)) throw new Error("Expected the Business trigger");
  inner.focus();
  await userEvent.keyboard("{Enter}");
  await expect.element(page.getByRole("link", { name: "Power contracts" })).toBeVisible();
  await settledThroughCancels();
  const popup = document.getElementById(inner.getAttribute("aria-controls") ?? "");
  if (popup === null) throw new Error("Expected the submenu's popup");
  expect(popup.getAttribute("data-side"), `${side}: the submenu popup's side`).toBe("right");
  expect(
    popup.getBoundingClientRect().left,
    `${side}: the submenu popup past its trigger's end`
  ).toBeGreaterThanOrEqual(inner.getBoundingClientRect().right);
  popup.setAttribute("data-looks-shot", "");
  const shot = await commands.shoot("[data-looks-shot]", `looks/shots/${name}-${side}.png`);
  popup.removeAttribute("data-looks-shot");
  return { popup: shot, frame: await commands.shoot("html", `looks/shots/${name}-frame-${side}.png`) };
}

/**
 * Opens the inline navigation menu fixture drawn on the page from the keyboard, Enter on Audiences,
 * holds the inline panel in its viewport beside the list, padded by the content recipe, and shoots
 * the popup and the whole frame.
 */
async function openNavigationInline(name: string, side: "react" | "effect") {
  const trigger = page.getByRole("button", { name: "Audiences" });
  await expect.element(trigger).toBeInTheDocument();
  const element = trigger.element();
  if (!(element instanceof HTMLElement)) throw new Error("Expected the trigger");
  element.focus();
  await userEvent.keyboard("{Enter}");
  await expect.element(page.getByRole("link", { name: "Spot price" })).toBeVisible();
  await settledThroughCancels();
  const viewport = document.querySelector('[data-slot="navigation-menu-viewport"]');
  const panel = viewport?.querySelector('[data-slot="navigation-menu-content"]');
  const homes = page.getByRole("button", { name: "Homes" }).element();
  if (viewport === null || panel === null || panel === undefined)
    throw new Error("Expected the inline panel");
  expect(
    viewport.getBoundingClientRect().left,
    `${side}: the inline viewport beside its list`
  ).toBeGreaterThanOrEqual(homes.getBoundingClientRect().right);
  expect(getComputedStyle(panel).paddingTop, `${side}: the content recipe's padding`).not.toBe("0px");
  return {
    popup: await commands.shoot('[data-slot="navigation-menu-popup"]', `looks/shots/${name}-${side}.png`),
    frame: await commands.shoot("html", `looks/shots/${name}-frame-${side}.png`),
  };
}

/**
 * Waits for the tooltip fixture drawn on the page, open from the start, holds its popup to the
 * recipe's inline-flex box and its top side, so an unstyled or flipped popup cannot pass, and shoots
 * the popup and the whole frame.
 */
async function shootTooltip(name: string, side: "react" | "effect") {
  await vi.waitFor(() => {
    expect(page.getByRole("tooltip", { name: "Add to library" }).element().checkVisibility()).toBe(true);
  });
  await settled();
  const popup = document.querySelector('[data-slot="tooltip-content"]');
  if (popup === null) throw new Error("Expected the popup");
  expect(getComputedStyle(popup).display, `${side}: the tooltip recipe's box`).toBe("inline-flex");
  expect(popup.getAttribute("data-side"), `${side}: the tooltip's side`).toBe("top");
  return {
    popup: await commands.shoot('[data-slot="tooltip-content"]', `looks/shots/${name}-${side}.png`),
    frame: await commands.shoot("html", `looks/shots/${name}-frame-${side}.png`),
  };
}

/**
 * Posts the toast fixture's two toasts, holds the stack to the recipe from `sm` up, a 340px column
 * 2rem in from the frame's right and bottom with the older toast a tenth smaller behind the front
 * one, so an unstyled stack cannot pass, and shoots the front toast and the frame collapsed. Then F6 moves focus into the
 * viewport, which expands the stack in both renderers, and the frame is shot again.
 */
async function shootToasts(name: string, side: "react" | "effect") {
  await userEvent.click(page.getByRole("button", { name: "Post", exact: true }));
  await vi.waitFor(() => {
    expect(document.querySelectorAll('[data-slot="toast-root"]')).toHaveLength(2);
  });
  await settled();
  const [front, behind] = document.querySelectorAll('[data-slot="toast-root"]');
  if (front === undefined || behind === undefined) throw new Error("Expected two toasts");
  const box = front.getBoundingClientRect();
  expect([box.width, box.right, box.bottom], `${side}: the viewport recipe's place`).toEqual([
    340,
    document.documentElement.clientWidth - 32,
    window.innerHeight - 32,
  ]);
  expect(
    new DOMMatrixReadOnly(getComputedStyle(behind).transform).a,
    `${side}: the stack's scale behind the front toast`
  ).toBeCloseTo(0.9, 5);
  const toast = await commands.shoot(
    '[data-slot="toast-root"][role="alertdialog"]',
    `looks/shots/${name}-${side}.png`
  );
  const collapsed = await commands.shoot("html", `looks/shots/${name}-frame-${side}.png`);
  await userEvent.keyboard("{F6}");
  await vi.waitFor(() => {
    expect(front.hasAttribute("data-expanded")).toBe(true);
  });
  await settled();
  const expanded = await commands.shoot("html", `looks/shots/${name}-expanded-frame-${side}.png`);
  return { toast, collapsed, expanded };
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

  // Layer 2: the alert dialog, opened from its trigger with focus on Cancel, popup and frame.
  const alertOptions = { variant: "destructive", locale: "en-US" } as const;
  const alertOracle = renderAlertDialogOracle(alertOptions, theme);
  await userEvent.click(page.getByRole("button", { name: "Delete order" }));
  await expect.element(page.getByRole("alertdialog")).toBeInTheDocument();
  await settled();
  const alertReact = await commands.shoot(
    '[role="alertdialog"]',
    `looks/shots/${prefix}/alert-dialog-react.png`
  );
  const alertReactFrame = await commands.shoot("html", `looks/shots/${prefix}/alert-dialog-frame-react.png`);
  alertOracle.unmount();
  const alertAdapter = mountAlertDialog(alertOptions);
  await userEvent.click(page.getByRole("button", { name: "Delete order" }));
  await expect.element(page.getByRole("alertdialog")).toBeInTheDocument();
  await settled();
  const alertEffect = await commands.shoot(
    '[role="alertdialog"]',
    `looks/shots/${prefix}/alert-dialog-effect.png`
  );
  const alertEffectFrame = await commands.shoot(
    "html",
    `looks/shots/${prefix}/alert-dialog-frame-effect.png`
  );
  await alertAdapter.stop();
  await compare(`${prefix}/alert-dialog`, alertReact, alertEffect);
  await compare(`${prefix}/alert-dialog-frame`, alertReactFrame, alertEffectFrame);

  // Layer 2: the sheet on the bottom edge, opened from its trigger, panel and frame. The frame holds
  // the scrim above the panel, so the scrim and the panel's place are compared too.
  const sheetOptions = { side: "bottom", locale: "en-US" } as const;
  const sheetOracle = renderSheetOracle(sheetOptions, theme);
  const sheetReact = await openSheet(`${prefix}/sheet`, "react");
  sheetOracle.unmount();
  const sheetAdapter = mountSheet(sheetOptions);
  const sheetEffect = await openSheet(`${prefix}/sheet`, "effect");
  await sheetAdapter.stop();
  await compare(`${prefix}/sheet`, sheetReact.panel, sheetEffect.panel);
  await compare(`${prefix}/sheet-frame`, sheetReact.frame, sheetEffect.frame);

  // Layer 2: the popover with its arrow, opened from its trigger, popup and frame. The frame holds
  // the trigger, so the popup's place against it and the arrow's are compared too.
  const popoverOracle = renderPopoverOracle({ showArrow: true }, theme);
  const popoverReact = await openPopover(`${prefix}/popover`, "react");
  popoverOracle.unmount();
  const popoverAdapter = mountPopover({ showArrow: true });
  const popoverEffect = await openPopover(`${prefix}/popover`, "effect");
  await popoverAdapter.stop();
  await compare(`${prefix}/popover`, popoverReact.popup, popoverEffect.popup);
  await compare(`${prefix}/popover-frame`, popoverReact.frame, popoverEffect.frame);

  // Layer 2: the PopoverInfoButton, opened from its trigger to its right, popup and frame. The frame
  // holds the trigger, so the popup's and the arrow's places against it are compared too.
  const infoOracle = renderPopoverInfoButtonOracle(theme);
  const infoReact = await openInfo(`${prefix}/popover-info-button`, "react");
  infoOracle.unmount();
  const infoAdapter = mountPopoverInfoButton();
  const infoEffect = await openInfo(`${prefix}/popover-info-button`, "effect");
  await infoAdapter.stop();
  await compare(`${prefix}/popover-info-button`, infoReact.popup, infoEffect.popup);
  await compare(`${prefix}/popover-info-button-frame`, infoReact.frame, infoEffect.frame);

  // Layer 2: the tooltip with its arrow, open from the start on its top side, popup and frame.
  const tooltipOracle = renderTooltipOracle(theme);
  const tooltipReact = await shootTooltip(`${prefix}/tooltip`, "react");
  tooltipOracle.unmount();
  const tooltipAdapter = mountTooltip();
  const tooltipEffect = await shootTooltip(`${prefix}/tooltip`, "effect");
  await tooltipAdapter.stop();
  await compare(`${prefix}/tooltip`, tooltipReact.popup, tooltipEffect.popup);
  await compare(`${prefix}/tooltip-frame`, tooltipReact.frame, tooltipEffect.frame);

  // Layer 2: the dropdown menu, opened with a press and opened from the keyboard on into its
  // submenu, popup and frame. The frame holds the trigger and the submenu, so their places are
  // compared too.
  for (const into of ["menu", "submenu"] as const) {
    const label = into === "menu" ? "dropdown-menu" : "dropdown-menu-submenu";
    const menuOracle = renderDropdownMenuOracle(theme);
    const menuReact = await openMenu(`${prefix}/${label}`, "react", into);
    menuOracle.unmount();
    const menuAdapter = mountDropdownMenu();
    const menuEffect = await openMenu(`${prefix}/${label}`, "effect", into);
    await menuAdapter.stop();
    await compare(`${prefix}/${label}`, menuReact.popup, menuEffect.popup);
    await compare(`${prefix}/${label}-frame`, menuReact.frame, menuEffect.frame);
  }

  // Layer 2: the navigation menu, its Products panel opened from the keyboard, popup and frame. The
  // frame holds the bar, the open trigger's face, caret and indicator, and the active link, so the
  // popup's place against the trigger is compared too.
  const navigationOracle = renderNavigationMenuOracle(theme);
  const navigationReact = await openNavigation(`${prefix}/navigation-menu`, "react");
  navigationOracle.unmount();
  const navigationAdapter = mountNavigationMenu();
  const navigationEffect = await openNavigation(`${prefix}/navigation-menu`, "effect");
  await navigationAdapter.stop();
  await compare(`${prefix}/navigation-menu`, navigationReact.popup, navigationEffect.popup);
  await compare(`${prefix}/navigation-menu-frame`, navigationReact.frame, navigationEffect.frame);

  // Layer 2: the navigation menu with a submenu open in its Products panel, opened from the
  // keyboard, the submenu's popup and the frame, which holds both popups and their places.
  const nestedOracle = renderNavigationMenuNestedOracle(theme);
  const nestedReact = await openNavigationNested(`${prefix}/navigation-menu-nested`, "react");
  nestedOracle.unmount();
  const nestedAdapter = mountNavigationMenuNested();
  const nestedEffect = await openNavigationNested(`${prefix}/navigation-menu-nested`, "effect");
  await nestedAdapter.stop();
  await compare(`${prefix}/navigation-menu-nested`, nestedReact.popup, nestedEffect.popup);
  await compare(`${prefix}/navigation-menu-nested-frame`, nestedReact.frame, nestedEffect.frame);

  // Layer 2: the navigation menu with an inline menu in its Audiences panel, Homes open, the popup
  // and the frame.
  const inlineOracle = renderNavigationMenuInlineOracle(theme);
  const inlineReact = await openNavigationInline(`${prefix}/navigation-menu-inline`, "react");
  inlineOracle.unmount();
  const inlineAdapter = mountNavigationMenuInline();
  const inlineEffect = await openNavigationInline(`${prefix}/navigation-menu-inline`, "effect");
  await inlineAdapter.stop();
  await compare(`${prefix}/navigation-menu-inline`, inlineReact.popup, inlineEffect.popup);
  await compare(`${prefix}/navigation-menu-inline-frame`, inlineReact.frame, inlineEffect.frame);

  // Layer 2: the select, closed, then opened from the keyboard over its trigger with Banana selected,
  // popup and frame. The frame holds the trigger, so the popup's place over it is compared too. Both
  // renderers place the popup below a trigger within 20px of the viewport's top instead, so a spacer
  // moves the trigger down.
  const selectSpacer = document.createElement("div");
  selectSpacer.style.height = "120px";
  document.body.prepend(selectSpacer);
  const selectOracle = renderSelectOracle(theme);
  const selectReact = await openSelect(`${prefix}/select`, "react");
  selectOracle.unmount();
  const selectAdapter = mountSelect();
  const selectEffect = await openSelect(`${prefix}/select`, "effect");
  await selectAdapter.stop();
  selectSpacer.remove();
  await compare(`${prefix}/select-trigger`, selectReact.trigger, selectEffect.trigger);
  await compare(`${prefix}/select`, selectReact.popup, selectEffect.popup);
  await compare(`${prefix}/select-frame`, selectReact.frame, selectEffect.frame);

  // Layer 2: the toast stack, a success toast behind an error toast with an action, collapsed and
  // expanded. The frames hold both toasts, so the stack's offsets, scale and peek are compared.
  const toastOracle = renderToastOracle(theme);
  const toastReact = await shootToasts(`${prefix}/toast`, "react");
  toastOracle.unmount();
  const toastAdapter = mountToast();
  const toastEffect = await shootToasts(`${prefix}/toast`, "effect");
  await toastAdapter.stop();
  await compare(`${prefix}/toast`, toastReact.toast, toastEffect.toast);
  await compare(`${prefix}/toast-frame`, toastReact.collapsed, toastEffect.collapsed);
  await compare(`${prefix}/toast-expanded-frame`, toastReact.expanded, toastEffect.expanded);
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
