import * as Schema from "effect/Schema";
import * as BrowserHost from "effect/ui/html/BrowserHost";
import * as Html from "effect/ui/html/Html";
import * as UiSchema from "effect/ui/UiSchema";
import { afterEach, describe, expect, it, vi } from "vitest";
import { commands, page, userEvent } from "vitest/browser";

import { DENSITIES } from "@elmeragroup/fuse-core/theme/density";

import { nextFrames } from "../../fuse/test/animation-frames.ts";
import { assertFocusRingOnKeyboardAbsentOnMouse } from "../../fuse/test/assert-focus-ring.ts";
import { assertNoAxeViolations } from "../../fuse/test/axe.ts";
import { saveFailure } from "../../fuse/test/failure-capture.ts";
import "../dist/styles.css";
import "../dist/themes.css";
import { DropdownMenu } from "../src/dropdown-menu";
import { Check } from "../src/icons";
import { Span } from "../src/span";
import { Text } from "../src/text";
import { mountEffect } from "./mount";
import { expectPopoverBoxReset } from "./popover-box";

// Expectations come from React Fuse's dropdown-menu.browser.test.tsx: a press on the trigger opens a
// menu with Fuse's slot, and a press on an item closes it; Escape in a submenu closes the whole menu
// with focus back on the trigger; a checkbox item toggles and a radio item selects, each reporting
// the change once and showing its check only while checked; the check centers on its row at both
// densities; a link item is an anchor; and the trigger takes the shared focus ring. Placement,
// keyboard focus and the top layer come from the defaults React Fuse's Content and SubContent set
// and from Base UI's menu, which the kit's mirrors.

const AppMessage = UiSchema.TaggedEnum({
  Requested: { open: Schema.Boolean, reason: Schema.String },
  RequestedMore: { open: Schema.Boolean },
  Picked: { value: Schema.String, checked: Schema.optional(Schema.Boolean) },
});

const AppModel = Schema.Struct({
  open: Schema.Boolean,
  more: Schema.Boolean,
  toolbar: Schema.Boolean,
  layout: Schema.String,
  picks: Schema.Array(Schema.String),
  closes: Schema.Array(Schema.String),
});

const AppProps = Schema.Struct({
  /** Whether the menu is open from the start. */
  open: Schema.Boolean,
  /** The trigger's place: in the flow after "Before", or centered halfway down the page. */
  at: Schema.Literals(["flow", "middle"]),
  /** The root menu's `sideOffset`, always passed, so a left-out value reaches the menu as `undefined`. */
  sideOffset: Schema.optional(Schema.Finite),
  /** The submenu's `alignOffset`, always passed as the root's `sideOffset` is. */
  subAlignOffset: Schema.optional(Schema.Finite),
  /** The submenu's `closeParentOnEsc`, always passed as the root's `sideOffset` is. */
  closeParentOnEsc: Schema.optional(Schema.Boolean),
  submenuSlot: Schema.optional(Schema.String),
  /**
   * How the root menu draws its popup and checkable items: through `content`, `checkboxItemRow` and
   * `radioItemRow`, or `composed` from the kit-named parts `positioner`, `popup`, `checkboxItem`,
   * `checkboxItemIndicator`, `radioItem` and `radioItemIndicator`, as a consumer may compose them.
   */
  draw: Schema.Literals(["content", "composed"]),
});

/**
 * A "Before" button and a Fuse dropdown menu whose open states, checkbox and radio values live in
 * the model, beside the picks and close reasons it prints so a test reads what each input sent.
 */
