import * as Schema from "effect/Schema";
import * as BrowserHost from "effect/ui/html/BrowserHost";
import * as Html from "effect/ui/html/Html";
import * as UiSchema from "effect/ui/UiSchema";
import { describe, expect, it, onTestFinished } from "vitest";
import { page } from "vitest/browser";

import { nextFrames } from "../../fuse/test/animation-frames.ts";
import "../dist/styles.css";
import "../dist/themes.css";
import { AlertDialog } from "../src/alert-dialog";
import { Dialog } from "../src/dialog";
import { DropdownMenu } from "../src/dropdown-menu";
import { NavigationMenu } from "../src/navigation-menu";
import { PhoneNumberField } from "../src/phone-number-field";
import { Popover } from "../src/popover";
import { Select } from "../src/select";
import { Sheet } from "../src/sheet";
import { SkeletonReveal } from "../src/skeleton";
import { Tooltip } from "../src/tooltip";
import { mountEffect } from "./mount";

// Expectations come from React Fuse's skeleton-reveal-exclusion.browser.test.tsx: content on its
// way out keeps the selection of its native radios while the ghost draws a copy of them, whatever
// form they belong to, and the ghost and the content on its way out open no overlay.

const slot = (name: string, within: ParentNode = document): HTMLElement => {
  const element = within.querySelector(`[data-slot="${name}"]`);
  if (!(element instanceof HTMLElement)) throw new Error(`expected [data-slot="${name}"]`);
  return element;
};

const LoadMessage = UiSchema.TaggedEnum({ Loaded: { loading: Schema.Boolean } });

const RadiosProps = Schema.Struct({
  /** `forms`: two forms, each with its own group; `group`: one group of the content's own. */
  layout: Schema.Literals(["forms", "group"]),
});

/** A reveal around native radios named `plan`, with buttons that load and reload it. */
const Plans = Html.component({
  name: "SkeletonRevealPlans",
  props: RadiosProps,
  model: Schema.Struct({ loading: Schema.Boolean }),
  message: LoadMessage,
}).make({
  init: () => ({ loading: false }),
  update: { Loaded: ($, { loading }) => $.evolve({ loading }) },
  view: (h, model) => {
    const radios = (checked: string) =>
      ["fixed", "spot"].map((value) =>
        h.label.key(value).children(
          h.input.attrs({
            type: "radio",
            name: "plan",
            value,
            checked: value === checked ? "" : undefined,
          }),
          value
        )
      );
    const content =
      h.props.layout === "forms"
        ? h.div.children(
            h.form.attr("aria-label", "Plan, fixed first").children(radios("fixed")),
            h.form.attr("aria-label", "Plan, spot first").children(radios("spot"))
          )
        : h.div.attr("role", "radiogroup").attr("aria-label", "Plan").children(radios("fixed"));
    return h.div.children(
      SkeletonReveal(h, { props: { loading: model.loading, reveal: "smart" }, label: "Henter", content }),
      h.button.attr("aria-label", "Reload").on("click", LoadMessage.Loaded({ loading: true })),
      h.button.attr("aria-label", "Load").on("click", LoadMessage.Loaded({ loading: false }))
    );
  },
});

const mountPlans = (layout: "forms" | "group", parent?: ParentNode) =>
  mountEffect((container, key) => BrowserHost.mount(Plans, { layout }, container, { key }), parent);

/** The content pane on its way out, after the skeleton that replaced it. */
const leavingPane = (within: ParentNode = document): HTMLElement => {
  const leaving = slot("skeleton-reveal-skeleton", within).nextElementSibling;
  if (!(leaving instanceof HTMLElement) || leaving.dataset.slot !== "skeleton-reveal-content") {
    throw new Error("expected the outgoing content pane");
  }
  if (!leaving.hasAttribute("data-exiting")) throw new Error("expected the pane to be leaving");
  return leaving;
};

