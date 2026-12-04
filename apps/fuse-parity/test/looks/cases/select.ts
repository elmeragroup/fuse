import { expect } from "vitest";
import { commands, page, userEvent } from "vitest/browser";

import { mountSelect } from "../../fixtures/effect/menus";
import { renderSelectOracle } from "../../fixtures/react/menus";
import { pageCase, settled } from "../looks-case";
import type { LooksModule } from "../looks-case";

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
 * The select, closed, then opened from the keyboard over its trigger with Banana selected, popup and
 * frame. The frame holds the trigger, so the popup's place over it is compared too. Both renderers
 * place the popup below a trigger within 20px of the viewport's top instead, so a spacer moves the
 * trigger down.
 */
export const looks: LooksModule = {
  order: 130,
  cases: [
    pageCase({
      name: "select",
      setup: () => {
        const spacer = document.createElement("div");
        spacer.style.height = "120px";
        document.body.prepend(spacer);
        return () => spacer.remove();
      },
      oracle: (theme) => renderSelectOracle(theme),
      effect: () => mountSelect(),
      shoot: async (name, side) => {
        const { trigger, popup, frame } = await openSelect(name, side);
        return [
          ["-trigger", trigger],
          ["", popup],
          ["-frame", frame],
        ];
      },
    }),
  ],
};
