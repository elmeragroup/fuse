import * as Schema from "effect/Schema";
import * as BrowserHost from "effect/ui/html/BrowserHost";
import * as Html from "effect/ui/html/Html";
import * as UiSchema from "effect/ui/UiSchema";
import { describe, expect, it, onTestFinished, vi } from "vitest";
import { page, userEvent } from "vitest/browser";

import { assertFocusRingOnKeyboardAbsentOnMouse } from "../../fuse/test/assert-focus-ring.ts";
import { assertNoAxeViolations } from "../../fuse/test/axe.ts";
import { expectTargetBoxes } from "../../fuse/test/target-size.ts";
import "../dist/styles.css";
import "../dist/themes.css";
import { Form } from "../src/form";
import { LocaleProvider } from "../src/locale-provider";
import { Sheet, SheetProvider } from "../src/sheet";
import { mountEffect } from "./mount";

// Expectations come from React Fuse's sheet.browser.test.tsx and sheet.test.ts: the panel is a
// dialog named by its title and described by its description, `side` lands on `data-side` and on
// Base UI's swipe direction (top up, right right, bottom down, left left), Escape and the corner
// close button close it and return focus to the trigger, Tab stays inside, and the close button is
// named in each locale with `closeLabel` winning.

const SIDES = ["top", "right", "bottom", "left"] as const;

/** React Fuse's `SIDE_TO_SWIPE_DIRECTION`, written out as its unit test states it. */
const SWIPE_DIRECTION = { top: "up", right: "right", bottom: "down", left: "left" } as const;

const CLOSE_COPY = { "nb-NO": "Lukk", "sv-SE": "Stäng", "en-US": "Close", "fi-FI": "Sulje" } as const;
const LOCALES = ["nb-NO", "sv-SE", "en-US", "fi-FI"] as const;

const DetailsMessage = UiSchema.TaggedEnum({
  RequestedOpen: {},
  RequestedClose: { reason: Schema.String },
  Submitted: {},
  Checked: {},
});

const DetailsProps = Schema.Struct({
  /** The sheet's `side`, or none for the default. */
  side: Schema.NullOr(Schema.Literals(SIDES)),
  showCloseButton: Schema.Boolean,
  closeLabel: Schema.NullOr(Schema.String),
  /** The sheet's `locale` option. */
  locale: Schema.NullOr(Schema.Literals(LOCALES)),
  /** The locale of a `LocaleProvider` around the sheet, or none. */
  provider: Schema.NullOr(Schema.Literals(LOCALES)),
  /** Whether the sheet sits inside a form, with a field in its body. */
  inForm: Schema.Boolean,
  /** Whether the sheet rests at the snap point `0.5` of `[0.5, 1]`, with a body taller than that. */
  snap: Schema.Boolean,
  /**
   * How the view draws the sheet: through `panel`, or `composed` from the kit-named parts
   * `portal`, `backdrop`, `viewport`, `popup` and `content`, as a consumer may compose them.
   */
  draw: Schema.Literals(["panel", "composed"]),
  /** The panel's `size`, or none for the default. */
  size: Schema.NullOr(Schema.Literals(["md", "lg"])),
  /** The panel's `backdropBlur`, or none for the default. */
  backdropBlur: Schema.NullOr(Schema.Boolean),
  /**
   * How many paragraphs the body holds before a Sign button, or neither at 0. `inForm` and `snap`
   * win over it.
   */
  clauses: Schema.Finite,
});

type DetailsOptions = typeof DetailsProps.Type;

const DEFAULTS: DetailsOptions = {
  side: null,
  showCloseButton: true,
  closeLabel: null,
  locale: null,
  provider: null,
  inForm: false,
  snap: false,
  draw: "panel",
  size: null,
  backdropBlur: null,
  clauses: 0,
};

/**
 * A Fuse sheet whose open state lives in the model. It prints the close reasons, the form's
 * submits and a checkpoint, so a test reads what each input sent.
 */
