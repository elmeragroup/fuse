import type { ComponentProps } from "react";

import { describe, expect, it } from "vitest";
import { page, userEvent } from "vitest/browser";

import { getOrThrow } from "@elmeragroup/color/result";
import * as Wcag from "@elmeragroup/color/wcag";

import "../../../dist/styles.css";
import "../../../dist/themes.css";
import {
  expectActivationCanceled,
  middleClickDefaultPrevented,
  resetHashAroundEach,
} from "../../../test/aria-disabled-activation";
import { assertFocusRingAtBothDensities } from "../../../test/assert-focus-ring";
import { toSrgb } from "../../../test/computed-srgb";
import { flightLazyElement } from "../../../test/flight-lazy-element";
import { expectIconBesideTextAsBoxScrolls } from "../../../test/link-scroll-icon";
import { paintedFill } from "../../../test/surface-paint";
import { fkasBranded, fkasPrivate, fkseBranded } from "../../../test/theme-fixtures";
import {
  computedContrast,
  cssVarColor,
  effectiveOpacity,
  px,
  renderThemed,
  roleNamed,
} from "../../../test/themed-browser-render";
import { ThemeScope } from "../../theme/theme-scope";
import { Link } from "./link";
import type { LinkProps } from "./link";

/** The underline thickness in px, or 0 while the link draws no underline. */
function underlinePx(element: HTMLElement): number {
  const style = getComputedStyle(element);
  return style.textDecorationLine.includes("underline") ? px(style.textDecorationThickness) : 0;
}

type LinkVariant = NonNullable<LinkProps["variant"]>;

/** Every Link color variant, keyed by itself so a variant added to the recipe fails the type check here. */
const LINK_VARIANTS = {
  default: "default",
  foreground: "foreground",
  primary: "primary",
  brand: "brand",
  muted: "muted",
  error: "error",
} as const satisfies { readonly [V in LinkVariant]: V };

/** The contrast of a link's text on the page's `--background`. */
function pageContrast(link: HTMLElement): number {
  return computedContrast(getComputedStyle(link).color, cssVarColor(link, "--background"));
}

/** The computed styles that tell a hovered `none` link from a resting one. */
function drawnLook(link: HTMLElement) {
  const style = getComputedStyle(link);
  return {
    color: style.color,
    opacity: style.opacity,
    textDecorationLine: style.textDecorationLine,
  };
}

/** A router link stand-in that marks its anchor, as React Router's and Next's links render one. */
function RouterLink(props: ComponentProps<"a">) {
  // oxlint-disable-next-line jsx-a11y/anchor-has-content -- the anchor's content is the `children` this wrapper forwards in `props`
  return <a data-router-link="" {...props} />;
}

describe("Link in a sentence", () => {
  it("scales the underline with the text, never under 1px", () => {
    renderThemed(
      <>
        <p style={{ fontSize: 32 }}>
          <Link href="#large">Large link</Link>
        </p>
        <p style={{ fontSize: 10 }}>
          <Link href="#small">Small link</Link>
        </p>
      </>
    );
    // 0.0625em of 32px.
    expect(underlinePx(roleNamed("link", "Large link"))).toBe(2);
    // 0.0625em of 10px is 0.625px, under the 1px floor.
    expect(underlinePx(roleNamed("link", "Small link"))).toBe(1);
  });
});

