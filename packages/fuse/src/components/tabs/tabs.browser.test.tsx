import { useState } from "react";
import type { ComponentProps } from "react";

import { Tabs as BaseTabs } from "@base-ui/react/tabs";
import { describe, expect, it, vi } from "vitest";
import { cdp, commands, page, userEvent } from "vitest/browser";

import "../../../dist/styles.css";
// Role tokens live in themes.css only; the tinted-page fills below read them per theme.
import "../../../dist/themes.css";
import { nextTaskAfterFrame } from "../../../test/animation-frames";
import {
  assertFocusRingAtBothDensities,
  assertFocusRingOnKeyboardAbsentOnMouse,
} from "../../../test/assert-focus-ring";
import { expectInside } from "../../../test/date-row-reach";
import {
  expectFocusInsideFill,
  expectStateFill,
  focusByKeyboard,
  stateShare,
} from "../../../test/forced-highlight";
import { withForcedColors } from "../../../test/media-emulation";
import "../../../test/pointer-press";
import { differsFromCanvas } from "../../../test/screenshot-pixels";
import {
  cssVarColor,
  fkasBranded,
  fkasPrivate,
  guenBranded,
  renderThemed,
} from "../../../test/themed-browser-render";
import { tabsListVariants } from "../../tabs";
import { ThemeScope } from "../../theme";
import { Tabs } from "./index";

/** The CDP calls the touch tap makes. */
type TouchCdp = {
  send: ((
    method: "Emulation.setTouchEmulationEnabled",
    params: { readonly enabled: boolean; readonly maxTouchPoints?: number }
  ) => Promise<void>) &
    ((
      method: "Input.dispatchTouchEvent",
      params: {
        readonly type: "touchStart" | "touchEnd";
        readonly touchPoints: ReadonlyArray<{ readonly x: number; readonly y: number }>;
      }
    ) => Promise<void>);
};

// SAFETY: vitest types CDPSession as {}; Playwright's session implements send.
const touchSession = (): TouchCdp => cdp() as TouchCdp;

function htmlTab(name: string): HTMLElement {
  const element = page.getByRole("tab", { name, exact: true }).element();
  if (!(element instanceof HTMLElement)) {
    throw new Error(`Expected a tab named ${name}`);
  }
  return element;
}

function htmlTablist(): HTMLElement {
  const element = page.getByRole("tablist").element();
  if (!(element instanceof HTMLElement)) {
    throw new Error("Expected a tablist");
  }
  return element;
}

function htmlPanel(name: string): HTMLElement {
  const element = page.getByRole("tabpanel", { name, exact: true }).element();
  if (!(element instanceof HTMLElement)) {
    throw new Error(`Expected a tabpanel named ${name}`);
  }
  return element;
}

function settledFace(name: string) {
  const tab = htmlTab(name);
  for (const animation of tab.getAnimations()) animation.finish();
  const style = getComputedStyle(tab);
  return { fill: style.backgroundColor, text: style.color };
}

function htmlControl(name: string): HTMLElement {
  const element = page.getByRole("button", { name, exact: true }).element();
  if (!(element instanceof HTMLElement)) {
    throw new Error(`Expected an HTML button named ${name}`);
  }
  return element;
}

function tabsRoot(): HTMLElement {
  const root = htmlTablist().parentElement;
  if (!(root instanceof HTMLElement)) {
    throw new Error("Expected the tabs root");
  }
  return root;
}

function AccountPassword({
  variant,
  ...rootProps
}: ComponentProps<typeof Tabs.Root> & Pick<ComponentProps<typeof Tabs.List>, "variant">) {
  return (
    <Tabs.Root defaultValue="account" {...rootProps}>
      <Tabs.List variant={variant}>
        <Tabs.Trigger value="account">Account</Tabs.Trigger>
        <Tabs.Trigger value="password">Password</Tabs.Trigger>
        <Tabs.Trigger value="billing">Billing</Tabs.Trigger>
      </Tabs.List>
      <Tabs.Content value="account">Account panel</Tabs.Content>
      <Tabs.Content value="password">Password panel</Tabs.Content>
      <Tabs.Content value="billing">Billing panel</Tabs.Content>
    </Tabs.Root>
  );
}

