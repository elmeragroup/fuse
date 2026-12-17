import * as Effect from "effect/Effect";
import * as Layer from "effect/Layer";
import * as Schema from "effect/Schema";
import * as Component from "effect/ui/Component";
import * as BrowserHost from "effect/ui/html/BrowserHost";
import * as Html from "effect/ui/html/Html";
import * as Mount from "effect/ui/Mount";
import * as UiSchema from "effect/ui/UiSchema";
import { describe, expect, it, onTestFinished, vi } from "vitest";
import { page, userEvent } from "vitest/browser";

import { assertNoAxeViolations } from "../../fuse/test/axe.ts";
import "../dist/styles.css";
import "../dist/themes.css";
import { Button } from "../src/button";
import { Dialog } from "../src/dialog";
import { mountEffect } from "./mount";

// Expectations come from React Fuse's dialog.browser.test.tsx: the popup named by its title and
// described by its description, focus inside while open, Escape closing it and returning focus to
// the trigger, and the corner close button named "Close" in en-US.

const DialogMessage = UiSchema.TaggedEnum({ Requested: { open: Schema.Boolean } });

const FocusAccept = Mount.make("Test.FocusAccept", {}, (button: HTMLButtonElement) =>
  Effect.sync(() => {
    queueMicrotask(() => button.focus({ preventScroll: true }));
    return Component.noop;
  })
);

const clauses = (count: number) =>
  Array.from(
    { length: count },
    (_, index) => `Clause ${String(index + 1)} applies for the full term of the agreement.`
  );

const TermsMessage = UiSchema.TaggedEnum({
  Requested: { open: Schema.Boolean },
  Settled: { open: Schema.Boolean },
});

const Terms = Html.component({
  name: "Terms",
  props: Schema.Struct({
    paragraphs: Schema.Finite,
    focusAccept: Schema.optional(Schema.Boolean),
    focusOnSettled: Schema.optional(Schema.Boolean),
  }),
  model: Schema.Struct({ open: Schema.Boolean, settledOpen: Schema.Boolean }),
  message: TermsMessage,
}).make({
  init: () => ({ open: false, settledOpen: false }),
  update: {
    Requested: ($, { open }) => $.evolve({ open }),
    Settled: ($, { open }) => $.evolve({ settledOpen: open }),
  },
  view: (h, model) =>
    h.div.children(
      h.button.attr("type", "button").children("Behind"),
      Dialog(h, {
        props: { open: model.open, initialFocus: h.props.focusOnSettled ? model.settledOpen : undefined },
        onEmit: {
          RequestedOpen: () => TermsMessage.Requested({ open: true }),
          RequestedClose: () => TermsMessage.Requested({ open: false }),
          Settled: ({ open }) => (h.props.focusOnSettled ? TermsMessage.Settled({ open }) : undefined),
        },
        view: (dialog) =>
          h.div.children(
            dialog.trigger(h.button).children("Open terms"),
            dialog.content(
              {},
              dialog
                .header(h.div)
                .children(
                  dialog.title(h.h2).children("Contract terms"),
                  dialog.description(h.p).children("Read before you sign.")
                ),
              ...clauses(h.props.paragraphs).map((text) => h.p.children(text)),
              dialog.close(h.button).children("Decline"),
              h.props.focusAccept ? h.button.onMount(FocusAccept()).children("Accept") : undefined
            )
          ),
      })
    ),
});

const mount = (paragraphs = 0) =>
  mountEffect((container, key) => BrowserHost.mount(Terms, { paragraphs }, container, { key }));

/**
 * The terms dialog drawn through `content` or composed from the parts `content` draws, with the
 * scrim's blur set by `blur`.
 */
