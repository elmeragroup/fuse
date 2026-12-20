import type { ReactNode } from "react";

import { describe, expect, it, onTestFinished } from "vitest";
import { page } from "vitest/browser";

import "../../../dist/styles.css";
import "../../../dist/themes.css";
import { assertFocusRingOnKeyboardAbsentOnMouse } from "../../../test/assert-focus-ring";
import { SUPPORTED_LOCALES, withLocale } from "../../../test/locale-matrix";
import { renderThemed } from "../../../test/themed-browser-render";
import { wordLineCount } from "../../../test/word-lines";
import { Breadcrumb } from "./index";

const LANDMARK_COPY = {
  "nb-NO": "Brødsmuler",
  "sv-SE": "Brödsmulor",
  "en-US": "Breadcrumb",
  "fi-FI": "Murupolku",
} as const;

const MORE_COPY = {
  "nb-NO": "Mer",
  "sv-SE": "Mer",
  "en-US": "More",
  "fi-FI": "Lisää",
} as const;

function renderBreadcrumb(node: ReactNode, locale: (typeof SUPPORTED_LOCALES)[number] = "en-US") {
  return renderThemed(withLocale(locale, node));
}

function navNamed(name: string): HTMLElement {
  const element = page.getByRole("navigation", { name, exact: true }).element();
  if (!(element instanceof HTMLElement)) {
    throw new Error(`expected navigation ${name}`);
  }
  return element;
}

function linkNamed(name: string): HTMLElement {
  const element = page.getByRole("link", { name, exact: true }).element();
  if (!(element instanceof HTMLElement)) {
    throw new Error(`expected link ${name}`);
  }
  return element;
}

function BasicTrail() {
  return (
    <Breadcrumb.Root>
      <Breadcrumb.List>
        <Breadcrumb.Item>
          <Breadcrumb.Link href="#home">Home</Breadcrumb.Link>
        </Breadcrumb.Item>
        <Breadcrumb.Separator />
        <Breadcrumb.Item>
          <Breadcrumb.Link href="#orders">Orders</Breadcrumb.Link>
        </Breadcrumb.Item>
        <Breadcrumb.Separator />
        <Breadcrumb.Item>
          <Breadcrumb.Page>Invoice 1042</Breadcrumb.Page>
        </Breadcrumb.Item>
      </Breadcrumb.List>
    </Breadcrumb.Root>
  );
}

/**
 * A trail long enough to wrap at a phone's width, with the default separators, or none, and a
 * consumer's class on each item and each separator.
 */
function LongTrail({
  itemClass,
  separatorClass,
  separators = true,
  long = false,
}: {
  readonly itemClass?: string;
  readonly separatorClass?: string;
  readonly separators?: boolean;
  /** Whether the second item's label is wider than 160px. */
  readonly long?: boolean;
}) {
  return (
    <Breadcrumb.Root>
      <Breadcrumb.List>
        {["Home", "Customers", "Nordic region", "Invoices", "Archive"].map((label) => [
          <Breadcrumb.Item key={label} className={itemClass}>
            <Breadcrumb.Link href={`#${label}`}>
              {long && label === "Customers" ? "Customers of the Nordic region with a long name" : label}
            </Breadcrumb.Link>
          </Breadcrumb.Item>,
          separators ? <Breadcrumb.Separator key={`${label}-separator`} className={separatorClass} /> : null,
        ])}
        <Breadcrumb.Item className={itemClass}>
          <Breadcrumb.Page>Invoice 1042</Breadcrumb.Page>
        </Breadcrumb.Item>
      </Breadcrumb.List>
    </Breadcrumb.Root>
  );
}

/**
 * The classes a Tailwind host emits for a consumer, which the standalone sheet leaves out. They are
 * unlayered and come after the Fuse sheet, as the standalone sheet's own utilities are, so only
 * specificity decides between them and a Fuse rule.
 */
function addConsumerClasses(): void {
  const style = document.createElement("style");
  style.textContent =
    ".me-2 { margin-inline-end: 0.5rem } .mx-2 { margin-inline: 0.5rem } .m-2 { margin: 0.5rem } .max-w-40 { max-width: 10rem } .truncate { overflow: hidden; text-overflow: ellipsis; white-space: nowrap }";
  document.head.append(style);
  onTestFinished(() => {
    style.remove();
  });
}