const Details = Html.component({
  name: "Details",
  props: DetailsProps,
  model: Schema.Struct({
    open: Schema.Boolean,
    closes: Schema.Array(Schema.String),
    submits: Schema.Finite,
    checked: Schema.Boolean,
  }),
  message: DetailsMessage,
}).make({
  init: () => ({ open: false, closes: [], submits: 0, checked: false }),
  update: {
    RequestedOpen: ($) => $.evolve({ open: () => true }),
    RequestedClose: ($, { reason }) => $.evolve({ open: () => false, closes: (all) => [...all, reason] }),
    Submitted: ($) => $.evolve({ submits: (count) => count + 1 }),
    Checked: ($) => $.evolve({ checked: () => true }),
  },
  view: (h, model) => {
    const props = h.props;
    const sheet = Sheet(h, {
      props: props.snap ? { open: model.open, snapPoints: [0.5, 1], snapPoint: 0.5 } : { open: model.open },
      side: props.side ?? undefined,
      locale: props.locale ?? undefined,
      onEmit: {
        RequestedOpen: () => DetailsMessage.RequestedOpen(),
        RequestedClose: ({ reason }) => DetailsMessage.RequestedClose({ reason }),
        Settled: () => undefined,
        Snapped: () => undefined,
      },
      view: (parts) => {
        const body = [
          parts
            .header(h.div)
            .children(
              parts.title(h.h2).children("Meter details"),
              parts.description(h.p).children("Readings for this address."),
              props.snap ? h.button.children("Edit") : null
            ),
          parts
            .body(h.div)
            .children(
              props.inForm
                ? h.input.attrs({ "aria-label": "Meter number", name: "meter" })
                : props.snap
                  ? [
                      h.div.attr("style", "height: 70vh").children("Usage history."),
                      h.button.children("History"),
                    ]
                  : props.clauses > 0
                    ? [
                        ...Array.from({ length: props.clauses }, (_, index) =>
                          h.p.children(
                            `Clause ${String(index + 1)} applies for the full term of the agreement.`
                          )
                        ),
                        h.button.attr("type", "button").children("Sign"),
                      ]
                    : "Usage history."
            ),
          parts.footer(h.div).children(parts.close(h.button).children("Done")),
        ];
        return h.div.children(
          parts.trigger(h.button).children("Open details"),
          props.draw === "panel"
            ? parts.panel(
                {
                  showCloseButton: props.showCloseButton,
                  closeLabel: props.closeLabel ?? undefined,
                  size: props.size ?? undefined,
                  backdropBlur: props.backdropBlur ?? undefined,
                },
                ...body
              )
            : parts
                .portal(h.div)
                ?.children(
                  parts.backdrop(h.div),
                  parts
                    .viewport(h.div)
                    .children(parts.popup(h.div).children(parts.content(h.div).children(...body)))
                )
        );
      },
    });
    const scene = props.inForm
      ? Form(h, {
          onEmit: { Submitted: () => DetailsMessage.Submitted() },
          view: (form) => form.root(h.form.attr("aria-label", "Meter")).children(sheet),
        })
      : h.div.children(h.button.attr("type", "button").children("Behind"), sheet);
    const body = h.div.children(
      scene,
      h.button
        .attr("type", "button")
        .on("click", () => DetailsMessage.Checked())
        .children("Checkpoint"),
      h.output
        .attr("aria-label", "Record")
        .children(
          `${model.checked ? "Checked" : "Pending"} closes=${model.closes.join(",")} submits=${String(model.submits)}`
        )
    );
    return props.provider === null
      ? body
      : LocaleProvider(h, { props: { locale: props.provider }, view: () => body });
  },
});

const mount = (options: Partial<DetailsOptions> = {}) =>
  mountEffect((container, key) =>
    BrowserHost.mount(Details, { ...DEFAULTS, ...options }, container, { key })
  );

const named = (name: string) => page.getByRole("button", { name, exact: true });

const PageMessage = UiSchema.TaggedEnum({ RequestedOpen: {}, RequestedClose: {} });

/** A page in a `SheetProvider`'s indent, beside a sheet drawn below the provider. */
const IndentedPage = Html.component({
  name: "IndentedPage",
  props: Schema.Struct({}),
  model: Schema.Struct({ open: Schema.Boolean }),
  message: PageMessage,
}).make({
  init: () => ({ open: false }),
  update: {
    RequestedOpen: ($) => $.evolve({ open: () => true }),
    RequestedClose: ($) => $.evolve({ open: () => false }),
  },
  view: (h, model) => {
    const sheet = Sheet(h, {
      props: { open: model.open },
      onEmit: {
        RequestedOpen: () => PageMessage.RequestedOpen(),
        RequestedClose: () => PageMessage.RequestedClose(),
        Settled: () => undefined,
        Snapped: () => undefined,
      },
      view: (parts) =>
        h.div.children(
          parts.trigger(h.button).children("Open details"),
          parts.panel({}, parts.header(h.div).children(parts.title(h.h2).children("Meter details")))
        ),
    });
    const provider = SheetProvider(h, {
      props: {},
      view: (drawers) =>
        h.div.children(drawers.indent(h.div.attr("aria-label", "Page")).children("Readings"), sheet),
    });
    return h.div.children(provider);
  },
});

