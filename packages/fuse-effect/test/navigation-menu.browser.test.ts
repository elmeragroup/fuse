import * as Schema from "effect/Schema";
import * as BrowserHost from "effect/ui/html/BrowserHost";
import * as Html from "effect/ui/html/Html";
import * as UiSchema from "effect/ui/UiSchema";
import { beforeEach, describe, expect, it, onTestFinished, vi } from "vitest";
import { commands, page, userEvent } from "vitest/browser";

import { nextFrames, pendingTimeout, pollFrames, useFakeTimeouts } from "../../fuse/test/animation-frames.ts";
import { assertFocusRingOnKeyboardAbsentOnMouse } from "../../fuse/test/assert-focus-ring.ts";
import { assertNoAxeViolations } from "../../fuse/test/axe.ts";
import { hoverHeld } from "../../fuse/test/clock-neutral-input.ts";
import "../dist/styles.css";
import "../dist/themes.css";
import { NavigationMenu, NavigationMenuInline } from "../src/navigation-menu";
import { betweenDevicePixels, toDevicePixel } from "./device-pixel";
import { mountEffect } from "./mount";
import {
  centerOf,
  enterReaching,
  leaveReaching,
  mountInline,
  mountNested,
  mountTabSite,
  restedOn,
} from "./navigation-menu-fixtures";
import type { InlineOptions } from "./navigation-menu-fixtures";
import { byText, shadowRoot } from "./shadow-root";

// Expectations come from React Fuse's navigation-menu.browser.test.tsx: the root is a named
// navigation landmark whose trigger starts collapsed; a press, hover, Enter or ArrowDown on a trigger
// opens its panel in the popup the trigger controls; Escape from the panel closes it and returns
// focus to the trigger; an active link is the current page and the others are not; an open popup
// stays inside a viewport that narrows and its wider panel scrolls. Placement comes from React Fuse's
// Root, `bottom`, `start` and 8px, and dismissal, Tab and hover switching from Base UI's
// NavigationMenu, which the kit's mirrors.

/** The gap between the trigger and the popup that React Fuse's `NavigationMenu.Root` sets. */
const ROOT_SIDE_OFFSET = 8;

const SiteMessage = UiSchema.TaggedEnum({
  RequestedOpen: { value: Schema.String },
  RequestedClose: { reason: Schema.String },
});

const SiteProps = Schema.Struct({
  orientation: Schema.Literals(["horizontal", "vertical"]),
  /** The width of the Products panel's block, to make it wider than a narrow viewport. */
  panelWidth: Schema.NullOr(Schema.Finite),
  /**
   * How the view draws the popup: through `panelPopup`, or `composed` from the kit-named parts
   * `portal`, `positioner`, `popup` and `viewport`, as a consumer may compose them.
   */
  draw: Schema.Literals(["panelPopup", "composed"]),
});

type SiteOptions = typeof SiteProps.Type;

const DEFAULTS: SiteOptions = { orientation: "horizontal", panelWidth: null, draw: "panelPopup" };

/**
 * A "Before" button, a Fuse navigation menu whose open item lives in the model, with a Products and a
 * Services trigger and an About link, then an "After" button and a paragraph outside. It prints the
 * close reasons, so a test reads what each input sent.
 */
const Site = Html.component({
  name: "Site",
  props: SiteProps,
  model: Schema.Struct({ value: Schema.NullOr(Schema.String), closes: Schema.Array(Schema.String) }),
  message: SiteMessage,
}).make({
  init: () => ({ value: null, closes: [] }),
  update: {
    RequestedOpen: ($, { value }) => $.evolve({ value: () => value }),
    RequestedClose: ($, { reason }) => $.evolve({ value: () => null, closes: (all) => [...all, reason] }),
  },
  view: (h, model) =>
    h.div.children(
      h.button.attr("type", "button").children("Before"),
      // Clear of the viewport's 5px collision padding, so the popup keeps its start alignment.
      h.div.attr("style", "padding-inline: 40px").children(
        NavigationMenu(h, {
          props: { value: model.value, orientation: h.props.orientation },
          onEmit: {
            RequestedOpen: ({ value }) => SiteMessage.RequestedOpen({ value }),
            RequestedClose: ({ reason }) => SiteMessage.RequestedClose({ reason }),
            Settled: () => undefined,
          },
          view: (menu) => {
            const panels = [
              menu.value === "products" &&
                menu
                  .content(h.div)
                  .children(
                    h.div
                      .attr(
                        "style",
                        h.props.panelWidth === null ? undefined : `width: ${String(h.props.panelWidth)}px`
                      )
                      .children(
                        menu.link({ element: h.a.attr("href", "#electricity") }).children("Electricity"),
                        menu.link({ element: h.a.attr("href", "#gas") }).children("Gas")
                      )
                  ),
              menu.value === "services" &&
                menu
                  .content(h.div)
                  .children(
                    menu
                      .link({ element: h.a.attr("href", "#support"), closeOnClick: true })
                      .children("Support")
                  ),
            ];
            return menu
              .root(h.nav.attr("aria-label", "Site"))
              .children(
                menu
                  .list(h.ul)
                  .children(
                    menu
                      .item(h.li)
                      .children(
                        menu
                          .trigger({ element: h.button, value: "products" })
                          .children("Products", menu.indicator({ element: h.span, value: "products" }))
                      ),
                    menu
                      .item(h.li)
                      .children(menu.trigger({ element: h.button, value: "services" }).children("Services")),
                    menu
                      .item(h.li)
                      .children(
                        menu
                          .link({ element: h.a.attr("href", "#about"), active: true, box: "bar" })
                          .children("About")
                      )
                  ),
                h.props.draw === "panelPopup"
                  ? menu.panelPopup({}, ...panels)
                  : menu
                      .portal(h.div)
                      ?.children(
                        menu
                          .positioner(h.div)
                          .children(menu.popup(h.div).children(menu.viewport(h.div).children(...panels)))
                      )
              );
          },
        })
      ),
      h.button.attrs({ type: "button", style: "position: fixed; right: 0; bottom: 0" }).children("After"),
      h.p.attr("style", "position: fixed; left: 0; bottom: 0").children("Outside the menu"),
      h.output.attr("aria-label", "Closes").children(model.closes.join(","))
    ),
});

const mount = (options: Partial<SiteOptions> = {}) =>
  mountEffect((container, key) => BrowserHost.mount(Site, { ...DEFAULTS, ...options }, container, { key }));

const button = (name: string) => page.getByRole("button", { name, exact: true });
const link = (name: string) => page.getByRole("link", { name, exact: true });
const closes = () => page.getByRole("status", { name: "Closes" });

function elementOf(locator: ReturnType<typeof page.getByRole>): HTMLElement {
  const element = locator.element();
  if (!(element instanceof HTMLElement)) throw new Error("Expected an HTML element");
  return element;
}