const App = Html.component({
  name: "App",
  props: AppProps,
  model: AppModel,
  message: AppMessage,
}).make({
  init: ({ props }) => ({
    open: props.open,
    more: false,
    toolbar: true,
    layout: "status",
    picks: [],
    closes: [],
  }),
  update: {
    Requested: ($, { open, reason }) =>
      $.evolve({ open: () => open, closes: (all) => (open ? all : [...all, reason]) }),
    RequestedMore: ($, { open }) => $.evolve({ more: () => open }),
    Picked: ($, { value, checked }) =>
      $.evolve({
        toolbar: (was) => (value === "toolbar" ? checked === true : was),
        layout: (was) => (value === "status" || value === "panel" ? value : was),
        picks: (all) => [...all, checked === undefined ? value : `${value}:${String(checked)}`],
      }),
  },
  view: (h, model) => {
    const events = {
      Picked: ({ value, checked }: { readonly value: string; readonly checked?: boolean | undefined }) =>
        AppMessage.Picked({ value, checked }),
      Highlighted: () => undefined,
      RequestedQuery: () => undefined,
      Settled: () => undefined,
    };
    const menu = DropdownMenu(h, {
      props: {
        open: model.open,
        sideOffset: h.props.sideOffset,
        items: [
          { value: "profile", label: "Profile" },
          { value: "settings", label: "Settings", disabled: true },
          { value: "logout", label: "Logout" },
          { value: "toolbar", label: "Show toolbar", checked: model.toolbar },
          { value: "status", label: "Status bar", checked: model.layout === "status" },
          { value: "panel", label: "Panel", checked: model.layout === "panel" },
          { value: "billing", label: "Billing" },
          { value: "more", label: "More" },
        ],
      },
      onEmit: {
        ...events,
        RequestedOpen: ({ reason }) => AppMessage.Requested({ open: true, reason }),
        RequestedClose: ({ reason }) => AppMessage.Requested({ open: false, reason }),
      },
      view: (parts) => {
        const body = [
          parts
            .group({ element: h.div, group: "account" })
            .children(
              parts.groupLabel({ element: h.div, group: "account" }).children("Account"),
              parts.item({ element: h.div, value: "profile" }).children("Profile"),
              parts.item({ element: h.div, value: "settings" }).children("Settings"),
              parts.item({ element: h.div, value: "logout", variant: "destructive" }).children("Logout")
            ),
          parts.separator(h.div),
          h.props.draw === "content"
            ? parts.checkboxItemRow({ element: h.div, value: "toolbar" }).children("Show toolbar")
            : parts
                .checkboxItem({ element: h.div, value: "toolbar" })
                .children(
                  parts.checkboxItemIndicator({ element: h.span, value: "toolbar" })?.children(Check(h)),
                  "Show toolbar"
                ),
          h.props.draw === "content"
            ? parts
                .radioGroup(h.div)
                .children(
                  parts.radioItemRow({ element: h.div, value: "status" }).children("Status bar"),
                  parts.radioItemRow({ element: h.div, value: "panel" }).children("Panel")
                )
            : parts
                .radioGroup(h.div)
                .children(
                  parts
                    .radioItem({ element: h.div, value: "status" })
                    .children(
                      parts.radioItemIndicator({ element: h.span, value: "status" })?.children(Check(h)),
                      "Status bar"
                    ),
                  parts
                    .radioItem({ element: h.div, value: "panel" })
                    .children(
                      parts.radioItemIndicator({ element: h.span, value: "panel" })?.children(Check(h)),
                      "Panel"
                    )
                ),
          parts.linkItem({ element: h.a.attr("href", "#billing"), value: "billing" }).children("Billing"),
          DropdownMenu(h, {
            props: {
              open: model.more,
              items: [
                { value: "team", label: "Team" },
                { value: "invite", label: "Invite" },
              ],
              parentItem: "more",
              alignOffset: h.props.subAlignOffset,
              closeParentOnEsc: h.props.closeParentOnEsc,
            },
            onEmit: {
              ...events,
              RequestedOpen: () => AppMessage.RequestedMore({ open: true }),
              RequestedClose: () => AppMessage.RequestedMore({ open: false }),
            },
            view: (sub) => {
              const trigger = sub.submenuTrigger(h.div);
              const slot = h.props.submenuSlot;
              return h.div.children(
                parts
                  .submenuItem({
                    element: slot === undefined ? trigger : trigger.attr("data-slot", slot),
                    value: "more",
                  })
                  .children("More"),
                sub.content(
                  {},
                  sub.item({ element: h.div, value: "team" }).children("Team"),
                  sub.item({ element: h.div, value: "invite" }).children("Invite")
                )
              );
            },
          }),
        ];
        return h.div.children(
          parts.trigger({ element: h.button }).children("Open"),
          h.props.draw === "content"
            ? parts.content({}, ...body)
            : parts.positioner(h.div).children(parts.popup(h.div).children(...body))
        );
      },
    });
    return h.div.children(
      h.button.attr("type", "button").children("Before"),
      h.props.at === "flow"
        ? menu
        : h.div
            .attr(
              "style",
              "position: fixed; top: 400px; left: 0; right: 0; display: flex; justify-content: center"
            )
            .children(menu),
      h.output.attr("aria-label", "Picks").children(model.picks.join(",")),
      h.output.attr("aria-label", "Closes").children(model.closes.join(","))
    );
  },
});

const mount = (props: Partial<typeof AppProps.Type> = {}) =>
  mountEffect((container, key) =>
    BrowserHost.mount(App, { open: false, at: "flow", draw: "content", ...props }, container, { key })
  );

afterEach(async ({ task }) => {
  await saveFailure(task);
  document.documentElement.removeAttribute("data-density");
});

function elementOf(locator: ReturnType<typeof page.getByRole>): HTMLElement {
  const element = locator.element();
  if (!(element instanceof HTMLElement)) throw new Error("Expected an HTML element");
  return element;
}

const trigger = () => page.getByRole("button", { name: "Open", exact: true });
const picks = () => page.getByRole("status", { name: "Picks" });
const closes = () => page.getByRole("status", { name: "Closes" });

