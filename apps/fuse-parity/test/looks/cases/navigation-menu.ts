import { expect, vi } from "vitest";
import { commands, page, userEvent } from "vitest/browser";

import {
  mountNavigationMenu,
  mountNavigationMenuInline,
  mountNavigationMenuNested,
} from "../../fixtures/effect/navigation-menu";
import {
  renderNavigationMenuInlineOracle,
  renderNavigationMenuNestedOracle,
  renderNavigationMenuOracle,
} from "../../fixtures/react/navigation-menu";
import { animationsSettled, ends } from "../../settled-animations";
import { pageCase, settled } from "../looks-case";
import type { LooksModule } from "../looks-case";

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
 * so this waits until none that ends runs.
 */
async function settledThroughCancels(): Promise<void> {
  await commands.parkPointer();
  await vi.waitFor(() => {
    expect(document.querySelector("[data-starting-style], [data-ending-style]")).toBeNull();
  });
  await vi.waitFor(async () => {
    await animationsSettled();
    expect(
      document.getAnimations().filter((animation) => ends(animation) && animation.playState === "running")
    ).toEqual([]);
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

/** Each opener's shots as rows: the popup, then the frame. */
const rows = async (shots: Promise<{ readonly popup: string; readonly frame: string }>) => {
  const { popup, frame } = await shots;
  return [
    ["", popup],
    ["-frame", frame],
  ] as const;
};

/**
 * The navigation menu with its Products panel open, with a submenu open in that panel, and with an
 * inline menu in its Audiences panel with Homes open, each opened from the keyboard, popup and frame.
 * The frames hold the bar, the open trigger's face, caret and indicator, the active link and every
 * open popup, so the popups' places are compared too.
 */
export const looks: LooksModule = {
  order: 120,
  cases: [
    pageCase({
      name: "navigation-menu",
      oracle: (theme) => renderNavigationMenuOracle(theme),
      effect: () => mountNavigationMenu(),
      shoot: (name, side) => rows(openNavigation(name, side)),
    }),
    pageCase({
      name: "navigation-menu-nested",
      oracle: (theme) => renderNavigationMenuNestedOracle(theme),
      effect: () => mountNavigationMenuNested(),
      shoot: (name, side) => rows(openNavigationNested(name, side)),
    }),
    pageCase({
      name: "navigation-menu-inline",
      oracle: (theme) => renderNavigationMenuInlineOracle(theme),
      effect: () => mountNavigationMenuInline(),
      shoot: (name, side) => rows(openNavigationInline(name, side)),
    }),
  ],
};
