import * as Schema from "effect/Schema";
import * as BrowserHost from "effect/ui/html/BrowserHost";
import * as Html from "effect/ui/html/Html";
import * as UiSchema from "effect/ui/UiSchema";
import { afterEach, beforeEach, describe, expect, it, onTestFinished, vi } from "vitest";
import { page, userEvent } from "vitest/browser";

import { nextFrames } from "../../fuse/test/animation-frames";
import { expectActivationCanceled, resetHashAroundEach } from "../../fuse/test/aria-disabled-activation.ts";
import { assertFocusRingOnKeyboardAbsentOnMouse } from "../../fuse/test/assert-focus-ring.ts";
import { assertNoAxeViolations } from "../../fuse/test/axe.ts";
import { saveFailure } from "../../fuse/test/failure-capture.ts";
import {
  expectFocusInsideFill,
  expectStateFill,
  expectTextOnFill,
  focusByKeyboard,
} from "../../fuse/test/forced-highlight.ts";
import { whileKeyHeld } from "../../fuse/test/key-hold.ts";
import { withForcedColors } from "../../fuse/test/media-emulation.ts";
import { emulateReducedMotion } from "../../fuse/test/reduced-motion.ts";
import { pixelsAt } from "../../fuse/test/screenshot-pixels.ts";
import { DESCRIPTION_COPY, TITLE_COPY, TOGGLE_COPY } from "../../fuse/test/sidebar-contract.ts";
import { fkasPrivate, stampTheme } from "../../fuse/test/theme-fixtures.ts";
import "../dist/styles.css";
import "../dist/themes.css";
import { Collapsible } from "../src/collapsible";
import { Sidebar } from "../src/sidebar";
import { SkeletonReveal } from "../src/skeleton";
import { mountEffect } from "./mount";
import { mountSidebar } from "./sidebar-fixture";
import type { SidebarFixtureOptions } from "./sidebar-fixture";

// Expectations come from React Fuse's sidebar.browser.test.tsx: ⌘B on Apple platforms and Ctrl+B
// elsewhere toggle the rail and cancel the default, and a handled, composing or typed press does
// not; the trigger is named by the dictionary and names both shortcuts; the rail is a titled,
// aria-hidden pointer strip; the collapsed offcanvas rail leaves the tab order and the icon rail
// keeps its rows in it; the phone Sheet is titled and described from the locale; labels win over
// the dictionary; a page Sidebar writes `sidebar:state` and a contained one writes none and hears
// ⌘B from inside only; the collapsed icon rows and skeletons share one box; rows take the shared
// focus ring and fill in forced colors; and an aria-disabled row neither follows its link nor
// presses, while its tooltip still opens. React Fuse's committed-state and callback-stability
// tests have no counterpart: the consumer's model owns both open states.

const DESKTOP = { width: 1024, height: 768 } as const;
const MOBILE = { width: 500, height: 800 } as const;

beforeEach(async () => {
  await page.viewport(DESKTOP.width, DESKTOP.height);
  Object.defineProperty(navigator, "platform", { value: "MacIntel", configurable: true });
});

afterEach(async ({ task }) => {
  await saveFailure(task);
  // SAFETY: deleting the own property restores the prototype getter the test shadowed.
  Reflect.deleteProperty(navigator, "platform");
  document.cookie = "sidebar:state=; path=/; max-age=0";
  document.documentElement.removeAttribute("data-density");
  await page.viewport(DESKTOP.width, DESKTOP.height);
  await emulateReducedMotion("no-preference");
});

/** The element with a role and an exact accessible name. */
function roleNamed(role: "button" | "link" | "textbox", name: string): HTMLElement {
  const element = page.getByRole(role, { name, exact: true }).element();
  if (!(element instanceof HTMLElement)) throw new Error(`expected ${role} named ${name}`);
  return element;
}

/** A computed length in px. */
const px = (value: string): number => Number.parseFloat(value);

/** Mounts the fixture in a scope themed fkas/private, so role tokens resolve. */
function mount(options: Partial<SidebarFixtureOptions> = {}, box?: Partial<CSSStyleDeclaration>) {
  const scope = document.createElement("div");
  stampTheme(scope, fkasPrivate);
  Object.assign(scope.style, box);
  document.body.append(scope);
  onTestFinished(() => scope.remove());
  const mounted = mountSidebar(options, scope);
  // The app's host fills a sized scope, as a contained Sidebar's container does.
  mounted.host.style.height = "100%";
  return mounted;
}

/** The element with a slot, inside `root`. */
function bySlot(slot: string, root: ParentNode = document): HTMLElement {
  const node = root.querySelector(`[data-slot="${slot}"]`);
  if (!(node instanceof HTMLElement)) throw new Error(`expected [data-slot="${slot}"]`);
  return node;
}

/** The desktop rail's root, the element with `data-state`. */
const rail = (root: ParentNode = document) => bySlot("sidebar", root);