describe("Tabs", () => {
  it("reveals tabs relative to a scrolling list inset from its parent", async () => {
    renderThemed(
      <div style={{ position: "relative", paddingLeft: 240 }}>
        <Tabs.Root defaultValue="Account">
          <Tabs.List style={{ width: 160, overflowX: "auto", justifyContent: "start" }}>
            {["Account", "Password", "Billing", "Notifications"].map((name) => (
              <Tabs.Trigger key={name} value={name} style={{ minWidth: 120 }}>
                {name}
              </Tabs.Trigger>
            ))}
          </Tabs.List>
        </Tabs.Root>
      </div>
    );
    const list = htmlTablist();
    expect(list.scrollLeft).toBe(0);
    htmlTab("Account").focus();
    await userEvent.keyboard("{ArrowRight}");
    const tab = htmlTab("Password");
    expect(document.activeElement).toBe(tab);
    await expect
      .poll(() => {
        const bounds = list.getBoundingClientRect();
        const box = tab.getBoundingClientRect();
        return box.left >= bounds.left && box.right <= bounds.right;
      })
      .toBe(true);
  });

  it("moves and activates tabs with Arrow keys, Home, and End", async () => {
    renderThemed(<AccountPassword />);

    htmlTab("Account").focus();
    await userEvent.keyboard("{ArrowRight}");
    expect(document.activeElement).toBe(htmlTab("Password"));
    expect(htmlTab("Password").getAttribute("aria-selected")).toBe("true");
    await expect.element(page.getByRole("tabpanel", { name: "Password", exact: true })).toBeInTheDocument();

    await userEvent.keyboard("{ArrowLeft}");
    expect(document.activeElement).toBe(htmlTab("Account"));
    expect(htmlTab("Account").getAttribute("aria-selected")).toBe("true");

    await userEvent.keyboard("{End}");
    expect(document.activeElement).toBe(htmlTab("Billing"));
    expect(htmlTab("Billing").getAttribute("aria-selected")).toBe("true");

    await userEvent.keyboard("{Home}");
    expect(document.activeElement).toBe(htmlTab("Account"));
    expect(htmlTab("Account").getAttribute("aria-selected")).toBe("true");
  });

  it("hides the closing panel on the frame that opens the next one", async () => {
    renderThemed(<AccountPassword />);
    await expect.element(page.getByRole("tabpanel", { name: "Account", exact: true })).toBeVisible();
    const account = htmlPanel("Account");
    // Base UI keeps a closing panel mounted until the panel's own animations finish; paused, this
    // one never does while the test looks.
    account.animate([{ opacity: 1 }, { opacity: 0.99 }], { duration: 1000 }).pause();

    htmlTab("Password").click();
    await new Promise((resolve) => requestAnimationFrame(resolve));
    expect(account.isConnected).toBe(true);
    expect(account.hasAttribute("data-ending-style")).toBe(true);
    // A panel that still showed would have a layout box, stacked on the open one.
    expect(account.getClientRects().length).toBe(0);
    expect(htmlPanel("Password").getClientRects().length).toBe(1);
  });

  it("reports a tab the app refuses once per click, and once more on a later click or key", async () => {
    const onValueChange = vi.fn<(value: string) => void>();
    renderThemed(
      <Tabs.Root value="usage" onValueChange={(value: string) => onValueChange(value)}>
        <Tabs.List>
          <Tabs.Trigger value="usage">Usage</Tabs.Trigger>
          <Tabs.Trigger value="invoices">Invoices</Tabs.Trigger>
        </Tabs.List>
      </Tabs.Root>
    );
    const invoices = page.getByRole("tab", { name: "Invoices", exact: true });
    await userEvent.click(invoices);
    expect(onValueChange.mock.calls).toEqual([["invoices"]]);
    await userEvent.click(invoices);
    expect(onValueChange).toHaveBeenCalledTimes(2);
    await userEvent.keyboard("{Enter}");
    expect(onValueChange).toHaveBeenCalledTimes(3);
  });

  it("lets activateOnFocus={false} opt out: arrows move focus, Enter or Space activates", async () => {
    renderThemed(
      <Tabs.Root defaultValue="account">
        <Tabs.List activateOnFocus={false}>
          <Tabs.Trigger value="account">Account</Tabs.Trigger>
          <Tabs.Trigger value="password">Password</Tabs.Trigger>
        </Tabs.List>
        <Tabs.Content value="account">Account panel</Tabs.Content>
        <Tabs.Content value="password">Password panel</Tabs.Content>
      </Tabs.Root>
    );

    htmlTab("Account").focus();
    await userEvent.keyboard("{ArrowRight}");
    expect(document.activeElement).toBe(htmlTab("Password"));
    expect(htmlTab("Account").getAttribute("aria-selected")).toBe("true");
    expect(htmlTab("Password").getAttribute("aria-selected")).toBe("false");
    await expect.element(page.getByRole("tabpanel", { name: "Account", exact: true })).toBeInTheDocument();

    await userEvent.keyboard("{Enter}");
    expect(htmlTab("Password").getAttribute("aria-selected")).toBe("true");
    await expect.element(page.getByRole("tabpanel", { name: "Password", exact: true })).toBeInTheDocument();

    await userEvent.keyboard("{ArrowLeft}");
    expect(document.activeElement).toBe(htmlTab("Account"));
    expect(htmlTab("Password").getAttribute("aria-selected")).toBe("true");

    await userEvent.keyboard(" ");
    expect(htmlTab("Account").getAttribute("aria-selected")).toBe("true");
    await expect.element(page.getByRole("tabpanel", { name: "Account", exact: true })).toBeInTheDocument();
  });

  it("stamps vertical orientation on Root and navigates with ArrowUp/ArrowDown", async () => {
    renderThemed(<AccountPassword orientation="vertical" />);

    expect(tabsRoot().getAttribute("data-orientation")).toBe("vertical");

    htmlTab("Account").focus();
    await userEvent.keyboard("{ArrowRight}");
    expect(document.activeElement).toBe(htmlTab("Account"));
    expect(htmlTab("Account").getAttribute("aria-selected")).toBe("true");

    await userEvent.keyboard("{ArrowDown}");
    expect(document.activeElement).toBe(htmlTab("Password"));
    expect(htmlTab("Password").getAttribute("aria-selected")).toBe("true");

    await userEvent.keyboard("{ArrowUp}");
    expect(document.activeElement).toBe(htmlTab("Account"));
    expect(htmlTab("Account").getAttribute("aria-selected")).toBe("true");
  });

  it("paints the shared ring on the trigger at both densities, and on the open panel for keyboard focus only", async () => {
    renderThemed(
      <>
        <button type="button">Before</button>
        <AccountPassword />
      </>
    );
    await assertFocusRingAtBothDensities(htmlControl("Before"), htmlTab("Account"));
    await assertFocusRingOnKeyboardAbsentOnMouse(htmlTab("Account"), htmlPanel("Account"));
  });

  it.each([
    ["fkas private light", fkasBranded, "light"],
    ["fkas private dark", fkasBranded, "dark"],
    ["guen light", guenBranded, "light"],
    ["guen dark", guenBranded, "dark"],
  ] as const)(
    "fills the active default trigger with the card on its muted list, %s",
    async (_name, theme, scheme) => {
      // Unit under test: the active trigger's fill and text. Oracle: the scope's own `--card`,
      // `--card-foreground` and `--muted`. These branded themes tint the page darker than
      // `--muted` in light.
      const tabs = (
        <ThemeScope theme={theme}>
          <AccountPassword />
        </ThemeScope>
      );
      renderThemed(scheme === "dark" ? <div data-theme="dark">{tabs}</div> : tabs);
      const list = htmlTablist();
      const active = { fill: cssVarColor(list, "--card"), text: cssVarColor(list, "--card-foreground") };
      // Oracle sanity: the page tint differs from the card, so a trigger on the page fill fails.
      expect(cssVarColor(list, "--background")).not.toBe(active.fill);
      expect(getComputedStyle(list).backgroundColor).toBe(cssVarColor(list, "--muted"));
      expect(settledFace("Account")).toEqual(active);
      expect(settledFace("Billing").fill).toBe("rgba(0, 0, 0, 0)");

      // The pointer stays on Billing after the click, so this also reads the hovered active face.
      await userEvent.click(page.getByRole("tab", { name: "Billing", exact: true }));
      expect(htmlTab("Billing").matches(":hover")).toBe(true);
      expect(settledFace("Billing")).toEqual(active);
      expect(settledFace("Account").fill).toBe("rgba(0, 0, 0, 0)");
    }
  );

  const fksePrivate = { identity: "branded", brand: "fkse", segment: "private" } as const;

  it.each([
    ["branded fkse private", "light", fksePrivate],
    ["branded fkse private", "dark", fksePrivate],
    ["neutral fkas private", "light", fkasPrivate],
    ["neutral fkas private", "dark", fkasPrivate],
  ] as const)(
    "paints inactive trigger text in --muted-foreground on both list variants, %s %s",
    (_name, scheme, theme) => {
      // Unit under test: the role an inactive, unhovered trigger paints its text in. Oracle:
      // `--muted-foreground`, which `contrast-matrix.test.ts` holds to 4.5:1 on `muted`, the default
      // list, and on every control surface a transparent line list sits on, in every theme and
      // scheme. Tying the trigger to that role makes a per-theme contrast measurement here redundant.
      // The fkse fixture is Telinet, whose light scheme was the worst case of the old translucent
      // foreground, at 3.38:1.
      for (const variant of ["default", "line"] as const) {
        const { unmount } = renderThemed(
          <div data-theme={scheme}>
            <ThemeScope theme={theme}>
              <AccountPassword variant={variant} />
            </ThemeScope>
          </div>
        );
        const tab = htmlTab("Password");
        expect(tab.matches(":hover")).toBe(false);
        expect(settledFace("Password").text, variant).toBe(cssVarColor(tab, "--muted-foreground"));
        unmount();
      }
    }
  );

  describe("active tab in forced-colors mode", () => {
    function testElement(id: string): HTMLElement {
      const element = page.getByTestId(id).element();
      if (!(element instanceof HTMLElement)) throw new Error(`Expected an HTML element ${id}`);
      return element;
    }

    /** Two lists of one variant, Account active in the first and Password in the second. */
    function renderPair(variant: "default" | "line") {
      renderThemed(
        <div data-testid="host" style={{ padding: 8, display: "grid", gap: 16 }}>
          {(["account", "password"] as const).map((value) => (
            <Tabs.Root key={value} defaultValue={value}>
              <Tabs.List variant={variant} activateOnFocus={false}>
                <Tabs.Trigger value="account" data-testid={`account-in-${value}`}>
                  Account
                </Tabs.Trigger>
                <Tabs.Trigger value="password">Password</Tabs.Trigger>
              </Tabs.List>
            </Tabs.Root>
          ))}
        </div>
      );
      return {
        host: testElement("host"),
        active: testElement("account-in-account"),
        inactive: testElement("account-in-password"),
      };
    }

    it("fills the active tab of a default list in HighlightText on Highlight", async () => {
      await withForcedColors("active", async () => {
        const { host, active, inactive } = renderPair("default");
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
        const { active, inactive } = renderPair("line");
        expect(await stateShare(active, inactive)).toBe(0);
      });
    });

    it("keeps the fill under keyboard focus and outlines the focused tab inside its fill", async () => {
      await withForcedColors("active", async () => {
        const { active, inactive } = renderPair("default");
        await focusByKeyboard(active);
        await expectFocusInsideFill(active, "focused active tab");
        await expectStateFill(active, inactive, "focused active tab");
      });
    });
  });

  it("underlines the active line tab in forced-colors mode", async () => {
    await withForcedColors("active", async () => {
      // No panel renders below the list, so nothing but the underline draws there.
      renderThemed(
        <div data-testid="host" style={{ padding: 8 }}>
          <Tabs.Root defaultValue="account">
            <Tabs.List variant="line">
              <Tabs.Trigger value="account">Account</Tabs.Trigger>
              <Tabs.Trigger value="password">Password</Tabs.Trigger>
            </Tabs.List>
          </Tabs.Root>
        </div>
      );
      for (const animation of document.getAnimations()) animation.finish();
      // The underline is the trigger's `::after`, a short way below its box. The region starts a
      // pixel down, clear of the trigger's border, which forced-colors mode draws.
      const below = (name: string) => {
        const tab = htmlTab(name).getBoundingClientRect();
        return new DOMRect(tab.x, tab.bottom + 1, tab.width, 8);
      };
      expect(
        await differsFromCanvas(page.getByTestId("host").element(), [below("Account"), below("Password")])
      ).toEqual([true, false]);
    });
  });

  // Oracle: the recipe's JSDoc, "A list with no `data-orientation` draws as its Tabs root's
  // orientation". A consumer may rename the root's `data-slot`.
  it.each([
    { slot: "tabs", variant: "default" },
    { slot: "settings-tabs", variant: "default" },
    { slot: "tabs", variant: "line" },
    { slot: "settings-tabs", variant: "line" },
  ] as const)(
    "draws a $variant list with no orientation in a vertical root whose slot is $slot as a vertical list",
    async ({ slot, variant }) => {
      renderThemed(
        <Tabs.Root defaultValue="account" orientation="vertical" data-slot={slot}>
          {(["none", "vertical"] as const).map((own) => (
            <div
              key={own}
              data-testid={own}
              data-slot="tabs-list"
              data-variant={variant}
              data-orientation={own === "vertical" ? own : undefined}
              className={tabsListVariants({ variant })}>
              <span>Account</span>
            </div>
          ))}
        </Tabs.Root>
      );
      await nextTaskAfterFrame();
      const metrics = (id: string) => {
        const style = getComputedStyle(page.getByTestId(id).element());
        return [
          style.minHeight,
          style.paddingBottom,
          style.marginBottom,
          style.alignItems,
          style.flexDirection,
        ];
      };
      expect(metrics("none"), "the list with no orientation, against its vertical twin").toEqual(
        metrics("vertical")
      );
    }
  );
});

