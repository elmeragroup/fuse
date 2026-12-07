import { describe, expect, it, vi } from "vitest";

import "../src/standalone.css";
import { mountArtwork, mountDefs } from "./fixtures/effect-fixtures";
import { renderArtworkOracle, renderDefsOracle } from "./fixtures/react-fixtures";

// Unit under test: fuse-effect's icons, logos, emoji and illustration, drawn from core's data.
// Oracle: React Fuse's DOM for the same artwork, whose markup `markup-oracle.test.ts` holds to its
// pre-core output. Element by element, the two must agree in tag, attributes and their order, and
// children; ids may differ only in each instance's key, so both sides number their ids by first
// appearance, and a `style` compares last, as the browser reads it.

/** An element's markup with its ids numbered by first appearance and its styles as the browser reads them. */
function canonical(root: Element): string {
  const ids = new Map<string, string>();
  const named = (id: string) => {
    const known = ids.get(id);
    if (known !== undefined) return known;
    const next = `id${String(ids.size)}`;
    ids.set(id, next);
    return next;
  };
  const clone = root.cloneNode(true);
  if (!(clone instanceof Element)) throw new Error("Expected an element");
  for (const element of [clone, ...clone.querySelectorAll("*")]) {
    for (const attribute of [...element.attributes]) {
      if (attribute.name === "id") element.setAttribute("id", named(attribute.value));
      else if (attribute.name === "style" && element instanceof SVGElement) {
        // React's client writes `style` through the style object after the other attributes, so
        // the style compares last, as the browser reads it.
        const declarations = element.style.cssText;
        element.removeAttribute("style");
        element.setAttribute("style", declarations);
      } else if (attribute.value.includes("url(#")) {
        element.setAttribute(
          attribute.name,
          attribute.value.replaceAll(/url\(#([^)]+)\)/gu, (_match, id: string) => `url(#${named(id)})`)
        );
      }
    }
  }
  return clone.outerHTML;
}

const children = (root: Element | null): string[] => {
  if (root === null) throw new Error("Expected the artwork");
  return [...root.children].map(canonical);
};

describe("artwork", () => {
  it("draws each icon, logo, emoji and illustration as React Fuse does", async () => {
    const oracle = renderArtworkOracle();
    const { host } = mountArtwork();
    await vi.waitFor(() => {
      expect(host.querySelector('[data-testid="artwork"]')?.children.length).toBe(10);
    });
    const effect = children(host.querySelector('[data-testid="artwork"]'));
    const react = children(oracle.host.querySelector('[data-testid="artwork"]'));
    expect(effect).toHaveLength(react.length);
    react.forEach((markup, index) => {
      expect(effect[index], `artwork ${String(index)}`).toBe(markup);
    });
  });

  it("gives every drawn instance of a drawing that defines ids ids of its own, on both sides", async () => {
    const oracle = renderDefsOracle(true);
    const { host } = mountDefs(true);
    await vi.waitFor(() => {
      expect(host.querySelector('[data-testid="defs"]')?.children.length).toBe(3);
    });
    for (const side of [oracle.host, host]) {
      const ids = [...side.querySelectorAll("[id]")].map((element) => element.id);
      expect(new Set(ids).size, "every id once").toBe(ids.length);
      for (const svg of side.querySelectorAll("svg")) {
        const own = new Set([...svg.querySelectorAll("[id]")].map((element) => element.id));
        for (const element of svg.querySelectorAll("*")) {
          for (const attribute of element.attributes) {
            for (const [, id] of attribute.value.matchAll(/url\(#([^)]+)\)/gu)) {
              expect(own.has(id ?? ""), `url(#${String(id)}) inside its own svg`).toBe(true);
            }
          }
        }
      }
    }
  });
});
