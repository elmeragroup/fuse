import type { FileChooser, Locator, Page } from "playwright";

/**
 * Presses `trigger` and returns the file chooser it opens. The kit opens its picker with
 * `showPicker()` on a detached file input. Playwright's WebKit reports a chooser that `click()`
 * opens but not one that `showPicker()` opens, so on WebKit the page's `showPicker` on a file input
 * clicks it instead, which opens the same picker with the same `accept` and `multiple`.
 *
 * @param page - The consumer's page.
 * @param trigger - The element whose click opens the picker.
 * @param position - Where to click it, its center when left out.
 * @returns The chooser, to set files on.
 */
export async function openFileChooser(
  page: Page,
  trigger: Locator,
  position?: { readonly x: number; readonly y: number }
): Promise<FileChooser> {
  if (page.context().browser()?.browserType().name() === "webkit") {
    await page.evaluate(() => {
      HTMLInputElement.prototype.showPicker = function showPickerByClick(this: HTMLInputElement) {
        this.click();
      };
    });
  }
  const [chooser] = await Promise.all([
    page.waitForEvent("filechooser"),
    trigger.click(position === undefined ? {} : { position }),
  ]);
  return chooser;
}
