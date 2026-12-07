import { expect, vi } from "vitest";
import { page } from "vitest/browser";

/**
 * Waits for the open dialog's enter transition to start, so neither side shows its first frame.
 *
 * @param role - The popup's role.
 */
export async function settledDialog(role: "dialog" | "alertdialog" = "dialog"): Promise<void> {
  await expect.element(page.getByRole(role)).toBeInTheDocument();
  await vi.waitFor(() => {
    expect(document.querySelector("[data-starting-style]")).toBeNull();
  });
}
