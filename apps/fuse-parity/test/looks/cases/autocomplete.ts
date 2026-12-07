import { expect } from "vitest";
import { commands, page, userEvent } from "vitest/browser";

import { mountAutocomplete } from "../../fixtures/effect/autocomplete";
import { renderAutocompleteOracle } from "../../fixtures/react/autocomplete";
import { pageCase, settled } from "../looks-case";
import type { LooksModule } from "../looks-case";

/**
 * Shoots the autocomplete's field box closed, then focuses its input, opens it from the keyboard and
 * shoots the popup and the whole frame. The popup must take the field box's width, the recipe's
 * `--anchor-width`, below it, so an unstyled popup or one placed elsewhere cannot pass.
 */
async function openAutocomplete(name: string, side: "react" | "effect") {
  const input = page.getByRole("combobox", { name: "Tag" });
  await expect.element(input).toBeInTheDocument();
  await settled();
  const closed = await commands.shoot('[data-slot="input-group"]', `looks/shots/${name}-field-${side}.png`);
  const element = input.element();
  if (!(element instanceof HTMLElement)) throw new Error("Expected the input");
  element.focus();
  await userEvent.keyboard("s{ArrowDown}");
  await expect.element(page.getByRole("option", { name: "schema" })).toHaveAttribute("data-highlighted");
  await settled();
  const popup = document.querySelector('[data-slot="autocomplete-content"]');
  const field = document.querySelector('[data-slot="input-group"]');
  if (popup === null || field === null) throw new Error("Expected the popup and the field box");
  expect(popup.getBoundingClientRect().width, `${side}: the popup takes the field box's width`).toBe(
    field.getBoundingClientRect().width
  );
  expect(popup.getAttribute("data-side"), `${side}: the popup below the field box`).toBe("bottom");
  return {
    field: closed,
    popup: await commands.shoot('[data-slot="autocomplete-content"]', `looks/shots/${name}-${side}.png`),
    frame: await commands.shoot("html", `looks/shots/${name}-frame-${side}.png`),
  };
}

/** The autocomplete, closed, then opened by typing "s", with the first suggestion highlighted from the keyboard: field box, popup and frame. */
export const looks: LooksModule = {
  order: 1000,
  cases: [
    pageCase({
      name: "autocomplete",
      oracle: (theme) => renderAutocompleteOracle(theme),
      effect: () => mountAutocomplete(),
      shoot: async (name, side) => {
        const { field, popup, frame } = await openAutocomplete(name, side);
        return [
          ["-field", field],
          ["", popup],
          ["-frame", frame],
        ];
      },
    }),
  ],
};