describe("SkeletonReveal outgoing radios", () => {
  it("keeps each form's selection in its own native radios while it leaves", async () => {
    mountPlans("forms");
    await expect.element(page.getByRole("radio", { name: "spot" }).first()).toBeInTheDocument();
    await nextFrames(2);
    await page.getByRole("button", { name: "Reload" }).click();
    await expect.poll(() => document.querySelector('[data-slot="skeleton-reveal-skeleton"]')).not.toBeNull();
    const leaving = leavingPane();
    const checked = [...leaving.querySelectorAll("input")].filter((radio) => radio.checked);
    expect(
      checked.map((radio) => `${radio.closest("form")?.getAttribute("aria-label")}: ${radio.value}`)
    ).toEqual(["Plan, fixed first: fixed", "Plan, spot first: spot"]);
  });

  it("keeps the radio the user picked checked while the content leaves", async () => {
    mountPlans("group");
    await nextFrames(2);
    const spot = page.getByRole("radio", { name: "spot" }).element();
    if (!(spot instanceof HTMLInputElement)) throw new Error("expected the Spot radio");
    spot.click();
    expect(spot.checked).toBe(true);
    await page.getByRole("button", { name: "Reload" }).click();
    await expect.poll(() => document.querySelector('[data-slot="skeleton-reveal-skeleton"]')).not.toBeNull();
    const leaving = leavingPane();
    expect(leaving.contains(spot)).toBe(true);
    for (const animation of leaving.getAnimations()) animation.pause();
    const ghostFixed = slot("skeleton-reveal-ghost").querySelector<HTMLInputElement>('input[value="fixed"]');
    expect(ghostFixed?.checked, "the ghost's Fixed radio is checked").toBe(true);
    expect(spot.checked).toBe(true);
    // The outgoing radios keep their name, so author styles that select it still match.
    expect(spot.matches('[name="plan"]')).toBe(true);
  });

  // A form named `host` is a named property of its document, so `document.host` is that form.
  it("keeps the selection in its native radios while it leaves, in a document with a form named host", async () => {
    const frame = document.createElement("iframe");
    document.body.append(frame);
    onTestFinished(() => {
      frame.remove();
    });
    const frameDocument = frame.contentDocument;
    if (frameDocument === null) throw new Error("expected a same-origin frame");
    const host = frameDocument.createElement("form");
    host.name = "host";
    frameDocument.body.append(host);
    mountPlans("group", frameDocument.body);
    await expect.poll(() => frameDocument.querySelector('input[value="spot"]')).not.toBeNull();
    await nextFrames(2);
    // The frame's nodes come from its own realm, which `instanceof` checks against this one reject.
    const spot = frameDocument.querySelector<HTMLInputElement>('input[value="spot"]');
    if (spot === null) throw new Error("expected the Spot radio");
    spot.click();
    frameDocument.querySelector<HTMLButtonElement>('button[aria-label="Reload"]')?.click();
    await expect.poll(() => frameDocument.querySelector('[aria-busy="true"]')).not.toBeNull();
    // The reveal is loading, and the radio the user picked is still on the page, checked and
    // enabled. The ghost's copy sits in a disabled fieldset, so it cannot pass for it.
    expect(frameDocument.querySelector('[aria-busy="true"]')?.contains(spot)).toBe(true);
    expect(spot.isConnected).toBe(true);
    expect(spot.checked).toBe(true);
    expect(spot.matches(":enabled")).toBe(true);
  });

  it("puts the radios back in their own group when the content stays after all", async () => {
    mountPlans("group");
    await nextFrames(2);
    const spot = page.getByRole("radio", { name: "spot" }).element();
    if (!(spot instanceof HTMLInputElement)) throw new Error("expected the Spot radio");
    spot.click();
    const reload = page.getByRole("button", { name: "Reload" }).element();
    const load = page.getByRole("button", { name: "Load" }).element();
    if (!(reload instanceof HTMLElement) || !(load instanceof HTMLElement))
      throw new Error("expected the buttons");
    // The reload's render asks the content to ready its radios to leave, and the load comes before
    // the skeleton goes in, so the content stays.
    reload.click();
    await Promise.resolve();
    expect(spot.getAttribute("form")).toMatch(/^fuse-skeleton-reveal-radios-/u);
    expect(document.querySelector('[data-slot="skeleton-reveal-skeleton"]')).toBeNull();
    load.click();
    await nextFrames(3);
    for (const animation of document.getAnimations()) animation.finish();
    await expect
      .poll(() => document.querySelectorAll('[data-slot="skeleton-reveal-content"]').length)
      .toBe(1);
    const shown = slot("skeleton-reveal-content");
    const radios = [...shown.querySelectorAll("input")];
    expect(radios.map((radio) => [radio.value, radio.checked, radio.getAttribute("form")])).toEqual([
      ["fixed", false, null],
      ["spot", true, null],
    ]);
    expect(document.querySelector('form[id^="fuse-skeleton-reveal-radios-"]')).toBeNull();
  });
});

