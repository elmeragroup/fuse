import { describe, expect, it } from "vitest";
import { page, userEvent } from "vitest/browser";

import "../../../dist/styles.css";
import "../../../dist/themes.css";
import { rgbAt, screenshotOf } from "../../../test/screenshot-pixels";
import {
  cssVarColor,
  fkasBranded,
  px,
  renderThemed,
  roleNamed,
  stampDensity,
} from "../../../test/themed-browser-render";
import { ThemeScope } from "../../theme";
import { Link } from "../link/link";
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
  it("lets a className override win over the recipe", () => {
    renderThemed(<Span className="text-muted-foreground">Override</Span>);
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
    // Span keeps its snug ratio of 1.375 at both densities.
    const EXPECTED = {
      dense: { small: [12, 16.5], default: [14, 19.25], large: [16, 22] },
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

  it("ends an overflowing Span in a painted ellipsis and keeps a Link's underline at leading none and 200% zoom", async () => {
    renderThemed(
      <div data-testid="host" style={{ zoom: 2, padding: "8px", width: "120px" }}>
        <Link href="#report">
          <Span truncate leading="none">
            <strong>{REPORT}</strong>
          </Span>
        </Link>
      </div>
    );
    const host = page.getByTestId("host").element();
    const span = host.querySelector("[data-slot=span]");
    if (span === null) throw new Error("expected the Span");
    // The text is wider than the 120px box, so the Span has to cut it.
    expect(span.scrollWidth).toBeGreaterThan(span.clientWidth);
    const { ellipsisInkHeight, underlinedColumns, box } = await truncationInk(host, span);
    // Unit under test: the paint of a truncating Span that holds the emphasis, as a Link's direct
    // child. Oracle for the ellipsis: its dots sit in a band about a tenth of the font size tall,
    // while a letter cut at the edge is most of it. The line height is the font size here, so a
    // quarter of the box's height separates the two.
    expect(ellipsisInkHeight).toBeGreaterThan(0);
    expect(ellipsisInkHeight).toBeLessThanOrEqual(box.height / 4);
    // Oracle for the underline: the text has no descenders, so the only ink in the strip under the
    // Span's box is the Link's underline, which runs the Span's width.
    expect(underlinedColumns).toBeGreaterThanOrEqual(box.width / 2);
  });

  it("scrolls a link that Tab focuses inside an overflowing truncating Span into its visible box", async () => {
    renderThemed(
      <div style={{ display: "flex", width: "120px" }}>
        <Span truncate>
          {"Order settled payment: "}
          <a href="#receipt">Receipt</a>
        </Span>
      </div>
    );
    const link = roleNamed("link", "Receipt");
    const span = link.parentElement;
    if (span === null) throw new Error("expected the Span");
    // The text is wider than the 120px row, so the link starts past the Span's visible edge.
    expect(span.scrollWidth).toBeGreaterThan(span.clientWidth);
    expect(box(link).left).toBeGreaterThanOrEqual(box(span).right);
    await userEvent.keyboard("{Tab}");
    await expect.element(link).toHaveFocus();
    // Oracle: the Span's own box is what the reader sees, so the focused link must overlap it.
    expect(box(link).left).toBeLessThan(box(span).right);
    expect(box(link).right).toBeGreaterThan(box(span).left);
  });
});

const box = (element: Element) => element.getBoundingClientRect();

const REPORT = "Annual results 2024 for the whole Nordic market";

/**
 * The ink a truncating Span paints, read from a screenshot of its host: the height of the ink at
 * the line's inline end, and the count of columns under the Span's box that hold ink.
 */
async function truncationInk(host: Element, span: Element) {
  const hostBox = host.getBoundingClientRect();
  const box = span.getBoundingClientRect();
  const shot = await screenshotOf(host);
  const ground = rgbAt(shot, [1, 1]);
  const inked = (column: number, row: number) =>
    rgbAt(shot, [column, row]).some((value, channel) => Math.abs(value - (ground[channel] ?? 0)) > 32);
  const range = (from: number, to: number) =>
    Array.from({ length: Math.max(0, to - from) }, (_, i) => from + i);
  const columns = range(Math.ceil(box.left - hostBox.left), Math.floor(box.right - hostBox.left));
  const rows = range(Math.ceil(box.top - hostBox.top), Math.floor(box.bottom - hostBox.top));
  const below = range(Math.ceil(box.bottom - hostBox.top), shot.height);
  const textColumns = columns.filter((column) => rows.some((row) => inked(column, row)));
  const end = Math.max(...textColumns);
  const endRows = rows.filter((row) =>
    textColumns.some((column) => column >= end - box.height / 4 && inked(column, row))
  );
  return {
    box,
    ellipsisInkHeight: endRows.length === 0 ? 0 : Math.max(...endRows) - Math.min(...endRows) + 1,
    underlinedColumns: columns.filter((column) => below.some((row) => inked(column, row))).length,
  };
}