describe("Link underline", () => {
  it.each([
    ["the sentence's color on the neutral Fjordkraft page", fkasPrivate, "default", undefined],
    ["primary on the branded Fjordkraft page tint", fkasBranded, "primary", undefined],
    ["primary on the branded Telinet page tint", fkseBranded, "primary", undefined],
    // Fuse's anchor reset inherits the parent's `text-decoration`, its color included. This
    // sentence sets the surface's color, which would hide an inherited line.
    [
      "the sentence's color in a sentence that sets a decoration color",
      fkasPrivate,
      "default",
      "var(--background)",
    ],
  ] as const)(
    "rests the default underline at 3:1 on its surface, %s",
    (_name, theme, variant, sentenceDecorationColor) => {
      // Unit under test: the resting line of `underline="always"`. Oracle: WCAG 1.4.11's 3:1 between
      // the line and the surface under it. The line is the only cue in a sentence, because the
      // default variant takes the sentence's color and these branded themes set `--primary` to it.
      renderThemed(
        <ThemeScope theme={theme}>
          <p
            className="bg-background text-foreground"
            style={{ textDecorationColor: sentenceDecorationColor }}>
            Pay{" "}
            <Link href="#invoice" variant={variant}>
              invoice 1042
            </Link>{" "}
            today.
          </p>
        </ThemeScope>
      );
      const link = roleNamed("link", "invoice 1042");
      expect(getComputedStyle(link).textDecorationLine).toBe("underline");
      const line = toSrgb(getComputedStyle(link).textDecorationColor);
      expect(getOrThrow(Wcag.contrastRatio(line, paintedFill(link)))).toBeGreaterThanOrEqual(3);
    }
  );

  it("doubles the resting line under the pointer, and moves no text", async () => {
    renderThemed(
      <p>
        Pay <Link href="#invoice">invoice 1042</Link> today.
      </p>
    );
    const link = roleNamed("link", "invoice 1042");
    const sentence = link.closest("p");
    const box = (element: Element | null) => {
      const rect = element?.getBoundingClientRect();
      return rect === undefined ? undefined : [rect.x, rect.y, rect.width, rect.height];
    };
    const boxes = () => [box(link), box(sentence)];
    const rest = boxes();
    // 0.0625em of the page's 16px.
    expect(underlinePx(link)).toBe(1);
    await userEvent.hover(link);
    await Promise.allSettled(link.getAnimations().map((animation) => animation.finished));
    // 0.125em of 16px, twice the resting line.
    expect(underlinePx(link)).toBe(2);
    expect(getComputedStyle(link).textDecorationColor).toBe(getComputedStyle(link).color);
    expect(boxes()).toEqual(rest);
  });

  it("underlines a hover link only under the pointer", async () => {
    renderThemed(
      <Link href="#hover" underline="hover">
        Hover
      </Link>
    );
    const link = roleNamed("link", "Hover");
    expect(getComputedStyle(link).textDecorationLine).toBe("none");
    await userEvent.hover(link);
    expect(getComputedStyle(link).textDecorationLine).toBe("underline");
  });

  it.each(Object.values(LINK_VARIANTS))(
    "draws the %s variant with no underline at full opacity and 4.5:1, and the same on hover",
    async (variant) => {
      // An 80% fade on hover would take neutral Fjordkraft light text under the floor:
      // `--muted-foreground` reads 4.98:1 on the page and `--brand-ink` 4.66:1.
      renderThemed(
        <div className="bg-background text-foreground">
          <Link href={`#${variant}`} variant={variant} underline="none">
            Account
          </Link>
        </div>
      );
      const link = roleNamed("link", "Account");
      expect(effectiveOpacity(link)).toBe(1);
      expect(getComputedStyle(link).textDecorationLine).toBe("none");
      expect(pageContrast(link)).toBeGreaterThanOrEqual(4.5);
      const rest = drawnLook(link);
      await userEvent.hover(link);
      await Promise.allSettled(link.getAnimations().map((animation) => animation.finished));
      expect(drawnLook(link)).toEqual(rest);
    }
  );
});

describe("Link composition", () => {
  it("merges its classes, slot and props onto a router link passed as render", () => {
    renderThemed(
      <Link render={<RouterLink href="/invoices/1042" />} variant="error">
        Invoice 1042
      </Link>
    );
    const link = roleNamed("link", "Invoice 1042");
    expect(link.hasAttribute("data-router-link")).toBe(true);
    expect(link.getAttribute("href")).toBe("/invoices/1042");
    // The slot, which the base-layer link reset keys on, moves onto the render element.
    expect(link.dataset.slot).toBe("link");
    expect(getComputedStyle(link).color).toBe(cssVarColor(link, "--error"));
    expect(getComputedStyle(link).textDecorationLine).toBe("underline");
  });

  it("merges a render element's own className after its classes, so the element's class wins", () => {
    renderThemed(
      <Link render={<RouterLink href="/invoices/1043" className="text-brand" />} variant="error">
        Invoice 1043
      </Link>
    );
    const link = roleNamed("link", "Invoice 1043");
    expect(getComputedStyle(link).color).toBe(cssVarColor(link, "--brand"));
    expect(getComputedStyle(link).textDecorationLine).toBe("underline");
  });

  it("merges a Server Component render element's className, which React Flight hands over lazy", () => {
    renderThemed(
      // oxlint-disable-next-line jsx-a11y/anchor-has-content -- Link renders its own children inside this element once it unwraps the Flight element
      <Link render={flightLazyElement(<a href="#x" className="text-brand" />)} variant="error">
        Invoice 1044
      </Link>
    );
    const link = roleNamed("link", "Invoice 1044");
    // The slot, which the base-layer link reset keys on, moves onto the unwrapped element.
    expect(link.dataset.slot).toBe("link");
    expect(getComputedStyle(link).color).toBe(cssVarColor(link, "--brand"));
    expect(getComputedStyle(link).textDecorationLine).toBe("underline");
  });

  it("forwards a ref to the anchor", () => {
    let anchor: HTMLAnchorElement | null = null;
    renderThemed(
      <Link
        href="#ref"
        ref={(node) => {
          anchor = node;
        }}>
        Referenced
      </Link>
    );
    expect(anchor).toBe(roleNamed("link", "Referenced"));
  });

  it("paints the error variant with the status token, and merges a caller className last", () => {
    renderThemed(
      <>
        <Link href="#plain" variant="error">
          Invoice 1042
        </Link>
        <Link href="#overridden" variant="error" className="text-brand no-underline">
          Invoice 1043
        </Link>
      </>
    );
    const plain = roleNamed("link", "Invoice 1042");
    const overridden = roleNamed("link", "Invoice 1043");
    expect(getComputedStyle(plain).color).toBe(cssVarColor(plain, "--error"));
    expect(getComputedStyle(overridden).color).toBe(cssVarColor(overridden, "--brand"));
    expect(getComputedStyle(overridden).textDecorationLine).toBe("none");
  });

  it("paints the shared self ring on keyboard focus only, at both densities", async () => {
    renderThemed(
      <>
        <button type="button">Before</button>
        <Link href="#focus">Invoice 1042</Link>
      </>
    );
    await expect.element(page.getByRole("link", { name: "Invoice 1042" })).toBeVisible();
    await assertFocusRingAtBothDensities(roleNamed("button", "Before"), roleNamed("link", "Invoice 1042"));
  });
});