const OverlaysProps = Schema.Struct({
  /**
   * `dialog`: one open Dialog; `family`: an open AlertDialog, Sheet and Popover; `anchored`: an open
   * DropdownMenu, Select, Tooltip, PhoneNumberField country list and NavigationMenu panel.
   */
  overlays: Schema.Literals(["dialog", "family", "anchored"]),
  loading: Schema.Boolean,
});

const IGNORE = { RequestedOpen: () => undefined, RequestedClose: () => undefined, Settled: () => undefined };

/** A reveal around overlays the consumer's model holds open, with buttons that load and reload it. */
const Overlays = Html.component({
  name: "SkeletonRevealOverlays",
  props: OverlaysProps,
  model: Schema.Struct({ loading: Schema.Boolean }),
  message: LoadMessage,
}).make({
  init: ({ props }) => ({ loading: props.loading }),
  update: { Loaded: ($, { loading }) => $.evolve({ loading }) },
  view: (h, model) => {
    const anchored = () =>
      h.div.class("flex w-72 flex-col gap-2").children(
        DropdownMenu(h, {
          key: "menu",
          props: { open: true, items: [{ value: "profile", label: "Profile" }] },
          onEmit: {
            ...IGNORE,
            Picked: () => undefined,
            Highlighted: () => undefined,
            RequestedQuery: () => undefined,
          },
          view: (menu) =>
            h.div.children(
              menu.trigger({ element: h.button }).children("Account"),
              menu.content({}, menu.item({ element: h.div, value: "profile" }).children("Profile"))
            ),
        }),
        Select(h, {
          key: "select",
          props: {
            open: true,
            value: null,
            items: [{ value: "apple", label: "Apple" }],
            placeholder: "Pick a fruit",
          },
          onEmit: { ...IGNORE, Picked: () => undefined },
          view: (select) =>
            h.div.children(
              select
                .triggerWithCaret(h.button.attr("aria-label", "Fruit"), {})
                .children(select.value(h.span)),
              select.content({}, [select.itemRow({ element: h.div, value: "apple" })])
            ),
        }),
        Tooltip(h, {
          key: "tooltip",
          props: { open: true },
          onEmit: { RequestedOpen: () => undefined, RequestedClose: () => undefined },
          view: (tooltip) =>
            h.span.children(tooltip.trigger(h.button).children("Hint"), tooltip.content({}, "A hint")),
        }),
        PhoneNumberField(h, {
          key: "phone",
          props: { value: "", open: true },
          onEmit: {
            Updated: () => undefined,
            UpdatedCountry: () => undefined,
            RequestedOpen: () => undefined,
            RequestedClose: () => undefined,
          },
          input: h.input.attr("aria-label", "Phone"),
        }),
        NavigationMenu(h, {
          key: "navigation",
          props: { value: "products" },
          onEmit: IGNORE,
          view: (menu) =>
            menu
              .root(h.nav.attr("aria-label", "Site"))
              .children(
                menu
                  .list(h.ul)
                  .children(
                    menu
                      .item(h.li)
                      .children(menu.trigger({ element: h.button, value: "products" }).children("Products"))
                  ),
                menu.panelPopup(
                  {},
                  menu
                    .content(h.div)
                    .children(menu.link({ element: h.a.attr("href", "#power") }).children("Power"))
                )
              ),
        })
      );
    const content =
      h.props.overlays === "anchored"
        ? anchored()
        : h.props.overlays === "dialog"
          ? h.div.class("w-72").children(
              Dialog(h, {
                props: { open: true },
                onEmit: IGNORE,
                view: (dialog) =>
                  h.div.children(dialog.content({}, dialog.title(h.h2).children("Confirm plan"))),
              })
            )
          : h.div.class("flex w-72 flex-col gap-2").children(
              AlertDialog(h, {
                key: "alert",
                props: { open: true },
                onEmit: IGNORE,
                view: (alert) =>
                  h.div.children(
                    alert.content(
                      { title: "Cancel the contract?", actionLabel: "Cancel contract" },
                      "The contract ends on 1 June."
                    )
                  ),
              }),
              Sheet(h, {
                key: "sheet",
                props: { open: true },
                onEmit: { ...IGNORE, Snapped: () => undefined },
                view: (sheet) => h.div.children(sheet.panel({}, sheet.title(h.h2).children("Filters"))),
              }),
              Popover(h, {
                key: "popover",
                props: { open: true },
                onEmit: IGNORE,
                view: (popover) =>
                  h.div.children(
                    popover.trigger({ element: h.button }).children("Plan"),
                    popover.content({}, popover.title(h.h2).children("Fixed price"))
                  ),
              })
            );
    return h.div.children(
      SkeletonReveal(h, { props: { loading: model.loading, reveal: "together" }, label: "Henter", content }),
      h.button.attr("aria-label", "Load").on("click", LoadMessage.Loaded({ loading: false })),
      h.button.attr("aria-label", "Reload").on("click", LoadMessage.Loaded({ loading: true }))
    );
  },
});

