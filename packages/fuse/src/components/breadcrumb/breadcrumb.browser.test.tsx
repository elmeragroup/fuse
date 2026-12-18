import type { ReactNode } from "react";

import { describe, expect, it } from "vitest";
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