describe("Breadcrumb", () => {
  it("exposes the current page as a disabled current link and keeps it off the tab order", () => {
    renderBreadcrumb(<BasicTrail />);
    const current = page.getByRole("link", { name: "Invoice 1042", exact: true }).element();
    if (!(current instanceof HTMLElement)) {
      throw new Error("expected current page");
    }
    expect(current.tagName).toBe("SPAN");
    expect(current.getAttribute("aria-disabled")).toBe("true");
    expect(current.getAttribute("aria-current")).toBe("page");
    expect(current.getAttribute("data-slot")).toBe("breadcrumb-page");
    expect(current.getAttribute("href")).toBeNull();
    expect(current.tabIndex).toBeLessThan(0);
  });

  it("renders an ordered list with one li per item plus separators", () => {
    renderBreadcrumb(<BasicTrail />);
    const nav = navNamed("Breadcrumb");
    expect(nav.getAttribute("data-slot")).toBe("breadcrumb");
    expect(linkNamed("Home").getAttribute("href")).toBe("#home");
    expect(linkNamed("Orders").getAttribute("href")).toBe("#orders");
    const list = nav.querySelector("ol");
    if (!(list instanceof HTMLOListElement)) {
      throw new Error("expected ol");
    }
    expect(list.getAttribute("data-slot")).toBe("breadcrumb-list");
    const items = [...list.children];
    expect(items.map((child) => child.tagName)).toEqual(["LI", "LI", "LI", "LI", "LI"]);
    expect(items.map((child) => child.getAttribute("data-slot"))).toEqual([
      "breadcrumb-item",
      "breadcrumb-separator",
      "breadcrumb-item",
      "breadcrumb-separator",
      "breadcrumb-item",
    ]);
  });

  it("resolves landmark and more copy in every locale and lets overrides win", () => {
    for (const locale of SUPPORTED_LOCALES) {
      const { unmount } = renderBreadcrumb(
        <Breadcrumb.Root>
          <Breadcrumb.List>
            <Breadcrumb.Item>
              <Breadcrumb.Ellipsis />
            </Breadcrumb.Item>
          </Breadcrumb.List>
        </Breadcrumb.Root>,
        locale
      );
      expect(navNamed(LANDMARK_COPY[locale]), locale).toBeTruthy();
      expect(page.getByText(MORE_COPY[locale], { exact: true }).element(), locale).toBeTruthy();
      unmount();
    }

    const { unmount: unmountOverrides } = renderBreadcrumb(
      <Breadcrumb.Root label="Trail">
        <Breadcrumb.List>
          <Breadcrumb.Item>
            <Breadcrumb.Ellipsis label="Hidden crumbs" />
          </Breadcrumb.Item>
        </Breadcrumb.List>
      </Breadcrumb.Root>,
      "nb-NO"
    );
    expect(navNamed("Trail")).toBeTruthy();
    expect(page.getByRole("navigation", { name: "Brødsmuler", exact: true }).query()).toBeNull();
    expect(page.getByText("Hidden crumbs", { exact: true }).element()).toBeTruthy();
    expect(page.getByText("Mer", { exact: true }).query()).toBeNull();
    unmountOverrides();

    // An explicit aria-label wins over both the label prop and the dictionary.
    renderBreadcrumb(
      <Breadcrumb.Root label="Trail" aria-label="Invoice trail">
        <Breadcrumb.List />
      </Breadcrumb.Root>
    );
    expect(navNamed("Invoice trail")).toBeTruthy();
    expect(page.getByRole("navigation", { name: "Trail", exact: true }).query()).toBeNull();
    expect(page.getByRole("navigation", { name: "Breadcrumb", exact: true }).query()).toBeNull();
  });

  it("lets children replace the default separator glyph", () => {
    renderBreadcrumb(
      <Breadcrumb.Root>
        <Breadcrumb.List>
          <Breadcrumb.Item>
            <Breadcrumb.Link href="#home">Home</Breadcrumb.Link>
          </Breadcrumb.Item>
          <Breadcrumb.Separator>/</Breadcrumb.Separator>
          <Breadcrumb.Item>
            <Breadcrumb.Page>Orders</Breadcrumb.Page>
          </Breadcrumb.Item>
        </Breadcrumb.List>
      </Breadcrumb.Root>
    );
    const slash = page.getByText("/", { exact: true }).element();
    expect(slash.getAttribute("role")).toBe("presentation");
    expect(slash.querySelector("svg")).toBeNull();
  });

  it("paints the shared focus ring on keyboard focus of Link", async () => {
    renderBreadcrumb(
      <>
        <a href="#before">Before</a>
        <BasicTrail />
      </>
    );
    const previous = linkNamed("Before");
    const home = linkNamed("Home");
    await assertFocusRingOnKeyboardAbsentOnMouse(previous, home);
  });

  // Oracle: a separator reads as the end of the entry before it, so it shares that entry's line at
  // every width the trail wraps at, and no line starts with a separator.
  // A consumer's margin class on an item or a separator leaves the pair whole, and a consumer's
  // width class on an item caps it.
  it.each([
    { text: "16px", dir: "ltr", margin: "no class", item: undefined, separator: undefined, long: false },
    { text: "16px", dir: "rtl", margin: "no class", item: undefined, separator: undefined, long: false },
    { text: "32px", dir: "ltr", margin: "no class", item: undefined, separator: undefined, long: false },
    { text: "32px", dir: "rtl", margin: "no class", item: undefined, separator: undefined, long: false },
    { text: "16px", dir: "ltr", margin: "item me-2", item: "me-2", separator: undefined, long: false },
    { text: "16px", dir: "rtl", margin: "item m-2", item: "m-2", separator: undefined, long: false },
    { text: "16px", dir: "ltr", margin: "separator mx-2", item: undefined, separator: "mx-2", long: false },
    { text: "16px", dir: "rtl", margin: "separator m-2", item: undefined, separator: "m-2", long: false },
    {
      text: "16px",
      dir: "ltr",
      margin: "item max-w-40 truncate",
      item: "max-w-40 truncate",
      separator: undefined,
      long: true,
    },
  ] as const)(
    "keeps each separator on the line of the item before it, and off it, at a $text root, $dir, $margin",
    ({ text, dir, item, separator, long }) => {
      addConsumerClasses();
      document.documentElement.style.fontSize = text;
      onTestFinished(() => {
        document.documentElement.style.removeProperty("font-size");
      });
      renderBreadcrumb(
        <div dir={dir} data-testid="frame">
          <LongTrail itemClass={item} separatorClass={separator} long={long} />
        </div>
      );
      const frame = page.getByTestId("frame").element();
      if (!(frame instanceof HTMLElement)) {
        throw new Error("expected frame");
      }
      const list = frame.querySelector("ol");
      if (!(list instanceof HTMLOListElement)) {
        throw new Error("expected ol");
      }
      const entries = [...list.children];
      const lines = new Set<number>();
      for (let width = 120; width <= 720; width += 2) {
        frame.style.width = `${width}px`;
        entries.forEach((entry, index) => {
          if (entry.getAttribute("data-slot") !== "breadcrumb-separator") {
            // Oracle: the consumer's own `max-w-40`, which the item's computed maximum reads.
            if (long) {
              const { maxWidth } = getComputedStyle(entry);
              expect(maxWidth, `item ${index}`).toBe("160px");
              const maximum = Number.parseFloat(maxWidth);
              expect(entry.getBoundingClientRect().width, `item ${index} at ${width}px`).toBeLessThanOrEqual(
                maximum + 0.5
              );
            }
            return;
          }
          // The consumer's width class replaces the item's room, so the separator keeps its line only
          // where the list holds the item's maximum and the 2rem room beside it.
          const capped = entries[index - 1];
          if (
            long &&
            capped !== undefined &&
            list.clientWidth <
              Number.parseFloat(getComputedStyle(capped).maxWidth) +
                2 * Number.parseFloat(getComputedStyle(document.documentElement).fontSize)
          ) {
            return;
          }
          const before = entries[index - 1];
          expect(before, `separator ${index}`).toBeDefined();
          const mark = entry.getBoundingClientRect();
          const item = before?.getBoundingClientRect();
          const center = mark.top + mark.height / 2;
          lines.add(Math.round(center));
          // The lines of a wrapped flex row do not overlap, so a separator on the next line centers
          // below the item's bottom.
          expect(center, `separator ${index} at ${width}px`).toBeGreaterThan(item?.top ?? Number.NaN);
          expect(center, `separator ${index} at ${width}px`).toBeLessThan(item?.bottom ?? Number.NaN);
          // The separator is drawn beside the item, never over it.
          const beside =
            item !== undefined && (mark.left >= item.right - 0.5 || mark.right <= item.left + 0.5);
          expect(beside, `separator ${index} over its item at ${width}px`).toBe(true);
        });
      }
      // The sweep reaches widths where the trail wraps.
      expect(lines.size).toBeGreaterThan(2);
    }
  );

  // Oracle: the list's computed column gap is all that separates two items with nothing between them.
  it.each(["ltr", "rtl"] as const)(
    "sets items with no separator between them the list's gap apart, %s",
    (dir) => {
      renderBreadcrumb(
        <div dir={dir}>
          <LongTrail separators={false} />
        </div>
      );
      const list = page.getByRole("list").element();
      const gap = Number.parseFloat(getComputedStyle(list).columnGap);
      const [first, second] = [...list.children].map((entry) => entry.getBoundingClientRect());
      const apart =
        dir === "rtl" ? (first?.left ?? 0) - (second?.right ?? 0) : (second?.left ?? 0) - (first?.right ?? 0);
      expect(apart).toBeCloseTo(gap, 1);
    }
  );
});