describe("Link as a button", () => {
  it("dims a disabled button Link under the not-allowed cursor, and leaves an enabled one as it is", () => {
    renderThemed(
      <p>
        You can <Link render={<button type="button" />}>change the price</Link>,{" "}
        <Link render={<button type="button" disabled />}>pause the alert</Link> or{" "}
        <Link render={<button type="button" aria-disabled="true" />}>delete the alert</Link>.
      </p>
    );
    /** The two computed styles the state face's disabled look sets. */
    const look = (name: string) => {
      const { opacity, cursor } = getComputedStyle(roleNamed("button", name));
      return { opacity, cursor };
    };
    // Oracle: the disabled look `styles/state-face.ts` documents, 50% opacity and the `not-allowed`
    // cursor, for `:disabled` and for `aria-disabled="true"`.
    expect(look("change the price")).toEqual({ opacity: "1", cursor: "pointer" });
    expect(look("pause the alert")).toEqual({ opacity: "0.5", cursor: "not-allowed" });
    expect(look("delete the alert")).toEqual({ opacity: "0.5", cursor: "not-allowed" });
  });
});

describe("an aria-disabled Link", () => {
  // A link takes no native `disabled`, so a Link announced unavailable cancels its own activation.
  resetHashAroundEach();

  it.each([
    ["an anchor marked on Link", { href: "#invoice", "aria-disabled": "true" }],
    [
      "a router link marked on the render element",
      { render: <RouterLink href="#invoice" aria-disabled="true" /> },
    ],
  ] as const satisfies readonly (readonly [string, LinkProps])[])(
    "neither follows its href nor runs its onClick or onAuxClick, %s",
    async (_name, props) => {
      const clicks: string[] = [];
      const auxClicks: string[] = [];
      renderThemed(
        <Link {...props} onClick={() => clicks.push("invoice")} onAuxClick={() => auxClicks.push("invoice")}>
          Invoice 1042
        </Link>
      );
      const link = roleNamed("link", "Invoice 1042");

      await expectActivationCanceled(link, clicks);

      expect(await middleClickDefaultPrevented(link)).toEqual([true]);
      expect(auxClicks).toEqual([]);
    }
  );

  it("follows its href and runs its onClick once aria-disabled is false", async () => {
    const clicks: string[] = [];
    renderThemed(
      <Link href="#invoice" aria-disabled="false" onClick={() => clicks.push("invoice")}>
        Invoice 1042
      </Link>
    );
    await userEvent.click(roleNamed("link", "Invoice 1042"));
    expect(location.hash).toBe("#invoice");
    expect(clicks).toEqual(["invoice"]);
  });
});

/** A square stand-in for an external-link icon, marked for the side of the text it sits on. */
function MarkedIcon({ side }: { side: "inline-end" | "inline-start" }) {
  return (
    <svg data-icon={side} aria-hidden="true" viewBox="0 0 16 16" fill="currentColor">
      <path d="M2 2h12v12H2z" />
    </svg>
  );
}

/** The client rects of each non-blank text node inside `root`, keyed by the node's text. */
function textRects(root: Node): readonly { text: string; rects: readonly DOMRect[] }[] {
  const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
  const out: { text: string; rects: DOMRect[] }[] = [];
  for (let node = walker.nextNode(); node !== null; node = walker.nextNode()) {
    const text = node.textContent?.trim() ?? "";
    if (text === "") continue;
    const range = document.createRange();
    range.selectNodeContents(node);
    out.push({ text, rects: [...range.getClientRects()].filter((rect) => rect.width > 0) });
  }
  return out;
}