/** The popup the trigger controls, once its enter transition and the subtree's animations have finished. */
async function openedPopup(trigger: HTMLElement): Promise<HTMLElement> {
  await vi.waitFor(() => {
    expect(trigger.getAttribute("aria-expanded")).toBe("true");
  });
  const id = trigger.getAttribute("aria-controls");
  const tree = trigger.getRootNode();
  const popup =
    id === null || !(tree instanceof Document || tree instanceof ShadowRoot) ? null : tree.getElementById(id);
  if (popup === null) throw new Error("Expected the trigger to control a popup");
  await vi.waitFor(() => {
    expect(popup.parentElement?.parentElement?.querySelector("[data-starting-style]")).toBeNull();
  });
  await Promise.allSettled(document.getAnimations().map((animation) => animation.finished));
  return popup;
}

async function closed(): Promise<void> {
  await vi.waitFor(() => {
    expect(link("Electricity").query()).toBeNull();
    expect(link("Support").query()).toBeNull();
  });
}

/** Moves the pointer onto the "Before" button, away from the triggers, so a hover cannot open a panel. */
async function parkPointer(): Promise<void> {
  await userEvent.hover(elementOf(button("Before")));
}

// Each test starts with the pointer off the page, so no trigger is drawn under the spot a previous
// test left it on, and only the test's own moves hover one.
beforeEach(async () => {
  await commands.parkPointer();
});

