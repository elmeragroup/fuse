import * as Schema from "effect/Schema";
import * as BrowserHost from "effect/ui/html/BrowserHost";
import * as Html from "effect/ui/html/Html";
import * as UiSchema from "effect/ui/UiSchema";
import { describe, expect, it } from "vitest";
import { page, userEvent } from "vitest/browser";

import {
  assertFocusRingAtBothDensities,
  assertFocusRingOnKeyboardAbsentOnMouse,
} from "../../fuse/test/assert-focus-ring.ts";
import { assertNoAxeViolations } from "../../fuse/test/axe.ts";
import { cssVarColor } from "../../fuse/test/css-var-color.ts";
import {
  expectFocusInsideFill,
  expectStateFill,
  focusByKeyboard,
  stateShare,
} from "../../fuse/test/forced-highlight.ts";
import { withForcedColors } from "../../fuse/test/media-emulation.ts";
import { differsFromCanvas } from "../../fuse/test/screenshot-pixels.ts";
import { fkasPrivate, guenBranded, stampTheme } from "../../fuse/test/theme-fixtures.ts";
import "../dist/styles.css";
import "../dist/themes.css";
import { makeTabs } from "../src/tabs";
import { mountEffect } from "./mount";

// Expectations come from React Fuse's tabs.browser.test.tsx: the arrow keys, Home and End move
// focus and open the focused tab's panel, `activateOnFocus: false` leaves activation to Enter and
// Space, a vertical list moves with Up and Down, the closing panel hides on the frame that opens
// the next, the trigger and the open panel paint the shared ring, and the active default tab fills
// with the card on its muted list while an inactive tab reads `--muted-foreground`, and in
// forced-colors mode the active default tab fills in HighlightText on Highlight, keeps that fill
// with an outline inside it under keyboard focus, and the active line tab draws no fill but an
// underline. Its preflight case is in tabs-preflight.browser.test.ts and its server-markup case in
// tabs.test.ts.

const Section = Schema.Literals(["account", "password", "billing"]);
const SectionTabs = makeTabs({ value: Section });
const SECTIONS = [
  { value: "account", label: "Account" },
  { value: "password", label: "Password" },
  { value: "billing", label: "Billing" },
] as const;

const AccountProps = Schema.Struct({
  orientation: Schema.Literals(["horizontal", "vertical"]),
  activateOnFocus: Schema.optional(Schema.Boolean),
  variant: Schema.Literals(["default", "line"]),
  disabledBillingLink: Schema.optional(Schema.Boolean),
});

const AccountMessage = UiSchema.TaggedEnum({ Opened: { value: Section } });

const Account = Html.component({
  name: "TabsAccount",
  props: AccountProps,
  model: Schema.Struct({ value: Section }),
  message: AccountMessage,
}).make({
  init: () => ({ value: "account" as const }),
  update: { Opened: ($, { value }) => $.evolve({ value }) },
  view: (h, model) =>
    h.div.children(
      h.button.attr("type", "button").children("Before"),
      SectionTabs(h, {
        props: {
          value: model.value,
          tabs: SECTIONS.map(({ value }) => ({
            value,
            disabled: value === "billing" && h.props.disabledBillingLink === true,
          })),
          orientation: h.props.orientation,
          activateOnFocus: h.props.activateOnFocus,
        },
        variant: h.props.variant,
        onEmit: { Selected: ({ value }) => AccountMessage.Opened({ value }) },
        view: (tabs) =>
          tabs.root(h.div).children(
            tabs
              .list(h.div)
              .children(
                SECTIONS.map(({ value, label }) =>
                  value === "billing" && h.props.disabledBillingLink
                    ? tabs.tab({ element: h.a.attr("href", "#billing"), value }).children(label)
                    : tabs.tab({ element: h.button, value }).children(label)
                )
              ),
            SECTIONS.map(({ value, label }) =>
              tabs.panel({ element: h.div, value })?.children(`${label} panel`)
            )
          ),
      })
    ),
});

type AccountOptions = typeof AccountProps.Type;

const DEFAULTS: AccountOptions = { orientation: "horizontal", variant: "default" };