/**
 * Opens the sheet from its trigger and finishes the panel's slide-in, as React Fuse's suite does:
 * a press on a panel still traveling from its starting translate aims at a box it has left.
 */
async function open(): Promise<HTMLElement> {
  await userEvent.click(named("Open details"));
  const dialog = page.getByRole("dialog", { name: "Meter details" });
  await expect.element(dialog).toBeInTheDocument();
  const element = dialog.element();
  if (!(element instanceof HTMLElement)) throw new Error("Expected the panel");
  await expect.poll(() => element.hasAttribute("data-starting-style")).toBe(false);
  for (const animation of element.getAnimations()) animation.finish();
  return element;
}

/**
 * Opens a bottom sheet from its trigger with Enter in a 375 by 640 viewport, and returns how far the
 * Sign button that takes the opening focus sits outside the part of the body on screen, 0 once it
 * is in view.
 */
async function openLongSheetByKeyboard(): Promise<() => number> {
  const { innerWidth, innerHeight } = window;
  onTestFinished(() => page.viewport(innerWidth, innerHeight));
  await page.viewport(375, 640);
  named("Open details").element().focus();
  await userEvent.keyboard("{Enter}");
  const sign = named("Sign");
  await expect.element(sign).toHaveFocus();
  const body = document.querySelector('[data-slot="sheet-body"]');
  if (body === null) throw new Error("Expected the body");
  return () => {
    const button = sign.element().getBoundingClientRect();
    const shown = body.getBoundingClientRect();
    return Math.max(
      0,
      Math.max(0, shown.top) - button.top,
      button.bottom - Math.min(window.innerHeight, shown.bottom)
    );
  };
}

/**
 * The record once every message sent so far has landed: the checkpoint's press, once the sheet is
 * closed and the page takes presses again.
 */
async function record(): Promise<string> {
  await vi.waitFor(() => {
    expect(page.getByRole("dialog").query()).toBeNull();
  });
  await userEvent.click(page.getByRole("button", { name: "Checkpoint" }));
  const output = page.getByRole("status", { name: "Record" }).element();
  await vi.waitFor(() => {
    expect(output.textContent).toMatch(/^Checked/);
  });
  return output.textContent;
}

/**
 * Drags a finger across the panel's header by `dx`, `dy` CSS pixels, in ten moves. The kit's drawer
 * reads a finger from touch events, which Playwright's mouse does not send, and a mouse does not
 * swipe from the kit's `content` part, which fills the panel.
 */
function swipe(panel: HTMLElement, dx: number, dy: number): void {
  const header = panel.querySelector('[data-slot="sheet-header"]');
  if (!(header instanceof HTMLElement)) throw new Error("Expected the header");
  const box = header.getBoundingClientRect();
  const start = { x: box.left + box.width / 2, y: box.top + box.height / 2 };
  const touch = (x: number, y: number) =>
    new Touch({ identifier: 1, target: header, clientX: x, clientY: y });
  const send = (type: string, touches: Touch[], at: Touch) =>
    header.dispatchEvent(
      new TouchEvent(type, {
        bubbles: true,
        cancelable: true,
        composed: true,
        touches,
        targetTouches: touches,
        changedTouches: [at],
      })
    );
  const first = touch(start.x, start.y);
  send("touchstart", [first], first);
  let last = first;
  for (let step = 1; step <= 10; step += 1) {
    last = touch(start.x + (dx * step) / 10, start.y + (dy * step) / 10);
    send("touchmove", [last], last);
  }
  send("touchend", [], last);
}

