/**
 * DOM type checks that hold across realms. `instanceof HTMLElement` compares against the running
 * window's constructor, so it is false for a node in a same-origin iframe that this window's React
 * renders into through a portal. These read the node type, or the node's own window.
 */

/**
 * Whether a value, such as an event target or a mount's host, is a DOM node, from any realm.
 *
 * @param target - The value.
 * @returns `true` for a node.
 */
// oxlint-disable-next-line anti-slop/no-unknown-parameters -- the realm checks are the parse boundary for an Effect UI mount's host, which `Mount.make` types as `unknown`
export function isNode(target: unknown): target is Node {
  // oxlint-disable-next-line anti-slop/no-runtime-typeof -- the realm checks are the parse boundary for an Effect UI mount's host, which `Mount.make` types as `unknown`
  return typeof target === "object" && target !== null && "nodeType" in target;
}

/**
 * Whether an event target is an HTML element, checked against its own window's constructor.
 *
 * @param target - The event target.
 * @returns `true` for an HTML element.
 */
// oxlint-disable-next-line anti-slop/no-unknown-parameters -- the realm checks are the parse boundary for an Effect UI mount's host, which `Mount.make` types as `unknown`
export function isHTMLElement(target: unknown): target is HTMLElement {
  if (!isNode(target) || target.nodeType !== Node.ELEMENT_NODE) {
    return false;
  }
  const view = target.ownerDocument?.defaultView;
  return view !== null && view !== undefined && target instanceof view.HTMLElement;
}

/**
 * Whether an event target is an HTML element with the given tag, such as an `<input>`, from any
 * realm. It reads the element's own window, as `isHTMLElement` does, then its local name.
 *
 * @param target - The event target.
 * @param tag - The element's tag, in lower case.
 * @returns `true` for an HTML element with that tag.
 */
export function isHTMLElementNamed<K extends keyof HTMLElementTagNameMap>(
  // oxlint-disable-next-line anti-slop/no-unknown-parameters -- the realm checks are the parse boundary for an Effect UI mount's host, which `Mount.make` types as `unknown`
  target: unknown,
  tag: K
): target is HTMLElementTagNameMap[K] {
  return isHTMLElement(target) && target.localName === tag;
}

/**
 * Whether an event target is an SVG element, from any realm. It reads the element's own window, as
 * `isHTMLElement` does.
 *
 * @param target - The event target, such as a node.
 * @returns `true` for an SVG element.
 */
// oxlint-disable-next-line anti-slop/no-unknown-parameters -- the realm checks are the parse boundary for an Effect UI mount's host, which `Mount.make` types as `unknown`
export function isSVGElement(target: unknown): target is SVGElement {
  if (!isNode(target) || target.nodeType !== Node.ELEMENT_NODE) return false;
  const view = target.ownerDocument?.defaultView;
  return view !== null && view !== undefined && target instanceof view.SVGElement;
}

/**
 * Whether an event target is an SVG element with the given tag, such as a `<g>`, from any realm. It
 * reads the element's own window, as `isHTMLElement` does, then its local name.
 *
 * @param target - The event target, such as a node.
 * @param tag - The element's tag.
 * @returns `true` for an SVG element with that tag.
 */
export function isSVGElementNamed<K extends keyof SVGElementTagNameMap>(
  // oxlint-disable-next-line anti-slop/no-unknown-parameters -- the realm checks are the parse boundary for an Effect UI mount's host, which `Mount.make` types as `unknown`
  target: unknown,
  tag: K
): target is SVGElementTagNameMap[K] {
  if (!isNode(target) || target.nodeType !== Node.ELEMENT_NODE) return false;
  const view = target.ownerDocument?.defaultView;
  return view !== null && view !== undefined && target instanceof view.SVGElement && target.localName === tag;
}

/**
 * Whether a node is a document or a shadow root, the two roots that report `activeElement`.
 *
 * @param node - A node, such as the result of `getRootNode()`.
 * @returns `true` for a document or a shadow root.
 */
export function isFocusRoot(node: Node): node is Document | ShadowRoot {
  return isDocument(node) || isShadowRoot(node);
}

/**
 * Whether a node is a shadow root, from any realm. Reads the node type before `host`, because a
 * document that exposes a `host` property through named access, as it does for one
 * `<form name="host">`, answers `host` too. A root walk that took that document for a shadow root
 * would step to its `host` and back to the document without end, throw when two elements make
 * `host` an `HTMLCollection`, or count a node outside an element as inside it when that element
 * holds the `host` element.
 *
 * @param node - A node, such as the result of `getRootNode()`.
 * @returns `true` for a shadow root.
 */
export function isShadowRoot(node: Node): node is ShadowRoot {
  // oxlint-disable-next-line fuse/no-host-in-check -- the node type check before it rules out a document
  return node.nodeType === Node.DOCUMENT_FRAGMENT_NODE && "host" in node;
}

/**
 * A root node an event may cross on its way to a node, and the host of the next root node in,
 * whose tree only a listener on that inner root sees into.
 */
export type RootNodeLink = { readonly root: Document | ShadowRoot; readonly innerHost: Element | undefined };

/**
 * The root nodes from the one holding `node` out to its document, innermost first. The innermost
 * link has no `innerHost`; each outer one names the shadow host it holds the previous root through.
 *
 * @param node - The node whose root nodes to walk, such as a component's root element.
 * @returns The chain, empty for a node in no document or shadow root.
 */
