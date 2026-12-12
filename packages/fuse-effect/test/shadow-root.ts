export { shadowRoot } from "../../fuse/test/shadow-root";

/** The element in `tree` matched by `selector` whose text is `text`. */
export function byText(tree: ParentNode, selector: string, text: string): HTMLElement {
  const found = Array.from(tree.querySelectorAll<HTMLElement>(selector)).find(
    (element) => element.textContent.trim() === text
  );
  if (found === undefined) throw new Error(`Expected ${selector} "${text}"`);
  return found;
}