/** The requests the fixture's model heard, in order. */
const record = () => page.getByRole("status", { name: "Record" }).element().textContent;

/**
 * Dispatches a B keydown on `target` and waits two frames. A toggle the press causes can commit
 * later, while the page still runs a fresh mount's work, so a test polls for the toggle and reads
 * state that must stay put after the wait.
 */
async function pressB(
  init: KeyboardEventInit,
  target: EventTarget = document.body,
  before?: (event: KeyboardEvent) => void
) {
  const event = new KeyboardEvent("keydown", { key: "b", bubbles: true, cancelable: true, ...init });
  before?.(event);
  target.dispatchEvent(event);
  await new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(resolve)));
  return event;
}

/** Each write to `document.cookie` while `run` runs. */
async function cookieWrites(run: () => Promise<void>): Promise<string[]> {
  const setter = vi.spyOn(document, "cookie", "set");
  try {
    await run();
    return setter.mock.calls.map(([value]) => value);
  } finally {
    setter.mockRestore();
  }
}

const GhostSidebarMessage = UiSchema.TaggedEnum({ Toggled: { open: Schema.Boolean } });

const GhostSidebar = Html.component({
  name: "GhostSidebarTest",
  model: Schema.Struct({ open: Schema.Boolean }),
  message: GhostSidebarMessage,
}).make({
  init: () => ({ open: true }),
  update: { Toggled: ($, { open }) => $.evolve({ open }) },
  view: (h, model) =>
    h.div.children(
      SkeletonReveal(h, {
        props: { loading: true },
        label: "Loading workspace",
        content: Sidebar(h, {
          locale: "en-US",
          props: { open: model.open, openMobile: false },
          onEmit: {
            Toggled: ({ open }) => GhostSidebarMessage.Toggled({ open }),
            ToggledMobile: () => undefined,
          },
          view: (parts) => parts.provider(h.div).children(parts.root({}, h.p.children("Workspace"))),
        }),
      }),
      h.output.attr("aria-label", "Workspace rail").children(model.open ? "expanded" : "collapsed")
    ),
});