type ItemRole = "menuitem" | "menuitemcheckbox" | "menuitemradio";

const itemNamed = (name: string, role: ItemRole = "menuitem") =>
  elementOf(page.getByRole(role, { name, exact: true }));

/** The first menu once it shows and its enter transition has finished, so its box is at rest. */
async function openedMenu(): Promise<HTMLElement> {
  await expect.element(page.getByRole("menu").first()).toBeInTheDocument();
  const element = elementOf(page.getByRole("menu").first());
  await vi.waitFor(() => {
    expect(element.hasAttribute("data-starting-style")).toBe(false);
  });
  await Promise.allSettled(element.getAnimations().map((animation) => animation.finished));
  return element;
}

async function closed(): Promise<void> {
  await vi.waitFor(() => {
    expect(page.getByRole("menu").query()).toBeNull();
  });
}

/** The center of `element`'s box, where a test rests the pointer. */
const centerOf = (element: Element) => {
  const box = element.getBoundingClientRect();
  return { x: box.x + box.width / 2, y: box.y + box.height / 2 };
};

/**
 * Waits until the browser has sent `item` its `pointerenter` from the pointer resting on it, and then
 * two more frames for the highlight it would take. Chromium sends it when it updates `:hover` at the
 * start of a frame, and a headless page draws a frame only when one is asked for, so each poll asks
 * for one.
 */
async function hoveredAtRest(item: HTMLElement): Promise<void> {
  await expect
    .poll(async () => {
      await nextFrames(1);
      return item.matches(":hover");
    })
    .toBe(true);
  await nextFrames(2);
}

/** The highlighted item's text in the innermost open menu, so a submenu's parent row does not count. */
const highlightedText = () =>
  elementOf(page.getByRole("menu").last()).querySelector('[role^="menuitem"][data-highlighted]')
    ?.textContent ?? null;

const centerY = (element: Element) => {
  const box = element.getBoundingClientRect();
  return box.top + box.height / 2;
};

