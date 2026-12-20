import { useState } from "react";

import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { page, userEvent } from "vitest/browser";

import "../../../dist/styles.css";
// Role tokens live in themes.css only; the dark highlight test reads them.
import "../../../dist/themes.css";
import { nextTaskAfterFrame } from "../../../test/animation-frames";
import { render } from "../../../test/browser-render";
import { expectInside } from "../../../test/date-row-reach";
import { saveFailure } from "../../../test/failure-capture";
import {
  expectFocusInsideFill,
  expectStateFill,
  focusByKeyboard,
  stateShare,
} from "../../../test/forced-highlight";
import { withForcedColors } from "../../../test/media-emulation";
import { panelControlledBy } from "../../../test/panel-transition";
import { emulateReducedMotion } from "../../../test/reduced-motion";
import {
  computedContrast,
  computedOklch,
  fkasBranded,
  renderThemed,
  roleNamed,
  snapshotDocumentTheme,
  stampDocumentTheme,
  textNamed,
} from "../../../test/themed-browser-render";
import { NavigationMenu } from "./index";

beforeEach(() => {
  document.documentElement.style.fontSize = "16px";
});

afterEach(async ({ task }) => {
  await saveFailure(task);
  document.documentElement.style.removeProperty("font-size");
});

function SiteMenu({ className, container }: { className?: string; container?: HTMLElement }) {
  return (
    <NavigationMenu.Root aria-label="Site" className={className} {...(container && { container })}>
      <NavigationMenu.List className="list-extra">
        <NavigationMenu.Item className="item-extra">
          <NavigationMenu.Trigger className="trigger-extra">
            Products
            <NavigationMenu.Indicator className="indicator-extra" />
          </NavigationMenu.Trigger>
          <NavigationMenu.Content className="content-extra">
            <NavigationMenu.Link href="#electricity" className="link-extra">
              Electricity
            </NavigationMenu.Link>
          </NavigationMenu.Content>
        </NavigationMenu.Item>
        <NavigationMenu.Item>
          <NavigationMenu.Link href="#about" active>
            About
          </NavigationMenu.Link>
        </NavigationMenu.Item>
      </NavigationMenu.List>
    </NavigationMenu.Root>
  );
}

/** Base UI mounts the content a frame or more after the opening event, so wait for it. */
async function openedLink(name: string): Promise<HTMLElement> {
  await expect.element(page.getByRole("link", { name, exact: true })).toBeVisible();
  return roleNamed("link", name);
}