describe("Sidebar toggle paths", () => {
  it("toggles data-state from ⌘B on Apple platforms and cancels the browser default", async () => {
    mount();
    await expect.poll(() => rail().getAttribute("data-state")).toBe("expanded");
    const collapse = await pressB({ metaKey: true });
    expect(collapse.defaultPrevented).toBe(true);
    await expect.poll(() => rail().getAttribute("data-state")).toBe("collapsed");
    expect(rail().getAttribute("data-collapsible")).toBe("offcanvas");
    await pressB({ metaKey: true });
    await expect.poll(() => rail().getAttribute("data-state")).toBe("expanded");
    expect(rail().getAttribute("data-collapsible")).toBe("");
    expect((await pressB({})).defaultPrevented).toBe(false);
    expect(record()).toBe("desktop false shortcut, desktop true shortcut");
  });

  it("toggles once while ⌘B is held, and again on the next press", async () => {
    mount();
    await expect.poll(() => rail().getAttribute("data-state")).toBe("expanded");
    roleNamed("button", "Toggle sidebar").focus();

    await whileKeyHeld("Meta", async () => {
      await whileKeyHeld("b", async (repeat) => {
        await expect.poll(record).toBe("desktop false shortcut");
        await repeat();
        await repeat();
      });
      await whileKeyHeld("b", async () => {
        await expect.poll(record).toBe("desktop false shortcut, desktop true shortcut");
      });
    });
  });

  it("toggles from Ctrl+B on Windows and leaves Ctrl+B to the caret on Apple platforms", async () => {
    mount();
    await expect.poll(() => rail().getAttribute("data-state")).toBe("expanded");
    expect((await pressB({ ctrlKey: true })).defaultPrevented).toBe(false);
    expect(rail().getAttribute("data-state")).toBe("expanded");

    Object.defineProperty(navigator, "platform", { value: "Win32", configurable: true });
    expect((await pressB({ ctrlKey: true })).defaultPrevented).toBe(true);
    await expect.poll(() => rail().getAttribute("data-state")).toBe("collapsed");
    expect((await pressB({ metaKey: true })).defaultPrevented).toBe(false);
    expect(rail().getAttribute("data-state")).toBe("collapsed");
  });

  it.each([
    ["an event another handler already took", { metaKey: true }, "body", true],
    ["a press mid-composition", { metaKey: true, isComposing: true }, "body", false],
    ["a press typed into a textarea", { metaKey: true }, "Notes", false],
    ["a press typed into a contenteditable", { metaKey: true }, "Editor", false],
  ] as const)("ignores %s", async (_case, init, target, handled) => {
    mount();
    const notes = document.createElement("textarea");
    notes.setAttribute("aria-label", "Notes");
    const editor = document.createElement("div");
    editor.setAttribute("role", "textbox");
    editor.setAttribute("aria-label", "Editor");
    editor.contentEditable = "true";
    document.body.append(notes, editor);
    onTestFinished(() => {
      notes.remove();
      editor.remove();
    });
    await expect.poll(() => rail().getAttribute("data-state")).toBe("expanded");
    const event = await pressB(
      init,
      target === "body" ? document.body : roleNamed("textbox", target),
      handled ? (pressed) => pressed.preventDefault() : undefined
    );
    // Only the handler that took it marks it handled; the sidebar never does.
    expect(event.defaultPrevented).toBe(handled);
    expect(rail().getAttribute("data-state")).toBe("expanded");
  });

  it("toggles from a press on a slider's range input, which takes no typed text", async () => {
    mount();
    const range = document.createElement("input");
    range.type = "range";
    range.setAttribute("aria-label", "Volume");
    document.body.append(range);
    onTestFinished(() => range.remove());
    await expect.poll(() => rail().getAttribute("data-state")).toBe("expanded");
    expect((await pressB({ metaKey: true }, range)).defaultPrevented).toBe(true);
    await expect.poll(() => rail().getAttribute("data-state")).toBe("collapsed");
  });

  it("leaves the page shortcut and the model alone while drawn as a skeleton ghost", async () => {
    mountEffect((container, key) => BrowserHost.mount(GhostSidebar, {}, container, { key }));
    await expect.poll(() => rail().getAttribute("data-state")).toBe("expanded");
    const event = await pressB({ metaKey: true });

    expect({
      prevented: event.defaultPrevented,
      state: page.getByRole("status", { name: "Workspace rail" }).element().textContent,
    }).toEqual({ prevented: false, state: "expanded" });
  });

  // React Fuse's shortcut skips only a field that takes typed text, as core's `isTextEntry` reads
  // it, so a press in a `<select>` toggles the rail.
  it("toggles from a press in a select, which takes no typed text", async () => {
    mount();
    const select = document.createElement("select");
    select.setAttribute("aria-label", "Team");
    select.append(new Option("Design"), new Option("Engineering"));
    document.body.append(select);
    onTestFinished(() => select.remove());
    await expect.poll(() => rail().getAttribute("data-state")).toBe("expanded");
    expect((await pressB({ metaKey: true }, select)).defaultPrevented).toBe(true);
    await expect.poll(() => rail().getAttribute("data-state")).toBe("collapsed");
  });

  it("toggles from the trigger, named by the dictionary, and names both shortcuts", async () => {
    mount();
    const trigger = await vi.waitFor(() => roleNamed("button", "Toggle sidebar"));
    expect(trigger.getAttribute("data-slot")).toBe("sidebar-trigger");
    expect(trigger.getAttribute("aria-keyshortcuts")).toBe("Meta+B Control+B");
    expect(trigger.getAttribute("type"), "submits no form").toBe("button");
    expect(trigger.querySelector(".sr-only")?.textContent).toBe("Toggle sidebar");
    expect(trigger.querySelector("svg")).not.toBeNull();
    await userEvent.click(trigger);
    expect(rail().getAttribute("data-state")).toBe("collapsed");
    expect(record()).toBe("desktop false trigger-press");
  });

  it("keeps the `disabled` and `type` the consumer writes on the trigger's own button", async () => {
    mount({ triggerAttributes: true });
    const trigger = await vi.waitFor(() => roleNamed("button", "Toggle sidebar"));
    expect(trigger).toBeDisabled();
    expect(trigger.getAttribute("type")).toBe("submit");
  });

  it("keeps the `disabled` and `type` the consumer passes the trigger as props", async () => {
    const { stop } = mount({ triggerProps: { disabled: true } });
    const disabled = await vi.waitFor(() => roleNamed("button", "Toggle sidebar"));
    expect(disabled).toBeDisabled();
    await stop();
    mount({ triggerProps: { type: "submit" } });
    const submit = await vi.waitFor(() => roleNamed("button", "Toggle sidebar"));
    expect(submit.getAttribute("type")).toBe("submit");
  });

  it("keeps the rail as it is on a press of a disabled trigger that stays focusable", async () => {
    mount({ triggerProps: { disabled: true, focusableWhenDisabled: true } });
    const trigger = await vi.waitFor(() => roleNamed("button", "Toggle sidebar"));
    expect(trigger).toHaveAttribute("aria-disabled", "true");
    // Playwright refuses to click an aria-disabled element, so the click goes to the button itself.
    trigger.click();
    trigger.focus();
    await userEvent.keyboard("{Enter}");
    // Presses are taken in order, so a toggle from the trigger would show before the rail's.
    await userEvent.click(bySlot("sidebar-rail"));
    expect(rail().getAttribute("data-state")).toBe("collapsed");
    expect(record()).toBe("desktop false rail-press");
  });

  it("toggles from the rail, a mouse-only strip with a localized title", async () => {
    mount();
    const strip = await vi.waitFor(() => bySlot("sidebar-rail"));
    expect(strip.getAttribute("title")).toBe("Toggle sidebar");
    expect(strip.tabIndex).toBe(-1);
    expect(strip.getAttribute("aria-hidden")).toBe("true");
    expect(page.getByRole("button", { name: "Toggle sidebar", exact: true }).elements()).toHaveLength(1);
    await userEvent.click(strip);
    expect(rail().getAttribute("data-state")).toBe("collapsed");
    await userEvent.click(strip);
    expect(rail().getAttribute("data-state")).toBe("expanded");
    expect(record()).toBe("desktop false rail-press, desktop true rail-press");
  });

  it("keeps the rail as the model holds it when the model rejects a request", async () => {
    mount({ accept: false });
    await userEvent.click(await vi.waitFor(() => roleNamed("button", "Toggle sidebar")));
    expect(record()).toBe("desktop false trigger-press");
    expect(rail().getAttribute("data-state")).toBe("expanded");
  });
});