/** Mounts the tabs in a host stamped with a theme, as React Fuse's suite renders under a ThemeScope. */
const mount = (
  options: Partial<AccountOptions> = {},
  theme: Parameters<typeof stampTheme>[1] = fkasPrivate
) => {
  const mounted = mountEffect((container, key) =>
    BrowserHost.mount(Account, { ...DEFAULTS, ...options }, container, { key })
  );
  stampTheme(mounted.host, theme);
  return mounted;
};

function tab(name: string): HTMLElement {
  const found = page.getByRole("tab", { name, exact: true }).element();
  if (!(found instanceof HTMLElement)) throw new Error(`Expected a tab named ${name}`);
  return found;
}

function panel(name: string): HTMLElement {
  const found = page.getByRole("tabpanel", { name, exact: true }).element();
  if (!(found instanceof HTMLElement)) throw new Error(`Expected a tabpanel named ${name}`);
  return found;
}

function settledFace(name: string) {
  const element = tab(name);
  for (const animation of element.getAnimations()) animation.finish();
  const style = getComputedStyle(element);
  return { fill: style.backgroundColor, text: style.color };
}

const selected = (name: string) =>
  expect.element(page.getByRole("tab", { name, exact: true, selected: true }));

describe("Tabs", () => {
  it("cancels a middle-click on a disabled link tab", async () => {
    mount({ disabledBillingLink: true });
    const billing = page.getByRole("tab", { name: "Billing" });
    await expect.element(billing).toHaveAttribute("aria-disabled", "true");
    const event = new MouseEvent("auxclick", { bubbles: true, cancelable: true, button: 1 });
    billing.element().dispatchEvent(event);
    expect(event.defaultPrevented).toBe(true);
  });

  it("moves focus and opens the focused tab's panel with the arrow keys, Home and End", async () => {
    const { host } = mount();
    await expect.element(page.getByRole("tabpanel", { name: "Account" })).toBeInTheDocument();
    expect(host.querySelector('[data-slot="tabs"]')?.getAttribute("data-orientation")).toBe("horizontal");
    expect(page.getByRole("tablist").element().getAttribute("data-slot")).toBe("tabs-list");
    expect(tab("Account").getAttribute("data-slot")).toBe("tabs-trigger");
    expect(panel("Account").getAttribute("data-slot")).toBe("tabs-content");
    await assertNoAxeViolations(host);

    tab("Account").focus();
    await userEvent.keyboard("{ArrowRight}");
    expect(document.activeElement).toBe(tab("Password"));
    await selected("Password").toBeInTheDocument();
    await expect.element(page.getByRole("tabpanel", { name: "Password" })).toBeInTheDocument();

    await userEvent.keyboard("{ArrowLeft}");
    expect(document.activeElement).toBe(tab("Account"));
    await selected("Account").toBeInTheDocument();

    await userEvent.keyboard("{End}");
    expect(document.activeElement).toBe(tab("Billing"));
    await selected("Billing").toBeInTheDocument();

    await userEvent.keyboard("{Home}");
    expect(document.activeElement).toBe(tab("Account"));
    await selected("Account").toBeInTheDocument();
  });

  it("hides the closing panel on the frame that opens the next one", async () => {
    mount();
    await expect.element(page.getByRole("tabpanel", { name: "Account" })).toBeVisible();
    const account = panel("Account");
    // The kit keeps a closing panel in the page until its own animations finish; paused, this one
    // never does while the test looks.
    account.animate([{ opacity: 1 }, { opacity: 0.99 }], { duration: 1000 }).pause();

    tab("Password").click();
    await expect.element(page.getByRole("tabpanel", { name: "Password" })).toBeInTheDocument();
    await new Promise((resolve) => requestAnimationFrame(resolve));
    expect(account.isConnected).toBe(true);
    expect(account.hasAttribute("data-ending-style")).toBe(true);
    // A panel that still showed would have a layout box, stacked on the open one.
    expect(account.getClientRects().length).toBe(0);
    expect(panel("Password").getClientRects().length).toBe(1);
  });

  it("leaves activation to Enter and Space with activateOnFocus off", async () => {
    mount({ activateOnFocus: false });
    tab("Account").focus();
    await userEvent.keyboard("{ArrowRight}");
    expect(document.activeElement).toBe(tab("Password"));
    expect(tab("Account").getAttribute("aria-selected")).toBe("true");
    expect(tab("Password").getAttribute("aria-selected")).toBe("false");

    await userEvent.keyboard("{Enter}");
    await selected("Password").toBeInTheDocument();
    await expect.element(page.getByRole("tabpanel", { name: "Password" })).toBeInTheDocument();

    await userEvent.keyboard("{ArrowLeft}");
    expect(document.activeElement).toBe(tab("Account"));
    expect(tab("Password").getAttribute("aria-selected")).toBe("true");

    await userEvent.keyboard(" ");
    await selected("Account").toBeInTheDocument();
  });

  it("marks a vertical root and moves with Up and Down", async () => {
    const { host } = mount({ orientation: "vertical" });
    await selected("Account").toBeInTheDocument();
    expect(host.querySelector('[data-slot="tabs"]')?.getAttribute("data-orientation")).toBe("vertical");

    tab("Account").focus();
    await userEvent.keyboard("{ArrowRight}");
    expect(document.activeElement).toBe(tab("Account"));
    await userEvent.keyboard("{ArrowDown}");
    expect(document.activeElement).toBe(tab("Password"));
    await selected("Password").toBeInTheDocument();
    await userEvent.keyboard("{ArrowUp}");
    expect(document.activeElement).toBe(tab("Account"));
    await selected("Account").toBeInTheDocument();
  });

  it("paints the shared ring on the trigger at both densities, and on the open panel for keyboard focus only", async () => {
    mount();
    await selected("Account").toBeInTheDocument();
    const before = page.getByRole("button", { name: "Before" }).element();
    if (!(before instanceof HTMLElement)) throw new Error("Expected the Before button");
    await assertFocusRingAtBothDensities(before, tab("Account"));
    await assertFocusRingOnKeyboardAbsentOnMouse(tab("Account"), panel("Account"));
  });

  it("fills the active default tab with the card on its muted list, and reads inactive text in --muted-foreground", async () => {
    // Unit under test: the active trigger's fill and text. Oracle: the scope's own `--card`,
    // `--card-foreground`, `--muted` and `--muted-foreground`. guen tints the page darker than
    // `--muted`.
    mount({}, guenBranded);
    await selected("Account").toBeInTheDocument();
    const list = page.getByRole("tablist").element();
    if (!(list instanceof HTMLElement)) throw new Error("Expected the list");
    const active = { fill: cssVarColor(list, "--card"), text: cssVarColor(list, "--card-foreground") };
    expect(cssVarColor(list, "--background")).not.toBe(active.fill);
    expect(getComputedStyle(list).backgroundColor).toBe(cssVarColor(list, "--muted"));
    expect(settledFace("Account")).toEqual(active);
    expect(settledFace("Billing")).toEqual({
      fill: "rgba(0, 0, 0, 0)",
      text: cssVarColor(list, "--muted-foreground"),
    });
  });

  it("draws no track under a line list", async () => {
    mount({ variant: "line" });
    await selected("Account").toBeInTheDocument();
    const list = page.getByRole("tablist").element();
    expect(list.getAttribute("data-variant")).toBe("line");
    expect(getComputedStyle(list).backgroundColor).toBe("rgba(0, 0, 0, 0)");
    expect(settledFace("Account").fill).toBe("rgba(0, 0, 0, 0)");
  });
});

