/**
 * Counts the lines a word renders on inside an element. The oracle is the rendered text, read
 * through a DOM `Range` over the word: a range inside one text node returns one client rect per
 * line box it crosses, so a word split across lines returns more than one.
 *
 * @param element - The element whose text holds the word.
 * @param word - The word to measure, matched at its first occurrence in one text node.
 * @returns The number of lines the word spans.
 * @throws When no text node in `element` holds `word`, which is a broken fixture.
 */
export function wordLineCount(element: Element, word: string): number {
  const walker = document.createTreeWalker(element, NodeFilter.SHOW_TEXT);
  for (let node = walker.nextNode(); node !== null; node = walker.nextNode()) {
    const start = node.textContent?.indexOf(word) ?? -1;
    if (start >= 0) {
      const range = document.createRange();
      range.setStart(node, start);
      range.setEnd(node, start + word.length);
      return range.getClientRects().length;
    }
  }
  throw new Error(`No text node holds "${word}"`);
}