const Drawn = Html.component({
  name: "DrawnTerms",
  props: Schema.Struct({
    via: Schema.Literals(["content", "parts"]),
    blur: Schema.Boolean,
    paragraphs: Schema.optional(Schema.Finite),
    holdExit: Schema.optional(Schema.Boolean),
  }),
  model: Schema.Struct({ open: Schema.Boolean }),
  message: DialogMessage,
}).make({
  init: () => ({ open: false }),
  update: { Requested: ($, { open }) => $.evolve({ open }) },
  view: (h, model) =>
    Dialog(h, {
      props: { open: model.open, holdExit: h.props.holdExit },
      onEmit: {
        RequestedOpen: () => DialogMessage.Requested({ open: true }),
        RequestedClose: () => DialogMessage.Requested({ open: false }),
        Settled: () => undefined,
      },
      view: (dialog) => {
        const body = [
          dialog.title(h.h2).children("Contract terms"),
          dialog.description(h.p).children("Read before you sign."),
          ...clauses(h.props.paragraphs ?? 0).map((text) => h.p.children(text)),
        ];
        return h.div.children(
          dialog.trigger(h.button).children("Open terms"),
          h.props.via === "content"
            ? dialog.content({ backdropBlur: h.props.blur, showCloseButton: false }, ...body)
            : dialog
                .portal(h.div)
                ?.children(
                  dialog.backdrop(h.div, { backdropBlur: h.props.blur }),
                  dialog.popup(h.div).children(...body, dialog.close(h.button).children("Decline"))
                )
        );
      },
    }),
});

const LockedMessage = UiSchema.TaggedEnum({ Requested: {}, Checked: {} });

/**
 * A Button disabled with `focusableWhenDisabled`, composed as the dialog's trigger with the native
 * `disabled` written before the trigger part, as Button documents. It counts the dialog's open
 * requests instead of opening, and a checkpoint button marks when the requests so far have landed.
 */
const Locked = Html.component({
  name: "Locked",
  model: Schema.Struct({ requests: Schema.Finite, checked: Schema.Boolean }),
  message: LockedMessage,
}).make({
  init: () => ({ requests: 0, checked: false }),
  update: {
    Requested: ($) => $.evolve({ requests: (count) => count + 1 }),
    Checked: ($) => $.evolve({ checked: () => true }),
  },
  view: (h, model) =>
    h.div.children(
      Dialog(h, {
        props: { open: false },
        onEmit: {
          RequestedOpen: () => LockedMessage.Requested(),
          RequestedClose: () => undefined,
          Settled: () => undefined,
        },
        view: (dialog) =>
          h.div.children(
            Button(h, {
              element: dialog.trigger(h.button.attr("disabled", "")),
              props: { disabled: true, focusableWhenDisabled: true },
            }).children("Open locked"),
            dialog.content({}, dialog.title(h.h2).children("Locked"))
          ),
      }),
      h.button
        .attr("type", "button")
        .on("click", () => LockedMessage.Checked())
        .children("Checkpoint"),
      h.output
        .attr("aria-label", "Requests")
        .children(`${model.checked ? "Checked" : "Pending"} ${String(model.requests)}`)
    ),
});

const BesideMessage = UiSchema.TaggedEnum({ Pressed: {} });

/** The dialog modes that leave the page clickable, as the kit's Dialog module lists them. */
const MODES = ["modal false", "modal trap-focus", "topLayer false"] as const;

const OPEN_PAGE_MODES = {
  "modal false": { modal: false },
  "modal trap-focus": { modal: "trap-focus" },
  "topLayer false": { topLayer: false },
} as const satisfies Record<
  (typeof MODES)[number],
  { readonly modal?: false | "trap-focus"; readonly topLayer?: false }
>;

/** An open dialog in one of `OPEN_PAGE_MODES`, and a button beside it that counts its presses. */
const Notice = Html.component({
  name: "Notice",
  props: Schema.Struct({ mode: Schema.Literals(MODES) }),
  model: Schema.Struct({ presses: Schema.Finite }),
  message: BesideMessage,
}).make({
  init: () => ({ presses: 0 }),
  update: { Pressed: ($) => $.evolve({ presses: (count) => count + 1 }) },
  view: (h, model) =>
    h.div.children(
      // In a corner, beside the centered popup.
      h.button
        .attrs({ type: "button", style: "position: fixed; right: 0; bottom: 0" })
        .on("click", () => BesideMessage.Pressed())
        .children(`Beside ${String(model.presses)}`),
      Dialog(h, {
        props: { open: true, disablePointerDismissal: true, ...OPEN_PAGE_MODES[h.props.mode] },
        onEmit: { RequestedOpen: () => undefined, RequestedClose: () => undefined, Settled: () => undefined },
        view: (dialog) => h.div.children(dialog.content({}, dialog.title(h.h2).children("Notice"))),
      })
    ),
});

