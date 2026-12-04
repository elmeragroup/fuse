import { expect, vi } from "vitest";
import { commands, page, userEvent } from "vitest/browser";

import { mountToast } from "../../fixtures/effect/toast";
import { renderToastOracle } from "../../fixtures/react/toast";
import { pageCase, settled } from "../looks-case";
import type { LooksModule } from "../looks-case";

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

/**
 * The toast stack, a success toast behind an error toast with an action, collapsed and expanded. The
 * frames hold both toasts, so the stack's offsets, scale and peek are compared.
 */
export const looks: LooksModule = {
  order: 140,
  cases: [
    pageCase({
      name: "toast",
      oracle: (theme) => renderToastOracle(theme),
      effect: () => mountToast(),
      shoot: async (name, side) => {
        const { toast, collapsed, expanded } = await shootToasts(name, side);
        return [
          ["", toast],
          ["-frame", collapsed],
          ["-expanded-frame", expanded],
        ];
      },
    }),
  ],
};