function elementByTestId(id: string): HTMLElement {
  const element = page.getByTestId(id).element();
  if (!(element instanceof HTMLElement)) {
    throw new Error(`expected element ${id}`);
  }
  return element;
}

// Unit under test: the trail's wrapping. A word that fits keeps the trail's minimum width in a
// flex row, and a word wider than the list breaks inside any element child of an item or inside an
// item of text alone. The containers take their widths from the word's measured width, so the
// checks hold at any font. Oracles: the rendered lines of the word, read through a DOM `Range`, and
// each container's scroll width against its client width.
describe("Breadcrumb wrapping", () => {
  it("keeps a word that fits whole in a flex row beside a shrinking sibling", () => {
    const word = "Kundenbenachrichtigungen";
    renderBreadcrumb(
      <div data-testid="row" style={{ display: "flex", gap: 12, width: "max-content" }}>
        <h2 style={{ minWidth: 0, overflow: "hidden", whiteSpace: "nowrap", textOverflow: "ellipsis" }}>
          Quartalsrechnungen und Korrekturen
        </h2>
        <Breadcrumb.Root>
          <Breadcrumb.List>
            <Breadcrumb.Item>
              <Breadcrumb.Link href="#operations">{word}</Breadcrumb.Link>
            </Breadcrumb.Item>
          </Breadcrumb.List>
        </Breadcrumb.Root>
      </div>
    );
    const row = elementByTestId("row");
    const link = linkNamed(word);
    row.style.width = `${String(Math.ceil(link.getBoundingClientRect().width) + 48)}px`;

    expect(wordLineCount(link, word)).toBe(1);
    expect(row.scrollWidth).toBeLessThanOrEqual(row.clientWidth);
  });

  it("breaks a word wider than the list inside a link, a page, a button and bare text", () => {
    const word = "Kundenbenachrichtigungseinstellungen";
    renderBreadcrumb(
      <div data-testid="pane" style={{ width: "max-content", overflow: "hidden" }}>
        <Breadcrumb.Root>
          <Breadcrumb.List>
            <Breadcrumb.Item>
              <Breadcrumb.Link href="#settings">{word}</Breadcrumb.Link>
            </Breadcrumb.Item>
            <Breadcrumb.Item>
              <button type="button">{word}</button>
            </Breadcrumb.Item>
            <Breadcrumb.Item>{word}</Breadcrumb.Item>
            <Breadcrumb.Item>
              <Breadcrumb.Page>{word}</Breadcrumb.Page>
            </Breadcrumb.Item>
          </Breadcrumb.List>
        </Breadcrumb.Root>
      </div>
    );
    const pane = elementByTestId("pane");
    const wordWidth = page.getByRole("button", { name: word }).element().getBoundingClientRect().width;
    pane.style.width = `${String(Math.floor(wordWidth / 2))}px`;

    expect(pane.scrollWidth).toBeLessThanOrEqual(pane.clientWidth);
    for (const item of pane.querySelectorAll("[data-slot=breadcrumb-item]")) {
      expect(wordLineCount(item, word)).toBeGreaterThan(1);
    }
  });
});