describe("DropdownMenu", () => {
  it("opens a menu in the top layer from the trigger, and closes when an item is pressed", async () => {
    const { host } = mount();
    await expect.element(trigger()).toHaveAttribute("aria-haspopup", "menu");
    await expect.element(trigger()).toHaveAttribute("data-slot", "dropdown-menu-trigger");
    await expect.element(trigger()).toHaveAttribute("type", "button");
    await userEvent.click(trigger());
    const menu = await openedMenu();
    expect(menu.getAttribute("data-slot")).toBe("dropdown-menu-content");
    expect(menu.parentElement?.matches(":popover-open")).toBe(true);
    await expect.element(trigger()).toHaveAttribute("aria-expanded", "true");
    expect(itemNamed("Profile").getAttribute("data-slot")).toBe("dropdown-menu-item");
    await expect.element(page.getByRole("group", { name: "Account" })).toBeInTheDocument();
    await assertNoAxeViolations(host);

    await userEvent.click(itemNamed("Logout"));
    await closed();
    await expect.element(picks()).toHaveTextContent("logout");
    await expect.element(closes()).toHaveTextContent("item-press");
  });

  it("places the menu 4px below the trigger, lined up with its start", async () => {
    mount({ at: "middle" });
    await userEvent.click(trigger());
    const menu = await openedMenu();
    expect(menu.getAttribute("data-side")).toBe("bottom");
    expect(menu.getAttribute("data-align")).toBe("start");
    // Unit under test: the popup's placement. Oracle: the trigger's own box, read from the page,
    // with React Fuse's bottom side, 4px offset and start alignment applied by hand.
    await vi.waitFor(() => {
      const target = elementOf(trigger()).getBoundingClientRect();
      const box = menu.getBoundingClientRect();
      expect(box.top).toBeCloseTo(target.bottom + 4, 0);
      expect(box.left).toBeCloseTo(target.left, 0);
    });
  });

  it("opens on the first item from ArrowDown, moves focus with the keys, typeahead and the pointer", async () => {
    mount();
    // Start outside the menu so the move to Profile has a known origin even in a fresh frame.
    await userEvent.hover(trigger());
    elementOf(trigger()).focus();
    await userEvent.keyboard("{ArrowDown}");
    await openedMenu();
    await expect.element(page.getByRole("menuitem", { name: "Profile", exact: true })).toHaveFocus();
    // The kit, as Base UI, moves through a disabled item too.
    await userEvent.keyboard("{ArrowDown}");
    await expect.element(page.getByRole("menuitem", { name: "Settings", exact: true })).toHaveFocus();
    await userEvent.keyboard("l");
    await expect.element(page.getByRole("menuitem", { name: "Logout", exact: true })).toHaveFocus();
    // The recipe highlights the row on `:focus`, so the pointer must move focus too.
    await userEvent.hover(itemNamed("Profile"));
    await expect.element(page.getByRole("menuitem", { name: "Profile", exact: true })).toHaveFocus();
    expect(itemNamed("Profile").hasAttribute("data-highlighted")).toBe(true);
  });

  // Base UI highlights an item on `mousemove`, so a menu opened by keyboard under a resting pointer
  // keeps its first item, and the pointer takes the highlight once it moves.
  it("keeps the first item highlighted under a resting pointer, and a move highlights the item under it", async () => {
    mount();
    elementOf(trigger()).focus();
    await userEvent.keyboard("{ArrowDown}");
    await openedMenu();
    const { x, y } = centerOf(itemNamed("Logout"));
    await userEvent.keyboard("{Escape}");
    await closed();
    await commands.movePointerTo(x, y);
    await userEvent.keyboard("{ArrowDown}");
    await openedMenu();
    await hoveredAtRest(itemNamed("Logout"));
    expect(highlightedText()).toBe("Profile");
    await expect.element(page.getByRole("menuitem", { name: "Profile", exact: true })).toHaveFocus();
    await commands.movePointerTo(x + 3, y);
    await expect.poll(highlightedText).toBe("Logout");
  });

  // Base UI highlights an item on every `mousemove` over it, so after the keys move the highlight
  // away from the item the pointer rests on, a move inside that item takes it back.
  it("gives the highlight back to the item under the pointer when the pointer moves inside it after the keys", async () => {
    mount();
    elementOf(trigger()).focus();
    await userEvent.keyboard("{ArrowDown}");
    await openedMenu();
    const { x, y } = centerOf(itemNamed("Logout"));
    await commands.movePointerTo(x, y);
    await commands.movePointerTo(x + 3, y);
    await expect.poll(highlightedText).toBe("Logout");
    await userEvent.keyboard("{ArrowUp}");
    await expect.poll(highlightedText).not.toBe("Logout");
    await commands.movePointerTo(x + 6, y);
    await expect.poll(highlightedText).toBe("Logout");
    await expect.element(page.getByRole("menuitem", { name: "Logout", exact: true })).toHaveFocus();
  });

  it("keeps a submenu's first item highlighted under a resting pointer, and a move highlights the item under it", async () => {
    mount();
    elementOf(trigger()).focus();
    await userEvent.keyboard("{ArrowDown}");
    await openedMenu();
    await userEvent.keyboard("{End}{ArrowRight}");
    await expect.element(page.getByRole("menuitem", { name: "Team", exact: true })).toHaveFocus();
    const { x, y } = centerOf(itemNamed("Invite"));
    await userEvent.keyboard("{ArrowLeft}");
    await expect.element(page.getByRole("menuitem", { name: "More", exact: true })).toHaveFocus();
    await vi.waitFor(() => {
      expect(page.getByRole("menuitem", { name: "Invite", exact: true }).query()).toBeNull();
    });
    await commands.movePointerTo(x, y);
    await userEvent.keyboard("{ArrowRight}");
    await expect.element(page.getByRole("menuitem", { name: "Team", exact: true })).toHaveFocus();
    await hoveredAtRest(itemNamed("Invite"));
    expect(highlightedText()).toBe("Team");
    await commands.movePointerTo(x + 3, y);
    await expect.poll(highlightedText).toBe("Invite");
  });

  // Base UI's submenu row takes the highlight on `mouseenter` without opening its submenu. Fuse's
  // row cannot take the highlight without opening it, so it keeps the first item, a recorded difference.
  it("leaves a submenu row under a resting pointer closed, and a move highlights it and opens its submenu", async () => {
    mount();
    elementOf(trigger()).focus();
    await userEvent.keyboard("{ArrowDown}");
    await openedMenu();
    const { x, y } = centerOf(itemNamed("More"));
    await userEvent.keyboard("{Escape}");
    await closed();
    await commands.movePointerTo(x, y);
    await userEvent.keyboard("{ArrowDown}");
    await openedMenu();
    await hoveredAtRest(itemNamed("More"));
    expect(highlightedText()).toBe("Profile");
    expect(page.getByRole("menuitem", { name: "Team", exact: true }).query()).toBeNull();
    await commands.movePointerTo(x + 3, y);
    await expect.element(page.getByRole("menuitem", { name: "Team", exact: true })).toBeInTheDocument();
    expect(itemNamed("More").hasAttribute("data-highlighted")).toBe(true);
  });

  it("closes on Escape with focus back on the trigger, and on a press outside", async () => {
    mount();
    await userEvent.click(trigger());
    await openedMenu();
    await userEvent.keyboard("{Escape}");
    await closed();
    await expect.element(trigger()).toHaveFocus();

    await userEvent.click(trigger());
    await openedMenu();
    // A modal menu lays its blocker over the page, so a press outside lands on the blocker, away
    // from the trigger it leaves uncovered.
    const blocker = document.querySelector("[data-menu-blocker]");
    if (!(blocker instanceof HTMLElement)) throw new Error("Expected the modal menu's blocker");
    await userEvent.click(blocker, { position: { x: 8, y: window.innerHeight - 8 } });
    await closed();
    await expect.element(closes()).toHaveTextContent("escape-key,outside-press");
  });

  it("opens a submenu on the right of its trigger, and closes the whole menu on Escape from it", async () => {
    mount();
    elementOf(trigger()).focus();
    await userEvent.keyboard("{ArrowDown}");
    await openedMenu();
    await userEvent.keyboard("{End}");
    const more = itemNamed("More");
    await expect.element(page.getByRole("menuitem", { name: "More", exact: true })).toHaveFocus();
    expect(more.getAttribute("data-slot")).toBe("dropdown-menu-sub-trigger");
    expect(more.hasAttribute("data-variant")).toBe(false);
    expect(more.lastElementChild?.tagName.toLowerCase()).toBe("svg");
    await userEvent.keyboard("{ArrowRight}");
    await expect.element(page.getByRole("menuitem", { name: "Team", exact: true })).toHaveFocus();
    expect(more.hasAttribute("data-popup-open")).toBe(true);
    const submenu = elementOf(page.getByRole("menu").last());
    expect(submenu.getAttribute("data-slot")).toBe("dropdown-menu-sub-content");
    expect(submenu.getAttribute("data-side")).toBe("right");
    // Unit under test: the submenu's placement. Oracle: its trigger row's box, read from the page,
    // with React Fuse's SubContent offsets applied by hand: against the row's end, and 3px up so its
    // first item lines up with the row.
    await Promise.allSettled(submenu.getAnimations().map((animation) => animation.finished));
    await vi.waitFor(() => {
      const row = more.getBoundingClientRect();
      const box = submenu.getBoundingClientRect();
      expect(box.left).toBeCloseTo(row.right, 0);
      expect(box.top).toBeCloseTo(row.top - 3, 0);
    });

    await userEvent.keyboard("{Escape}");
    await closed();
    await expect.element(trigger()).toHaveFocus();
  });

  it("keeps a consumer's submenu trigger slot when composing the parent item", async () => {
    mount({ submenuSlot: "account-actions" });
    await userEvent.click(trigger());
    await openedMenu();
    const more = itemNamed("More");
    expect(more.getAttribute("data-slot")).toBe("account-actions");
    expect(more.hasAttribute("data-variant")).toBe(false);
  });

  // Unit under test: the popup's place in device pixels. Oracle: Floating UI's rule for Base UI's
  // positioners, written out by hand: the exact place against the trigger, its start and 4px below
  // its bottom, rounded to the device pixel.
  // The menu moves to a new fraction while open and is opened again, so a rounding that ran once
  // cannot pass. A popup composed from the kit-named parts is placed by the same positioner part,
  // which also resets the browser's popover box.
  it.each(["content", "composed"] as const)(
    "places the menu drawn by %s on the device pixel nearest its exact place, each time it is placed",
    async (draw) => {
      const { host } = mount({ draw });
      const ratio = window.devicePixelRatio || 1;
      const onDevicePixel = (menu: HTMLElement) => {
        const target = elementOf(trigger()).getBoundingClientRect();
        const box = menu.getBoundingClientRect();
        expect((target.left * ratio) % 1, "the trigger's start sits between device pixels").not.toBe(0);
        expect((target.bottom * ratio) % 1, "the trigger's bottom sits between device pixels").not.toBe(0);
        expect(box.left).toBe(Math.round(target.left * ratio) / ratio);
        expect(box.top).toBe(Math.round((target.bottom + 4) * ratio) / ratio);
      };
      host.style.marginLeft = "20.3px";
      host.style.marginTop = "10.3px";
      await userEvent.click(trigger());
      const menu = await openedMenu();
      const positioner = menu.parentElement;
      if (positioner === null) throw new Error("Expected the positioner");
      expectPopoverBoxReset(positioner);
      await vi.waitFor(() => onDevicePixel(menu));

      host.style.marginLeft = "20.7px";
      host.style.marginTop = "10.6px";
      await vi.waitFor(() => onDevicePixel(menu));

      await userEvent.keyboard("{Escape}");
      await closed();
      host.style.marginLeft = "20.4px";
      await userEvent.click(trigger());
      const reopened = await openedMenu();
      await vi.waitFor(() => onDevicePixel(reopened));
    }
  );

  // The fixture passes every default-bearing prop, so the tests above see each left-out one as
  // `undefined` and these an explicit `0` or `false`, which must win over React Fuse's default.
  it("takes an explicit 0 sideOffset against the trigger over the 4px default", async () => {
    mount({ at: "middle", sideOffset: 0 });
    await userEvent.click(trigger());
    const menu = await openedMenu();
    // Oracle: the trigger's own box, with the bottom side and no offset applied by hand.
    await vi.waitFor(() => {
      expect(menu.getBoundingClientRect().top).toBeCloseTo(
        elementOf(trigger()).getBoundingClientRect().bottom,
        0
      );
    });
  });

  it("takes a submenu's explicit 0 alignOffset and false closeParentOnEsc over React Fuse's defaults", async () => {
    mount({ subAlignOffset: 0, closeParentOnEsc: false });
    elementOf(trigger()).focus();
    await userEvent.keyboard("{ArrowDown}");
    await openedMenu();
    await userEvent.keyboard("{End}{ArrowRight}");
    await expect.element(page.getByRole("menuitem", { name: "Team", exact: true })).toHaveFocus();
    const submenu = elementOf(page.getByRole("menu").last());
    await Promise.allSettled(submenu.getAnimations().map((animation) => animation.finished));
    // Oracle: the trigger row's box, with no offset along it, so the submenu's top meets the row's.
    await vi.waitFor(() => {
      expect(submenu.getBoundingClientRect().top).toBeCloseTo(
        itemNamed("More").getBoundingClientRect().top,
        0
      );
    });

    // Escape closes the submenu alone and returns focus to its row in the open root menu.
    await userEvent.keyboard("{Escape}");
    await vi.waitFor(() => expect(page.getByRole("menu").elements()).toHaveLength(1));
    await expect.element(page.getByRole("menuitem", { name: "More", exact: true })).toHaveFocus();
  });

  it("toggles a checkbox item, reporting its new state once, with the check only while checked", async () => {
    mount({ open: true });
    await openedMenu();
    const checkbox = itemNamed("Show toolbar", "menuitemcheckbox");
    expect(checkbox.getAttribute("aria-checked")).toBe("true");
    expect(checkbox.querySelector("[data-slot=dropdown-menu-checkbox-item-indicator] svg")).not.toBeNull();

    await userEvent.click(checkbox);
    await expect.element(picks()).toHaveTextContent("toolbar:false");
    expect(elementOf(picks()).textContent).toBe("toolbar:false");
    expect(itemNamed("Show toolbar", "menuitemcheckbox").getAttribute("aria-checked")).toBe("false");
    expect(itemNamed("Show toolbar", "menuitemcheckbox").querySelector("svg")).toBeNull();
    // A checkbox item keeps the menu open.
    expect(page.getByRole("menu").first().query()).not.toBeNull();
  });

  it("selects a radio item, reporting it once, with the check on the selected item only", async () => {
    mount({ open: true });
    await openedMenu();
    expect(itemNamed("Status bar", "menuitemradio").getAttribute("aria-checked")).toBe("true");
    expect(itemNamed("Panel", "menuitemradio").getAttribute("aria-checked")).toBe("false");

    await userEvent.click(itemNamed("Panel", "menuitemradio"));
    await expect.element(picks()).toHaveTextContent("panel:true");
    expect(elementOf(picks()).textContent).toBe("panel:true");
    expect(itemNamed("Panel", "menuitemradio").getAttribute("aria-checked")).toBe("true");
    expect(itemNamed("Panel", "menuitemradio").querySelector("svg")).not.toBeNull();
    expect(itemNamed("Status bar", "menuitemradio").querySelector("svg")).toBeNull();
  });

  // Oracle: the row's own box and React Fuse's CheckboxItem and RadioItem slots. The check is
  // centered on the row, in the room the row keeps at its end, whether the row is drawn by
  // `checkboxItemRow` and `radioItemRow` or composed by hand from the kit-named parts.
  it.each(
    DENSITIES.flatMap((density) => (["content", "composed"] as const).map((draw) => [density, draw] as const))
  )("centers the check of a checked item on its row at %s density, drawn by %s", async (density, draw) => {
    document.documentElement.setAttribute("data-density", density);
    mount({ open: true, draw });
    await openedMenu();
    for (const [name, role, slot] of [
      ["Show toolbar", "menuitemcheckbox", "dropdown-menu-checkbox-item"],
      ["Status bar", "menuitemradio", "dropdown-menu-radio-item"],
    ] as const) {
      const row = itemNamed(name, role);
      expect(row.getAttribute("data-slot"), name).toBe(slot);
      const indicator = row.querySelector(`[data-slot="${slot}-indicator"]`);
      const icon = indicator?.querySelector("svg");
      if (indicator == null || icon == null) throw new Error(`Expected a check in ${name}`);
      expect(Math.abs(centerY(icon) - centerY(row)), name).toBeLessThanOrEqual(0.5);
      const box = indicator.getBoundingClientRect();
      const end = row.getBoundingClientRect().right;
      expect(box.left, name).toBeGreaterThanOrEqual(
        end - Number.parseFloat(getComputedStyle(row).paddingRight)
      );
      expect(box.right, name).toBeLessThanOrEqual(end);
    }
  });

  it("draws a link item as a menu item backed by an anchor", async () => {
    mount({ open: true });
    await openedMenu();
    const billing = itemNamed("Billing");
    expect(billing.tagName).toBe("A");
    expect(billing.getAttribute("href")).toBe("#billing");
    expect(billing.getAttribute("data-slot")).toBe("dropdown-menu-link-item");
  });

  it("gives the trigger the shared keyboard focus ring", async () => {
    mount();
    await assertFocusRingOnKeyboardAbsentOnMouse(
      elementOf(page.getByRole("button", { name: "Before", exact: true })),
      elementOf(trigger())
    );
  });
});