const VariantProps = Schema.Struct({ variant: Schema.Literals(["default", "line"]) });

/** Two lists of one variant, Account active in the first and Password in the second. */
const Pair = Html.component({
  name: "TabsPair",
  props: VariantProps,
  model: Schema.Null,
  message: Schema.Never,
}).make({
  init: () => null,
  update: ($) => $.model,
  view: (h) =>
    h.div.attrs({ "data-testid": "host", style: "padding:8px;display:grid;gap:16px" }).children(
      (["account", "password"] as const).map((value) =>
        SectionTabs(h, {
          key: value,
          props: {
            value,
            tabs: SECTIONS.slice(0, 2).map((section) => ({ value: section.value })),
            activateOnFocus: false,
          },
          variant: h.props.variant,
          view: (tabs) =>
            tabs
              .root(h.div)
              .children(
                tabs
                  .list(h.div)
                  .children(
                    tabs
                      .tab({ element: h.button.attr("data-testid", `account-in-${value}`), value: "account" })
                      .children("Account"),
                    tabs.tab({ element: h.button, value: "password" }).children("Password")
                  )
              ),
        })
      )
    ),
});

/** A line list with no panel, so nothing but the underline draws below it. */
const LineList = Html.component({
  name: "TabsLineList",
  model: Schema.Null,
  message: Schema.Never,
}).make({
  init: () => null,
  update: ($) => $.model,
  view: (h) =>
    h.div.attrs({ "data-testid": "host", style: "padding:8px" }).children(
      SectionTabs(h, {
        props: { value: "account", tabs: SECTIONS.slice(0, 2).map((section) => ({ value: section.value })) },
        variant: "line",
        view: (tabs) =>
          tabs
            .root(h.div)
            .children(
              tabs
                .list(h.div)
                .children(
                  tabs.tab({ element: h.button, value: "account" }).children("Account"),
                  tabs.tab({ element: h.button, value: "password" }).children("Password")
                )
            ),
      })
    ),
});