describe("Tabs wider than their box", () => {
  const LABELS = ["Overview", "Activity", "Members", "Billing", "Settings"];

  /**
   * A button that opens Overview, then a 240px scroll box whose top 300px is a spacer, so the list
   * sits below the box's visible area, holding five tabs wider than the box, Settings open. With
   * `wrapped`, the tabs sit in one presentation element inside the list.
   */
  function WideTabs({ dir, wrapped }: { readonly dir: "ltr" | "rtl"; readonly wrapped: boolean }) {
    const [value, setValue] = useState("Settings");
    const triggers = LABELS.map((label) => (
      <Tabs.Trigger key={label} value={label}>
        {label}
      </Tabs.Trigger>
    ));
    return (
      <>
        <button type="button" onClick={() => setValue("Overview")}>
          Open Overview
        </button>
        <div dir={dir} data-testid="box" style={{ width: 240, height: 120, overflow: "auto" }}>
          <div style={{ height: 300 }} />
          <Tabs.Root value={value} onValueChange={setValue}>
            <Tabs.List>
              {wrapped ? (
                <div role="presentation" style={{ display: "flex", width: "max-content" }}>
                  {triggers}
                </div>
              ) : (
                triggers
              )}
            </Tabs.List>
          </Tabs.Root>
        </div>
      </>
    );
  }

  function box(): HTMLElement {
    const element = page.getByTestId("box").element();
    if (!(element instanceof HTMLElement)) throw new Error("Expected the box");
    return element;
  }

  /** Five tabs in a 240px box that opens them on a click, not on focus. */
  function EdgeTabs() {
    return (
      <div style={{ width: 240 }}>
        <Tabs.Root defaultValue="Overview">
          <Tabs.List activateOnFocus={false}>
            {LABELS.map((label) => (
              <Tabs.Trigger key={label} value={label}>
                {label}
              </Tabs.Trigger>
            ))}
          </Tabs.List>
        </Tabs.Root>
      </div>
    );
  }

  function insideList(name: string): boolean {
    const tab = htmlTab(name).getBoundingClientRect();
    const list = htmlTablist().getBoundingClientRect();
    return tab.left >= list.left - 0.5 && tab.right <= list.right + 0.5;
  }

  it.each([
    { dir: "ltr", wrapped: false },
    { dir: "rtl", wrapped: false },
    { dir: "ltr", wrapped: true },
  ] as const)(
    "scrolls the open tab of a $dir list (tabs in a wrapper: $wrapped) into view at load and when the value changes from outside, and only the list",
    async ({ dir, wrapped }) => {
      renderThemed(<WideTabs dir={dir} wrapped={wrapped} />);
      await nextTaskAfterFrame();
      expectInside(htmlTab("Settings"), htmlTablist(), "Settings in the list at load");
      htmlControl("Open Overview").click();
      await expect.element(page.getByRole("tab", { name: "Overview", selected: true })).toBeInTheDocument();
      await nextTaskAfterFrame();
      expectInside(htmlTab("Overview"), htmlTablist(), "Overview in the list once it opens");
      expect([box().scrollTop, box().scrollLeft]).toEqual([0, 0]);
    }
  );

  it.each([
    { fits: true, room: 1200 },
    { fits: false, room: 200 },
  ] as const)(
    "under a sideways wheel, scrolls the box around a list that fits ($fits) or the list first",
    async ({ fits, room }) => {
      renderThemed(
        <div data-testid="box" style={{ width: 300, overflowX: "auto" }}>
          <div style={{ width: 1200 }}>
            <div style={{ width: room }}>
              <Tabs.Root defaultValue="Overview">
                <Tabs.List>
                  {LABELS.map((label) => (
                    <Tabs.Trigger key={label} value={label}>
                      {label}
                    </Tabs.Trigger>
                  ))}
                </Tabs.List>
              </Tabs.Root>
            </div>
          </div>
        </div>
      );
      await nextTaskAfterFrame();
      expect(htmlTablist().hasAttribute("data-has-overflow-x"), "the watch's overflow mark").toBe(!fits);
      expect(htmlTablist().hasAttribute("data-fits"), "the watch's fit mark").toBe(fits);
      await userEvent.wheel(htmlTab("Overview"), { delta: { x: 60 } });
      if (fits) {
        await expect.poll(() => box().scrollLeft).toBe(60);
      } else {
        await expect.poll(() => htmlTablist().scrollLeft).toBe(60);
        expect(box().scrollLeft).toBe(0);
      }
    }
  );

  it("keeps a sideways swipe in an overflowing Base UI list drawn from the public recipe", async () => {
    renderThemed(
      <div style={{ width: 240 }}>
        <BaseTabs.Root defaultValue="Overview">
          <BaseTabs.List className={tabsListVariants()}>
            {LABELS.map((label) => (
              <BaseTabs.Tab key={label} value={label} style={{ whiteSpace: "nowrap", padding: "0 16px" }}>
                {label}
              </BaseTabs.Tab>
            ))}
          </BaseTabs.List>
        </BaseTabs.Root>
      </div>
    );
    await nextTaskAfterFrame();
    const list = htmlTablist();
    expect(list.scrollWidth, "five tabs overflow 240px").toBeGreaterThan(list.clientWidth);
    expect(getComputedStyle(list).overscrollBehaviorX).toBe("contain");
  });

  it.each([
    { layout: "a flex row's item", style: { display: "flex" } },
    { layout: "a grid item in a 1fr track", style: { display: "grid", gridTemplateColumns: "1fr" } },
  ] as const)("keeps a Root as $layout inside a 240px row and scrolls its list", async ({ style }) => {
    renderThemed(
      <div data-testid="box" style={{ ...style, width: 240 }}>
        <Tabs.Root defaultValue="Overview">
          <Tabs.List>
            {LABELS.map((label) => (
              <Tabs.Trigger key={label} value={label}>
                {label}
              </Tabs.Trigger>
            ))}
          </Tabs.List>
        </Tabs.Root>
      </div>
    );
    await nextTaskAfterFrame();
    expectInside(htmlTablist(), box(), "the list in its row");
    expect(htmlTablist().scrollWidth, "the list's tabs past its edge").toBeGreaterThan(
      htmlTablist().clientWidth
    );
  });

  it.each(["ltr", "rtl"] as const)(
    "opens a %s tab pressed 2px inside the list's end edge, then scrolls it whole into view",
    async (dir) => {
      renderThemed(
        <div dir={dir} style={{ width: 240 }}>
          <Tabs.Root defaultValue="Overview">
            <Tabs.List activateOnFocus={false}>
              {LABELS.map((label) => (
                <Tabs.Trigger key={label} value={label}>
                  {label}
                </Tabs.Trigger>
              ))}
            </Tabs.List>
          </Tabs.Root>
        </div>
      );
      await nextTaskAfterFrame();
      const edge = htmlTablist().getBoundingClientRect();
      const x = dir === "ltr" ? edge.right - 2 : edge.left + 2;
      const y = edge.top + edge.height / 2;
      const pressed = document.elementFromPoint(x, y)?.closest('[role="tab"]')?.textContent ?? "";
      expect(LABELS.slice(1), "a tab partly past the end edge").toContain(pressed);
      try {
        await commands.movePointerTo(x, y);
        await commands.pointerDown();
        await commands.pointerUp();
      } finally {
        await commands.parkPointer();
      }
      await expect.element(page.getByRole("tab", { name: pressed, selected: true })).toBeInTheDocument();
      await nextTaskAfterFrame();
      expectInside(htmlTab(pressed), htmlTablist(), `${pressed} in the list after the click`);
    }
  );

  it("opens a tab tapped by touch 2px inside the list's end edge, then scrolls it whole into view", async () => {
    renderThemed(<EdgeTabs />);
    await nextTaskAfterFrame();
    // CDP takes the top page's coordinates, and the test runs in a scaled iframe.
    const frame = window.frameElement?.getBoundingClientRect();
    if (frame === undefined) throw new Error("Expected the test's iframe");
    const scale = frame.width / window.innerWidth;
    const session = touchSession();
    const tap = async (x: number, y: number) => {
      const point = { x: frame.x + x * scale, y: frame.y + y * scale };
      await session.send("Input.dispatchTouchEvent", { type: "touchStart", touchPoints: [point] });
      await session.send("Input.dispatchTouchEvent", { type: "touchEnd", touchPoints: [] });
      await nextTaskAfterFrame();
      await nextTaskAfterFrame();
    };
    const first = htmlTab("Overview").getBoundingClientRect();
    const edge = htmlTablist().getBoundingClientRect();
    const x = edge.right - 2;
    const y = edge.top + edge.height / 2;
    const pressed = document.elementFromPoint(x, y)?.closest('[role="tab"]')?.textContent ?? "";
    await session.send("Emulation.setTouchEmulationEnabled", { enabled: true, maxTouchPoints: 1 });
    // Chromium sends a tap's mousedown, focus and click after its pointerup, and only while touch
    // emulation stays on. It times a page's first tap unlike the rest, so a tap on Overview comes
    // first and the edge tap stands for every later one.
    try {
      await tap(first.left + first.width / 2, first.top + first.height / 2);
      await tap(x, y);
    } finally {
      await session.send("Emulation.setTouchEmulationEnabled", { enabled: false });
    }
    expect(LABELS.slice(1), "a tab partly past the end edge").toContain(pressed);
    expect(htmlTab(pressed).getAttribute("aria-selected"), `${pressed} opened by the tap`).toBe("true");
    await expect
      .poll(() => insideList(pressed), { message: `${pressed} in the list after the tap` })
      .toBe(true);
  });

  /** {@link EdgeTabs} with a button outside the list that opens Settings. */
  function OpenedFromOutside() {
    const [value, setValue] = useState("Overview");
    return (
      <>
        <button type="button" onClick={() => setValue("Settings")}>
          Open Settings
        </button>
        <div style={{ width: 240 }}>
          <Tabs.Root value={value} onValueChange={setValue}>
            <Tabs.List activateOnFocus={false}>
              {LABELS.map((label) => (
                <Tabs.Trigger key={label} value={label}>
                  {label}
                </Tabs.Trigger>
              ))}
            </Tabs.List>
          </Tabs.Root>
        </div>
      </>
    );
  }

  /** Opens Settings from the outside button by key, so no later pointer event ends a press. */
  async function openSettingsByKey(): Promise<void> {
    const button = page.getByRole("button", { name: "Open Settings" }).element();
    if (!(button instanceof HTMLElement)) throw new Error("Expected the Open Settings button");
    button.focus();
    await userEvent.keyboard("{Enter}");
    await nextTaskAfterFrame();
  }

  it("scrolls a tab opened from outside into view after a press whose release the page never sees", async () => {
    renderThemed(<OpenedFromOutside />);
    await nextTaskAfterFrame();
    const from = htmlTab("Overview").getBoundingClientRect();
    // A release over another frame or outside the window reaches no listener here: the next move
    // with the button up is the first sign of it.
    const swallow = (event: Event) => event.stopImmediatePropagation();
    window.addEventListener("pointerup", swallow, { capture: true });
    try {
      await commands.movePointerTo(from.left + 8, from.top + from.height / 2);
      await commands.pointerDown();
      await commands.pointerUp();
    } finally {
      window.removeEventListener("pointerup", swallow, { capture: true });
    }
    try {
      await commands.movePointerTo(from.left + 12, from.top + from.height / 2);
    } finally {
      await commands.parkPointer();
    }
    await openSettingsByKey();
    expectInside(htmlTab("Settings"), htmlTablist(), "Settings in the list once it opens");
  });

  it("scrolls a tab opened from outside into view after a scripted pointerdown", async () => {
    renderThemed(<OpenedFromOutside />);
    await nextTaskAfterFrame();
    htmlTab("Overview").dispatchEvent(
      new PointerEvent("pointerdown", { bubbles: true, isPrimary: true, pointerId: 1, pointerType: "mouse" })
    );
    await openSettingsByKey();
    expectInside(htmlTab("Settings"), htmlTablist(), "Settings in the list once it opens");
  });

  it("drops its overflow mark when tabs in a display: contents wrapper leave and the rest fit its full width", async () => {
    function ShrinkingTabs() {
      const [count, setCount] = useState(LABELS.length);
      return (
        <>
          <button type="button" onClick={() => setCount(1)}>
            Keep one tab
          </button>
          <div style={{ width: 240 }}>
            <Tabs.Root defaultValue="Overview">
              <Tabs.List className="w-full">
                <div role="presentation" style={{ display: "contents" }}>
                  {LABELS.slice(0, count).map((label) => (
                    <Tabs.Trigger key={label} value={label}>
                      {label}
                    </Tabs.Trigger>
                  ))}
                </div>
              </Tabs.List>
            </Tabs.Root>
          </div>
        </>
      );
    }
    renderThemed(<ShrinkingTabs />);
    await nextTaskAfterFrame();
    expect(htmlTablist().hasAttribute("data-has-overflow-x"), "five tabs overflow 240px").toBe(true);
    htmlControl("Keep one tab").click();
    await expect.poll(() => page.getByRole("tab").all().length).toBe(1);
    await nextTaskAfterFrame();
    expect(htmlTablist().scrollWidth).toBe(htmlTablist().clientWidth);
    expect(htmlTablist().hasAttribute("data-has-overflow-x")).toBe(false);
    expect(getComputedStyle(htmlTablist()).overflowX).toBe("auto");
  });
});