describe("NavigationMenu", () => {
  it("renders a named navigation landmark whose trigger starts collapsed", () => {
    renderThemed(<SiteMenu />);
    expect(roleNamed("navigation", "Site").tagName).toBe("NAV");
    expect(roleNamed("button", "Products").getAttribute("aria-expanded")).toBe("false");
    expect(page.getByRole("link", { name: "Electricity", exact: true }).query()).toBeNull();
  });

  it("opens the content in the popup, portaled into the container outside Root, when the trigger is clicked", async () => {
    function InContainer() {
      const [node, setNode] = useState<HTMLDivElement | null>(null);
      return (
        <>
          <div ref={setNode} role="region" aria-label="Portal host" />
          {node ? <SiteMenu container={node} /> : null}
        </>
      );
    }
    renderThemed(<InContainer />);
    const trigger = roleNamed("button", "Products");
    await userEvent.click(trigger);
    const link = await openedLink("Electricity");
    expect(trigger.getAttribute("aria-expanded")).toBe("true");

    const controlled = panelControlledBy(trigger);
    expect(controlled?.contains(link)).toBe(true);
    expect(roleNamed("region", "Portal host").contains(controlled)).toBe(true);
    expect(roleNamed("navigation", "Site").contains(controlled)).toBe(false);
  });

  it("keeps an open popup within a viewport that narrows, and scrolls the wider content panel", async () => {
    const initial = { width: window.innerWidth, height: window.innerHeight };
    await page.viewport(1024, 768);
    try {
      renderThemed(
        <NavigationMenu.Root aria-label="Wide">
          <NavigationMenu.List>
            <NavigationMenu.Item>
              <NavigationMenu.Trigger>Catalog</NavigationMenu.Trigger>
              <NavigationMenu.Content>
                <div style={{ width: 600 }}>
                  <NavigationMenu.Link href="#wide">Wide</NavigationMenu.Link>
                </div>
              </NavigationMenu.Content>
            </NavigationMenu.Item>
          </NavigationMenu.List>
        </NavigationMenu.Root>
      );
      const trigger = roleNamed("button", "Catalog");
      await userEvent.click(trigger);
      const link = await openedLink("Wide");
      const popup = panelControlledBy(trigger);
      // The content panel has no role, so the scroll container is found by its slot.
      const content = link.closest("[data-slot='navigation-menu-content']");
      if (popup === null || !(content instanceof HTMLElement) || !popup.contains(content)) {
        throw new Error("expected the trigger to control the popup that holds the content panel");
      }

      await page.viewport(360, 768);
      await vi.waitFor(() => {
        const box = popup.getBoundingClientRect();
        expect(box.left).toBeGreaterThanOrEqual(0);
        expect(box.right).toBeLessThanOrEqual(document.documentElement.clientWidth);
      });
      // A user's wheel gesture scrolls only a scroll container; a panel the viewport clips stays
      // at 0.
      await userEvent.wheel(content, { delta: { x: 100 } });
      await vi.waitFor(() => {
        expect(content.scrollLeft).toBeGreaterThan(0);
      });
    } finally {
      await page.viewport(initial.width, initial.height);
    }
  });

  it("opens the content when the pointer hovers the trigger", async () => {
    renderThemed(<SiteMenu />);
    await userEvent.hover(roleNamed("button", "Products"));

    await openedLink("Electricity");
    expect(roleNamed("button", "Products").getAttribute("aria-expanded")).toBe("true");
  });

  it("opens from Enter and from ArrowDown, and Escape from the content closes it and returns focus to the trigger", async () => {
    renderThemed(<SiteMenu />);
    const trigger = roleNamed("button", "Products");

    for (const key of ["{Enter}", "{ArrowDown}"]) {
      trigger.focus();
      await userEvent.keyboard(key);
      const link = await openedLink("Electricity");
      expect(trigger.getAttribute("aria-expanded"), key).toBe("true");

      link.focus();
      await expect.element(page.getByRole("link", { name: "Electricity", exact: true })).toHaveFocus();

      await userEvent.keyboard("{Escape}");
      await vi.waitFor(() => {
        expect(page.getByRole("link", { name: "Electricity", exact: true }).query()).toBeNull();
      });
      expect(trigger.getAttribute("aria-expanded"), key).toBe("false");
      await expect.element(page.getByRole("button", { name: "Products", exact: true })).toHaveFocus();
    }
  });

  it("marks an active link as the current page and leaves other links unmarked", async () => {
    renderThemed(<SiteMenu />);
    expect(roleNamed("link", "About").getAttribute("aria-current")).toBe("page");

    await userEvent.click(roleNamed("button", "Products"));
    expect((await openedLink("Electricity")).hasAttribute("aria-current")).toBe(false);
  });

  it("evaluates a className callback against the part's state", () => {
    renderThemed(
      <NavigationMenu.Root aria-label="Site">
        <NavigationMenu.List>
          <NavigationMenu.Item>
            <NavigationMenu.Link href="#about" active className={({ active }) => (active ? "is-active" : "")}>
              About
            </NavigationMenu.Link>
          </NavigationMenu.Item>
        </NavigationMenu.List>
      </NavigationMenu.Root>
    );
    const link = roleNamed("link", "About");
    expect(link.classList.contains("is-active")).toBe(true);
    expect(link.getAttribute("data-slot")).toBe("navigation-menu-link");
  });
});