describe("Sheet", () => {
  it("opens in the top layer on the right, named by its title and described by its description, and passes axe", async () => {
    const { host } = mount();
    const dialog = await open();
    expect(dialog.getAttribute("data-slot")).toBe("sheet-content");
    expect(dialog.getAttribute("data-side")).toBe("right");
    expect(dialog.getAttribute("data-swipe-direction")).toBe("right");
    expect(dialog.closest('[data-slot="sheet-portal"]')?.matches(":popover-open")).toBe(true);
    await expect.element(page.getByRole("dialog")).toHaveAccessibleDescription("Readings for this address.");
    await assertNoAxeViolations(host);
    await assertNoAxeViolations(dialog);
  });

  // Unit under test: the kit-named parts a consumer composes, `portal`, `backdrop`, `viewport`,
  // `popup` and `content`. Oracle: React Fuse's Sheet.Content, written out by hand: its slots, a
  // fixed 10% black scrim that blurs, a fixed viewport that lets presses through, a fixed panel
  // against the right edge at the `md` width, and an inner flex column.
  it("draws the kit-named parts composed by hand with Fuse's sheet slots and styles", async () => {
    mount({ draw: "composed" });
    const dialog = await open();
    const slotted = (slot: string) => {
      const element = document.querySelector(`[data-slot="${slot}"]`);
      if (!(element instanceof HTMLElement)) throw new Error(`Expected the ${slot} part`);
      return { element, style: getComputedStyle(element) };
    };
    expect(slotted("sheet-portal").element.matches(":popover-open")).toBe(true);
    const scrim = slotted("sheet-overlay").style;
    expect([scrim.position, scrim.backgroundColor]).toEqual(["fixed", "oklab(0 0 0 / 0.1)"]);
    expect(scrim.backdropFilter).toContain("blur");
    const viewport = slotted("sheet-viewport").style;
    expect([viewport.position, viewport.pointerEvents]).toEqual(["fixed", "none"]);
    expect(dialog.getAttribute("data-slot")).toBe("sheet-content");
    expect(dialog.getAttribute("data-side")).toBe("right");
    const panel = getComputedStyle(dialog);
    expect(panel.position).toBe("fixed");
    expect(dialog.getBoundingClientRect().right).toBe(window.innerWidth);
    dialog.style.setProperty("--probe", "min(var(--container-md), 90%)");
    expect(panel.getPropertyValue("--overlay-width")).toBe(panel.getPropertyValue("--probe"));
    const inner = slotted("sheet-content-inner");
    expect(inner.element.parentElement).toBe(dialog);
    expect([inner.style.display, inner.style.flexDirection]).toEqual(["flex", "column"]);
  });

  // Unit under test: `panel`'s width and blur over the decorated parts' defaults. Oracle: the
  // overlay width each size names, `min(var(--container-<size>), 90%)`, resolved by the browser on a
  // probe, and the scrim's blur, present by default and gone with `backdropBlur: false`.
  it.each([
    [null, null, "md", true],
    ["lg", false, "lg", false],
  ] as const)(
    "draws the panel with size %s and backdropBlur %s",
    async (size, backdropBlur, width, blurred) => {
      mount({ size, backdropBlur });
      const dialog = await open();
      dialog.style.setProperty("--probe", `min(var(--container-${width}), 90%)`);
      const style = getComputedStyle(dialog);
      expect(style.getPropertyValue("--overlay-width")).toBe(style.getPropertyValue("--probe"));
      const scrim = document.querySelector('[data-slot="sheet-overlay"]');
      if (scrim === null) throw new Error("Expected the scrim");
      expect(getComputedStyle(scrim).backdropFilter.includes("blur"), "the scrim blurs").toBe(blurred);
    }
  );

  it.each(SIDES)("maps side %s onto the panel's data-side and React Fuse's swipe direction", async (side) => {
    mount({ side });
    const dialog = await open();
    expect(dialog.getAttribute("data-side")).toBe(side);
    expect(dialog.getAttribute("data-swipe-direction")).toBe(SWIPE_DIRECTION[side]);
  });

  it.each([
    ["right", 300, 0],
    ["bottom", 0, 400],
  ] as const)(
    "closes a %s sheet on a swipe toward its edge, and keeps it open on one away from it",
    async (side, dx, dy) => {
      mount({ side });
      const dialog = await open();
      swipe(dialog, -dx, -dy);
      // The kit settles the panel back once the release lands: the movement returns to 0 and its
      // inline `transition: none` goes. Until then it takes no new swipe.
      await expect
        .poll(() => dialog.style.getPropertyValue("--drawer-swipe-movement-x") + dialog.style.transition)
        .toBe("0px");
      expect(dialog.style.getPropertyValue("--drawer-swipe-movement-y")).toBe("0px");
      expect(dialog.hasAttribute("data-open")).toBe(true);
      swipe(dialog, dx, dy);
      expect(await record()).toBe("Checked closes=swipe submits=0");
    }
  );

  it.each(["bottom", "top"] as const)(
    "rests a %s sheet at its snap point, with the share of the viewport it names showing",
    async (side) => {
      // React Fuse's case: Base UI's Drawer docs make a snap point between 0 and 1 that fraction of
      // the viewport's height. The panel is taller than half the viewport, so at `0.5` exactly half
      // the viewport's height of it shows, at its own edge.
      const half = window.innerHeight / 2;
      mount({ side, snap: true });
      const dialog = await open();
      expect(dialog.getBoundingClientRect().height).toBeGreaterThan(half + 50);
      await expect
        .poll(() => {
          for (const animation of dialog.getAnimations()) animation.finish();
          const box = dialog.getBoundingClientRect();
          return Math.round(side === "bottom" ? window.innerHeight - box.top : box.bottom);
        })
        .toBe(Math.round(half));
    }
  );

  it.each(["top", "bottom"] as const)(
    "keeps a %s sheet's focused actions in view through Tab at a partial snap point",
    async (side) => {
      // React Fuse's case: at a partial snap point part of the panel sits past the viewport's edge.
      // The built-in close button must stay inside the viewport, be the top hit at its own center,
      // and be reached by Tab from the panel.
      mount({ side, snap: true });
      const dialog = await open();
      const close = named("Close").element();
      if (!(close instanceof HTMLElement)) throw new Error("Expected the corner close button");
      await expect
        .poll(() => {
          for (const animation of dialog.getAnimations()) animation.finish();
          const box = dialog.getBoundingClientRect();
          return side === "top" ? box.top < 0 : box.bottom > window.innerHeight;
        })
        .toBe(true);
      const box = close.getBoundingClientRect();
      expect(box.top).toBeGreaterThanOrEqual(0);
      expect(box.bottom).toBeLessThanOrEqual(window.innerHeight);
      expect(box.left).toBeGreaterThanOrEqual(0);
      expect(box.right).toBeLessThanOrEqual(window.innerWidth);
      const hit = document.elementFromPoint(box.left + box.width / 2, box.top + box.height / 2);
      expect(hit?.closest("button")).toBe(close);
      dialog.focus();
      // The body overflows its share of the panel, so it is a stop of its own after the header (#1567).
      for (const name of ["Edit", "body", "History", "Done", "Close"]) {
        await userEvent.keyboard("{Tab}");
        if (name === "body") {
          expect(document.activeElement).toBe(dialog.querySelector('[data-slot="sheet-body"]'));
          continue;
        }
        const action = page.getByRole("button", { name, exact: true }).element();
        expect(document.activeElement).toBe(action);
        const bounds = action.getBoundingClientRect();
        expect(bounds.top, name).toBeGreaterThanOrEqual(0);
        expect(bounds.bottom, name).toBeLessThanOrEqual(window.innerHeight);
      }
    }
  );

  // Unit under test: the opening focus of a bottom sheet whose body is taller than the space the
  // capped panel leaves it. Oracle: the geometry Fuse's Dialog for Effect UI holds its opening
  // focus to, a focused control inside its scroller's box and the viewport, here the Sign button
  // inside the body.
  it.each(["panel", "composed"] as const)(
    "scrolls the first focused control into view when the keyboard opens a long sheet drawn through %s",
    async (draw) => {
      mount({ side: "bottom", clauses: 22, draw });
      const outOfView = await openLongSheetByKeyboard();
      await expect.poll(outOfView).toBe(0);
    }
  );

  it("reports an open sheet to the SheetProvider above it", async () => {
    // The kit's DrawerProvider docs: its indent gets `data-active` while a drawer below the provider
    // is open and `data-inactive` otherwise.
    mountEffect((container, key) => BrowserHost.mount(IndentedPage, {}, container, { key }));
    const indent = page.getByLabelText("Page").element();
    expect(indent.hasAttribute("data-inactive")).toBe(true);
    await open();
    await vi.waitFor(() => {
      expect(indent.hasAttribute("data-active")).toBe(true);
    });
    await userEvent.keyboard("{Escape}");
    await vi.waitFor(() => {
      expect(indent.hasAttribute("data-inactive")).toBe(true);
    });
  });

  it("closes on Escape and returns focus to the trigger", async () => {
    mount();
    await open();
    await userEvent.keyboard("{Escape}");
    await vi.waitFor(() => {
      expect(page.getByRole("dialog").query()).toBeNull();
    });
    await expect.element(named("Open details")).toHaveFocus();
    expect(await record()).toBe("Checked closes=escape-key submits=0");
  });

  it("keeps Tab inside the panel and wraps in both directions", async () => {
    mount();
    const dialog = await open();
    await vi.waitFor(() => {
      expect(dialog.contains(document.activeElement)).toBe(true);
    });
    const buttons = [...dialog.querySelectorAll<HTMLElement>("button")];
    const first = buttons[0];
    const last = buttons.at(-1);
    if (first === undefined || last === undefined || first === last) throw new Error("Expected two buttons");
    last.focus();
    await userEvent.keyboard("{Tab}");
    await vi.waitFor(() => {
      expect(document.activeElement).toBe(first);
    });
    await userEvent.keyboard("{Shift>}{Tab}{/Shift}");
    await vi.waitFor(() => {
      expect(document.activeElement).toBe(last);
    });
  });

  it("closes on a press on the scrim", async () => {
    // A right-hand panel fills the 414px test frame below `sm`, so a bottom one leaves the scrim
    // clear above it.
    mount({ side: "bottom" });
    await open();
    const scrim = document.querySelector('[data-slot="sheet-overlay"]');
    if (!(scrim instanceof HTMLElement)) throw new Error("Expected the scrim");
    await userEvent.click(scrim, { position: { x: 2, y: 2 } });
    expect(await record()).toBe("Checked closes=outside-press submits=0");
  });

  it("closes from the corner button, drops it with showCloseButton false, and closes from a close part", async () => {
    const first = mount();
    await open();
    const corner = named("Close").element();
    expect(corner.getAttribute("data-slot")).toBe("sheet-close");
    expect(corner.querySelector("svg")?.getAttribute("aria-hidden")).toBe("true");
    expectTargetBoxes([corner], "corner close");
    await userEvent.click(corner);
    expect(await record()).toBe("Checked closes=close-press submits=0");
    await first.stop();

    mount({ showCloseButton: false });
    await open();
    expect(named("Close").query()).toBeNull();
    await userEvent.click(named("Done"));
    expect(await record()).toBe("Checked closes=close-press submits=0");
  });

  it("names the corner close button from the nearest LocaleProvider in every locale, the locale option over it, and closeLabel over both", async () => {
    for (const provider of LOCALES) {
      const { stop } = mount({ provider });
      await open();
      await expect.element(named(CLOSE_COPY[provider])).toBeInTheDocument();
      await stop();
    }
    const option = mount({ provider: "nb-NO", locale: "fi-FI" });
    await open();
    await expect.element(named("Sulje")).toBeInTheDocument();
    await option.stop();
    mount({ provider: "nb-NO", locale: "fi-FI", closeLabel: "Avslutt" });
    await open();
    await expect.element(named("Avslutt")).toBeInTheDocument();
    expect(named("Lukk").query()).toBeNull();
  });

  it("submits the form it is drawn in on Enter in a panel field, and not from its close buttons", async () => {
    mount({ inForm: true });
    await open();
    const field = page.getByRole("textbox", { name: "Meter number" });
    await userEvent.click(field);
    await userEvent.keyboard("{Enter}");
    await userEvent.click(named("Close"));
    expect(await record()).toBe("Checked closes=close-press submits=1");
    await open();
    await userEvent.click(named("Done"));
    expect(await record()).toBe("Checked closes=close-press,close-press submits=1");
  });

  it("gives the trigger the shared keyboard focus ring", async () => {
    mount();
    const before = named("Behind").element();
    const trigger = named("Open details").element();
    if (!(before instanceof HTMLElement) || !(trigger instanceof HTMLElement))
      throw new Error("Expected buttons");
    await assertFocusRingOnKeyboardAbsentOnMouse(before, trigger);
  });
});