const LabelledMessage = UiSchema.TaggedEnum({
  Requested: { open: Schema.Boolean },
  Picked: { value: Schema.String },
});

/** A Fuse dropdown menu drawn inside a `<label>` for an input outside it. */
const Labelled = Html.component({
  name: "Labelled",
  model: Schema.Struct({ open: Schema.Boolean, picks: Schema.Array(Schema.String) }),
  message: LabelledMessage,
}).make({
  init: () => ({ open: false, picks: [] }),
  update: {
    Requested: ($, { open }) => $.evolve({ open: () => open }),
    Picked: ($, { value }) => $.evolve({ picks: (all) => [...all, value] }),
  },
  view: (h, model) =>
    h.div.children(
      h.label.attr("for", "labelled-unit").children(
        "Unit ",
        DropdownMenu(h, {
          props: { open: model.open, items: [{ value: "kwh", label: "kWh" }] },
          onEmit: {
            RequestedOpen: () => LabelledMessage.Requested({ open: true }),
            RequestedClose: () => LabelledMessage.Requested({ open: false }),
            Picked: ({ value }) => LabelledMessage.Picked({ value }),
            Highlighted: () => undefined,
            RequestedQuery: () => undefined,
            Settled: () => undefined,
          },
          view: (parts) =>
            h.span.children(
              parts.trigger({ element: h.button }).children("Open"),
              parts.content(
                {},
                parts
                  .group({ element: h.div, group: "units" })
                  .children(
                    parts.groupLabel({ element: h.div, group: "units" }).children("Energy units"),
                    parts.item({ element: h.div, value: "kwh" }).children("kWh")
                  )
              )
            ),
        })
      ),
      h.input.attr("id", "labelled-unit"),
      h.output.attr("aria-label", "Picks").children(model.picks.join(","))
    ),
});

