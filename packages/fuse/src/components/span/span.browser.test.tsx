import { describe, expect, it } from "vitest";
import { page } from "vitest/browser";

import "../../../dist/styles.css";
import "../../../dist/themes.css";
import {
  cssVarColor,
  fkasBranded,
  px,
  renderThemed,
  stampDensity,
} from "../../../test/themed-browser-render";
import { ThemeScope } from "../../theme";
import { Span } from "./span";

const WIDGET_ROLES = ["button", "link", "textbox", "checkbox", "radio", "listitem", "heading"] as const;

function spanNamed(name: string): HTMLElement {
  const element = page.getByText(name, { exact: true }).element();
  if (!(element instanceof HTMLElement)) {
    throw new Error(`expected an element labelled ${name}`);
  }
  return element;
}

describe("Span", () => {
  it("adds truncate and lets a className override win over the recipe", () => {
    renderThemed(
      <>
        <Span truncate>very-long-inline-value</Span>
        <Span className="text-muted-foreground">Override</Span>
      </>
    );
    const truncated = spanNamed("very-long-inline-value");
    expect(getComputedStyle(truncated).overflow).toBe("hidden");
    expect(getComputedStyle(truncated).textOverflow).toBe("ellipsis");
    const override = spanNamed("Override");
    expect(getComputedStyle(override).color).toBe(cssVarColor(override, "--muted-foreground"));
  });

  it("renders a span with data-slot=span and no widget role, or the render element with merged recipe classes", () => {
    renderThemed(
      <>
        <Span>4 of 12</Span>
        <Span variant="muted" size="sm" render={<strong />}>
          Continue as strong
        </Span>
      </>
    );
    const span = spanNamed("4 of 12");
    expect(span.tagName).toBe("SPAN");
    expect(span.getAttribute("data-slot")).toBe("span");
    expect(span.getAttribute("role")).toBeNull();
    expect(span.getAttribute("tabindex")).toBeNull();
    for (const role of WIDGET_ROLES) {
      expect(page.getByRole(role).query(), role).toBeNull();
    }
    const strong = spanNamed("Continue as strong");
    expect(strong.tagName).toBe("STRONG");
    expect(strong.getAttribute("data-slot")).toBe("span");
    expect(getComputedStyle(strong).color).toBe(cssVarColor(strong, "--muted-foreground"));
    // size sm is Body small, 12px when the document is dense.
    expect(px(getComputedStyle(strong).fontSize)).toBe(12);
  });

  it("takes the body font size at each density and stays snug instead of taking the body line height", () => {
    renderThemed(
      <ThemeScope theme={fkasBranded}>
        <Span size="sm">Small branded</Span>
        <Span>Default branded</Span>
        <Span size="lg">Large branded</Span>
      </ThemeScope>
    );
    // Font sizes: Body small and Body follow density, 12 and 14px dense, 14 and 16px comfortable,
    // and lg is 18px at both. Line heights: snug, 1.375 times the size, not the body line height.
    const EXPECTED = {
      dense: { small: [12, 16.5], default: [14, 19.25], large: [18, 24.75] },
      comfortable: { small: [14, 19.25], default: [16, 22], large: [18, 24.75] },
    } as const;
    for (const density of ["dense", "comfortable"] as const) {
      stampDensity(density);
      for (const [name, size] of [
        ["Small branded", "small"],
        ["Default branded", "default"],
        ["Large branded", "large"],
      ] as const) {
        const style = getComputedStyle(spanNamed(name));
        expect([px(style.fontSize), px(style.lineHeight)], `${density} ${name}`).toEqual(
          EXPECTED[density][size]
        );
      }
    }
  });
});