describe("Sidebar focus while collapsed", () => {
  it("takes the collapsed offcanvas rail's rows out of the tab order and returns them once it reopens", async () => {
    await emulateReducedMotion("reduce");
    mount();
    const trigger = await vi.waitFor(() => roleNamed("button", "Toggle sidebar"));
    await userEvent.click(trigger);
    await expect.poll(() => rail().getAttribute("data-state")).toBe("collapsed");
    trigger.focus();
    await userEvent.keyboard("{Shift>}{Tab}{/Shift}");
    expect(rail().contains(document.activeElement)).toBe(false);

    await userEvent.click(trigger);
    await expect.poll(() => rail().getAttribute("data-state")).toBe("expanded");
    trigger.focus();
    await userEvent.keyboard("{Shift>}{Tab}{/Shift}");
    expect(document.activeElement).toBe(roleNamed("link", "Orders"));
  });

  it("keeps icon-collapsed menu rows in the tab order", async () => {
    mount({ open: false, collapsible: "icon" });
    const trigger = await vi.waitFor(() => roleNamed("button", "Toggle sidebar"));
    trigger.focus();
    await userEvent.keyboard("{Shift>}{Tab}{/Shift}");
    expect(document.activeElement).toBe(roleNamed("link", "Orders"));
  });
});

describe("Sidebar below 768px", () => {
  it("draws the phone Sheet 18rem wide, titles and describes it from the nb-NO dictionary, and closes it from its close button", async () => {
    await page.viewport(MOBILE.width, MOBILE.height);
    mount({ locale: "nb-NO" });
    await userEvent.click(await vi.waitFor(() => roleNamed("button", TOGGLE_COPY["nb-NO"])));
    const dialog = page.getByRole("dialog", { name: TITLE_COPY["nb-NO"], exact: true });
    await expect.element(dialog).toBeVisible();
    await expect.element(dialog).toHaveAccessibleDescription(DESCRIPTION_COPY["nb-NO"]);
    const panel = dialog.element();
    expect(panel.getAttribute("data-slot")).toBe("sidebar");
    expect(panel.getAttribute("data-mobile")).toBe("true");
    // The mobile `--sidebar-width` is 18rem, narrower than the viewport. A plain box at that width
    // is the oracle.
    const mobileWidth = document.body.appendChild(document.createElement("div"));
    onTestFinished(() => mobileWidth.remove());
    mobileWidth.style.width = "18rem";
    await expect
      .poll(() => panel.getBoundingClientRect().width)
      .toBe(mobileWidth.getBoundingClientRect().width);
    expect(panel.contains(roleNamed("link", "Orders"))).toBe(true);

    await userEvent.click(page.getByRole("button", { name: "Lukk" }));
    await expect.element(dialog).not.toBeInTheDocument();
    expect(record()).toBe("mobile true trigger-press, mobile false close-press");
  });

  it("reads the nearest LocaleProvider's locale without a locale of its own", async () => {
    mount({ locale: null, provider: "sv-SE" });
    const trigger = await vi.waitFor(() => roleNamed("button", TOGGLE_COPY["sv-SE"]));
    expect(bySlot("sidebar-rail").getAttribute("title")).toBe(TOGGLE_COPY["sv-SE"]);
    expect(trigger.getAttribute("data-slot")).toBe("sidebar-trigger");
  });

  it("lets labels win over the dictionary and closes the Sheet on Escape", async () => {
    await page.viewport(MOBILE.width, MOBILE.height);
    mount({ toggleLabel: "Menu" });
    await userEvent.click(await vi.waitFor(() => roleNamed("button", "Menu")));
    await expect.element(page.getByRole("dialog", { name: TITLE_COPY["en-US"] })).toBeVisible();
    await userEvent.keyboard("{Escape}");
    await expect.element(page.getByRole("dialog")).not.toBeInTheDocument();
    expect(record()).toBe("mobile true trigger-press, mobile false escape-key");
  });
});