describe("DropdownMenu in a label", () => {
  // A press on the popup's text inside a label would activate the label, which focuses its input
  // and so takes focus out of the menu, closing it.
  it("stays open with focus off the label's input after a press on a group label", async () => {
    mountEffect((container, key) => BrowserHost.mount(Labelled, {}, container, { key }));
    await userEvent.click(trigger());
    const menu = await openedMenu();
    await userEvent.click(page.getByText("Energy units", { exact: true }));
    // The modal menu hides the rest of the page from assistive technology, so the input is found by id.
    expect(document.activeElement?.id).not.toBe("labelled-unit");
    expect(page.getByRole("menu").query()).toBe(menu);
  });

  // The guard cancels the default of a click on an item too, which must still pick it.
  it("picks an item pressed in it once, closes, and returns focus to the trigger", async () => {
    mountEffect((container, key) => BrowserHost.mount(Labelled, {}, container, { key }));
    await userEvent.click(trigger());
    await openedMenu();
    await userEvent.click(page.getByRole("menuitem", { name: "kWh", exact: true }));
    await closed();
    await expect.element(picks()).toHaveTextContent("kwh");
    expect(elementOf(picks()).textContent).toBe("kwh");
    await expect.element(trigger()).toHaveFocus();
  });
});

const PopupItemMessage = UiSchema.TaggedEnum({ Requested: { open: Schema.Boolean } });