function testElement(id: string): HTMLElement {
  const element = page.getByTestId(id).element();
  if (!(element instanceof HTMLElement)) throw new Error(`Expected an HTML element ${id}`);
  return element;
}

const mountPair = async (variant: "default" | "line") => {
  const { host } = mountEffect((container, key) => BrowserHost.mount(Pair, { variant }, container, { key }));
  stampTheme(host, fkasPrivate);
  await expect.element(page.getByTestId("account-in-password")).toBeInTheDocument();
  return {
    host: testElement("host"),
    active: testElement("account-in-account"),
    inactive: testElement("account-in-password"),
  };
};

// Expectations come from React Fuse's tabs.browser.test.tsx, "active tab in forced-colors mode" and
// "underlines the active line tab in forced-colors mode".
describe("Tabs in forced-colors mode", () => {
  it("fills the active tab of a default list in HighlightText on Highlight", async () => {
    await withForcedColors("active", async () => {
      const { host, active, inactive } = await mountPair("default");
      await expectStateFill(active, inactive, "active tab");
      // Oracle: the system color itself, on a probe in the same page. The list's
      // `text-card-foreground` arm for the active tab must not keep the author text color.
      const probe = document.createElement("span");
      probe.style.color = "HighlightText";
      host.append(probe);
      expect(getComputedStyle(active).color).toBe(getComputedStyle(probe).color);
    });
  });

  it("gives the active tab of a line list no fill", async () => {
    await withForcedColors("active", async () => {
      const { active, inactive } = await mountPair("line");
      expect(await stateShare(active, inactive)).toBe(0);
    });
  });

  it("keeps the fill under keyboard focus and outlines the focused tab inside its fill", async () => {
    await withForcedColors("active", async () => {
      const { active, inactive } = await mountPair("default");
      await focusByKeyboard(active);
      await expectFocusInsideFill(active, "focused active tab");
      await expectStateFill(active, inactive, "focused active tab");
    });
  });

  it("underlines the active line tab", async () => {
    await withForcedColors("active", async () => {
      const { host } = mountEffect((container, key) => BrowserHost.mount(LineList, {}, container, { key }));
      stampTheme(host, fkasPrivate);
      await selected("Account").toBeInTheDocument();
      for (const animation of document.getAnimations()) animation.finish();
      // The underline is the trigger's `::after`, a short way below its box. The region starts a
      // pixel down, clear of the trigger's border, which forced-colors mode draws.
      const below = (name: string) => {
        const box = tab(name).getBoundingClientRect();
        return new DOMRect(box.x, box.bottom + 1, box.width, 8);
      };
      expect(await differsFromCanvas(testElement("host"), [below("Account"), below("Password")])).toEqual([
        true,
        false,
      ]);
    });
  });
});