describe("Sidebar cookie", () => {
  it("writes sidebar:state with path and seven-day max-age each time the page rail toggles", async () => {
    mount();
    const trigger = await vi.waitFor(() => roleNamed("button", "Toggle sidebar"));
    const writes = await cookieWrites(async () => {
      await userEvent.click(trigger);
      await expect.poll(() => rail().getAttribute("data-state")).toBe("collapsed");
      await userEvent.click(trigger);
      await expect.poll(() => rail().getAttribute("data-state")).toBe("expanded");
    });
    expect(writes).toEqual([
      "sidebar:state=false; path=/; max-age=604800",
      "sidebar:state=true; path=/; max-age=604800",
    ]);
  });

  it("writes no cookie for a contained Sidebar", async () => {
    mount({ bounds: "container" }, { height: "400px" });
    const trigger = await vi.waitFor(() => roleNamed("button", "Toggle sidebar"));
    const writes = await cookieWrites(async () => {
      await userEvent.click(trigger);
      await expect.poll(() => rail().getAttribute("data-state")).toBe("collapsed");
    });
    expect(writes).toEqual([]);
  });
});

describe("Sidebar in a bounded container", () => {
  const BOX = { top: 120, left: 300, height: 400 } as const;

  const bounded = () =>
    mount(
      { bounds: "container" },
      {
        position: "absolute",
        top: `${String(BOX.top)}px`,
        left: `${String(BOX.left)}px`,
        width: "600px",
        height: `${String(BOX.height)}px`,
      }
    );

  it("fills the box, not the viewport, and keeps the collapsed rail inside it", async () => {
    await emulateReducedMotion("reduce");
    bounded();
    const container = await vi.waitFor(() => bySlot("sidebar-container"));
    expect(bySlot("sidebar-wrapper").getBoundingClientRect().height).toBe(BOX.height);
    const box = container.getBoundingClientRect();
    expect({ top: box.top, left: box.left, height: box.height }).toEqual({
      top: BOX.top,
      left: BOX.left,
      height: BOX.height,
    });
    await userEvent.click(roleNamed("button", "Toggle sidebar"));
    await expect.poll(() => bySlot("sidebar-container").getBoundingClientRect().right).toBe(BOX.left);
    const hit = document.elementFromPoint(BOX.left - 50, BOX.top + BOX.height / 2);
    expect(bySlot("sidebar-wrapper").contains(hit)).toBe(false);
  });

  it("toggles on ⌘B only from inside its own wrapper", async () => {
    bounded();
    await vi.waitFor(() => roleNamed("button", "After"));
    expect((await pressB({ metaKey: true })).defaultPrevented).toBe(false);
    expect(rail().getAttribute("data-state")).toBe("expanded");
    const inside = await pressB({ metaKey: true }, roleNamed("button", "After"));
    expect(inside.defaultPrevented).toBe(true);
    await expect.poll(() => rail().getAttribute("data-state")).toBe("collapsed");
  });

  it("takes ⌘B inside itself and leaves it to the page Sidebar everywhere else", async () => {
    mount({ toggleLabel: "Page menu" });
    mount({ bounds: "container", toggleLabel: "Pane menu" }, { height: "300px" });
    const pageRoot = () =>
      roleNamed("button", "Page menu").closest("[data-slot=sidebar-wrapper]")?.querySelector("[data-state]");
    const paneRoot = () =>
      roleNamed("button", "Pane menu").closest("[data-slot=sidebar-wrapper]")?.querySelector("[data-state]");
    await vi.waitFor(() => roleNamed("button", "Pane menu"));

    await pressB({ metaKey: true }, roleNamed("button", "Pane menu"));
    await expect.poll(() => paneRoot()?.getAttribute("data-state")).toBe("collapsed");
    expect(pageRoot()?.getAttribute("data-state")).toBe("expanded");

    await pressB({ metaKey: true }, roleNamed("button", "Page menu"));
    await expect.poll(() => pageRoot()?.getAttribute("data-state")).toBe("collapsed");
    expect(paneRoot()?.getAttribute("data-state")).toBe("collapsed");
  });
});

describe("Sidebar inset beside an inset rail", () => {
  it("keeps the card's margins beside the expanded and the collapsed rail", async () => {
    await emulateReducedMotion("reduce");
    mount({ variant: "inset" });
    const inset = await vi.waitFor(() => bySlot("sidebar-inset"));
    const margins = () => {
      const style = getComputedStyle(inset);
      return [style.marginTop, style.marginRight, style.marginBottom, style.marginLeft].map(px);
    };
    expect(margins(), "expanded").toEqual([8, 8, 8, 0]);
    await userEvent.click(roleNamed("button", "Toggle sidebar"));
    await expect.poll(margins, { message: "collapsed" }).toEqual([8, 8, 8, 8]);
  });
});

