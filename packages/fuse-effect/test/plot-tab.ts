import { expect } from "vitest";
import { userEvent } from "vitest/browser";

/** The current option of the page's first chart surface, once it is in the tab order. */
const firstPlotStop = (): Element | null =>
  document.querySelector('[data-slot="chart-surface"]')?.querySelector('[role="option"][tabindex="0"]') ??
  null;

/**
 * Presses Tab once the page's first plot has its option in the tab order. It then asserts that
 * focus is on that option.
 */
export async function tabIntoPlot(): Promise<void> {
  await expect.poll(firstPlotStop).not.toBeNull();
  await userEvent.tab();
  expect(document.activeElement).toBe(firstPlotStop());
}
