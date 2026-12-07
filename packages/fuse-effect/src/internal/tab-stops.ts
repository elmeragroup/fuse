/**
 * The navigation menu's one Tab-stop adapter: which elements Tab stops on, in what order, and
 * which element has focus, read in the element's own tree so that a menu inside a shadow root
 * works. Every Tab path in Fuse's navigation menus goes through it.
 *
 * It applies the kit's own filtering, from `effect/ui/kit`'s `internal/dom.ts` (effect 4.2.0),
 * which the package does not export: the same candidates, `tabindex` order, and the elements Tab
 * skips, so a Fuse step and a kit step agree on the page's order.
 */

/** The elements that can take focus from Tab, before their state is checked, as the kit lists them. */
const CANDIDATES = [
  "a[href]",
  "area[href]",
  "button",
  'input:not([type="hidden"])',
  "select",
  "textarea",
  "iframe",
  "summary",
  "details",
  "audio[controls]",
  "video[controls]",
  "[tabindex]",
  "[contenteditable]",
].join(",");

/** Content a closed `<details>` hides. Chromium still reports layout boxes for it, but Tab skips it. */
const COLLAPSED = "details:not([open]) > :not(summary:first-of-type)";

/**
 * The tree `node` is in: its shadow root, or its document, which also stands for a node that is not
 * connected.
 *
 * @param node - The node.
 * @returns The shadow root or the document.
 */
export const treeOf = (node: Node): Document | ShadowRoot => {
  const root = node.getRootNode();
  return isFocusRoot(root) ? root : (node.ownerDocument ?? document);
};

/**
 * The radios of a named group in `radio`'s tree, a form's radios outside it included, or none for
 * an element that is not a named radio.
 */
const radioGroup = (radio: HTMLInputElement): ReadonlyArray<HTMLInputElement> =>
  radio.localName !== "input" || radio.type !== "radio" || radio.name === ""
    ? []
    : Array.from(treeOf(radio).querySelectorAll<HTMLInputElement>('input[type="radio"]')).filter(
        (other) => other.name === radio.name && other.form === radio.form
      );

/** An unchecked radio Tab skips: one in a named group that has a checked radio, or not its first. */
const skippedRadio = (element: HTMLElement): boolean => {
  if (!isHTMLElementNamed(element, "input") || element.checked) return false;
  const group = radioGroup(element);
  return group.length > 0 && (group.some((other) => other.checked) || group[0] !== element);
};

/** Whether `element` can take focus: connected, rendered, visible, enabled, not inert or collapsed. */
const focusable = (element: HTMLElement): boolean =>
  element.isConnected &&
  element.getClientRects().length > 0 &&
  element.closest(COLLAPSED) === null &&
  !element.matches(":disabled") &&
  element.closest("[inert]") === null &&
  element.ownerDocument.defaultView?.getComputedStyle(element).visibility !== "hidden";

/**
 * Where Tab puts `element`: its `tabIndex`, except that an editing host and a `<details>` without a
 * summary are stops, though Chromium reports -1 for both.
 */
const tabOrder = (element: HTMLElement): number => {
  if (element.hasAttribute("tabindex")) return element.tabIndex;
  const host =
    element.localName === "details"
      ? element.querySelector(":scope > summary") === null
      : element.isContentEditable && element.parentElement?.isContentEditable !== true;
  return host ? 0 : element.tabIndex;
};

/**
 * The Tab stops inside `root`, in Tab order: a positive `tabindex` first, then document order. A
 * link counts as a stop, as the kit and Base UI's focus guards treat it, though WebKit's Tab skips
 * links unless the reader turns that on.
 *
 * @param root - The element, shadow root or document to search.
 * @returns The stops.
 */
export const tabStopsIn = (root: ParentNode): ReadonlyArray<HTMLElement> => {
  const found = Array.from(root.querySelectorAll<HTMLElement>(CANDIDATES)).filter(
    (element) => tabOrder(element) >= 0 && focusable(element) && !skippedRadio(element)
  );
  return [
    ...found.filter((element) => tabOrder(element) > 0).sort((a, b) => tabOrder(a) - tabOrder(b)),
    ...found.filter((element) => tabOrder(element) === 0),
  ];
};

/**
 * The element with focus as `node`'s tree sees it, followed into open shadow roots below it. In a
 * shadow root that focus has left, it is the document's.
 *
 * @param node - A node in the tree to read.
 * @returns The focused element, or `null`.
 */
export const focusedFrom = (node: Node): Element | null => {
  let active = treeOf(node).activeElement ?? node.ownerDocument?.activeElement ?? null;
  while (active?.shadowRoot?.activeElement != null) active = active.shadowRoot.activeElement;
  return active;
};
import { isFocusRoot, isHTMLElementNamed } from "@elmeragroup/fuse-core/dom/dom-node";