describe("Tabs wider than their box", () => {
  const LABELS = ["Overview", "Activity", "Members", "Billing", "Settings"] as const;
  const Label = Schema.Literals(LABELS);
  const LabelTabs = makeTabs({ value: Label });

  const WideMessage = UiSchema.TaggedEnum({ Opened: { value: Label } });

  const WideProps = Schema.Struct({
    dir: Schema.Literals(["ltr", "rtl"]),
    wrapped: Schema.Boolean,
  });

  /**
   * A button that opens Overview, then a 240px scroll box whose top 300px is a spacer, so the list
   * sits below the box's visible area, holding five tabs wider than the box, Settings open. With
   * `wrapped`, the tabs sit in one presentation element inside the list.
   */
  const WideTabs = Html.component({
    name: "WideTabs",
    props: WideProps,
    model: Schema.Struct({ value: Label }),
    message: WideMessage,
  }).make({
    init: () => ({ value: "Settings" as const }),
    update: { Opened: ($, { value }) => $.evolve({ value: () => value }) },
    view: (h, model) =>
      h.div.children(
        h.button
          .attr("type", "button")
          .on("click", () => WideMessage.Opened({ value: "Overview" }))
          .children("Open Overview"),
        h.div
          .attrs({
            dir: h.props.dir,
            "data-testid": "box",
            style: "width: 240px; height: 120px; overflow: auto",
          })
          .children(
            h.div.attr("style", "height: 300px"),
            LabelTabs(h, {
              props: {
                value: model.value,
                tabs: LABELS.map((value) => ({ value })),
              },
              onEmit: { Selected: ({ value }) => WideMessage.Opened({ value }) },
              view: (tabs) => {
                const triggers = LABELS.map((value) =>
                  tabs.tab({ element: h.button, value }).children(value)
                );
                return tabs
                  .root(h.div)
                  .children(
                    tabs
                      .list(h.div)
                      .children(
                        h.props.wrapped
                          ? h.div
                              .attrs({ role: "presentation", style: "display: flex; width: max-content" })
                              .children(triggers)
                          : triggers
                      )
                  );
              },
            })
          )
      ),
  });

  const mountWide = (props: typeof WideProps.Type) => {
    const mounted = mountEffect((container, key) => BrowserHost.mount(WideTabs, props, container, { key }));
    stampTheme(mounted.host, fkasPrivate);
    return mounted;
  };

  function box(): HTMLElement {
    const element = page.getByTestId("box").element();
    if (!(element instanceof HTMLElement)) throw new Error("Expected the box");
    return element;
  }

  /** Layout rounds lengths to 1/64px, so a tab flush against the list's edge may measure a hair past it. */
  const EPSILON = 0.5;

  /**
   * Whether the tab named `name` lies whole inside the list's padding box, on all four edges, so
   * the list cuts none of it off.
   */
  function tabShows(name: string): boolean {
    const rect = tab(name).getBoundingClientRect();
    const list = page.getByRole("tablist").element();
    const outer = list.getBoundingClientRect();
    const left = outer.left + list.clientLeft;
    const top = outer.top + list.clientTop;
    return (
      rect.left >= left - EPSILON &&
      rect.top >= top - EPSILON &&
      rect.right <= left + list.clientWidth + EPSILON &&
      rect.bottom <= top + list.clientHeight + EPSILON
    );
  }

  it.each([
    { dir: "ltr", wrapped: false },
    { dir: "rtl", wrapped: false },
    { dir: "ltr", wrapped: true },
  ] as const)(
    "scrolls the open tab of a $dir list (tabs in a wrapper: $wrapped) into view at mount and when the value changes from outside, and only the list",
    async (props) => {
      mountWide(props);
      await selected("Settings").toBeInTheDocument();
      await expect.poll(() => tabShows("Settings")).toBe(true);
      const open = page.getByRole("button", { name: "Open Overview" }).element();
      if (!(open instanceof HTMLElement)) throw new Error("Expected the Open Overview button");
      open.click();
      await selected("Overview").toBeInTheDocument();
      await expect.poll(() => tabShows("Overview")).toBe(true);
      expect([box().scrollTop, box().scrollLeft]).toEqual([0, 0]);
    }
  );
});