describe("nested NavigationMenu", () => {
  // The contracts here are placement, swapping, focus and paint. Without the popup's resize and
  // the positioner's glide, a row inside the popup is still when it is clicked or hovered, so
  // no step waits for the motion to finish. The opacity and color transitions stay on.
  beforeEach(async () => {
    await emulateReducedMotion("reduce");
  });

  afterEach(async ({ task }) => {
    await saveFailure(task);
    await emulateReducedMotion("no-preference");
  });

  function NestedMenu() {
    return (
      <NavigationMenu.Root aria-label="Site">
        <NavigationMenu.List>
          <NavigationMenu.Item>
            <NavigationMenu.Trigger>Products</NavigationMenu.Trigger>
            <NavigationMenu.Content>
              <NavigationMenu.Link href="#electricity">Electricity</NavigationMenu.Link>
              <NavigationMenu.Root orientation="vertical" side="right" align="end">
                <NavigationMenu.List>
                  <NavigationMenu.Item>
                    <NavigationMenu.Trigger>Business</NavigationMenu.Trigger>
                    <NavigationMenu.Content>
                      <NavigationMenu.Link href="#contracts">Power contracts</NavigationMenu.Link>
                    </NavigationMenu.Content>
                  </NavigationMenu.Item>
                </NavigationMenu.List>
              </NavigationMenu.Root>
            </NavigationMenu.Content>
          </NavigationMenu.Item>
        </NavigationMenu.List>
      </NavigationMenu.Root>
    );
  }

  it("opens a side='right' submenu in its own popup to the right of its trigger while the outer popup stays open", async () => {
    renderThemed(<NestedMenu />);
    const outerTrigger = roleNamed("button", "Products");
    await userEvent.click(outerTrigger);
    await openedLink("Electricity");

    // The nested Root renders a <div>, so the page keeps one named navigation landmark.
    // A nested Root has no role of its own, so it is found by its slot.
    const nestedRoot = roleNamed("button", "Business").closest("[data-slot='navigation-menu']");
    expect(nestedRoot?.tagName).toBe("DIV");
    expect(page.getByRole("navigation", { name: "Site", exact: true }).all()).toHaveLength(1);

    const nestedTrigger = roleNamed("button", "Business");
    await userEvent.click(nestedTrigger);
    const nestedLink = await openedLink("Power contracts");

    const nestedPopup = panelControlledBy(nestedTrigger);
    const outerPopup = panelControlledBy(outerTrigger);
    if (nestedPopup === null || outerPopup === null) {
      throw new Error("expected each open trigger to control a popup");
    }
    expect(nestedPopup).not.toBe(outerPopup);
    expect(nestedPopup.contains(nestedLink)).toBe(true);
    expect(outerPopup.contains(nestedLink)).toBe(false);
    await vi.waitFor(() => {
      expect(nestedPopup.getBoundingClientRect().left).toBeGreaterThanOrEqual(
        nestedTrigger.getBoundingClientRect().right
      );
    });
    expect(outerTrigger.getAttribute("aria-expanded")).toBe("true");
    await expect.element(page.getByRole("link", { name: "Electricity", exact: true })).toBeVisible();
  });

  it("holds muted descriptions in a hovered link row and an open vertical trigger to 4.5:1 on the row's accent", async () => {
    renderThemed(
      <NavigationMenu.Root aria-label="Site">
        <NavigationMenu.List>
          <NavigationMenu.Item>
            <NavigationMenu.Trigger>Products</NavigationMenu.Trigger>
            <NavigationMenu.Content>
              <NavigationMenu.Link href="#spot">
                Spot price <span className="text-muted-foreground">Follow the hourly market price.</span>
              </NavigationMenu.Link>
              <NavigationMenu.Root orientation="vertical" side="right">
                <NavigationMenu.List>
                  <NavigationMenu.Item>
                    <NavigationMenu.Trigger>
                      Electric car <span className="text-muted-foreground">Charging at home and away.</span>
                    </NavigationMenu.Trigger>
                    <NavigationMenu.Content>
                      <NavigationMenu.Link href="#charging">Home charger</NavigationMenu.Link>
                    </NavigationMenu.Content>
                  </NavigationMenu.Item>
                </NavigationMenu.List>
              </NavigationMenu.Root>
            </NavigationMenu.Content>
          </NavigationMenu.Item>
        </NavigationMenu.List>
      </NavigationMenu.Root>
    );
    await userEvent.click(roleNamed("button", "Products"));
    const spot = await openedLink("Spot price Follow the hourly market price.");
    await userEvent.hover(spot);
    await vi.waitFor(() => {
      expect(
        computedContrast(
          getComputedStyle(textNamed("Follow the hourly market price.")).color,
          getComputedStyle(spot).backgroundColor
        )
      ).toBeGreaterThanOrEqual(4.5);
    });

    const car = roleNamed("button", "Electric car Charging at home and away.");
    await userEvent.click(car);
    // Move off the trigger so its hover recolor cannot stand in for the open-state one.
    await userEvent.hover(await openedLink("Home charger"));
    expect(car.hasAttribute("data-popup-open")).toBe(true);
    expect(car.matches(":hover")).toBe(false);
    await vi.waitFor(() => {
      expect(
        computedContrast(
          getComputedStyle(textNamed("Charging at home and away.")).color,
          getComputedStyle(car).backgroundColor
        )
      ).toBeGreaterThanOrEqual(4.5);
    });
  });

  function InlineMenu() {
    return (
      <NavigationMenu.Root aria-label="Site">
        <NavigationMenu.List>
          <NavigationMenu.Item>
            <NavigationMenu.Trigger>Audiences</NavigationMenu.Trigger>
            <NavigationMenu.Content>
              <NavigationMenu.Root orientation="vertical" inline defaultValue="homes">
                <NavigationMenu.List>
                  <NavigationMenu.Item value="homes">
                    <NavigationMenu.Trigger>Homes</NavigationMenu.Trigger>
                    <NavigationMenu.Content>
                      <NavigationMenu.Link href="#spot">Spot price</NavigationMenu.Link>
                    </NavigationMenu.Content>
                  </NavigationMenu.Item>
                  <NavigationMenu.Item value="businesses">
                    <NavigationMenu.Trigger>Businesses</NavigationMenu.Trigger>
                    <NavigationMenu.Content>
                      <NavigationMenu.Link href="#fixed">Fixed price</NavigationMenu.Link>
                    </NavigationMenu.Content>
                  </NavigationMenu.Item>
                </NavigationMenu.List>
                <NavigationMenu.Viewport className="viewport-extra" />
              </NavigationMenu.Root>
            </NavigationMenu.Content>
          </NavigationMenu.Item>
        </NavigationMenu.List>
      </NavigationMenu.Root>
    );
  }

  it("shows an inline Root's default content inside the Viewport placed in the outer content, and swaps it on a click", async () => {
    renderThemed(<InlineMenu />);
    const outerTrigger = roleNamed("button", "Audiences");
    await userEvent.click(outerTrigger);
    const spot = await openedLink("Spot price");

    const outerPopup = panelControlledBy(outerTrigger);
    // The content panel and the viewport have no role, so they are found by their slots.
    const viewport = spot.closest("[data-slot='navigation-menu-viewport']");
    const outerContent = viewport?.parentElement?.closest("[data-slot='navigation-menu-content']");
    if (outerPopup === null || !(viewport instanceof HTMLElement) || !(outerContent instanceof HTMLElement)) {
      throw new Error("expected the default content inside a viewport inside the outer content's popup");
    }
    expect(outerPopup.contains(outerContent)).toBe(true);
    expect(viewport.classList.contains("viewport-extra")).toBe(true);
    expect(roleNamed("button", "Homes").getAttribute("aria-expanded")).toBe("true");
    // The only landmarks are the Site root and the outer popup Base UI renders as a <nav>.
    for (const landmark of page.getByRole("navigation").elements()) {
      expect([roleNamed("navigation", "Site"), outerPopup]).toContain(landmark);
    }
    // An inline trigger's content is already beside its list, so it renders no caret.
    expect(roleNamed("button", "Homes").querySelector("svg")).toBeNull();
    expect(outerTrigger.querySelector("svg")).not.toBeNull();

    await userEvent.click(roleNamed("button", "Businesses"));
    const fixed = await openedLink("Fixed price");
    expect(viewport.contains(fixed)).toBe(true);
    await vi.waitFor(() => {
      expect(page.getByRole("link", { name: "Spot price", exact: true }).query()).toBeNull();
    });
  });

  it("moves focus down an inline list with ArrowDown without swapping, and swaps the content on Enter or Space", async () => {
    renderThemed(<InlineMenu />);
    await userEvent.click(roleNamed("button", "Audiences"));
    await openedLink("Spot price");

    roleNamed("button", "Homes").focus();
    await userEvent.keyboard("{ArrowDown}");
    await expect.element(page.getByRole("button", { name: "Businesses", exact: true })).toHaveFocus();
    expect(roleNamed("button", "Businesses").getAttribute("aria-expanded")).toBe("false");
    await expect.element(page.getByRole("link", { name: "Spot price", exact: true })).toBeVisible();

    await userEvent.keyboard("{Enter}");
    await openedLink("Fixed price");
    await vi.waitFor(() => {
      expect(page.getByRole("link", { name: "Spot price", exact: true }).query()).toBeNull();
    });

    await userEvent.keyboard("{ArrowUp}");
    await expect.element(page.getByRole("button", { name: "Homes", exact: true })).toHaveFocus();
    await userEvent.keyboard(" ");
    await openedLink("Spot price");
  });

  describe("in branded fkas dark, whose primary-soft is its popover", () => {
    let restoreDocumentTheme: () => void;

    beforeEach(() => {
      restoreDocumentTheme = snapshotDocumentTheme();
      stampDocumentTheme(fkasBranded, "dark");
    });

    afterEach(async ({ task }) => {
      await saveFailure(task);
      restoreDocumentTheme();
    });

    it("paints an open inline row and a hovered link row in a color the popup does not have", async () => {
      // The document carries the theme, so the portaled popup takes it with the bar.
      render(<InlineMenu />);
      const outerTrigger = roleNamed("button", "Audiences");
      await userEvent.click(outerTrigger);
      const spot = await openedLink("Spot price");
      const popup = panelControlledBy(outerTrigger);
      if (popup === null) {
        throw new Error("expected the Audiences popup");
      }
      const popupColor = getComputedStyle(popup).backgroundColor;
      // An opaque surface, so a row color that differs from it is one the user can see.
      expect(computedOklch(popupColor).l).toBeGreaterThan(0);

      // `computedOklch` throws on anything but an opaque oklch() color, so a transparent row,
      // which would show the popup through it, fails before the comparison.
      const openRow = getComputedStyle(roleNamed("button", "Homes")).backgroundColor;
      expect(computedOklch(openRow)).not.toEqual(computedOklch(popupColor));
      await userEvent.hover(spot);
      await vi.waitFor(() => {
        expect(computedOklch(getComputedStyle(spot).backgroundColor)).not.toEqual(computedOklch(popupColor));
      });
    });
  });
});

