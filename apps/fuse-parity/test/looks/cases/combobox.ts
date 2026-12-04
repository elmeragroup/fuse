import { expect } from "vitest";
import { commands, page, userEvent } from "vitest/browser";

import { mountCombobox } from "../../fixtures/effect/combobox";
import { renderComboboxOracle } from "../../fixtures/react/combobox";
import { pageCase, settled } from "../looks-case";
import type { LooksModule } from "../looks-case";

/**
 * Shoots the combobox's field box closed, then focuses its input, opens it from the keyboard and
 * shoots the popup and the whole frame. The popup must take the field box's width, the recipe's
 * `--anchor-width`, below it, so an unstyled popup or one placed elsewhere cannot pass.
 */
async function openCombobox(name: string, side: "react" | "effect") {
  const input = page.getByRole("combobox", { name: "Fruit" });
  await expect.element(input).toBeInTheDocument();
  await settled();
  const closed = await commands.shoot('[data-slot="input-group"]', `looks/shots/${name}-field-${side}.png`);
  const element = input.element();
  if (!(element instanceof HTMLInputElement)) throw new Error("Expected the input");
  element.focus();
  // WebKit selects an input's text when a script focuses it, and the two renderers keep that
  // selection differently once the popup opens, so both put the caret after the text first.
  element.setSelectionRange(element.value.length, element.value.length);
  await userEvent.keyboard("{ArrowDown}");
  await expect.element(page.getByRole("option", { name: "Banana" })).toHaveAttribute("data-highlighted");
  await settled();
  const popup = document.querySelector('[data-slot="combobox-content"]');
  const field = document.querySelector('[data-slot="input-group"]');
  if (popup === null || field === null) throw new Error("Expected the popup and the field box");
  expect(popup.getBoundingClientRect().width, `${side}: the popup takes the field box's width`).toBe(
    field.getBoundingClientRect().width
  );
  expect(popup.getAttribute("data-side"), `${side}: the popup below the field box`).toBe("bottom");
  return {
    field: closed,
    popup: await commands.shoot('[data-slot="combobox-content"]', `looks/shots/${name}-${side}.png`),
    frame: await commands.shoot("html", `looks/shots/${name}-frame-${side}.png`),
  };
}

/** The combobox, closed, then opened from the keyboard with Banana selected and highlighted: field box, popup and frame. */
export const looks: LooksModule = {
  order: 1000,
  cases: [
    pageCase({
      name: "combobox",
      oracle: (theme) => renderComboboxOracle(theme),
      effect: () => mountCombobox(),
      shoot: async (name, side) => {
        const { field, popup, frame } = await openCombobox(name, side);
        return [
          ["-field", field],
          ["", popup],
          ["-frame", frame],
        ];
      },
    }),
  ],
};