describe("NavigationMenu", () => {
  it("draws a named navigation landmark with Fuse's slots, its triggers collapsed and no panel, and passes axe", async () => {
    const { host } = mount();
    await expect.element(button("Products")).toBeInTheDocument();
    const nav = elementOf(page.getByRole("navigation", { name: "Site" }));
    expect(nav.tagName).toBe("NAV");
    expect(nav.getAttribute("data-slot")).toBe("navigation-menu");
    expect(nav.getAttribute("data-orientation")).toBe("horizontal");
    const list = nav.querySelector(":scope > ul");
    expect(list?.getAttribute("data-slot")).toBe("navigation-menu-list");
    expect(list?.getAttribute("data-orientation")).toBe("horizontal");
    expect(list?.querySelector(":scope > li")?.getAttribute("data-slot")).toBe("navigation-menu-item");

    const products = elementOf(button("Products"));
    expect(products.getAttribute("data-slot")).toBe("navigation-menu-trigger");
    expect(products.getAttribute("type")).toBe("button");
    expect(products.getAttribute("aria-expanded")).toBe("false");
    // The caret follows the label and the indicator, and points to the menu's side.
    const caret = products.lastElementChild;
    expect(caret?.tagName).toBe("svg");
    expect(caret?.getAttribute("aria-hidden")).toBe("true");
    expect(caret?.getAttribute("data-side")).toBe("bottom");
    expect(link("Electricity").query()).toBeNull();
    await assertNoAxeViolations(host);
  });

  it("opens the panel from a press in a popup in the top layer, 8px below the trigger at its start, and passes axe", async () => {
    const { host } = mount();
    const products = elementOf(button("Products"));
    await userEvent.click(products);
    const popup = await openedPopup(products);
    expect(popup.getAttribute("data-slot")).toBe("navigation-menu-popup");
    expect(popup.contains(elementOf(link("Electricity")))).toBe(true);
    // The popup sits in the portal, the manual popover drawn inside the root, after the list.
    const portal = popup.parentElement?.parentElement;
    expect(portal?.matches(":popover-open")).toBe(true);
    expect(elementOf(page.getByRole("navigation", { name: "Site" })).contains(portal ?? null)).toBe(true);
    const content = elementOf(link("Electricity")).closest("[data-slot='navigation-menu-content']");
    expect(content === null ? false : popup.contains(content)).toBe(true);

    const trigger = products.getBoundingClientRect();
    const box = popup.getBoundingClientRect();
    expect(box.top - trigger.bottom).toBeCloseTo(ROOT_SIDE_OFFSET, 0);
    expect(box.left).toBeCloseTo(trigger.left, 0);
    expect(
      elementOf(page.getByRole("navigation", { name: "Site" }))
        .querySelector("[data-slot='navigation-menu-indicator']")
        ?.hasAttribute("data-popup-open")
    ).toBe(true);
    await assertNoAxeViolations(host);

    await userEvent.click(products);
    await closed();
    expect(products.getAttribute("aria-expanded")).toBe("false");
    await expect.element(closes()).toHaveTextContent("trigger-press");
  });

  // Unit under test: both ways to draw the panel. Oracle: the trigger's measured start and bottom,
  // rounded to the nearest device pixel, with the default 8px gap below the trigger.
  // A popup composed from the kit-named parts is placed by the same positioner part, which also
  // sizes the positioner by its content box under a preflight's `border-box`.
  it.each(["panelPopup", "composed"] as const)(
    "places the popup drawn by %s on the device pixel nearest a fractional trigger",
    async (draw) => {
      const preflight = document.createElement("style");
      preflight.textContent = "*, ::before, ::after { box-sizing: border-box; }";
      document.head.append(preflight);
      onTestFinished(() => preflight.remove());
      const { host } = mount({ draw });
      host.style.marginLeft = "20.3px";
      host.style.marginTop = "10.3px";
      const products = elementOf(button("Products"));
      await userEvent.click(products);
      const popup = await openedPopup(products);
      const trigger = products.getBoundingClientRect();
      expect(betweenDevicePixels(trigger.left), "the trigger's start sits between device pixels").toBe(true);
      expect(betweenDevicePixels(trigger.bottom), "the trigger's bottom sits between device pixels").toBe(
        true
      );
      const box = popup.getBoundingClientRect();
      expect(box.left).toBe(toDevicePixel(trigger.left));
      expect(box.top).toBe(toDevicePixel(trigger.bottom) + ROOT_SIDE_OFFSET);
      const positioner = popup.parentElement;
      if (positioner === null) throw new Error("Expected the positioner");
      expect(getComputedStyle(positioner).boxSizing).toBe("content-box");
    }
  );

  it("opens the panel when the pointer rests on the trigger, and switches to another trigger's panel on hover", async () => {
    mount();
    await parkPointer();
    await userEvent.hover(elementOf(button("Products")));
    await openedPopup(elementOf(button("Products")));
    await expect.element(link("Electricity")).toBeVisible();

    await userEvent.hover(elementOf(button("Services")));
    await openedPopup(elementOf(button("Services")));
    await expect.element(link("Support")).toBeVisible();
    expect(elementOf(button("Products")).getAttribute("aria-expanded")).toBe("false");
    await vi.waitFor(() => {
      expect(link("Electricity").query()).toBeNull();
    });

    await parkPointer();
    await closed();
    await expect.element(closes()).toHaveTextContent("trigger-hover");
  });

  // React Fuse leaves a trigger drawn under a resting pointer closed, and opens its panel on the
  // pointer's first move, so a menu drawn under the mouse opens no panel by itself. The kit opens on
  // the `pointerenter` that reaches the app, so none may reach it before the move.
  it("leaves a trigger drawn under a resting pointer closed, and opens its panel when the pointer moves", async () => {
    const first = mount();
    const { x, y } = centerOf(elementOf(button("Products")));
    await first.stop();
    await commands.movePointerTo(x, y);
    const { host } = mount();
    const reached = enterReaching(host, "Products");
    const products = elementOf(button("Products"));
    await restedOn(products);
    expect(reached()).toBe(false);
    expect(products.getAttribute("aria-expanded")).toBe("false");
    await commands.movePointerTo(x + 3, y);
    await openedPopup(products);
  });

  // Base UI cancels a hover's opening delay when the pointer leaves the trigger, a leave from a
  // layout shift included, so the panel stays closed. The guard holds back a still pointer's enter,
  // and the leave that matches an enter the app already heard must reach the app too.
  it("keeps the panel closed when the trigger shifts out from under the pointer during the hover delay", async () => {
    const { host } = mount();
    await parkPointer();
    // The hover's opening delay waits on this clock, so it ends only when the test moves it.
    useFakeTimeouts();
    const products = elementOf(button("Products"));
    const { x, y } = centerOf(products);
    await commands.movePointerTo(x, y);
    await pollFrames(() => products.matches(":hover"), true);
    const left = leaveReaching(host, "Products");
    // The menu moves down past the pointer, which stays where it was.
    host.style.paddingTop = "200px";
    await pollFrames(() => products.matches(":hover"), false);
    expect(left()).toBe(true);
    vi.advanceTimersByTime(1000);
    await nextFrames(2);
    expect(products.getAttribute("aria-expanded")).toBe("false");
  });

  it("fades and slides the incoming and outgoing panels when the pointer moves to another trigger", async () => {
    mount();
    await parkPointer();
    const products = elementOf(button("Products"));
    await userEvent.hover(products);
    await openedPopup(products);
    // Every transition that starts on a viewport container, from before the switch, so one that
    // ends before a poll still counts.
    const runs: Array<string> = [];
    const record = (event: TransitionEvent): void => {
      const target = event.target;
      if (!(target instanceof HTMLElement)) return;
      const container = target.hasAttribute("data-current")
        ? "incoming"
        : target.hasAttribute("data-previous")
          ? "outgoing"
          : null;
      if (container !== null) runs.push(`${container} ${event.propertyName}`);
    };
    document.addEventListener("transitionrun", record, true);
    try {
      await userEvent.hover(elementOf(button("Services")));
      await openedPopup(elementOf(button("Services")));
      await expect.element(link("Support")).toBeVisible();
      // Services is to the right of Products, so the incoming panel slides in from the right.
      await vi.waitFor(() => {
        expect(new Set(runs)).toEqual(
          new Set(["incoming opacity", "incoming translate", "outgoing opacity", "outgoing translate"])
        );
      });
    } finally {
      document.removeEventListener("transitionrun", record, true);
    }
  });

  it("opens from Enter and from ArrowDown with focus on the trigger, and Escape from the panel closes it and returns focus to the trigger", async () => {
    mount();
    await parkPointer();
    const products = elementOf(button("Products"));
    for (const key of ["{Enter}", "{ArrowDown}"]) {
      products.focus();
      await userEvent.keyboard(key);
      await openedPopup(products);
      await expect.element(button("Products")).toHaveFocus();

      elementOf(link("Electricity")).focus();
      await userEvent.keyboard("{Escape}");
      await closed();
      expect(products.getAttribute("aria-expanded"), key).toBe("false");
      await expect.element(button("Products")).toHaveFocus();
    }
    await expect.element(closes()).toHaveTextContent("escape-key,escape-key");
  });

  it("moves focus along the list with the arrow keys", async () => {
    mount();
    elementOf(button("Products")).focus();
    await userEvent.keyboard("{ArrowRight}");
    await expect.element(button("Services")).toHaveFocus();
    await userEvent.keyboard("{ArrowRight}");
    await expect.element(link("About")).toHaveFocus();
    await userEvent.keyboard("{ArrowLeft}");
    await expect.element(button("Services")).toHaveFocus();
    expect(elementOf(button("Services")).getAttribute("aria-expanded")).toBe("false");
  });

  // The close on Tab to the next trigger is the kit's, a decided difference in the module record:
  // React Fuse keeps the panel open there.
  it("takes Tab from the open trigger into the panel, and Tab past the panel's last link to the next trigger closes it", async () => {
    mount();
    await parkPointer();
    const products = elementOf(button("Products"));
    products.focus();
    await userEvent.keyboard("{Enter}");
    await openedPopup(products);

    await userEvent.keyboard("{Tab}");
    await expect.element(link("Electricity")).toHaveFocus();
    await userEvent.keyboard("{Tab}");
    await expect.element(link("Gas")).toHaveFocus();
    await userEvent.keyboard("{Tab}");
    await expect.element(button("Services")).toHaveFocus();
    await closed();
    await expect.element(closes()).toHaveTextContent("focus-out");
  });

  // Unit under test: Tab from the last trigger in the list, whose panel's first link is the next stop
  // in the page's order. Oracle: React Fuse's NavigationMenu with the same menu, measured in
  // Chromium: Tab goes to the panel's first link, on through its links, then past the menu, closing
  // the panel; Shift+Tab from the first link goes back to the trigger with the panel left open. The
  // packed gate holds the WebKit order.
  it("takes Tab from the last open trigger through its panel's links and past the menu, closing the panel", async () => {
    mountTabSite();
    await parkPointer();
    const services = elementOf(button("Services"));
    services.focus();
    await userEvent.keyboard("{Enter}");
    await openedPopup(services);
    await userEvent.keyboard("{Tab}");
    await expect.element(link("Support")).toHaveFocus();
    await userEvent.keyboard("{Tab}");
    await expect.element(link("Billing")).toHaveFocus();
    await userEvent.keyboard("{Tab}");
    await expect.element(button("After")).toHaveFocus();
    await vi.waitFor(() => {
      expect(link("Billing").query()).toBeNull();
    });
  });

  it("takes Shift+Tab from the panel's first link back to its trigger, with the panel left open", async () => {
    mountTabSite();
    await parkPointer();
    const services = elementOf(button("Services"));
    services.focus();
    await userEvent.keyboard("{Enter}");
    await openedPopup(services);
    await userEvent.keyboard("{Tab}");
    await expect.element(link("Support")).toHaveFocus();
    await userEvent.keyboard("{Shift>}{Tab}{/Shift}");
    await expect.element(button("Services")).toHaveFocus();
    expect(services.getAttribute("aria-expanded")).toBe("true");
  });

  it("closes on a press outside, and on a press on a link that closes on click", async () => {
    mount();
    const products = elementOf(button("Products"));
    await userEvent.click(products);
    await openedPopup(products);
    await userEvent.click(page.getByText("Outside the menu"));
    await closed();
    await expect.element(closes()).toHaveTextContent("outside-press");

    const services = elementOf(button("Services"));
    await userEvent.click(services);
    await openedPopup(services);
    await userEvent.click(elementOf(link("Support")));
    await closed();
    await expect.element(closes()).toHaveTextContent("outside-press,link-press");
  });

  it("marks an active link as the current page with the bar's box, and leaves a panel link unmarked in a row's box", async () => {
    mount();
    const about = elementOf(link("About"));
    expect(about.getAttribute("aria-current")).toBe("page");
    expect(about.hasAttribute("data-active")).toBe(true);
    expect(about.getAttribute("data-slot")).toBe("navigation-menu-link");

    const products = elementOf(button("Products"));
    await userEvent.click(products);
    await openedPopup(products);
    const electricity = elementOf(link("Electricity"));
    expect(electricity.hasAttribute("aria-current")).toBe(false);
    // The bar's box is the trigger's `md` control height; a row's follows the row metric.
    expect(about.getBoundingClientRect().height).toBe(products.getBoundingClientRect().height);
    const rowMetric = document.createElement("div");
    rowMetric.style.height = "var(--row-h)";
    electricity.append(rowMetric);
    expect(getComputedStyle(electricity).minHeight).toBe(getComputedStyle(rowMetric).height);
    rowMetric.remove();
  });

  it("keeps an open popup within a viewport that narrows, and scrolls the wider panel", async () => {
    const initial = { width: window.innerWidth, height: window.innerHeight };
    await page.viewport(1024, 768);
    try {
      mount({ panelWidth: 600 });
      const products = elementOf(button("Products"));
      await userEvent.click(products);
      const popup = await openedPopup(products);
      const content = elementOf(link("Electricity")).closest("[data-slot='navigation-menu-content']");
      if (!(content instanceof HTMLElement)) throw new Error("Expected the panel");

      await page.viewport(360, 768);
      await vi.waitFor(() => {
        const box = popup.getBoundingClientRect();
        expect(box.left).toBeGreaterThanOrEqual(0);
        expect(box.right).toBeLessThanOrEqual(document.documentElement.clientWidth);
      });
      await userEvent.wheel(content, { delta: { x: 100 } });
      await vi.waitFor(() => {
        expect(content.scrollLeft).toBeGreaterThan(0);
      });
    } finally {
      await page.viewport(initial.width, initial.height);
    }
  });

  it("stacks a vertical menu's triggers as full-width rows that open with ArrowRight", async () => {
    mount({ orientation: "vertical" });
    await parkPointer();
    const nav = elementOf(page.getByRole("navigation", { name: "Site" }));
    expect(nav.getAttribute("data-orientation")).toBe("vertical");
    const products = elementOf(button("Products"));
    const services = elementOf(button("Services"));
    expect(services.getBoundingClientRect().top).toBeGreaterThanOrEqual(
      products.getBoundingClientRect().bottom
    );
    expect(products.getBoundingClientRect().width).toBe(services.getBoundingClientRect().width);

    products.focus();
    await userEvent.keyboard("{ArrowDown}");
    await expect.element(button("Services")).toHaveFocus();
    expect(services.getAttribute("aria-expanded")).toBe("false");
    await userEvent.keyboard("{ArrowRight}");
    await openedPopup(services);
    await expect.element(link("Support")).toBeVisible();
  });

  it("gives the trigger the shared keyboard focus ring", async () => {
    mount();
    await assertFocusRingOnKeyboardAbsentOnMouse(elementOf(button("Before")), elementOf(button("Products")));
  });
});