async function open(): Promise<HTMLElement> {
  await userEvent.click(page.getByRole("button", { name: "Open terms" }));
  const dialog = page.getByRole("dialog", { name: "Contract terms" });
  await expect.element(dialog).toBeInTheDocument();
  const element = dialog.element();
  if (!(element instanceof HTMLElement)) throw new Error("Expected the popup");
  return element;
}

async function smallViewport() {
  const { innerWidth, innerHeight } = window;
  onTestFinished(() => page.viewport(innerWidth, innerHeight));
  await page.viewport(375, 640);
}

async function openWithKeyboard() {
  page.getByRole("button", { name: "Open terms" }).element().focus();
  await userEvent.keyboard("{Enter}");
}

async function expectDeclineInView() {
  const decline = page.getByRole("button", { name: "Decline" });
  await expect.element(decline).toHaveFocus();
  const popup = page.getByRole("dialog", { name: "Contract terms" }).element();
  await expect
    .poll(() => {
      const button = decline.element().getBoundingClientRect();
      const bounds = popup.getBoundingClientRect();
      return Math.max(
        Math.max(0, bounds.top) - button.top,
        button.bottom - Math.min(window.innerHeight, bounds.bottom)
      );
    })
    .toBeLessThanOrEqual(0);
  return popup;
}