describe("NavigationMenu.Link in forced-colors mode", () => {
  /** Two bar links with the same label and width, the first for the current page. */
  function renderPair() {
    renderThemed(
      <div style={{ padding: 8 }}>
        <NavigationMenu.Root aria-label="Site">
          <NavigationMenu.List>
            {[true, false].map((active) => (
              <NavigationMenu.Item key={String(active)}>
                {/* A fixed width, since the current link's medium weight widens its label. */}
                <NavigationMenu.Link
                  href={active ? "#current" : "#other"}
                  active={active}
                  style={{ width: 96 }}>
                  Pricing
                </NavigationMenu.Link>
              </NavigationMenu.Item>
            ))}
          </NavigationMenu.List>
        </NavigationMenu.Root>
      </div>
    );
    const [current, other] = page.getByRole("link", { name: "Pricing", exact: true }).elements();
    if (!(current instanceof HTMLElement && other instanceof HTMLElement)) {
      throw new Error("expected two links");
    }
    expect(current.getAttribute("aria-current")).toBe("page");
    return { current, other };
  }

  it("fills the current page's link, apart from another link", async () => {
    await withForcedColors("active", async () => {
      const { current, other } = renderPair();
      // Text is left out, so the current link's medium weight alone does not count.
      await expectStateFill(current, other, "current link");
    });
  });

  it("keeps the fill under keyboard focus and outlines the focused link inside its fill", async () => {
    await withForcedColors("active", async () => {
      const { current, other } = renderPair();
      await focusByKeyboard(current);
      await expectFocusInsideFill(current, "focused current link");
      await expectStateFill(current, other, "focused current link");
    });
  });
});