/** A Fuse dropdown menu whose one item names a popup of its own, as an app's item may. */
const PopupItem = Html.component({
  name: "PopupItem",
  model: Schema.Struct({ open: Schema.Boolean }),
  message: PopupItemMessage,
}).make({
  init: () => ({ open: false }),
  update: { Requested: ($, { open }) => $.evolve({ open: () => open }) },
  view: (h, model) =>
    DropdownMenu(h, {
      props: { open: model.open, items: [{ value: "share", label: "Share" }] },
      onEmit: {
        RequestedOpen: () => PopupItemMessage.Requested({ open: true }),
        RequestedClose: () => PopupItemMessage.Requested({ open: false }),
        Picked: () => undefined,
        Highlighted: () => undefined,
        RequestedQuery: () => undefined,
        Settled: () => undefined,
      },
      view: (parts) =>
        h.span.children(
          parts.trigger({ element: h.button }).children("Open"),
          parts.content(
            {},
            parts.item({ element: h.div.attr("aria-haspopup", "menu"), value: "share" }).children("Share")
          )
        ),
    }),
});

describe("DropdownMenu item", () => {
  // Only `submenuItem` leaves a row's face to the submenu's trigger; `item` reads no attribute.
  it("draws an item that names a popup of its own as an item", async () => {
    mountEffect((container, key) => BrowserHost.mount(PopupItem, {}, container, { key }));
    await userEvent.click(trigger());
    await openedMenu();
    const share = itemNamed("Share");
    expect([share.getAttribute("data-slot"), share.getAttribute("data-variant")]).toEqual([
      "dropdown-menu-item",
      "default",
    ]);
  });
});

