import { describe, expect, it, onTestFinished } from "vitest";
import { commands } from "vitest/browser";

import { hasFocus } from "@elmeragroup/fuse-core/dom/active-element";
import {
  containsAcrossShadowRoots,
  documentOrder,
  isElement,
  isFocusRoot,
  isHTMLElement,
  isNode,
  isText,
  rootNodeChain,
  windowOf,
} from "@elmeragroup/fuse-core/dom/dom-node";
import { isPressClick } from "@elmeragroup/fuse-core/dom/press-release";

/** A same-origin frame's document, whose nodes belong to the frame's realm. */
function frameDocument(): Document {
  const frame = document.createElement("iframe");
  document.body.append(frame);
  onTestFinished(() => {
    frame.remove();
  });
  const frameDoc = frame.contentDocument;
  if (frameDoc === null) {
    throw new Error("expected a same-origin frame document");
  }
  return frameDoc;
}

describe("document order", () => {
  it.each(["open", "closed"] as const)(
    "follows slots in a %s root and keeps each document together",
    (mode) => {
      const frame = frameDocument();
      const host = document.createElement("div");
      document.body.append(host);
      onTestFinished(() => {
        host.remove();
      });
      const root = host.attachShadow({ mode });
      const first = document.createElement("slot");
      first.name = "first";
      const middle = document.createElement("span");
      const last = document.createElement("slot");
      root.append(first, middle, last);
      const late = document.createElement("span");
      const early = document.createElement("div");
      early.slot = "first";
      host.append(late, early);
      const nested = document.createElement("span");
      early.attachShadow({ mode: "closed" }).append(nested);
      const foreign = frame.createElement("span");
      frame.body.append(foreign);
      const nodes = [late, foreign, middle, nested, early, host, frame.body];
      const order = (input: readonly HTMLElement[]) =>
        documentOrder(input).map((node) => nodes.indexOf(node));
      // Either document can come first. Neither can split the other, even on a second sort.
      const local = [host, early, nested, middle, late].map((node) => nodes.indexOf(node));
      const remote = [frame.body, foreign].map((node) => nodes.indexOf(node));
      const ordered = order(nodes);
      expect([
        [...local, ...remote],
        [...remote, ...local],
      ]).toContainEqual(ordered);
      expect(order(nodes.toReversed())).toEqual(ordered);
    }
  );
});

describe("realm-independent DOM checks", () => {
  it("recognize nodes, HTML elements and focus roots from another realm", () => {
    const frameDoc = frameDocument();
    const button = frameDoc.createElement("button");
    const host = frameDoc.createElement("div");
    frameDoc.body.append(button, host);
    const shadow = host.attachShadow({ mode: "open" });

    // The premise: this window's constructors miss the frame's nodes.
    expect(button instanceof HTMLElement).toBe(false);
    expect(isNode(button)).toBe(true);
    expect(isHTMLElement(button)).toBe(true);
    expect(button instanceof Element).toBe(false);
    expect(isElement(button)).toBe(true);
    expect(isElement(frameDoc.createElementNS("http://www.w3.org/2000/svg", "svg"))).toBe(true);
    expect(isFocusRoot(frameDoc)).toBe(true);
    expect(isFocusRoot(shadow)).toBe(true);

    button.focus();
    expect(frameDoc.activeElement).toBe(button);
    expect(hasFocus(button)).toBe(true);
  });

  it("tell a frame's text nodes and elements apart, and find the frame's own window", () => {
    const frameDoc = frameDocument();
    const text = frameDoc.createTextNode("x");
    const paragraph = frameDoc.createElement("p");
    frameDoc.body.append(paragraph, text);

    // The premise: this window's constructors miss the frame's nodes.
    expect(text instanceof Text).toBe(false);
    expect(paragraph instanceof Element).toBe(false);
    expect([isText(text), isElement(text), isText(paragraph), isElement(paragraph)]).toEqual([
      true,
      false,
      false,
      true,
    ]);
    expect(windowOf(paragraph)).toBe(frameDoc.defaultView);
    expect(windowOf(frameDoc)).toBe(frameDoc.defaultView);
    expect(windowOf(paragraph)).not.toBe(window);
    expect(windowOf(document.body)).toBe(window);
  });

  it("checks the pointer id of a trusted mouse click in a same-origin frame", async () => {
    const frameDoc = frameDocument();
    const frame = frameDoc.defaultView?.frameElement;
    if (frame === null || frame === undefined) throw new Error("expected the frame");
    const button = frameDoc.createElement("button");
    button.textContent = "Click";
    frameDoc.body.append(button);
    const owner = frame.getBoundingClientRect();
    const box = button.getBoundingClientRect();
    let match: boolean | undefined;
    button.addEventListener("click", (click) => {
      if (!click.isTrusted || !("pointerId" in click)) return;
      match = isPressClick({ pointerType: "mouse", pointerId: click.pointerId + 1, path: [button] }, click);
    });
    await commands.movePointerTo(
      owner.left + frame.clientLeft + box.left + box.width / 2,
      owner.top + frame.clientTop + box.top + box.height / 2
    );
    await commands.pointerDown();
    await commands.pointerUp();
    expect(match).toBe(false);
  });

  it("reject what is not a node, an HTML element or a focus root", () => {
    const frameDoc = frameDocument();
    const text = frameDoc.createTextNode("x");
    const svg = frameDoc.createElementNS("http://www.w3.org/2000/svg", "svg");
    expect(isNode(window)).toBe(false);
    expect(isNode(null)).toBe(false);
    expect(isElement(text)).toBe(false);
    expect(isElement(frameDoc)).toBe(false);
    expect(isElement(null)).toBe(false);
    expect(isHTMLElement(text)).toBe(false);
    expect(isHTMLElement(svg)).toBe(false);
    expect(isFocusRoot(frameDoc.createDocumentFragment())).toBe(false);
    expect(isFocusRoot(frameDoc.body)).toBe(false);
  });
});