/** Opens the Products panel with a press, the pointer then parked away from the triggers. */
async function openProducts(): Promise<HTMLElement> {
  const products = elementOf(button("Products"));
  await userEvent.click(products);
  await openedPopup(products);
  await parkPointer();
  return products;
}

// Expectations come from React Fuse's nested NavigationMenu tests and the same menu measured in React
// Fuse: a vertical Root in a panel opens its own popup to the right of its trigger while the outer
// popup stays open; Escape from the submenu's panel closes only the submenu and returns focus to its
// trigger, and a second Escape closes the outer panel and returns focus to its trigger; the arrow
// keys move focus down the submenu's triggers; Tab from the open submenu trigger goes through its
// panel, then on to the submenu's next trigger. The kit then closes the submenu, where React Fuse
// keeps it open: a decided difference in the module record.
describe("nested NavigationMenu", () => {
  it("draws the submenu as a second navigation landmark, named, with vertical rows and a caret pointing right, and passes axe", async () => {
    const { host } = mountNested();
    await openProducts();
    const submenu = elementOf(page.getByRole("navigation", { name: "Products" }));
    expect(submenu.getAttribute("data-slot")).toBe("navigation-menu");
    expect(submenu.getAttribute("data-orientation")).toBe("vertical");
    expect(
      page
        .getByRole("navigation")
        .elements()
        .map((nav) => nav.getAttribute("aria-label"))
    ).toEqual(["Site", "Products"]);
    const business = elementOf(button("Business"));
    expect(business.getAttribute("data-slot")).toBe("navigation-menu-trigger");
    expect(business.lastElementChild?.getAttribute("data-side")).toBe("right");
    // A vertical trigger is a full-width row: Business and Homes share one width.
    expect(business.getBoundingClientRect().width).toBe(
      elementOf(button("Homes")).getBoundingClientRect().width
    );
    await assertNoAxeViolations(host);
  });

  it("opens the submenu's panel from a press in a popup of its own to the right of its trigger, with the outer panel left open", async () => {
    const { host } = mountNested();
    const products = await openProducts();
    const business = elementOf(button("Business"));
    await userEvent.click(business);
    const popup = await openedPopup(business);
    await parkPointer();
    const outerPopup = document.getElementById(products.getAttribute("aria-controls") ?? "");
    expect(popup).not.toBe(outerPopup);
    expect(popup.getAttribute("data-slot")).toBe("navigation-menu-popup");
    expect(popup.contains(elementOf(link("Power contracts")))).toBe(true);
    expect(popup.parentElement?.parentElement?.matches(":popover-open")).toBe(true);
    expect(popup.getBoundingClientRect().left).toBeGreaterThanOrEqual(business.getBoundingClientRect().right);
    expect(products.getAttribute("aria-expanded")).toBe("true");
    await expect.element(link("Electricity")).toBeVisible();
    await assertNoAxeViolations(host);
  });

  // Unit under test: the submenu popup's width, opened to the side, under Tailwind's preflight,
  // which makes every box `border-box`. Oracle: React Fuse under the same preflight, whose positioner
  // has no padding, shows each row on one line, at the height of a one-line row.
  it("keeps the submenu's rows on one line under a preflight's border-box", async () => {
    const preflight = document.createElement("style");
    preflight.textContent = "*, ::before, ::after { box-sizing: border-box; }";
    document.head.append(preflight);
    try {
      mountNested();
      await openProducts();
      const business = elementOf(button("Business"));
      await userEvent.click(business);
      await openedPopup(business);
      expect(elementOf(link("Power contracts")).getBoundingClientRect().height).toBe(
        elementOf(link("Hedging")).getBoundingClientRect().height
      );
    } finally {
      preflight.remove();
    }
  });

  it("opens the submenu's panel when the pointer rests on its trigger, with the outer panel left open", async () => {
    mountNested();
    const products = await openProducts();
    await userEvent.hover(elementOf(button("Business")));
    await expect.element(link("Power contracts")).toBeVisible();
    expect(elementOf(button("Business")).getAttribute("aria-expanded")).toBe("true");
    expect(products.getAttribute("aria-expanded")).toBe("true");
  });

  it("closes only the submenu on Escape from its panel, with focus back on its trigger, and the outer panel on a second Escape", async () => {
    mountNested();
    const products = await openProducts();
    const business = elementOf(button("Business"));
    await userEvent.click(business);
    await openedPopup(business);
    elementOf(link("Power contracts")).focus();
    await userEvent.keyboard("{Escape}");
    await vi.waitFor(() => {
      expect(link("Power contracts").query()).toBeNull();
    });
    await expect.element(button("Business")).toHaveFocus();
    expect(products.getAttribute("aria-expanded")).toBe("true");

    await userEvent.keyboard("{Escape}");
    await closed();
    await expect.element(button("Products")).toHaveFocus();
  });

  it("moves focus down the submenu's triggers with ArrowDown without opening one", async () => {
    mountNested();
    await openProducts();
    elementOf(button("Business")).focus();
    await userEvent.keyboard("{ArrowDown}");
    await expect.element(button("Homes")).toHaveFocus();
    expect(elementOf(button("Homes")).getAttribute("aria-expanded")).toBe("false");
  });

  it("takes Tab from the open submenu trigger through its panel, then to the submenu's next trigger, closing the submenu", async () => {
    mountNested();
    await openProducts();
    const business = elementOf(button("Business"));
    business.focus();
    await userEvent.keyboard("{Enter}");
    await openedPopup(business);
    const stops: Array<string> = [];
    for (const _ of [1, 2, 3, 4, 5]) {
      await userEvent.keyboard("{Tab}");
      stops.push(document.activeElement?.textContent.trim() ?? "");
    }
    expect(stops).toEqual(["Power contracts", "Hedging", "Homes", "Gas", "Services"]);
    expect(business.getAttribute("aria-expanded")).toBe("false");
  });
});