describe("Sidebar collapsed to the icon rail", () => {
  it.each(["inset", "floating"] as const)("sizes the collapsed %s icon rail to its gap", async (variant) => {
    await emulateReducedMotion("reduce");
    mount({ open: false, variant, collapsible: "icon" });
    const inner = (await vi.waitFor(() => bySlot("sidebar-inner"))).getBoundingClientRect();
    const gap = bySlot("sidebar-gap").getBoundingClientRect();
    const container = bySlot("sidebar-container").getBoundingClientRect();
    expect({
      gap: gap.width,
      container: container.width,
      surface: inner.width,
      start: inner.left - container.left,
      end: container.right - inner.right,
    }).toEqual({ gap: 64, container: 64, surface: 48, start: 8, end: 8 });
  });

  // A collapsed row in px, written out by hand: a 32px square padded 8px, at both densities.
  for (const density of ["dense", "comfortable"] as const) {
    it(`keeps the skeleton and the default menu row on one box (${density})`, async () => {
      document.documentElement.setAttribute("data-density", density);
      mount({ open: false, collapsible: "icon", rows: [{ name: "Orders", kind: "button" }], skeletons: 1 });
      const button = await vi.waitFor(() => roleNamed("button", "Orders"));
      const skeleton = bySlot("sidebar-menu-skeleton");
      for (const [name, row] of [
        ["button", button],
        ["skeleton", skeleton],
      ] as const) {
        const box = row.getBoundingClientRect();
        const style = getComputedStyle(row);
        expect([box.width, box.height], `${name} box`).toEqual([32, 32]);
        expect([px(style.paddingLeft), px(style.paddingRight)], `${name} padding`).toEqual([8, 8]);
      }
      expect(skeleton.getBoundingClientRect().left).toBe(button.getBoundingClientRect().left);
    });
  }
});

describe("Sidebar menu rows", () => {
  it("paints the shared focus ring on keyboard focus and not on mouse focus", async () => {
    mount({
      rows: [
        { name: "First", kind: "button" },
        { name: "Second", kind: "button" },
      ],
    });
    await vi.waitFor(() => roleNamed("button", "Second"));
    await assertFocusRingOnKeyboardAbsentOnMouse(roleNamed("button", "First"), roleNamed("button", "Second"));
  });

  it("writes the row's slot, size and current state", async () => {
    mount({
      rows: [
        { name: "Inbox", kind: "link", active: true, size: "lg" },
        { name: "Drafts", kind: "link" },
      ],
      submenu: true,
    });
    const inbox = await vi.waitFor(() => roleNamed("link", "Inbox"));
    expect([
      inbox.getAttribute("data-slot"),
      inbox.getAttribute("data-size"),
      inbox.getAttribute("data-active"),
    ]).toEqual(["sidebar-menu-button", "lg", ""]);
    expect(roleNamed("link", "Drafts").hasAttribute("data-active")).toBe(false);
    expect(roleNamed("link", "Archive").getAttribute("data-slot")).toBe("sidebar-menu-sub-button");
  });

  it("fills the active row in forced colors, apart from an inactive one, and outlines it inside its fill", async () => {
    await withForcedColors("active", async () => {
      mount({
        rows: [
          { name: "Active", kind: "link", active: true },
          { name: "Inactive", kind: "link" },
        ],
      });
      const active = await vi.waitFor(() => roleNamed("link", "Active"));
      await expectStateFill(active, roleNamed("link", "Inactive"), "active row");
      await focusByKeyboard(active);
      await expectFocusInsideFill(active, "focused active row");
    });
  });

  it("reads a text-only action and a badge's count on an active row's fill in forced colors", async () => {
    await withForcedColors("active", async () => {
      mount({ rows: [{ name: "Inbox", kind: "link", active: true, action: true, badge: "24" }] });
      const inbox = await vi.waitFor(() => roleNamed("link", "Inbox"));
      const entry = inbox.closest('[data-slot="sidebar-menu-item"]');
      if (!(entry instanceof HTMLElement)) throw new Error("expected the menu item");
      const [fill] = await pixelsAt(inbox, [[4, inbox.getBoundingClientRect().height / 2]]);
      if (fill === undefined) throw new Error("expected a pixel");
      await expectTextOnFill(bySlot("sidebar-menu-action", entry), fill, "text-only action");
      await expectTextOnFill(bySlot("sidebar-menu-badge", entry), fill, "badge");
    });
  });

  describe("aria-disabled rows", () => {
    resetHashAroundEach();

    it("neither follows a link row nor presses a button row, from a click or Enter", async () => {
      mount({
        rows: [
          { name: "Orders", kind: "link", disabled: true },
          { name: "Refunds", kind: "button", disabled: true },
          { name: "Reports", kind: "button" },
        ],
        submenu: true,
      });
      const presses: string[] = [];
      await expectActivationCanceled(await vi.waitFor(() => roleNamed("link", "Orders")), presses);
      await expectActivationCanceled(roleNamed("button", "Refunds"), presses);
      expect(record()).toBe("");
      await userEvent.click(roleNamed("button", "Reports"));
      expect(record()).toBe("pressed Reports");
    });
  });
});