describe("containsAcrossShadowRoots", () => {
  it("finds a node through nested shadow roots, open and closed, and nowhere else", () => {
    // outer holds host, whose open shadow root holds an inner host, whose closed shadow root holds
    // the field. A sibling sits beside outer.
    const outer = document.createElement("div");
    const sibling = document.createElement("div");
    const host = document.createElement("div");
    outer.append(host);
    document.body.append(outer, sibling);
    onTestFinished(() => {
      outer.remove();
      sibling.remove();
    });
    const innerHost = document.createElement("span");
    host.attachShadow({ mode: "open" }).append(innerHost);
    const field = document.createElement("input");
    innerHost.attachShadow({ mode: "closed" }).append(field);

    // The premise: a plain `contains` stops at the first shadow root.
    expect(outer.contains(field)).toBe(false);
    expect(containsAcrossShadowRoots(outer, field)).toBe(true);
    expect(containsAcrossShadowRoots(host, field)).toBe(true);
    expect(containsAcrossShadowRoots(innerHost, field)).toBe(true);
    expect(containsAcrossShadowRoots(outer, outer)).toBe(true);
    expect(containsAcrossShadowRoots(sibling, field)).toBe(false);
    expect(containsAcrossShadowRoots(field, outer)).toBe(false);
  });
});

describe("in a document that names an element `host`", () => {
  /**
   * A frame whose document holds `<form name="host">`, so `"host" in frameDoc` is true, and a
   * field in a shadow root beside the form. The form's `getRootNode` throws, so a walk that steps
   * from the document to its named `host` fails instead of hanging the browser.
   */
  function namedHostDocument() {
    const frameDoc = frameDocument();
    const form = frameDoc.createElement("form");
    form.name = "host";
    const shadowHost = frameDoc.createElement("div");
    frameDoc.body.append(form, shadowHost);
    const shadow = shadowHost.attachShadow({ mode: "open" });
    const field = frameDoc.createElement("input");
    shadow.append(field);
    form.getRootNode = () => {
      throw new Error("walked from the document to its named host");
    };
    // The premise: the document's named-property getter answers `host` with the form.
    expect(frameDoc).toHaveProperty("host", form);
    return { frameDoc, form, shadowHost, shadow, field };
  }

  it("ends the root node chain at the document", () => {
    const { frameDoc, shadowHost, shadow, field } = namedHostDocument();

    expect(rootNodeChain(field)).toEqual([
      { root: shadow, innerHost: undefined },
      { root: frameDoc, innerHost: shadowHost },
    ]);
  });

  it("finds a node only in the element that holds it, not in the one that holds the form", () => {
    const { frameDoc, form, field } = namedHostDocument();
    const wrapper = frameDoc.createElement("div");
    frameDoc.body.append(wrapper);
    wrapper.append(form);

    expect(containsAcrossShadowRoots(wrapper, field)).toBe(false);
    expect(containsAcrossShadowRoots(frameDoc.body, field)).toBe(true);
  });
});