describe("NavigationMenu vertical trigger in forced-colors mode", () => {
  it("fills the trigger whose content is open, apart from a closed one, with focus in the content", async () => {
    await withForcedColors("active", async () => {
      renderThemed(
        <NavigationMenu.Root aria-label="Site">
          <NavigationMenu.List>
            <NavigationMenu.Item>
              <NavigationMenu.Trigger>Audiences</NavigationMenu.Trigger>
              <NavigationMenu.Content>
                <NavigationMenu.Root orientation="vertical" inline defaultValue="homes">
                  <NavigationMenu.List>
                    {[
                      ["homes", "Homes", "Spot price"],
                      ["farms", "Farms", "Fixed price"],
                    ].map(([value, label, link]) => (
                      <NavigationMenu.Item key={value} value={value}>
                        <NavigationMenu.Trigger>{label}</NavigationMenu.Trigger>
                        <NavigationMenu.Content>
                          <NavigationMenu.Link href={`#${value}`}>{link}</NavigationMenu.Link>
                        </NavigationMenu.Content>
                      </NavigationMenu.Item>
                    ))}
                  </NavigationMenu.List>
                  <NavigationMenu.Viewport />
                </NavigationMenu.Root>
              </NavigationMenu.Content>
            </NavigationMenu.Item>
          </NavigationMenu.List>
        </NavigationMenu.Root>
      );
      await userEvent.click(roleNamed("button", "Audiences"));
      const spot = await openedLink("Spot price");
      spot.focus();
      expect(document.activeElement).toBe(spot);
      const homes = roleNamed("button", "Homes");
      const farms = roleNamed("button", "Farms");
      expect(homes.hasAttribute("data-popup-open")).toBe(true);
      expect(farms.hasAttribute("data-popup-open")).toBe(false);
      for (const animation of document.getAnimations()) animation.finish();
      await expectStateFill(homes, farms, "open vertical trigger");
    });
  });

  it("paints a trigger disabled while its content is open as a closed disabled one, without the fill", async () => {
    await withForcedColors("active", async () => {
      function AudienceMenu({ homesDisabled }: { readonly homesDisabled: boolean }) {
        const items = [
          ["homes", "Homes", homesDisabled],
          ["farms", "Farms", true],
        ] as const;
        return (
          <NavigationMenu.Root orientation="vertical" inline defaultValue="homes" aria-label="Audiences">
            <NavigationMenu.List>
              {items.map(([value, label, disabled]) => (
                <NavigationMenu.Item key={value} value={value}>
                  <NavigationMenu.Trigger disabled={disabled}>{label}</NavigationMenu.Trigger>
                  <NavigationMenu.Content>
                    <NavigationMenu.Link href={`#${value}`}>Spot price</NavigationMenu.Link>
                  </NavigationMenu.Content>
                </NavigationMenu.Item>
              ))}
            </NavigationMenu.List>
            <NavigationMenu.Viewport />
          </NavigationMenu.Root>
        );
      }
      const { rerender } = renderThemed(<AudienceMenu homesDisabled={false} />);
      const homes = roleNamed("button", "Homes");
      const farms = roleNamed("button", "Farms");
      await vi.waitFor(() => expect(homes.hasAttribute("data-popup-open")).toBe(true));
      rerender(<AudienceMenu homesDisabled />);
      await vi.waitFor(() => expect(homes.hasAttribute("data-disabled")).toBe(true));
      expect(homes.hasAttribute("data-popup-open"), "content still open").toBe(true);
      expect(farms.hasAttribute("data-popup-open")).toBe(false);
      // Oracle: Farms, a trigger disabled from the start whose content never opened.
      expect(await stateShare(homes, farms), "open disabled trigger apart from a closed one").toBeLessThan(
        0.05
      );
    });
  });
});

