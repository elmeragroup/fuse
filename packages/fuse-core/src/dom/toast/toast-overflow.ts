// A toast taller than its share of the window scrolls its content (#1571). The toast recipe caps the
// content so the toasts the stack shows and their gaps fit the window, and each renderer runs
// `watchToastOverflow` on the content while it is mounted.

import { regionOverflows, watchScrollStop } from "../scroll-stop";

/** What a toast's content element offers the marks: its attributes. */
export type ToastContentAttributes = Pick<Element, "hasAttribute" | "setAttribute" | "removeAttribute">;

/** The marks on a toast's content: `write` sets or clears them, `clear` removes what it added. */
export type ToastOverflowMarks = {
  readonly write: (scrolls: boolean) => void;
  readonly clear: () => void;
};

/**
 * The three attributes an overflowing toast's content carries: `data-scrolls`, `swipeIgnore` and
 * `tabindex="0"`. Which of them the content already has is read once, here, and those stay as the
 * consumer set them: the marks write and remove only the ones they add, so a consumer's own swipe
 * exclusion or `tabindex` survives a toast that fits, an overflow, a return to fitting and the stop.
 *
 * @param content - The toast's content.
 * @param swipeIgnore - The attribute that keeps the renderer's swipe from starting on an element.
 * @returns The marks.
 */
export function toastOverflowMarks(content: ToastContentAttributes, swipeIgnore: string): ToastOverflowMarks {
  const added = ["data-scrolls", swipeIgnore, "tabindex"].flatMap((name) =>
    content.hasAttribute(name) ? [] : [{ name, value: name === "tabindex" ? "0" : "" }]
  );
  const write = (scrolls: boolean): void => {
    for (const { name, value } of added) {
      if (scrolls) content.setAttribute(name, value);
      else content.removeAttribute(name);
    }
  };
  return { write, clear: () => write(false) };
}

/**
 * Makes a toast's content its scroll box only while its text overflows the recipe's cap. While it
 * overflows, the content has `data-scrolls`, which the recipe turns into `overflow-y: auto`, a
 * `tabindex="0"`, so a keyboard user can scroll it, and `swipeIgnore`, so a drag on it scrolls the
 * text instead of swiping the toast away. Once it fits again, all three go, and the toast swipes and
 * keeps its rects and Tab order as before. `toastOverflowMarks` keeps any of the three the content
 * carries of its own.
 *
 * The content stays a plain box while it fits, because a scroll container takes a touch's pan from
 * the toast and would stop a short toast from swiping.
 *
 * A renderer whose stack does not measure a toast again when only its content's box changes height,
 * as when the window's height or the number of shown toasts moves the cap, passes `onHeightChange`,
 * which runs in the frame the watch measures a new height, never for the first.
 *
 * @param content - The toast's content.
 * @param swipeIgnore - The attribute that keeps the renderer's swipe from starting on an element:
 *   `data-base-ui-swipe-ignore` for Base UI, `data-swipe-ignore` for the Effect kit.
 * @param onHeightChange - Runs when the content's box changes height after the first measure.
 * @returns A function that stops the watch and removes what it wrote.
 */
export function watchToastOverflow(
  content: HTMLElement,
  swipeIgnore: string,
  onHeightChange?: () => void
): () => void {
  const marks = toastOverflowMarks(content, swipeIgnore);
  let height: number | undefined;
  const overflows = (region: HTMLElement): boolean => {
    const next = region.clientHeight;
    if (height !== undefined && next !== height) onHeightChange?.();
    height = next;
    return regionOverflows(region);
  };
  const watch = watchScrollStop(content, marks.write, overflows);
  return () => {
    watch.stop();
    marks.clear();
  };
}