describe("Sidebar menu badge", () => {
  // Oracle: the badge's own box. The label's box must stop before the badge, and the room between
  // them must be narrower than the badge, whatever the count. A fixed room wider than a short count
  // leaves more, and a room measured once lets a grown count overlap the label.
  it("reserves its own width beside a truncated label, and follows its count as it grows", async () => {
    mount({ rows: [{ name: "Customer service requests waiting for a reply", kind: "link", badge: "3" }] });
    const badge = await vi.waitFor(() => bySlot("sidebar-menu-badge"));
    const label = bySlot("sidebar-menu-button").querySelector("span");
    const gap = () => badge.getBoundingClientRect().left - (label?.getBoundingClientRect().right ?? 0);
    // Until the watch measures, the row reserves the badge's 3rem cap, wider than this count.
    await expect.poll(gap).toBeLessThan(badge.getBoundingClientRect().width);
    expect(gap()).toBeGreaterThanOrEqual(0);
    badge.textContent = "1,284";
    await expect.poll(gap).toBeGreaterThanOrEqual(0);
    expect(gap()).toBeLessThan(badge.getBoundingClientRect().width);
  });

  // Oracle: a plain box 5rem plus the row's 0.5rem end inset wide. A consumer's CSS rule on a
  // plain class sets the room, so the recipe's own arms must weigh less than that rule.
  it("pads its row by a --menu-badge-room set on the item, in place of its own width", async () => {
    const rule = document.head.appendChild(document.createElement("style"));
    onTestFinished(() => rule.remove());
    rule.textContent = ".wide-badge-room { --menu-badge-room: 5rem; }";
    mount({ rows: [{ name: "Orders", kind: "link", badge: "3" }] });
    const item = await vi.waitFor(() => bySlot("sidebar-menu-item"));
    item.classList.add("wide-badge-room");
    const room = document.body.appendChild(document.createElement("div"));
    onTestFinished(() => room.remove());
    room.style.width = "5.5rem";
    await expect
      .poll(() => px(getComputedStyle(bySlot("sidebar-menu-button", item)).paddingInlineEnd))
      .toBe(room.getBoundingClientRect().width);
  });
});

describe("Sidebar collapsed-rail tooltip", () => {
  it("opens beside a collapsed rail's row, an aria-disabled one too, and never beside the expanded rail", async () => {
    mount({
      collapsible: "icon",
      rows: [
        { name: "Orders", kind: "link", tooltip: true, disabled: true },
        { name: "Reports", kind: "link", tooltip: true },
      ],
    });
    const orders = await vi.waitFor(() => roleNamed("link", "Orders"));
    // The expanded rail's tooltip is disabled, so no hover delay can open it.
    expect(orders.hasAttribute("data-trigger-disabled"), "expanded rail").toBe(true);
    expect(orders.hasAttribute("aria-describedby"), "expanded rail").toBe(false);

    await userEvent.click(roleNamed("button", "Toggle sidebar"));
    await expect.poll(() => rail().getAttribute("data-state")).toBe("collapsed");
    // The rows move while the rail narrows, so the pointer lands once they are still.
    await Promise.allSettled(
      bySlot("sidebar-container")
        .getAnimations()
        .map((animation) => animation.finished)
    );
    expect(orders.hasAttribute("data-trigger-disabled"), "icon rail").toBe(false);
    await userEvent.hover(orders);
    const tooltip = page.getByRole("tooltip", { name: "Orders" });
    await expect.element(tooltip).toBeVisible();
    expect(orders.getAttribute("aria-describedby")).toBe(tooltip.element().id);
  });
});

describe("Sidebar collapsed-rail tooltip after a toggle", () => {
  it("closes a row's tooltip when the rail expands, so collapsing again shows none", async () => {
    mount({ open: false, collapsible: "icon", rows: [{ name: "Orders", kind: "link", tooltip: true }] });
    const orders = await vi.waitFor(() => roleNamed("link", "Orders"));
    await userEvent.hover(orders);
    await expect.element(page.getByRole("tooltip", { name: "Orders" })).toBeVisible();

    await pressB({ metaKey: true });
    await expect.poll(() => rail().getAttribute("data-state")).toBe("expanded");
    await userEvent.hover(roleNamed("button", "After"));
    await pressB({ metaKey: true });
    await expect.poll(() => rail().getAttribute("data-state")).toBe("collapsed");
    // The model asked for no tooltip when the rail expanded, so the collapsed rail draws none open.
    expect(orders.hasAttribute("data-popup-open")).toBe(false);
    expect(page.getByRole("tooltip").query()).toBeNull();
  });

  it("keeps a tooltip the consumer opened, and closes one stored below 768px once the rail is back", async () => {
    mount({
      open: false,
      collapsible: "icon",
      tooltip: "Orders",
      rows: [{ name: "Orders", kind: "link", tooltip: true }],
    });
    const tooltip = page.getByRole("tooltip", { name: "Orders" });
    await expect.element(tooltip).toBeVisible();
    // The Sidebar hears its first viewport report within these frames, and it changes nothing.
    await nextFrames(2);
    expect(tooltip.query()).not.toBeNull();

    await page.viewport(MOBILE.width, MOBILE.height);
    await expect.poll(() => page.getByRole("link", { name: "Orders" }).query()).toBeNull();
    await userEvent.click(roleNamed("button", "Show tooltip"));
    await page.viewport(DESKTOP.width, DESKTOP.height);
    await expect.element(page.getByRole("link", { name: "Orders" })).toBeVisible();
    await expect.poll(() => tooltip.query()).toBeNull();
  });
});