export function rootNodeChain(node: Node): RootNodeLink[] {
  const chain: RootNodeLink[] = [];
  let current: Node = node;
  let innerHost: Element | undefined;
  for (;;) {
    const root = current.getRootNode();
    if (!isFocusRoot(root)) {
      return chain;
    }
    chain.push({ root, innerHost });
    if (!isShadowRoot(root)) {
      return chain;
    }
    innerHost = root.host;
    current = root.host;
  }
}

/**
 * Whether `node` is inside `element`, or inside a shadow root hosted there, at any depth. A plain
 * `contains` stops at a shadow root, such as one a custom control renders into.
 *
 * @param element - The element that may hold `node`.
 * @param node - The node to look for, such as the element that has focus.
 * @returns `true` when `node` is `element` or inside it.
 */
export function containsAcrossShadowRoots(element: Element, node: Node): boolean {
  let current: Node | null = node;
  while (current !== null) {
    if (element.contains(current)) {
      return true;
    }
    const root = current.getRootNode();
    current = isShadowRoot(root) ? root.host : null;
  }
  return false;
}

/**
 * Compares two nodes by document order, for sorting.
 *
 * @param left - One node.
 * @param right - The other node.
 * @returns A negative number when `left` comes first, a positive one otherwise.
 */
export function documentOrder(left: Node, right: Node): number {
  return left.compareDocumentPosition(right) & Node.DOCUMENT_POSITION_FOLLOWING ? -1 : 1;
}

/**
 * Whether a node is a text node, from any realm.
 *
 * @param node - A node.
 * @returns `true` for a text node.
 */
export function isText(node: Node): node is Text {
  return node.nodeType === Node.TEXT_NODE;
}

/**
 * Whether an event target is an element of any kind, such as HTML, SVG or MathML, from any realm.
 *
 * @param target - The event target, such as a node.
 * @returns `true` for an element.
 */
// oxlint-disable-next-line anti-slop/no-unknown-parameters -- the realm checks are the parse boundary for an Effect UI mount's host, which `Mount.make` types as `unknown`
export function isElement(target: unknown): target is Element {
  return isNode(target) && target.nodeType === Node.ELEMENT_NODE;
}

/**
 * The window a node belongs to: a same-origin frame's own for a node in the frame, so its
 * computed styles, observers, frames and constructors are the ones that see it.
 *
 * @param node - A node in a document with a window.
 * @returns The node's window.
 * @throws Error for a node whose document has no window, as one that was never attached does not.
 */
export function windowOf(node: Node): Window & typeof globalThis {
  const view = (node.ownerDocument ?? (isDocument(node) ? node : null))?.defaultView;
  if (view === null || view === undefined) throw new Error("expected a node in a document with a window");
  return view;
}

/**
 * The window that shows `document`, while one still does. Once a frame navigates, its window shows
 * another document, whose animation frames and timers reuse the ids the old one gave out, and
 * calling it throws after a cross-origin navigation. Keep the document, not the window, for an
 * animation frame that belongs to that document, and get its window from here each time the frame
 * is requested or canceled. When a same-origin document replaces a frame's initial `about:blank`,
 * the window keeps the listeners set on it. A pending timer may survive too. Chromium keeps it,
 * and WebKit drops it and may give its id out again. Remove a listener on the window with an
 * `AbortSignal`. Set a one-shot timer whose callback checks a variable that stopping clears, so a
 * callback that survives does nothing, and clear the timer only through the window this function
 * returns.
 *
 * @param document - The document the work was set up in, which may be a same-origin frame's.
 * @returns The window, or `null` once no window shows `document`.
 */
export function windowShowing(document: Document): (Window & typeof globalThis) | null {
  const view = document.defaultView;
  if (view === null) return null;
  try {
    return view.document === document ? view : null;
  } catch {
    return null;
  }
}

/** Whether a node is a document, from any realm. */
function isDocument(node: Node): node is Document {
  return node.nodeType === Node.DOCUMENT_NODE;
}

/**
 * Whether an event is an `InputEvent`, checked against the window of the node it was dispatched
 * on, so an event in a same-origin iframe that this window's React renders into still counts.
 *
 * @param event - The event.
 * @param node - The node the listener is on, whose window made the event.
 * @returns `true` for an input event.
 */
export function isInputEvent(event: Event, node: Node): event is InputEvent {
  const view = node.ownerDocument?.defaultView;
  return view !== null && view !== undefined && event instanceof view.InputEvent;
}

/**
 * Whether an event is a `KeyboardEvent`, checked against the window of the node it was dispatched
 * on, as `isInputEvent` checks.
 *
 * @param event - The event.
 * @param node - The node the listener is on, or its document, whose window made the event.
 * @returns `true` for a keyboard event.
 */
export function isKeyboardEvent(event: Event, node: Node): event is KeyboardEvent {
  const view = (isDocument(node) ? node : node.ownerDocument)?.defaultView;
  return view !== null && view !== undefined && event instanceof view.KeyboardEvent;
}

/**
 * Whether an event is a `PointerEvent`, checked against the window of the node it was dispatched
 * on, as `isInputEvent` checks.
 *
 * @param event - The event.
 * @param node - The node the listener is on, or its document, whose window made the event.
 * @returns `true` for a pointer event.
 */
export function isPointerEvent(event: Event, node: Node): event is PointerEvent {
  const view = (isDocument(node) ? node : node.ownerDocument)?.defaultView;
  return view !== null && view !== undefined && event instanceof view.PointerEvent;
}
