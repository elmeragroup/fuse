import { describe, expect, it } from "vitest";
import { page } from "vitest/browser";

import "../../../dist/styles.css";
import "../../../dist/themes.css";
import {
  cssVarColor,
  fkasBranded,
  fkasPrivate,
  px,
  renderThemed,
  roleNamed,
  stampDensity,
  textNamed,
} from "../../../test/themed-browser-render";
import { ThemeScope } from "../../theme";
import { Span } from "../span/span";
import { Text } from "./text";

const WIDGET_ROLES = ["button", "link", "textbox", "checkbox", "radio", "listitem", "heading"] as const;

describe("Text", () => {
  it("renders a p by default with data-slot=text and no widget role", () => {
    renderThemed(<Text>March usage is estimated.</Text>);
    const paragraph = textNamed("March usage is estimated.");
    expect(paragraph.tagName).toBe("P");
    expect(paragraph.getAttribute("data-slot")).toBe("text");
    expect(paragraph.getAttribute("role")).toBeNull();
    expect(paragraph.getAttribute("tabindex")).toBeNull();
    for (const role of WIDGET_ROLES) {
      expect(page.getByRole(role).query(), role).toBeNull();
    }
  });

  it('renders a span when elementType is "span"', () => {
    renderThemed(<Text elementType="span">Inline note</Text>);
    const span = textNamed("Inline note");
    expect(span.tagName).toBe("SPAN");
    expect(span.getAttribute("data-slot")).toBe("text");
    expect(page.getByRole("paragraph").query()).toBeNull();
  });

  it("resolves destructive onto text-error and success onto text-success", () => {
    renderThemed(
      <>
        <Text variant="destructive">Canceled</Text>
        <Text variant="success">Delivered</Text>
      </>
    );
    const canceled = textNamed("Canceled");
    expect(getComputedStyle(canceled).color).toBe(cssVarColor(canceled, "--error"));
    expect(getComputedStyle(textNamed("Delivered")).color).toBe(
      cssVarColor(textNamed("Delivered"), "--success")
    );
  });

  describe("descendant line height", () => {
    // The document is dense unless a test stamps it: the default size is 14/20, and sm 12/16.
    function lineHeightOf(element: HTMLElement): number {
      return px(getComputedStyle(element).lineHeight);
    }

    function fontSizeOf(element: HTMLElement): number {
      return px(getComputedStyle(element).fontSize);
    }

    it("carries the Text's line height to a child paragraph and a link", () => {
      // An explicit relaxed leading, 14 × 1.625 = 22.75px when dense, which no Tailwind size's own
      // line height equals, so a child that took its size class's line height would show.
      renderThemed(
        <Text elementType="div" leading="relaxed">
          <p>Relaxed child.</p>
          Read the <a href="#terms">terms</a>
        </Text>
      );
      expect(lineHeightOf(textNamed("Relaxed child."))).toBe(22.75);
      expect(fontSizeOf(textNamed("Relaxed child."))).toBe(14);
      expect(lineHeightOf(roleNamed("link", "terms"))).toBe(22.75);
    });

    it("carries the resolved size through a Span and a size override through to the child", () => {
      const sizes = ["xs", "sm", "default", "lg", "xl", "2xl"] as const;
      renderThemed(
        <>
          {sizes.map((size) => (
            <Text key={size} size={size}>
              <Span>
                <strong>{size}</strong>
              </Span>
            </Text>
          ))}
          <Text className="text-base">
            <strong>Today</strong>
          </Text>
          <Text size="lg" className="text-lg">
            <strong>Tomorrow</strong>
          </Text>
        </>
      );
      // The nested Span keeps snug leading. Tailwind's text-base and text-lg are fixed.
      for (const [density, nested, snug] of [
        ["dense", [12, 12, 14, 16, 20, 24], 22],
        ["comfortable", [12, 14, 16, 18, 20, 24], 24.75],
      ] as const) {
        stampDensity(density);
        expect(
          sizes.map((name) => fontSizeOf(textNamed(name))),
          density
        ).toEqual(nested);
        expect(lineHeightOf(textNamed("lg"))).toBe(snug);
        expect(fontSizeOf(textNamed("Today"))).toBe(16);
        expect(fontSizeOf(textNamed("Tomorrow"))).toBe(18);
      }
    });

    it("still forces a descendant's own size class onto the Text's size", () => {
      renderThemed(
        <Text size="sm">
          Small with <span className="text-lg">a large class</span>
        </Text>
      );
      // size sm is 12px when dense; the descendant arm wins over the child's text-lg (18px).
      expect(fontSizeOf(textNamed("a large class"))).toBe(12);
    });
  });

  /**
   * Body sizes and line heights in px from the agreed type scale at a 16px root.
   */
  describe("body type", () => {
    const BODY = {
      dense: { sm: [12, 16], default: [14, 20], lg: [16, 24], xs: [12, 16] },
      comfortable: { sm: [14, 20], default: [16, 24], lg: [18, 28], xs: [12, 16] },
    } as const;

    function SizedTexts({ prefix }: { prefix: string }) {
      return (
        <>
          {(["xs", "sm", "default", "lg"] as const).map((size) => (
            <Text key={size} size={size}>{`${prefix} ${size}`}</Text>
          ))}
        </>
      );
    }

    /** A Text's laid-out font size and line height, in px. */
    function typeNamed(name: string): readonly [number, number] {
      const style = getComputedStyle(textNamed(name));
      return [px(style.fontSize), px(style.lineHeight)];
    }

    it("sets body type from the density in neutral and branded themes, in light and dark", () => {
      renderThemed(
        <>
          <SizedTexts prefix="Neutral" />
          <ThemeScope theme={fkasBranded}>
            <SizedTexts prefix="Branded" />
          </ThemeScope>
          <div data-theme="dark">
            <ThemeScope theme={fkasPrivate}>
              <SizedTexts prefix="Dark neutral" />
            </ThemeScope>
            <ThemeScope theme={fkasBranded}>
              <SizedTexts prefix="Dark branded" />
            </ThemeScope>
          </div>
        </>
      );
      for (const density of ["dense", "comfortable"] as const) {
        stampDensity(density);
        for (const prefix of ["Neutral", "Branded", "Dark neutral", "Dark branded"]) {
          for (const size of ["xs", "sm", "default", "lg"] as const) {
            expect(getComputedStyle(textNamed(`${prefix} ${size}`)).fontWeight).toBe("400");
            expect(typeNamed(`${prefix} ${size}`), `${density} ${prefix} ${size}`).toEqual(
              BODY[density][size]
            );
          }
        }
      }
    });

    it("lets an explicit leading or a className leading replace the line height", () => {
      renderThemed(
        <ThemeScope theme={fkasBranded}>
          <Text leading="snug" size="lg">
            Snug prop
          </Text>
          <Text leading="relaxed">Relaxed prop</Text>
          <Text className="leading-tight">Tight class</Text>
        </ThemeScope>
      );
      // Dense: snug 16 × 1.375 = 22, relaxed 14 × 1.625 = 22.75, tight 14 × 1.25 = 17.5.
      expect(typeNamed("Snug prop")[1]).toBe(22);
      expect(typeNamed("Relaxed prop")[1]).toBe(22.75);
      expect(typeNamed("Tight class")[1]).toBe(17.5);
    });
  });
});