const SectionMessage = UiSchema.TaggedEnum({
  ToggledSection: { open: Schema.Boolean },
  ToggledRail: { open: Schema.Boolean },
});

/** A rail whose Billing row is a Collapsible's trigger over an Invoices submenu. */
const CollapsingSection = Html.component({
  name: "SidebarCollapsingSection",
  model: Schema.Struct({ section: Schema.Boolean, open: Schema.Boolean }),
  message: SectionMessage,
}).make({
  init: () => ({ section: false, open: true }),
  update: {
    ToggledSection: ($, { open }) => $.evolve({ section: open }),
    ToggledRail: ($, { open }) => $.evolve({ open }),
  },
  view: (h, model) =>
    Sidebar(h, {
      props: { open: model.open, openMobile: false, bounds: "container" },
      onEmit: {
        Toggled: ({ open }) => SectionMessage.ToggledRail({ open }),
        ToggledMobile: () => undefined,
      },
      locale: "en-US",
      view: (sidebar) =>
        sidebar.provider(h.div).children(
          sidebar.root(
            {},
            sidebar.content(h.div).children(
              sidebar.group(h.div).children(
                sidebar.menu(h.ul).children(
                  Collapsible(h, {
                    props: { open: model.section },
                    onEmit: {
                      Toggled: ({ open }) => SectionMessage.ToggledSection({ open }),
                      Settled: () => undefined,
                    },
                    view: (section) =>
                      section.root(sidebar.menuItem(h.li)).children(
                        sidebar.menuButton(section.trigger(h.button)).children(h.span("Billing")),
                        // The Sidebar part goes on last, so the submenu keeps its slot over the panel's.
                        ((panel) =>
                          panel === undefined
                            ? null
                            : sidebar
                                .menuSub(panel)
                                .children(
                                  sidebar
                                    .menuSubItem(h.li)
                                    .children(
                                      sidebar
                                        .menuSubButton(h.a.attr("href", "#invoices"))
                                        .children(h.span("Invoices"))
                                    )
                                ))(section.panel(h.ul))
                      ),
                  })
                )
              )
            )
          ),
          sidebar.inset(h.main).children(sidebar.trigger())
        ),
    }),
});

describe("Sidebar composed with a Collapsible", () => {
  it("draws a row as the Collapsible's trigger and its submenu as the panel", async () => {
    const scope = document.createElement("div");
    stampTheme(scope, fkasPrivate);
    scope.style.height = "400px";
    document.body.append(scope);
    onTestFinished(() => scope.remove());
    const { host } = mountEffect(
      (container, key) => BrowserHost.mount(CollapsingSection, {}, container, { key }),
      scope
    );
    host.style.height = "100%";
    const billing = await vi.waitFor(() => roleNamed("button", "Billing"));
    expect([billing.getAttribute("data-slot"), billing.getAttribute("aria-expanded")]).toEqual([
      "sidebar-menu-button",
      "false",
    ]);
    expect(page.getByRole("link", { name: "Invoices" }).query()).toBeNull();
    await userEvent.click(billing);
    const invoices = await vi.waitFor(() => roleNamed("link", "Invoices"));
    expect(billing.getAttribute("aria-expanded")).toBe("true");
    expect(invoices.closest("[data-slot]")?.getAttribute("data-slot")).toBe("sidebar-menu-sub-button");
    expect(bySlot("sidebar-menu-sub").getAttribute("id")).toBe(billing.getAttribute("aria-controls"));
  });
});

describe("Sidebar accessibility", () => {
  it("has no axe violations, expanded and collapsed to the icon rail", async () => {
    mount({
      collapsible: "icon",
      rows: [
        { name: "Inbox", kind: "link", active: true, action: true, badge: "12" },
        { name: "Drafts", kind: "link" },
      ],
      submenu: true,
    });
    await vi.waitFor(() => roleNamed("link", "Inbox"));
    await assertNoAxeViolations(document.body);
    await userEvent.click(roleNamed("button", "Toggle sidebar"));
    await expect.poll(() => rail().getAttribute("data-state")).toBe("collapsed");
    await assertNoAxeViolations(document.body);
  });
});