describe("Dialog", () => {
  it.each([
    ["content", true, true],
    ["content", false, false],
    ["parts", true, true],
    ["parts", false, false],
  ] as const)(
    "blurs the scrim a dialog drawn through %s draws with backdropBlur %s: %s",
    async (via, blur, blurred) => {
      mountEffect((container, key) => BrowserHost.mount(Drawn, { via, blur }, container, { key }));
      await open();
      const overlay = document.querySelector('[data-slot="dialog-overlay"]');
      if (overlay === null) throw new Error("Expected the scrim");
      expect(getComputedStyle(overlay).backdropFilter.includes("blur")).toBe(blurred);
    }
  );

  // React Fuse's `Dialog.Portal`, `Dialog.Overlay`, `Dialog.Close` and the popup of `Dialog.Content`
  // write these slots, and its popup centers itself in the viewport.
  it("draws the markup of content from the parts a view composes itself, and closes from its close part", async () => {
    const { host } = mountEffect((container, key) =>
      BrowserHost.mount(Drawn, { via: "parts", blur: true }, container, { key })
    );
    const dialog = await open();
    expect(dialog.getAttribute("data-slot")).toBe("dialog-content");
    expect(getComputedStyle(dialog).position).toBe("fixed");
    expect(dialog.closest('[data-slot="dialog-portal"]')?.matches(":popover-open")).toBe(true);
    await expect
      .element(page.getByRole("dialog", { name: "Contract terms" }))
      .toHaveAccessibleDescription("Read before you sign.");
    const decline = page.getByRole("button", { name: "Decline" });
    expect(decline.element().getAttribute("data-slot")).toBe("dialog-close");
    await assertNoAxeViolations(host);
    await userEvent.click(decline);
    await expect.element(page.getByRole("dialog")).not.toBeInTheDocument();
    await expect.element(page.getByRole("button", { name: "Open terms" })).toHaveFocus();
  });

  it("opens from the trigger, named by its title and described by its description, and passes axe", async () => {
    const { host } = mount();
    const dialog = await open();
    expect(dialog.getAttribute("data-slot")).toBe("dialog-content");
    await expect.element(page.getByRole("dialog")).toHaveAccessibleDescription("Read before you sign.");
    await assertNoAxeViolations(host);
    await assertNoAxeViolations(dialog);
  });

  it("scrolls the first focused button into view when the keyboard opens a long dialog", async () => {
    await smallViewport();
    mount(18);
    await openWithKeyboard();
    await expectDeclineInView();
  });

  it("reveals the first button when initial focus moves from the popup as the dialog settles", async () => {
    await smallViewport();
    mountEffect((container, key) =>
      BrowserHost.mount(Terms, { paragraphs: 18, focusOnSettled: true }, container, { key })
    );
    await openWithKeyboard();
    await expectDeclineInView();
  });

  it("reveals opening focus while an ancestor layer is still loading", async () => {
    await smallViewport();
    const PendingTerms = Component.provide(Terms, Layer.effectDiscard(Effect.never));
    mountEffect((container, key) => BrowserHost.mount(PendingTerms, { paragraphs: 18 }, container, { key }));
    await openWithKeyboard();
    await expectDeclineInView();
  });

  it("reveals opening focus when the keyboard reopens a composed popup during exit", async () => {
    await smallViewport();
    mountEffect((container, key) =>
      BrowserHost.mount(Drawn, { via: "parts", blur: true, paragraphs: 18, holdExit: true }, container, {
        key,
      })
    );
    await openWithKeyboard();
    const popup = await expectDeclineInView();
    await expect.element(page.getByRole("dialog")).not.toHaveAttribute("data-starting-style");
    popup.scrollTop = 0;
    await userEvent.keyboard("{Escape}");
    await expect.element(page.getByRole("button", { name: "Open terms" })).toHaveFocus();
    await userEvent.keyboard("{Enter}");
    expect(await expectDeclineInView()).toBe(popup);
  });

  it("keeps the scroll position when a child takes focus on mount with preventScroll", async () => {
    await smallViewport();
    mountEffect((container, key) =>
      BrowserHost.mount(Terms, { paragraphs: 18, focusAccept: true }, container, { key })
    );
    await openWithKeyboard();
    const popup = page.getByRole("dialog");
    await expect.element(page.getByRole("button", { name: "Accept" })).toHaveFocus();
    await expect.element(popup).not.toHaveAttribute("data-starting-style");
    expect(popup.element().scrollTop).toBe(0);
  });

  it("keeps Tab inside while open, and returns focus to the trigger on Escape", async () => {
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
    await userEvent.keyboard("{Escape}");
    await vi.waitFor(() => {
      expect(page.getByRole("dialog").query()).toBeNull();
    });
    await expect.element(page.getByRole("button", { name: "Open terms" })).toHaveFocus();
  });

  it("names the corner close button in en-US without a provider, with a decorative cross, and closes with it", async () => {
    mount();
    await open();
    const close = page.getByRole("button", { name: "Close", exact: true });
    await expect.element(close).toHaveAttribute("data-slot", "dialog-close");
    expect(close.element().querySelector("svg")?.getAttribute("aria-hidden")).toBe("true");
    await userEvent.click(close);
    await vi.waitFor(() => {
      expect(page.getByRole("dialog").query()).toBeNull();
    });
  });

  it("draws a scrim over the page while modal", async () => {
    mount();
    await open();
    expect(document.querySelector('[data-slot="dialog-overlay"]')).not.toBeNull();
  });

  it.each(MODES)("draws no scrim with %s, so the page beside the dialog takes presses", async (mode) => {
    mountEffect((container, key) => BrowserHost.mount(Notice, { mode }, container, { key }));
    await expect.element(page.getByRole("dialog", { name: "Notice" })).toBeInTheDocument();
    expect(document.querySelector('[data-slot="dialog-overlay"]')).toBeNull();
    // `trap-focus` hides the page from screen readers, so the button is found by its text.
    await userEvent.click(page.getByText("Beside 0"));
    await expect.element(page.getByText("Beside 1")).toBeInTheDocument();
    await expect.element(page.getByRole("dialog", { name: "Notice" })).toBeInTheDocument();
  });

  it.each(["{Enter}", " ", "click"])(
    "sends no open request from a focusable disabled trigger on %j when the native disabled comes before the part",
    async (input) => {
      mountEffect((container, key) => BrowserHost.mount(Locked, {}, container, { key }));
      const trigger = page.getByRole("button", { name: "Open locked" });
      await expect.element(trigger).toHaveAttribute("aria-disabled", "true");
      await expect.element(trigger).not.toHaveAttribute("disabled");
      trigger.element().focus();
      await expect.element(trigger).toHaveFocus();
      if (input === "click") await userEvent.click(trigger, { force: true });
      else await userEvent.keyboard(input);
      // The checkpoint's message follows the activation's, so its render shows every request the
      // activation sent.
      await userEvent.click(page.getByRole("button", { name: "Checkpoint" }));
      await expect.element(page.getByRole("status", { name: "Requests" })).toHaveTextContent("Checked 0");
    }
  );
});
