import { expect } from "vitest";

import { nextFrames } from "../../fuse/test/animation-frames";
import { switchWindowAndBack } from "../../fuse/test/window-focus";
import { shadowRoot } from "./shadow-root";

/**
 * Mounts a chart away from the viewport origin. The focused option's tooltip must reach the
 * chart even when the document cannot see its surface.
 *
 * @param mount - Renders one chart with its tooltip into the given parent.
 */
export async function expectShadowTooltip(
  mount: (parent: HTMLElement) => void | Promise<void>
): Promise<void> {
  const box = document.createElement("div");
  box.style.marginLeft = "240px";
  const root = shadowRoot();
  root.append(box);
  await mount(box);
  await expect.poll(() => box.querySelector('[role="option"]')).not.toBeNull();
  const option = box.querySelector<HTMLElement>('[role="option"]');
  if (option === null) throw new Error("expected a chart option");
  option.focus();
  const figure = box.querySelector("figure");
  if (figure === null) throw new Error("expected the chart figure");
  await expect
    .poll(() => box.querySelector('[data-slot="chart-tooltip"][data-open]')?.getBoundingClientRect().right)
    .toBeGreaterThan(figure.getBoundingClientRect().left);
  switchWindowAndBack(option);
  await nextFrames(1);
  expect(root.activeElement).toBe(option);
}