describe("NavigationMenu bar wider than its box", () => {
  const LABELS = [
    "Overview",
    "Electricity prices",
    "Gas and district heating",
    "Customer service",
    "Careers",
  ];

  /** A bar of links wider than 240px, one per label, with `active` marking one of them. */
  function Bar({
    active,
    labels = LABELS,
    listRef,
  }: {
    readonly active: string;
    readonly labels?: ReadonlyArray<string>;
    readonly listRef?: (list: HTMLUListElement | null) => void;
  }) {
    return (
      <NavigationMenu.Root aria-label="Site">
        <NavigationMenu.List {...(listRef && { ref: listRef })}>
          {labels.map((label) => (
            <NavigationMenu.Item key={label}>
              <NavigationMenu.Link href={`#${label}`} active={label === active}>
                {label}
              </NavigationMenu.Link>
            </NavigationMenu.Item>
          ))}
        </NavigationMenu.List>
      </NavigationMenu.Root>
    );
  }

  /**
   * A 240px scroll box whose top 300px is a spacer, so the bar sits below the box's visible area,
   * holding a bar of links wider than the box, with `active` marking one of them.
   */
  function NarrowBar({ active, dir }: { readonly active: string; readonly dir?: "ltr" | "rtl" }) {
    return (
      <div dir={dir} data-testid="box" style={{ width: 240, height: 120, overflow: "auto" }}>
        <div style={{ height: 300 }} />
        <Bar active={active} />
      </div>
    );
  }

  /**
   * The same box, 200px from the viewport's start, holding a bar of three triggers and two links, the
   * last link active. Base UI's focus guards beside an open trigger sit fixed at the viewport's
   * start, before the bar's start, so a bar that scrolled to show a guard would move.
   */
  function NarrowMenu() {
    return (
      <div data-testid="box" style={{ width: 240, height: 120, overflow: "auto", marginInlineStart: 200 }}>
        <div style={{ height: 300 }} />
        <NavigationMenu.Root aria-label="Site">
          <NavigationMenu.List>
            {["Products and services", "Customer service", "Sustainability report"].map((label) => (
              <NavigationMenu.Item key={label} value={label}>
                <NavigationMenu.Trigger>{label}</NavigationMenu.Trigger>
                <NavigationMenu.Content>
                  <NavigationMenu.Link href={`#${label}-overview`}>Overview</NavigationMenu.Link>
                </NavigationMenu.Content>
              </NavigationMenu.Item>
            ))}
            <NavigationMenu.Item>
              <NavigationMenu.Link href="#about">About us</NavigationMenu.Link>
            </NavigationMenu.Item>
            <NavigationMenu.Item>
              <NavigationMenu.Link href="#careers" active>
                Careers
              </NavigationMenu.Link>
            </NavigationMenu.Item>
          </NavigationMenu.List>
        </NavigationMenu.Root>
      </div>
    );
  }

  function box(): HTMLElement {
    const element = page.getByTestId("box").element();
    if (!(element instanceof HTMLElement)) throw new Error("Expected the box");
    return element;
  }

  function list(): HTMLElement {
    const element = document.querySelector('[data-slot="navigation-menu-list"]');
    if (!(element instanceof HTMLElement)) throw new Error("Expected the bar's list");
    return element;
  }

  /** Asserts that the link named `name` lies whole inside the bar's list. */
  function expectLinkShows(name: string, scale = 1): void {
    expectInside(roleNamed("link", name), list(), `${name} in the bar`, scale);
  }

  /** Scrolls the list back to its start as the user would, and waits for its `scroll` event. */
  async function scrollListToStart(): Promise<void> {
    const scrolled = new Promise((resolve) => {
      list().addEventListener("scroll", resolve, { once: true });
    });
    list().scrollLeft = 0;
    await scrolled;
  }

  it.each([
    { fits: true, room: 1200 },
    { fits: false, room: 200 },
  ] as const)(
    "under a sideways wheel, scrolls the box around a bar that fits ($fits) or the bar first",
    async ({ fits, room }) => {
      renderThemed(
        <div data-testid="box" style={{ width: 300, overflowX: "auto" }}>
          <div style={{ width: 1200 }}>
            <div style={{ width: room }}>
              <Bar active="Overview" />
            </div>
          </div>
        </div>
      );
      await nextTaskAfterFrame();
      expect(list().hasAttribute("data-has-overflow-x"), "the watch's overflow mark").toBe(!fits);
      expect(list().hasAttribute("data-fits"), "the watch's fit mark").toBe(fits);
      await userEvent.wheel(roleNamed("link", "Overview"), { delta: { x: 60 } });
      if (fits) {
        await expect.poll(() => box().scrollLeft).toBe(60);
      } else {
        await expect.poll(() => list().scrollLeft).toBe(60);
        expect(box().scrollLeft).toBe(0);
      }
    }
  );

  it.each(["ltr", "rtl"] as const)(
    "scrolls the active link of a %s bar into view at load, and only the bar",
    async (dir) => {
      renderThemed(<NarrowBar active="Careers" dir={dir} />);
      await nextTaskAfterFrame();
      expectLinkShows("Careers");
      expect([box().scrollTop, box().scrollLeft]).toEqual([0, 0]);
    }
  );

  it("brings the newly active link into view when the active link changes", async () => {
    const { rerender } = renderThemed(<NarrowBar active="Careers" />);
    await nextTaskAfterFrame();
    expectLinkShows("Careers");
    rerender(<NarrowBar active="Overview" />);
    await nextTaskAfterFrame();
    expectLinkShows("Overview");
    expect(box().scrollTop).toBe(0);
  });

  it("scrolls the active link whole into view under a scaled ancestor", async () => {
    renderThemed(
      <div style={{ width: 240, transform: "scale(0.75)", transformOrigin: "0 0" }}>
        <Bar active="Careers" />
      </div>
    );
    await nextTaskAfterFrame();
    expectLinkShows("Careers", 0.75);
  });

  it("scrolls the active link into view once a bar hidden at load shows", async () => {
    const hidden = (shown: boolean) => (
      <div style={{ width: 240, display: shown ? "block" : "none" }}>
        <Bar active="Careers" />
      </div>
    );
    const { rerender } = renderThemed(hidden(false));
    await nextTaskAfterFrame();
    rerender(hidden(true));
    await nextTaskAfterFrame();
    expectLinkShows("Careers");
  });

  it("keeps a bar the user scrolled where the user left it as its box narrows", async () => {
    const sized = (width: number) => (
      <div style={{ width }}>
        <Bar active="Careers" />
      </div>
    );
    const { rerender } = renderThemed(sized(240));
    await nextTaskAfterFrame();
    expectLinkShows("Careers");
    await scrollListToStart();
    rerender(sized(200));
    await nextTaskAfterFrame();
    expect(list().scrollLeft).toBe(0);
  });

  it("keeps a bar the user scrolled where the user left it after an item is removed", async () => {
    const sized = (width: number, labels: ReadonlyArray<string>) => (
      <div style={{ width }}>
        <Bar active="Gas and district heating" labels={labels} />
      </div>
    );
    const { rerender } = renderThemed(sized(240, [...LABELS, "Contact"]));
    await nextTaskAfterFrame();
    expectLinkShows("Gas and district heating");
    const revealed = list().scrollLeft;
    // Removing the last item shortens the bar's scroll range and leaves its scroll position.
    rerender(sized(240, LABELS));
    await nextTaskAfterFrame();
    expect(list().scrollLeft).toBe(revealed);
    await scrollListToStart();
    rerender(sized(230, LABELS));
    await nextTaskAfterFrame();
    expect(list().scrollLeft).toBe(0);
  });

  it("shows the active link whole again after an item before it is removed", async () => {
    const sized = (labels: ReadonlyArray<string>) => (
      <div style={{ width: 240 }}>
        <Bar active="Gas and district heating" labels={labels} />
      </div>
    );
    const { rerender } = renderThemed(sized(LABELS));
    await nextTaskAfterFrame();
    expectLinkShows("Gas and district heating");
    // The removal moves the link toward the bar's start edge while the scroll position stays, until
    // the bar reveals the link again.
    rerender(sized(LABELS.filter((label) => label !== "Electricity prices")));
    await nextTaskAfterFrame();
    expectLinkShows("Gas and district heating");
  });

  it("keeps following the active link after the browser clamps the bar's scroll on a widening", async () => {
    renderThemed(
      <div data-testid="box" style={{ width: 240 }}>
        <Bar active="Careers" />
      </div>
    );
    await nextTaskAfterFrame();
    expectLinkShows("Careers");
    box().style.width = "2000px";
    // The layout read clamps the bar, which now fits, to its start. WebKit fires the clamp's `scroll`
    // before the resize callback. Chromium may not here, so the dispatch stands for it.
    expect(list().scrollLeft).toBe(0);
    list().dispatchEvent(new Event("scroll"));
    await nextTaskAfterFrame();
    box().style.width = "240px";
    await nextTaskAfterFrame();
    expectLinkShows("Careers");
  });

  it("keeps a bar the user scrolled where the user left it as its parent renders again", async () => {
    function Page() {
      const [renders, setRenders] = useState(0);
      return (
        <div style={{ width: 240 }}>
          <button type="button" onClick={() => setRenders((count) => count + 1)}>
            Rendered {renders}
          </button>
          {/* A consumer's inline callback ref, a new function on every render. */}
          <Bar active="Careers" listRef={(element) => void element} />
        </div>
      );
    }
    renderThemed(<Page />);
    await nextTaskAfterFrame();
    expectLinkShows("Careers");
    await scrollListToStart();
    await userEvent.click(page.getByRole("button", { name: "Rendered 0" }));
    await expect.element(page.getByRole("button", { name: "Rendered 1" })).toBeInTheDocument();
    await nextTaskAfterFrame();
    expect(list().scrollLeft).toBe(0);
  });

  it("scrolls each item whole into view as Shift+Tab moves focus back along the bar", async () => {
    renderThemed(<NarrowMenu />);
    await nextTaskAfterFrame();
    expectLinkShows("Careers");
    roleNamed("link", "Careers").focus();
    const visited: Array<string | null> = [];
    for (let step = 0; step < 4; step += 1) {
      await userEvent.keyboard("{Shift>}{Tab}{/Shift}");
      const focused = document.activeElement ?? document.body;
      visited.push(focused.textContent);
      expectInside(focused, list(), `${String(focused.textContent)} in the bar`);
    }
    expect(visited).toEqual([
      "About us",
      "Sustainability report",
      "Customer service",
      "Products and services",
    ]);
  });

  it("keeps an open trigger in view as Tab moves focus from it into its content", async () => {
    renderThemed(<NarrowMenu />);
    await nextTaskAfterFrame();
    const trigger = roleNamed("button", "Sustainability report");
    trigger.focus();
    expectInside(trigger, list(), "the focused trigger in the bar");
    await userEvent.keyboard("{Enter}");
    await openedLink("Overview");
    await userEvent.keyboard("{Tab}");
    await expect.element(page.getByRole("link", { name: "Overview", exact: true })).toHaveFocus();
    expectInside(trigger, list(), "the open trigger in the bar");
  });
});