/** The page's scroll lock: the inline styles and overflow of the root and the body. */
const pageScrollState = (): string => {
  const { documentElement: html, body } = document;
  return [
    html.getAttribute("style"),
    body.getAttribute("style"),
    getComputedStyle(html).overflowY,
    getComputedStyle(body).overflowY,
  ].join("|");
};

/** The elements a modal made inert outside itself. */
const inertOutside = (): number => document.querySelectorAll("body > [inert]").length;

/** A button outside the reveal, focused before it mounts. */
const focusOutside = (): HTMLButtonElement => {
  const outside = document.createElement("button");
  outside.type = "button";
  outside.textContent = "Outside";
  document.body.append(outside);
  onTestFinished(() => {
    outside.remove();
  });
  outside.focus();
  return outside;
};

/** The parts each wrapped overlay draws only while its popup shows. */
const POPUP_SLOTS = [
  "dialog-content",
  "sheet-content",
  "popover-content",
  "dropdown-menu-content",
  "select-content",
  "tooltip-content",
  "navigation-menu-popup",
  "combobox-content",
] as const;

/**
 * The popups on the page: each popup part that renders a box, open popover and open `<dialog>`. A
 * menu, select or tooltip in excluded content keeps its popup part inside a hidden positioner.
 */
const openPopups = (): ReadonlyArray<string> => [
  ...POPUP_SLOTS.filter((name) =>
    [...document.querySelectorAll(`[data-slot="${name}"]`)].some((element) => element.checkVisibility())
  ),
  ...[...document.querySelectorAll(":popover-open")].map((element) => `popover ${element.localName}`),
  ...[...document.querySelectorAll("dialog[open]")].map(() => "dialog"),
];

/** Sends a click to a button that a modal popup has hidden and made inert with the rest of the page. */
const pressThrough = (name: "Load" | "Reload"): void => {
  const button = document.querySelector(`button[aria-label="${name}"]`);
  if (!(button instanceof HTMLButtonElement)) throw new Error(`expected the ${name} button`);
  button.dispatchEvent(new MouseEvent("click", { bubbles: true }));
};

/**
 * Mounts a reveal around `overlays` held open, checks that the ghost opens none of them, then that
 * the content opens them for real and that a refetch's ghost and leaving content close them all.
 */
const expectOnlyContentOpens = async (overlays: "dialog" | "family" | "anchored"): Promise<void> => {
  const outside = focusOutside();
  const scroll = pageScrollState();
  mountEffect((container, key) =>
    BrowserHost.mount(Overlays, { overlays, loading: true }, container, { key })
  );
  await expect.poll(() => document.querySelector('[data-slot="skeleton-reveal-ghost"]')).not.toBeNull();
  await nextFrames(3);
  expect(openPopups(), "from the ghost").toEqual([]);
  for (const role of ["dialog", "alertdialog", "menu", "listbox", "tooltip"] as const) {
    expect(page.getByRole(role).query(), role).toBeNull();
  }
  expect(document.activeElement).toBe(outside);
  expect(inertOutside()).toBe(0);
  expect(pageScrollState()).toBe(scroll);

  // The content opens them for real.
  pressThrough("Load");
  await expect.poll(() => openPopups().length).toBeGreaterThan(0);
  // A refetch: the skeleton drawn from it, and the content on its way out, close every copy.
  pressThrough("Reload");
  await expect.poll(openPopups).toEqual([]);
  await expect.poll(inertOutside).toBe(0);
  await expect.poll(pageScrollState).toBe(scroll);
};

describe("SkeletonReveal overlays", () => {
  it("opens no Dialog from the ghost or from leaving content: no popup, focus move or inert page", async () => {
    await expectOnlyContentOpens("dialog");
  });

  it("keeps an AlertDialog, a Sheet and a Popover closed in the ghost and in leaving content", async () => {
    await expectOnlyContentOpens("family");
  });

  it("keeps a DropdownMenu, a Select, a Tooltip, a country list and a navigation panel closed in the ghost and in leaving content", async () => {
    await expectOnlyContentOpens("anchored");
  });
});
