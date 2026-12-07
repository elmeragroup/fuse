import type { FileChooser, Locator, Page } from "playwright";

/** How long the chooser may take to open after the click, Playwright's default timeout. */
const CHOOSER_TIMEOUT = 30_000;

/**
 * How long the click may take to land. It is shorter than `CHOOSER_TIMEOUT`, so a click that never
 * lands fails as a click, before the chooser's wait, which starts first, reports it as a missed
 * chooser.
 */
const CLICK_TIMEOUT = 10_000;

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
    page.waitForEvent("filechooser", { timeout: CHOOSER_TIMEOUT }),
    trigger.click(position === undefined ? { timeout: CLICK_TIMEOUT } : { position, timeout: CLICK_TIMEOUT }),
  ]);
  return chooser;
}