const ADDRESS = "firstname.lastname.department@subsidiary.example";

const LongLabelMessage = UiSchema.TaggedEnum({ Requested: { open: Schema.Boolean } });

const LongLabelProps = Schema.Struct({
  /**
   * The row's label: a Span, a Text on `h.span`, or a Text on `h.span` or `h.strong` inside the
   * consumer's own `h.span`.
   */
  label: Schema.Literals(["span", "text", "wrapped", "strong"]),
});

/** A Fuse dropdown menu capped at 240px whose submenu row's label holds an unbreakable address. */
const LongLabel = Html.component({
  name: "LongLabel",
  props: LongLabelProps,
  model: Schema.Struct({ open: Schema.Boolean }),
  message: LongLabelMessage,
}).make({
  init: () => ({ open: false }),
  update: { Requested: ($, { open }) => $.evolve({ open: () => open }) },
  view: (h, model) => {
    const events = {
      Picked: () => undefined,
      Highlighted: () => undefined,
      RequestedQuery: () => undefined,
      Settled: () => undefined,
    };
    const label = {
      span: () => Span(h).children(ADDRESS),
      text: () => Text(h, { element: h.span }).children(ADDRESS),
      wrapped: () => h.span.children(Text(h, { element: h.span }).children(ADDRESS)),
      strong: () => h.span.children(Text(h, { element: h.strong }).children(ADDRESS)),
    }[h.props.label]();
    return DropdownMenu(h, {
      props: { open: model.open, items: [{ value: "address", label: ADDRESS }] },
      onEmit: {
        ...events,
        RequestedOpen: () => LongLabelMessage.Requested({ open: true }),
        RequestedClose: () => LongLabelMessage.Requested({ open: false }),
      },
      view: (parts) =>
        h.span.children(
          parts.trigger({ element: h.button }).children("Open"),
          parts.positioner(h.div).children(
            parts.popup(h.div.attr("style", "width: 240px")).children(
              DropdownMenu(h, {
                props: { open: false, items: [{ value: "copy", label: "Copy" }], parentItem: "address" },
                onEmit: { ...events, RequestedOpen: () => undefined, RequestedClose: () => undefined },
                view: (sub) =>
                  h.div.children(
                    parts
                      .submenuItem({ element: sub.submenuTrigger(h.div), value: "address" })
                      .children(label),
                    sub.content({}, sub.item({ element: h.div, value: "copy" }).children("Copy"))
                  ),
              })
            )
          )
        ),
    });
  },
});

describe("DropdownMenu long labels", () => {
  it.each([
    { kind: "a Span", label: "span", slot: "span" },
    { kind: "a Text on h.span", label: "text", slot: "text" },
    { kind: "a Text on h.span inside a plain span", label: "wrapped", slot: "text" },
    { kind: "a Text on h.strong inside a plain span", label: "strong", slot: "text" },
  ] as const)(
    "breaks an unbreakable address in $kind inside a width-capped popup, with the caret in view",
    async ({ label, slot }) => {
      mountEffect((container, key) => BrowserHost.mount(LongLabel, { label }, container, { key }));
      await userEvent.click(trigger());
      const menu = await openedMenu();
      const row = itemNamed(ADDRESS);
      const text = row.querySelector(`[data-slot=${slot}]`);
      const caret = row.querySelector("svg");
      if (text === null || caret === null) throw new Error("expected the label and the caret");
      // Oracle: the popup's own box, which the consumer capped narrower than the address. The label
      // takes more than one line, and each line and the caret end inside the popup.
      const popup = menu.getBoundingClientRect();
      const lines = document.createRange();
      lines.selectNodeContents(text);
      const lineBoxes = [...lines.getClientRects()];
      expect(new Set(lineBoxes.map((line) => line.top)).size).toBeGreaterThan(1);
      for (const box of [...lineBoxes, caret.getBoundingClientRect()]) {
        expect(box.left).toBeGreaterThanOrEqual(popup.left);
        expect(box.right).toBeLessThanOrEqual(popup.right);
      }
    }
  );
});