/** The text of the element with focus, followed into open shadow roots. */
function focusedText(): string {
  let active = document.activeElement;
  while (active?.shadowRoot?.activeElement != null) active = active.shadowRoot.activeElement;
  return active?.textContent.trim() ?? "";
}

/** Presses `key` `count` times, and returns the text of the element with focus after each press. */
async function presses(key: string, count: number): Promise<ReadonlyArray<string>> {
  const stops: Array<string> = [];
  for (const _ of Array.from({ length: count })) {
    await userEvent.keyboard(key);
    stops.push(focusedText());
  }
  return stops;
}

/** Opens the Audiences panel with a press, the pointer then parked away from the triggers. */
async function openAudiences(): Promise<HTMLElement> {
  const audiences = elementOf(button("Audiences"));
  await userEvent.click(audiences);
  await openedPopup(audiences);
  await parkPointer();
  return audiences;
}

// Expectations come from React Fuse's inline Root tests and the same menu measured in React Fuse: the
// inline Root's default item shows its panel in the Viewport inside the outer panel, a press on
// another trigger swaps it, ArrowDown moves focus without swapping and Enter or Space swaps; its
// triggers have no caret and no `aria-controls`, and the page keeps one named landmark; the mouse
// resting on a trigger swaps the panel, and neither the pointer leaving nor a press on the open
// trigger hides it; Escape in it closes the outer panel and returns focus to the outer trigger; with
// no item open the viewport is empty.
describe("inline NavigationMenu", () => {
  it("does not switch panels when a hovered trigger becomes disabled before the delay", async () => {
    const Message = UiSchema.TaggedEnum({
      Disabled: {},
      Opened: { value: Schema.String },
    });
    const Fixture = Html.component({
      name: "DisabledInlineTriggerFixture",
      model: Schema.Struct({ disabled: Schema.Boolean, value: Schema.String }),
      message: Message,
    }).make({
      init: () => ({ disabled: false, value: "homes" }),
      update: {
        Disabled: ($) => $.evolve({ disabled: true }),
        Opened: ($, { value }) => $.evolve({ value }),
      },
      view: (h, model) =>
        h.div.children(
          h.button.on("click", Message.Disabled()).children("Disable Businesses"),
          NavigationMenuInline(h, {
            props: { value: model.value, delay: 100 },
            onEmit: { RequestedOpen: ({ value }) => Message.Opened({ value }) },
            view: (menu) =>
              menu
                .root(h.div)
                .children(
                  menu
                    .list(h.ul)
                    .children(
                      menu
                        .item(h.li)
                        .children(menu.trigger({ element: h.button, value: "homes" }).children("Homes")),
                      menu
                        .item(h.li)
                        .children(
                          menu
                            .trigger({ element: h.button, value: "businesses", disabled: model.disabled })
                            .children("Businesses")
                        )
                    ),
                  menu.viewport(h.div).children(menu.value)
                ),
          })
        ),
    });
    mountEffect((container, key) => BrowserHost.mount(Fixture, {}, container, { key }));

    await userEvent.hover(button("Disable Businesses"));
    useFakeTimeouts();
    await hoverHeld(elementOf(button("Businesses")));
    await pendingTimeout();
    const businesses = elementOf(button("Businesses"));
    elementOf(button("Disable Businesses")).click();
    await pollFrames(() => businesses.matches(":disabled"), true);
    await vi.advanceTimersByTimeAsync(100);
    await nextFrames(2);
    expect(elementOf(button("Homes"))).toHaveAttribute("aria-expanded", "true");
  });

  it("shows the open item's panel in its viewport inside the outer panel, and swaps it on a press, and passes axe", async () => {
    const { host } = mountInline();
    const audiences = await openAudiences();
    const spot = elementOf(link("Spot price"));
    const viewport = spot.closest("[data-slot='navigation-menu-viewport']");
    const outerContent = viewport?.parentElement?.closest("[data-slot='navigation-menu-content']");
    const outerPopup = document.getElementById(audiences.getAttribute("aria-controls") ?? "");
    if (!(viewport instanceof HTMLElement) || !(outerContent instanceof HTMLElement) || outerPopup === null) {
      throw new Error("Expected the panel in a viewport inside the outer panel");
    }
    expect(outerPopup.contains(outerContent)).toBe(true);
    expect(spot.closest("[data-slot='navigation-menu-content']")?.parentElement).toBe(viewport);

    const root = viewport.parentElement;
    expect(root?.tagName).toBe("DIV");
    expect(root?.getAttribute("data-slot")).toBe("navigation-menu");
    expect(root?.getAttribute("data-orientation")).toBe("vertical");
    expect(
      page
        .getByRole("navigation")
        .elements()
        .map((nav) => nav.getAttribute("aria-label"))
    ).toEqual(["Site"]);

    const homes = elementOf(button("Homes"));
    expect(homes.getAttribute("aria-expanded")).toBe("true");
    expect(homes.getAttribute("data-slot")).toBe("navigation-menu-trigger");
    expect(homes.hasAttribute("aria-controls")).toBe(false);
    // An inline trigger's panel is already beside its list, so it has no caret.
    expect(homes.querySelector("svg")).toBeNull();
    expect(audiences.querySelector("svg")).not.toBeNull();
    // A vertical trigger is a full-width row: Homes and Businesses share one width.
    expect(homes.getBoundingClientRect().width).toBe(
      elementOf(button("Businesses")).getBoundingClientRect().width
    );
    await assertNoAxeViolations(host);

    await userEvent.click(elementOf(button("Businesses")));
    await expect.element(link("Fixed price")).toBeVisible();
    expect(viewport.contains(elementOf(link("Fixed price")))).toBe(true);
    expect(link("Spot price").query()).toBeNull();
    expect(homes.getAttribute("aria-expanded")).toBe("false");
    expect(elementOf(button("Businesses")).getAttribute("aria-expanded")).toBe("true");
  });

  it("moves focus down the list with ArrowDown without swapping, and swaps the panel on Enter or Space", async () => {
    mountInline();
    await openAudiences();
    elementOf(button("Homes")).focus();
    await userEvent.keyboard("{ArrowDown}");
    await expect.element(button("Businesses")).toHaveFocus();
    expect(elementOf(button("Businesses")).getAttribute("aria-expanded")).toBe("false");
    await expect.element(link("Spot price")).toBeVisible();

    await userEvent.keyboard("{Enter}");
    await expect.element(link("Fixed price")).toBeVisible();
    expect(link("Spot price").query()).toBeNull();

    await userEvent.keyboard("{ArrowUp}");
    await expect.element(button("Homes")).toHaveFocus();
    await userEvent.keyboard(" ");
    await expect.element(link("Spot price")).toBeVisible();
  });

  // The inline menu's events hold no close, so neither the pointer leaving nor a press on the open
  // trigger can hide a panel; that holds by construction and needs no test.
  it("keeps the shown panel when a trigger is drawn under a resting pointer, and swaps it when the pointer moves", async () => {
    const { host } = mountInline();
    const audiences = await openAudiences();
    const { x, y } = centerOf(elementOf(button("Businesses")));
    audiences.focus();
    await userEvent.keyboard("{Escape}");
    await vi.waitFor(() => {
      expect(button("Businesses").query()).toBeNull();
    });
    await commands.movePointerTo(x, y);
    const reached = enterReaching(host, "Businesses");
    await userEvent.keyboard("{Enter}");
    await openedPopup(audiences);
    const businesses = elementOf(button("Businesses"));
    await restedOn(businesses);
    expect(reached()).toBe(false);
    expect(businesses.getAttribute("aria-expanded")).toBe("false");
    expect(elementOf(button("Homes")).getAttribute("aria-expanded")).toBe("true");
    await commands.movePointerTo(x + 3, y);
    await expect.element(link("Fixed price")).toBeVisible();
    expect(businesses.getAttribute("aria-expanded")).toBe("true");
  });

  it("swaps the panel when the mouse rests on a trigger", async () => {
    mountInline();
    await openAudiences();
    await userEvent.hover(elementOf(button("Businesses")));
    await expect.element(link("Fixed price")).toBeVisible();
    expect(elementOf(button("Businesses")).getAttribute("aria-expanded")).toBe("true");
    expect(elementOf(button("Homes")).getAttribute("aria-expanded")).toBe("false");
  });

  it("closes the outer panel on Escape from the inline panel, with focus back on the outer trigger", async () => {
    mountInline();
    const audiences = await openAudiences();
    elementOf(link("Spot price")).focus();
    await userEvent.keyboard("{Escape}");
    await vi.waitFor(() => {
      expect(button("Homes").query()).toBeNull();
    });
    expect(audiences.getAttribute("aria-expanded")).toBe("false");
    await expect.element(button("Audiences")).toHaveFocus();
  });

  it("leaves the viewport empty while no item is open", async () => {
    mountInline(null);
    await openAudiences();
    const homes = elementOf(button("Homes"));
    expect(homes.getAttribute("aria-expanded")).toBe("false");
    expect(elementOf(button("Businesses")).getAttribute("aria-expanded")).toBe("false");
    const viewport = homes
      .closest("[data-slot='navigation-menu']")
      ?.querySelector("[data-slot='navigation-menu-viewport']");
    expect(viewport?.childElementCount).toBe(0);
  });

  // Unit under test: the Tab order around an inline menu's panel, which is drawn after its list.
  // Oracle: React Fuse's inline Root with a link after it in the outer panel, measured in Chromium:
  // Tab goes from the open trigger through its panel's links to the next trigger and on to the link;
  // Shift+Tab from the link comes back through the panel in document order, last link first; with
  // the last trigger open, Tab from its panel goes on to the link. The record keeps WebKit's order.

  it("takes Tab from the open inline trigger through its panel to the next trigger and on out of the inline menu", async () => {
    mountInline();
    const audiences = await openAudiences();
    audiences.focus();
    expect(await presses("{Tab}", 5)).toEqual([
      "Homes",
      "Spot price",
      "Variable",
      "Businesses",
      "Compare plans",
    ]);
  });

  it("takes Shift+Tab from after the inline menu back through its panel, last link first, and on to its trigger", async () => {
    mountInline();
    await openAudiences();
    elementOf(link("Compare plans")).focus();
    expect(await presses("{Shift>}{Tab}{/Shift}", 4)).toEqual([
      "Variable",
      "Spot price",
      "Homes",
      "Audiences",
    ]);
  });

  it("takes Tab from the last open inline trigger's panel on out of the inline menu", async () => {
    mountInline("businesses");
    await openAudiences();
    elementOf(link("Fixed price")).focus();
    expect(await presses("{Tab}", 1)).toEqual(["Compare plans"]);
  });
});

