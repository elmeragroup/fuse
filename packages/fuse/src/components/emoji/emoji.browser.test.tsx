import { describe, expect, it } from "vitest";
import { page } from "vitest/browser";

import "../../../dist/styles.css";
import { renderThemed } from "../../../test/themed-browser-render";
import { Emoji } from "./emoji";

/** Each face emits `data-slot="emoji"` on the svg. */
function slotSvg(): SVGElement {
  const element = document.querySelector('[data-slot="emoji"]');
  if (!(element instanceof SVGElement)) {
    throw new Error('expected an svg with data-slot="emoji"');
  }
  return element;
}

function labeledFace(name: string): SVGElement {
  const element = page.getByRole("img", { name, exact: true }).element();
  if (!(element instanceof SVGElement)) {
    throw new Error(`expected an svg named ${name}`);
  }
  return element;
}

describe("Emoji", () => {
  it("is found by role=img when label is set and drops aria-hidden", () => {
    renderThemed(<Emoji.PartyingFace label="Very satisfied" />);
    const svg = labeledFace("Very satisfied");
    expect(svg.getAttribute("role")).toBe("img");
    expect(svg.getAttribute("aria-label")).toBe("Very satisfied");
    expect(svg.getAttribute("aria-hidden")).toBeNull();
    expect(svg.getAttribute("focusable")).toBe("false");
  });

  it.each([
    ["undefined", undefined, null],
    ['"false"', "false", "false"],
  ] as const)(
    "lets a consumer aria-hidden=%s on the spread override the default",
    (_label, ariaHidden, expected) => {
      renderThemed(<Emoji.NeutralFace aria-hidden={ariaHidden} />);
      expect(slotSvg().getAttribute("aria-hidden")).toBe(expected);
    }
  );
});

// Oracle: the `size-8` class's 2rem, 32px at the 16px root, and the `1em` default the `className`
// JSDoc states, 16px. Text that wraps beside the faces in a flex row must not squeeze them.
describe("Emoji layout", () => {
  it("keeps a sized and an unsized face's widths beside wrapping text in a flex row", () => {
    renderThemed(
      <div style={{ display: "flex", gap: 8, width: 320 }}>
        <Emoji.NeutralFace label="Sized" className="size-8" />
        <p>We could not read your meter this month, so this invoice uses an estimate of your use.</p>
        <Emoji.PartyingFace label="Unsized" />
      </div>
    );
    const widths = ["Sized", "Unsized"].map((name) => labeledFace(name).getBoundingClientRect().width);
    expect(widths).toEqual([32, 16]);
  });

  // Oracle: the face's own `width` and `height` attributes, 24, as a native svg draws them.
  it("keeps the size a face's width and height attributes set beside wrapping text", () => {
    renderThemed(
      <div style={{ display: "flex", gap: 8, width: 320 }}>
        <Emoji.NeutralFace label="Attributes" width={24} height={24} />
        <p>We could not read your meter this month, so this invoice uses an estimate of your use.</p>
      </div>
    );
    const box = labeledFace("Attributes").getBoundingClientRect();
    expect([box.width, box.height]).toEqual([24, 24]);
  });
});