/** A badge set 0.5rem above its trigger's top, as a "New" label on a bar trigger is. */
const BADGE_STYLE = {
  position: "absolute",
  insetBlockStart: "-0.5rem",
  insetInlineEnd: "0.25rem",
  fontSize: "0.625rem",
  lineHeight: "1rem",
} as const;

describe("NavigationMenu bar that fits", () => {
  it("draws a badge set above a trigger whole, so the badge takes a pointer at its top", async () => {
    // The room above the bar keeps the badge's top inside the viewport, where it can take a pointer.
    renderThemed(
      <div style={{ paddingBlockStart: 32 }}>
        <NavigationMenu.Root aria-label="Site">
          <NavigationMenu.List>
            <NavigationMenu.Item>
              <NavigationMenu.Link href="#overview">Overview</NavigationMenu.Link>
            </NavigationMenu.Item>
            <NavigationMenu.Item value="reports">
              <NavigationMenu.Trigger>
                Reports
                <span data-testid="badge" style={BADGE_STYLE}>
                  New
                </span>
              </NavigationMenu.Trigger>
              <NavigationMenu.Content>
                <NavigationMenu.Link href="#quarterly">Quarterly reports</NavigationMenu.Link>
              </NavigationMenu.Content>
            </NavigationMenu.Item>
          </NavigationMenu.List>
        </NavigationMenu.Root>
      </div>
    );
    await nextTaskAfterFrame();
    const badge = page.getByTestId("badge").element();
    const top = badge.getBoundingClientRect();
    // Oracle: the badge's own box. A list that clips it hit-tests the element above the bar there.
    const hit = document.elementFromPoint(top.left + top.width / 2, top.top + 1);
    expect(hit === null ? false : badge.contains(hit), "the badge under its top edge").toBe(true);
  });

  it("lets a consumer's overflow class on the list win", async () => {
    renderThemed(
      <NavigationMenu.Root aria-label="Site">
        <NavigationMenu.List className="overflow-x-hidden">
          <NavigationMenu.Item>
            <NavigationMenu.Link href="#overview">Overview</NavigationMenu.Link>
          </NavigationMenu.Item>
        </NavigationMenu.List>
      </NavigationMenu.Root>
    );
    await nextTaskAfterFrame();
    const list = document.querySelector('[data-slot="navigation-menu-list"]');
    if (!(list instanceof HTMLElement)) throw new Error("Expected the bar's list");
    expect(list.hasAttribute("data-fits"), "the bar fits").toBe(true);
    expect(getComputedStyle(list).overflowX).toBe("hidden");
  });
});