/** The widest horizontal overlap between `box` and a text rect that shares more than 1px of its height. */
function coverPx(box: DOMRect, rects: readonly DOMRect[]): number {
  const covers = rects
    .filter((rect) => Math.min(rect.bottom, box.bottom) - Math.max(rect.top, box.top) > 1)
    .map((rect) => Math.min(rect.right, box.right) - Math.max(rect.left, box.left));
  return Math.max(0, ...covers);
}

/**
 * The link to `href`. A role query would read an end icon's room, whose `content` holds a word joiner
 * with empty alternative text, into the link's name, so these cases find the link by its `href`.
 */
function linkTo(href: string): HTMLAnchorElement {
  const link = document.querySelector<HTMLAnchorElement>(`a[href="${href}"]`);
  if (link === null) throw new Error(`no link to ${href}`);
  return link;
}

/** The marked icon inside `link`. */
function markedIcon(link: HTMLElement): Element {
  const icon = link.querySelector(":scope > svg[data-icon]");
  if (icon === null) throw new Error("the link renders no marked icon");
  return icon;
}

/** The paragraph around `link`. */
function paragraphOf(link: HTMLElement): HTMLParagraphElement {
  const paragraph = link.closest("p");
  if (paragraph === null) throw new Error("the link sits in no paragraph");
  return paragraph;
}

describe("an icon Link with its own dir", () => {
  // Oracle: the text's own client rects from `Range.getClientRects()` and the icon's box, so the
  // checks hold in any font. A link whose direction differs from the text around it lays out its
  // out-of-flow icon by the wrong direction unless it gets a line box of its own.
  it("draws an end icon clear of every word in right-to-left copy", () => {
    renderThemed(
      <p dir="rtl" style={{ width: 360 }}>
        التفاصيل:{" "}
        <Link href="#billing" dir="ltr">
          Open billing
          <MarkedIcon side="inline-end" />
        </Link>{" "}
        ثم العودة.
      </p>
    );
    const link = linkTo("#billing");
    const rects = textRects(paragraphOf(link)).flatMap(({ rects }) => rects);
    expect(coverPx(markedIcon(link).getBoundingClientRect(), rects)).toBeLessThanOrEqual(1);
  });

  it("keeps a start icon off the word before it in a paragraph with a hanging indent", () => {
    renderThemed(
      <p style={{ width: 324, textIndent: "-1em", paddingInlineStart: "1em" }}>
        Before the{" "}
        <Link href="#billing" dir="ltr">
          <MarkedIcon side="inline-start" />
          Open billing
        </Link>{" "}
        after.
      </p>
    );
    const link = linkTo("#billing");
    const before = textRects(paragraphOf(link)).find(({ text }) => text === "Before the");
    expect(before).toBeDefined();
    expect(coverPx(markedIcon(link).getBoundingClientRect(), before?.rects ?? [])).toBeLessThanOrEqual(1);
  });

  it("keeps the short pieces of a link inside a narrow paragraph when one piece cannot break", () => {
    renderThemed(
      <p dir="rtl" style={{ width: 200, overflow: "hidden" }}>
        التفاصيل:{" "}
        <Link href="#account" dir="ltr">
          <MarkedIcon side="inline-start" />
          internationalization.example.com/
          <wbr />
          account/
          <wbr />
          invoice/
          <wbr />
          locale
        </Link>{" "}
        ثم العودة.
      </p>
    );
    const link = linkTo("#account");
    const paragraph = paragraphOf(link).getBoundingClientRect();
    const [long, ...short] = textRects(link);
    // The case needs one piece wider than the paragraph, so that piece sets the box's minimum width.
    expect(Math.max(0, ...(long?.rects ?? []).map((rect) => rect.width))).toBeGreaterThan(paragraph.width);
    expect(short.map(({ text }) => text)).toEqual(["account/", "invoice/", "locale"]);
    const outside = short
      .flatMap(({ rects }) => rects)
      .map((rect) => Math.max(0, paragraph.left - rect.left, rect.right - paragraph.right));
    expect(Math.max(0, ...outside)).toBeLessThanOrEqual(1);
  });
});

// Left to right, Chromium alone can place the icon wrong. The right-to-left rows run in both engines,
// in link.engines.browser.test.tsx.
describe("Link icon in a scroll container", () => {
  it("keeps an inline-end icon beside its text as a left-to-right box scrolls", async () => {
    await expectIconBesideTextAsBoxScrolls({
      page: "ltr",
      paragraph: "inherited",
      side: "inline-end",
      before: "Read the",
      label: "help articles",
    });
  });
});