/** Mounts the inline site with `options` and opens its Audiences panel by a press, the pointer parked. */
async function openInline(initial: string | null, options: InlineOptions): Promise<ParentNode> {
  const tree = options.parent ?? document;
  mountInline(initial, options);
  const audiences = byText(tree, "button", "Audiences");
  await userEvent.click(audiences);
  await openedPopup(audiences);
  await userEvent.hover(byText(tree, "button", "Before"));
  return tree;
}

// Unit under test: the inline menu's own focus steps, the panel entry from the outer trigger, the
// list's arrow keys and the Tab bridge around the inline panel, in the element's own tree and with
// the kit's direction and Tab-stop rules. Oracles: the light-DOM orders above, which React Fuse
// measured; the kit's ListNavigation, where a provider's right-to-left swaps Left and Right and
// wins over CSS; and the HTML Tab model, where a closed `<details>` hides all but its summary.
describe("inline NavigationMenu, focus rules", () => {
  it("moves focus with the arrow keys, takes Tab into and out of the panels, and closes the outer panel on Escape with focus back on its trigger inside a shadow root", async () => {
    const shadow = shadowRoot();
    const tree = await openInline("homes", { parent: shadow, listLink: true });
    const audiences = byText(tree, "button", "Audiences");

    byText(tree, "button", "Homes").focus();
    expect(await presses("{ArrowDown}", 2)).toEqual(["Businesses", "All audiences"]);
    expect(await presses("{ArrowUp}", 2)).toEqual(["Businesses", "Homes"]);
    expect(byText(tree, "button", "Businesses").getAttribute("aria-expanded")).toBe("false");

    audiences.focus();
    expect(await presses("{Tab}", 6)).toEqual([
      "Homes",
      "Spot price",
      "Variable",
      "Businesses",
      "All audiences",
      "Compare plans",
    ]);
    expect(await presses("{Shift>}{Tab}{/Shift}", 3)).toEqual(["Variable", "Spot price", "Homes"]);

    // Out of the outer panel, Tab goes to the trigger after Audiences, as in the light DOM.
    byText(tree, "a", "Compare plans").focus();
    expect(await presses("{Tab}", 1)).toEqual(["Services"]);
    // The panel stays open, as React Fuse's does, since focus stays in the menu.
    expect(audiences.getAttribute("aria-expanded")).toBe("true");
    expect(await presses("{Shift>}{Tab}{/Shift}", 1)).toEqual(["Compare plans"]);

    byText(tree, "a", "Spot price").focus();
    await userEvent.keyboard("{Escape}");
    await vi.waitFor(() => {
      expect(audiences.getAttribute("aria-expanded")).toBe("false");
      expect(shadow.querySelector("[data-navigation-inline-viewport]")).toBeNull();
    });
    expect(focusedText()).toBe("Audiences");
  });

  // Oracle: React Fuse's nested menu measured in Chromium, as in the nested block above: Tab from
  // the open submenu trigger runs Power contracts, Hedging, Homes, Gas, Services; Escape in the
  // submenu's panel closes it alone with focus on its trigger, and a second Escape the outer panel.
  it("takes Tab through a submenu's panel and Escape out of both panels, one at a time, inside a shadow root", async () => {
    const shadow = shadowRoot();
    mountNested(shadow);
    const products = byText(shadow, "button", "Products");
    await userEvent.click(products);
    await openedPopup(products);
    await userEvent.hover(byText(shadow, "button", "Before"));
    const business = byText(shadow, "button", "Business");
    business.focus();
    await userEvent.keyboard("{Enter}");
    await openedPopup(business);
    expect(await presses("{Tab}", 5)).toEqual(["Power contracts", "Hedging", "Homes", "Gas", "Services"]);

    business.focus();
    await userEvent.keyboard("{Enter}");
    await openedPopup(business);
    byText(shadow, "a", "Hedging").focus();
    await userEvent.keyboard("{Escape}");
    await vi.waitFor(() => {
      expect(business.getAttribute("aria-expanded")).toBe("false");
    });
    expect(products.getAttribute("aria-expanded")).toBe("true");
    expect(focusedText()).toBe("Business");
    await userEvent.keyboard("{Escape}");
    await vi.waitFor(() => {
      expect(products.getAttribute("aria-expanded")).toBe("false");
    });
    expect(focusedText()).toBe("Products");
  });

  it("takes Tab past the content of a closed details in the inline panel, onto its summary only", async () => {
    const tree = await openInline("homes", { details: true });
    byText(tree, "a", "Spot price").focus();
    expect(await presses("{Tab}", 3)).toEqual(["More homes", "Variable", "Businesses"]);
    expect(await presses("{Shift>}{Tab}{/Shift}", 2)).toEqual(["Variable", "More homes"]);
  });

  it("swaps Left and Right along a horizontal list under the kit's right-to-left DirectionProvider", async () => {
    const tree = await openInline("homes", { orientation: "horizontal", direction: "rtl", listLink: true });
    const homes = byText(tree, "button", "Homes");
    // The provider alone gives the direction: the page's CSS still runs left to right.
    expect(getComputedStyle(homes).direction).toBe("ltr");
    homes.focus();
    expect(await presses("{ArrowLeft}", 2)).toEqual(["Businesses", "All audiences"]);
    expect(await presses("{ArrowRight}", 2)).toEqual(["Businesses", "Homes"]);
    expect(await presses("{ArrowDown}", 1)).toEqual(["Homes"]);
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

  const BarMessage = UiSchema.TaggedEnum({
    RequestedOpen: { value: Schema.String },
    RequestedClose: {},
    Activated: { label: Schema.String },
    Shown: {},
    Rendered: {},
  });

  /**
   * Buttons that make Overview the active link, show the box and render the view again, then a
   * 240px scroll box whose top 300px is a spacer, so the bar sits below the box's visible area,
   * holding a bar of links wider than the box. `hidden` starts the box under `display: none`.
   */
  const NarrowBar = Html.component({
    name: "NarrowBar",
    props: Schema.Struct({ dir: Schema.Literals(["ltr", "rtl"]), hidden: Schema.Boolean }),
    model: Schema.Struct({
      value: Schema.NullOr(Schema.String),
      active: Schema.String,
      shown: Schema.Boolean,
      renders: Schema.Finite,
    }),
    message: BarMessage,
  }).make({
    init: ({ props }) => ({ value: null, active: "Careers", shown: !props.hidden, renders: 0 }),
    update: {
      RequestedOpen: ($, { value }) => $.evolve({ value: () => value }),
      RequestedClose: ($) => $.evolve({ value: () => null }),
      Activated: ($, { label }) => $.evolve({ active: () => label }),
      Shown: ($) => $.evolve({ shown: () => true }),
      Rendered: ($) => $.evolve({ renders: (renders) => renders + 1 }),
    },
    view: (h, model) =>
      h.div.children(
        h.button
          .attr("type", "button")
          .on("click", () => BarMessage.Activated({ label: "Overview" }))
          .children("Activate Overview"),
        h.button
          .attr("type", "button")
          .on("click", () => BarMessage.Shown())
          .children("Show the bar"),
        h.button
          .attr("type", "button")
          .on("click", () => BarMessage.Rendered())
          .children(`Rendered ${String(model.renders)}`),
        h.div
          .attrs({
            dir: h.props.dir,
            "data-testid": "box",
            style: model.shown ? "width: 240px; height: 120px; overflow: auto" : "display: none",
          })
          .children(
            h.div.attr("style", "height: 300px"),
            NavigationMenu(h, {
              props: { value: model.value },
              onEmit: {
                RequestedOpen: ({ value }) => BarMessage.RequestedOpen({ value }),
                RequestedClose: () => BarMessage.RequestedClose(),
                Settled: () => undefined,
              },
              view: (menu) =>
                menu.root(h.nav.attr("aria-label", "Site")).children(
                  menu.list(h.ul).children(
                    LABELS.map((label) =>
                      menu.item(h.li.key(label)).children(
                        menu
                          .link({
                            element: h.a.attr("href", `#${label}`),
                            active: label === model.active,
                            box: "bar",
                          })
                          .children(label)
                      )
                    )
                  )
                ),
            })
          )
      ),
  });

  /** The same box holding a bar of three triggers and two links, the last link active. */
  const NarrowMenu = Html.component({
    name: "NarrowMenu",
    model: Schema.Struct({ value: Schema.NullOr(Schema.String) }),
    message: BarMessage,
  }).make({
    init: () => ({ value: null }),
    update: {
      RequestedOpen: ($, { value }) => $.evolve({ value: () => value }),
      RequestedClose: ($) => $.evolve({ value: () => null }),
      Activated: ($) => $.model,
      Shown: ($) => $.model,
      Rendered: ($) => $.model,
    },
    view: (h, model) =>
      h.div.attrs({ "data-testid": "box", style: "width: 240px; height: 120px; overflow: auto" }).children(
        h.div.attr("style", "height: 300px"),
        NavigationMenu(h, {
          props: { value: model.value },
          onEmit: {
            RequestedOpen: ({ value }) => BarMessage.RequestedOpen({ value }),
            RequestedClose: () => BarMessage.RequestedClose(),
            Settled: () => undefined,
          },
          view: (menu) =>
            menu.root(h.nav.attr("aria-label", "Site")).children(
              menu.list(h.ul).children(
                ["Products and services", "Customer service", "Sustainability report"].map((label) =>
                  menu
                    .item(h.li.key(label))
                    .children(menu.trigger({ element: h.button, value: label }).children(label))
                ),
                menu
                  .item(h.li.key("about"))
                  .children(
                    menu.link({ element: h.a.attr("href", "#about"), box: "bar" }).children("About us")
                  ),
                menu
                  .item(h.li.key("careers"))
                  .children(
                    menu
                      .link({ element: h.a.attr("href", "#careers"), active: true, box: "bar" })
                      .children("Careers")
                  )
              ),
              menu.panelPopup(
                {},
                model.value !== null &&
                  menu
                    .content(h.div)
                    .children(menu.link({ element: h.a.attr("href", "#overview") }).children("Overview"))
              )
            ),
        })
      ),
  });

  const mountBar = (dir: "ltr" | "rtl" = "ltr", hidden = false) =>
    mountEffect((container, key) => BrowserHost.mount(NarrowBar, { dir, hidden }, container, { key }));

  const box = (): HTMLElement => elementOf(page.getByTestId("box"));

  function list(): HTMLElement {
    const element = document.querySelector('[data-slot="navigation-menu-list"]');
    if (!(element instanceof HTMLElement)) throw new Error("Expected the bar's list");
    return element;
  }

  /** Whether an element lies whole between the inline edges of the bar's list, to the nearest pixel. */
  function showsWhole(element: Element): boolean {
    const rect = element.getBoundingClientRect();
    const bar = list();
    const left = bar.getBoundingClientRect().left + bar.clientLeft;
    return (
      Math.round(rect.left) >= Math.round(left) &&
      Math.round(rect.right) <= Math.round(left + bar.clientWidth)
    );
  }

  const linkShows = (name: string): boolean => showsWhole(elementOf(link(name)));

  it.each(["ltr", "rtl"] as const)(
    "scrolls the active link of a %s bar into view at load, and only the bar",
    async (dir) => {
      mountBar(dir);
      await expect.element(link("Careers")).toBeInTheDocument();
      await expect.poll(() => linkShows("Careers")).toBe(true);
      expect([box().scrollTop, box().scrollLeft]).toEqual([0, 0]);
    }
  );

  it("brings the newly active link into view when the active link changes", async () => {
    mountBar();
    await expect.element(link("Careers")).toBeInTheDocument();
    await expect.poll(() => linkShows("Careers")).toBe(true);
    elementOf(button("Activate Overview")).click();
    await expect.element(link("Overview")).toHaveAttribute("aria-current", "page");
    await expect.poll(() => linkShows("Overview")).toBe(true);
    expect(box().scrollTop).toBe(0);
  });

  it("scrolls the active link into view once a bar hidden at load shows", async () => {
    mountBar("ltr", true);
    await expect.element(button("Show the bar")).toBeInTheDocument();
    await nextFrames(2);
    elementOf(button("Show the bar")).click();
    await expect.poll(() => linkShows("Careers")).toBe(true);
  });

  it("keeps a bar the user scrolled where the user left it as the view renders again", async () => {
    mountBar();
    await expect.element(link("Careers")).toBeInTheDocument();
    await expect.poll(() => linkShows("Careers")).toBe(true);
    const scrolled = new Promise((resolve) => {
      list().addEventListener("scroll", resolve, { once: true });
    });
    list().scrollLeft = 0;
    await scrolled;
    elementOf(button("Rendered 0")).click();
    await expect.element(button("Rendered 1")).toBeInTheDocument();
    await nextFrames(2);
    expect(list().scrollLeft).toBe(0);
  });

  it("scrolls each item whole into view as Shift+Tab moves focus back along the bar", async () => {
    mountEffect((container, key) => BrowserHost.mount(NarrowMenu, {}, container, { key }));
    await expect.element(link("Careers")).toBeInTheDocument();
    await expect.poll(() => linkShows("Careers")).toBe(true);
    elementOf(link("Careers")).focus();
    const visited: Array<string | null> = [];
    for (let step = 0; step < 4; step += 1) {
      await userEvent.keyboard("{Shift>}{Tab}{/Shift}");
      visited.push(document.activeElement?.textContent ?? null);
      await expect.poll(() => showsWhole(document.activeElement ?? document.body)).toBe(true);
    }
    expect(visited).toEqual([
      "About us",
      "Sustainability report",
      "Customer service",
      "Products and services",
    ]);
  });
});

describe("NavigationMenu bar that fits", () => {
  const FitMessage = UiSchema.TaggedEnum({ Rendered: {} });

  /**
   * A button that renders the view again, then, 32px below it, a bar with an Overview link and a
   * Reports trigger whose "New" badge sits 0.5rem above the trigger's top.
   */
  const BadgeBar = Html.component({
    name: "BadgeBar",
    model: Schema.Struct({ renders: Schema.Finite }),
    message: FitMessage,
  }).make({
    init: () => ({ renders: 0 }),
    update: {
      Rendered: ($) => $.evolve({ renders: (renders) => renders + 1 }),
    },
    view: (h, model) =>
      h.div.children(
        h.button
          .attr("type", "button")
          .on("click", () => FitMessage.Rendered())
          .children(`Rendered ${String(model.renders)}`),
        h.div.attr("style", "padding-block-start: 32px").children(
          NavigationMenu(h, {
            props: { value: null },
            onEmit: {
              RequestedOpen: () => undefined,
              RequestedClose: () => undefined,
              Settled: () => undefined,
            },
            view: (menu) =>
              menu.root(h.nav.attr("aria-label", "Site")).children(
                menu.list(h.ul).children(
                  menu
                    .item(h.li)
                    .children(
                      menu.link({ element: h.a.attr("href", "#overview"), box: "bar" }).children("Overview")
                    ),
                  menu.item(h.li).children(
                    menu.trigger({ element: h.button, value: "reports" }).children(
                      "Reports",
                      h.span
                        .attrs({
                          "data-testid": "badge",
                          style:
                            "position: absolute; inset-block-start: -0.5rem; inset-inline-end: 0.25rem; font-size: 0.625rem; line-height: 1rem",
                        })
                        .children("New")
                    )
                  )
                )
              ),
          })
        )
      ),
  });

  /** Whether a pointer just under the badge's top edge lands on the badge. */
  function badgeTakesItsTop(): boolean {
    const badge = page.getByTestId("badge").element();
    const top = badge.getBoundingClientRect();
    // Oracle: the badge's own box. A list that clips it hit-tests the element above the bar there.
    const hit = document.elementFromPoint(top.left + top.width / 2, top.top + 1);
    return hit !== null && badge.contains(hit);
  }

  it("draws a badge set above a trigger whole, as the view renders again too", async () => {
    mountEffect((container, key) => BrowserHost.mount(BadgeBar, {}, container, { key }));
    await expect.element(page.getByTestId("badge")).toBeInTheDocument();
    await expect.poll(badgeTakesItsTop).toBe(true);
    // The kit renders the list again, and the watch's mark on it must stay.
    elementOf(button("Rendered 0")).click();
    await expect.element(button("Rendered 1")).toBeInTheDocument();
    await nextFrames(2);
    expect(badgeTakesItsTop()).toBe(true);
  });
});
