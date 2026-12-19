import * as Cause from "effect/Cause";
import * as Deferred from "effect/Deferred";
import * as Effect from "effect/Effect";
import * as Exit from "effect/Exit";
import * as Fiber from "effect/Fiber";
import * as Layer from "effect/Layer";
import * as Schema from "effect/Schema";
import * as Component from "effect/ui/Component";
import * as BrowserHost from "effect/ui/html/BrowserHost";
import * as Html from "effect/ui/html/Html";
import * as UiSchema from "effect/ui/UiSchema";
import { describe, expect, it, onTestFinished, vi } from "vitest";
import { commands, page, userEvent } from "vitest/browser";

import { assertNoAxeViolations } from "../../fuse/test/axe.ts";
import { cssVarColor } from "../../fuse/test/css-var-color.ts";
import "../../fuse/test/pointer-press.ts";
import { fkasPrivate, stampTheme } from "../../fuse/test/theme-fixtures.ts";
import { restingMouseChecks } from "../../fuse/test/toast-hover-rest.ts";
import { part, settle, tallToastChecks } from "../../fuse/test/toast-overflow.ts";
import type { ToastScene } from "../../fuse/test/toast-overflow.ts";
import "../dist/styles.css";
import "../dist/themes.css";
import { Dialog } from "../src/dialog";
import { LocaleProvider } from "../src/locale-provider";
import {
  addToast,
  Toast,
  ToastData,
  Toaster,
  ToasterRelay,
  ToastProvider,
  updateToast,
  withToast,
} from "../src/toast";
import { mountEffect } from "./mount";
import { mountRelayed } from "./toast-relayed-fixture";

// Expectations come from React Fuse's toast.browser.test.tsx and toast.tsx: the viewport is a region
// named "Notifications" in each locale unless an aria-label wins; a toast's type picks its
// `data-status` (error, info, success, warning, loading, else neutral) and its icon (none when
// neutral); the title names the toast; the action is the consumer's button; the corner close button
// is named by the shared `close` row in each locale, with its own label winning; a toast paints above
// an open modal; and a swipe toward the placement's edge or side dismisses it. The stack's scale,
// 1 - 0.1 per toast in front, is the recipe's `--scale`.

const LOCALES = ["nb-NO", "sv-SE", "en-US", "fi-FI"] as const;
const PLACEMENTS = [
  "top-left",
  "top-center",
  "top-right",
  "bottom-left",
  "bottom-center",
  "bottom-right",
] as const;

const CLOSE_COPY = { "nb-NO": "Lukk", "sv-SE": "Stäng", "en-US": "Close", "fi-FI": "Sulje" } as const;
const NOTIFICATIONS_COPY = {
  "nb-NO": "Varsler",
  "sv-SE": "Aviseringar",
  "en-US": "Notifications",
  "fi-FI": "Ilmoitukset",
} as const;

const PosterMessage = UiSchema.TaggedEnum({ PressedPost: {} });

/** A component inside the provider's view that posts the scene's toasts, oldest first, on a press. */
const Poster = Html.component({
  name: "Poster",
  props: Schema.Struct({ toasts: Schema.Array(ToastData) }),
  model: Schema.Struct({}),
  message: PosterMessage,
}).make({
  init: () => ({}),
  update: {
    PressedPost: ($) => {
      const [first, ...rest] = $.props.toasts;
      return first === undefined
        ? $.model
        : rest.reduce(
            (step, toast) => step.send(ToastProvider, { _tag: "RequestedAdd", toast }),
            $.send(ToastProvider, { _tag: "RequestedAdd", toast: first })
          );
    },
  },
  view: (h) => h.button.attr("type", "button").on("click", PosterMessage.PressedPost()).children("Post"),
});

const NoticesMessage = UiSchema.TaggedEnum({
  PressedUndo: { id: Schema.String },
  Dismissed: { id: Schema.String },
  RequestedOpen: {},
  RequestedClose: {},
});

const NoticesProps = Schema.Struct({
  toasts: Schema.Array(ToastData),
  /** The provider's `locale` option, or none. */
  locale: Schema.NullOr(Schema.Literals(LOCALES)),
  /** The locale of a `LocaleProvider` around the scene, or none. */
  provider: Schema.NullOr(Schema.Literals(LOCALES)),
  placement: Schema.NullOr(Schema.Literals(PLACEMENTS)),
  viewportLabel: Schema.NullOr(Schema.String),
  closeLabel: Schema.NullOr(Schema.String),
  /** Whether the built-in toasts draw an Undo action. */
  undo: Schema.Boolean,
  /** Whether that Undo action is disabled, with the native attribute the action builder writes. */
  undoDisabled: Schema.Boolean,
  /** Whether the scene has a modal Dialog to open. */
  dialog: Schema.Boolean,
});

type NoticesOptions = typeof NoticesProps.Type;

const DEFAULTS: NoticesOptions = {
  toasts: [],
  locale: null,
  provider: null,
  placement: null,
  viewportLabel: null,
  closeLabel: null,
  undo: false,
  undoDisabled: false,
  dialog: false,
};

/**
 * Fuse's toasts with the built-in toast, toasts that never time out, a poster inside the view and a
 * record of the action presses and dismissals.
 */
const Notices = Html.component({
  name: "Notices",
  props: NoticesProps,
  model: Schema.Struct({ log: Schema.Array(Schema.String), open: Schema.Boolean }),
  message: NoticesMessage,
}).make({
  init: () => ({ log: [], open: false }),
  update: {
    PressedUndo: ($, { id }) => $.evolve({ log: (all) => [...all, `undo:${id}`] }),
    Dismissed: ($, { id }) => $.evolve({ log: (all) => [...all, `dismissed:${id}`] }),
    RequestedOpen: ($) => $.evolve({ open: () => true }),
    RequestedClose: ($) => $.evolve({ open: () => false }),
  },
  view: (h, model) => {
    const props = h.props;
    const scene = Toast(h, {
      props: { timeout: 0, limit: 10 },
      placement: props.placement ?? undefined,
      locale: props.locale ?? undefined,
      onEmit: { Dismissed: ({ id }) => NoticesMessage.Dismissed({ id }) },
      view: (toasts) =>
        h.div.children(
          Poster(h, { props: { toasts: props.toasts } }),
          props.dialog
            ? Dialog(h, {
                props: { open: model.open },
                onEmit: {
                  RequestedOpen: () => NoticesMessage.RequestedOpen(),
                  RequestedClose: () => NoticesMessage.RequestedClose(),
                  Settled: () => undefined,
                },
                view: (dialog) =>
                  h.div.children(
                    dialog.trigger(h.button).children("Open modal"),
                    dialog.content({}, dialog.title(h.h2).children("Order details"))
                  ),
              })
            : undefined,
          toasts
            .viewport(props.viewportLabel === null ? h.div : h.div.attr("aria-label", props.viewportLabel))
            .children(
              ...toasts.toasts.map((toast) =>
                toasts.toast(toast, {
                  closeLabel: props.closeLabel ?? undefined,
                  action: props.undo
                    ? (button) =>
                        (props.undoDisabled ? button.attr("disabled", "") : button)
                          .on("click", () => NoticesMessage.PressedUndo({ id: toast.id }))
                          .children("Undo")
                    : undefined,
                })
              )
            )
        ),
    });
    const body = h.div.children(
      h.button.attr("type", "button").children("Page"),
      scene,
      h.output.attr("aria-label", "Record").children(model.log.join(","))
    );
    return props.provider === null
      ? body
      : LocaleProvider(h, { props: { locale: props.provider }, view: () => body });
  },
});

const mount = (options: Partial<NoticesOptions> = {}) =>
  mountEffect((container, key) =>
    BrowserHost.mount(Notices, { ...DEFAULTS, ...options }, container, { key })
  );

/** Mounts the scene, posts its toasts, and waits for the newest one's root and for every toast to slide in. */
async function post(options: Partial<NoticesOptions>): Promise<ReturnType<typeof mount>> {
  const mounted = mount(options);
  await userEvent.click(page.getByRole("button", { name: "Post", exact: true }));
  const newest = options.toasts?.at(-1);
  if (newest === undefined) throw new Error("Expected a toast to post");
  await vi.waitFor(() => {
    expect(toastRoot(newest.title ?? "")).not.toBeNull();
  });
  // The pointer rests away from the stack, so the stack stays collapsed.
  await userEvent.hover(page.getByRole("button", { name: "Page", exact: true }));
  await vi.waitFor(() => {
    expect(document.querySelector("[data-starting-style]")).toBeNull();
  });
  // A loading toast's spinner runs forever, so only the finite animations are waited for.
  const finite = document
    .getAnimations()
    .filter((animation) => animation.effect?.getComputedTiming().endTime !== Number.POSITIVE_INFINITY);
  await Promise.allSettled(finite.map((animation) => animation.finished));
  return mounted;
}

/** The root of the toast whose title is `title`. */
function toastRoot(title: string): HTMLElement | null {
  const heading = [...document.querySelectorAll('[data-slot="toast-title"]')].find(
    (element) => element.textContent === title
  );
  const root = heading?.closest('[data-slot="toast-root"]');
  return root instanceof HTMLElement ? root : null;
}

function rootOf(title: string): HTMLElement {
  const root = toastRoot(title);
  if (root === null) throw new Error(`Expected the toast ${title}`);
  return root;
}

const record = () => page.getByRole("status", { name: "Record" }).element().textContent;

/** The horizontal scale in an element's computed transform, 1 when it has none. */
function scaleOf(element: Element): number {
  const transform = getComputedStyle(element).transform;
  return transform === "none" ? 1 : new DOMMatrixReadOnly(transform).a;
}

/** Drags the toast's middle by `dx` CSS pixels with the real mouse, in ten moves. */
async function drag(root: HTMLElement, dx: number): Promise<void> {
  const box = root.getBoundingClientRect();
  const y = box.top + box.height / 2;
  const x = box.left + box.width / 2;
  await commands.movePointerTo(x, y);
  await commands.pointerDown();
  try {
    for (let step = 1; step <= 10; step += 1) await commands.movePointerTo(x + (dx * step) / 10, y);
  } finally {
    await commands.pointerUp();
  }
}

/** One toast per type, titled by its type, as React Fuse's suite posts them. */
const TYPED = [
  { id: "error", title: "error", type: "error", priority: "high" },
  { id: "info", title: "info", type: "info" },
  { id: "success", title: "success", type: "success" },
  { id: "warning", title: "warning", type: "warning" },
  { id: "loading", title: "loading", type: "loading" },
  { id: "plain", title: "plain", description: "No type." },
  { id: "custom", title: "custom", type: "sync" },
] as const;

const STATUS = {
  error: "error",
  info: "info",
  success: "success",
  warning: "warning",
  loading: "loading",
  plain: "neutral",
  custom: "neutral",
} as const;

describe("Toast", () => {
  it("names the viewport region in each locale, with the locale option over the provider and an aria-label over both", async () => {
    const regionNamed = (name: string) => page.getByRole("region", { name, exact: true });
    for (const provider of LOCALES) {
      const { stop } = mount({ provider });
      await expect.element(regionNamed(NOTIFICATIONS_COPY[provider])).toBeInTheDocument();
      expect(regionNamed(NOTIFICATIONS_COPY[provider]).element().getAttribute("data-slot")).toBe(
        "toast-viewport"
      );
      await stop();
    }
    const option = mount({ provider: "nb-NO", locale: "fi-FI" });
    await expect.element(regionNamed("Ilmoitukset")).toBeInTheDocument();
    await option.stop();
    mount({ provider: "nb-NO", viewportLabel: "Ordrevarsler" });
    const region = regionNamed("Ordrevarsler");
    await expect.element(region).toBeInTheDocument();
    expect(region.element().matches(":popover-open"), "the viewport is in the top layer").toBe(true);
  });

  it("draws each type's status, icon and placement, the title naming the toast and the description describing it", async () => {
    await post({ toasts: TYPED, placement: "top-left" });
    for (const toast of TYPED) {
      const root = rootOf(toast.title);
      expect(root.getAttribute("data-status"), toast.id).toBe(STATUS[toast.id]);
      expect(root.getAttribute("data-placement"), toast.id).toBe("top-left");
      expect(root.querySelector("[data-toast-icon]") === null, toast.id).toBe(STATUS[toast.id] === "neutral");
      const role = toast.id === "error" ? "alertdialog" : "dialog";
      expect(page.getByRole(role, { name: toast.title, exact: true }).element(), toast.id).toBe(root);
    }
    const plain = page.getByRole("dialog", { name: "plain", exact: true });
    await expect.element(plain).toHaveAccessibleDescription("No type.");
    expect(rootOf("plain").querySelector('[data-slot="toast-title"]')?.localName).toBe("h2");
    expect(rootOf("plain").querySelector('[data-slot="toast-description"]')?.localName).toBe("p");
  });

  it("names the corner close button in each locale, with closeLabel over it, and reports its close as Dismissed", async () => {
    for (const provider of LOCALES) {
      const { stop } = await post({ provider, toasts: [{ id: "notice", title: "Notice" }] });
      const close = rootOf("Notice").querySelector('[data-slot="toast-close"]');
      expect(close?.getAttribute("aria-label"), provider).toBe(CLOSE_COPY[provider]);
      await stop();
    }
    await post({ provider: "sv-SE", closeLabel: "Dismiss toast", toasts: [{ id: "saved", title: "Saved" }] });
    const close = page.getByRole("button", { name: "Dismiss toast", exact: true });
    await expect.element(close).toBeInTheDocument();
    await userEvent.click(close);
    await vi.waitFor(() => {
      expect(toastRoot("Saved")).toBeNull();
    });
    expect(record()).toBe("dismissed:saved");
  });

  it("draws two corner close buttons for one toast, such as one per breakpoint", async () => {
    // A view that hides one close button per breakpoint draws both for the same toast. Each is
    // named on its own: the unlabeled one by the provider's `close` row, the other by its label.
    const ResponsiveCloses = Html.component({
      name: "ResponsiveCloses",
      model: Schema.Struct({}),
      message: Schema.Never,
    }).make({
      init: () => ({}),
      update: ($) => $.model,
      view: (h) =>
        LocaleProvider(h, {
          props: { locale: "sv-SE" },
          view: () =>
            Toast(h, {
              props: { timeout: 0 },
              view: (toasts) =>
                h.div.children(
                  Poster(h, { props: { toasts: [{ id: "saved", title: "Saved" }] } }),
                  toasts
                    .viewport(h.div)
                    .children(
                      ...toasts.toasts.map((toast) =>
                        toasts
                          .root({ element: h.div, toast })
                          .children(
                            toasts.title({ element: h.h2, toast }).children(toast.title),
                            h.div.class("sm:hidden").children(toasts.closeButton(toast)),
                            h.div
                              .class("hidden sm:block")
                              .children(toasts.closeButton(toast, { closeLabel: "Dismiss" }))
                          )
                      )
                    )
                ),
            }),
        }),
    });
    mountEffect((container, key) => BrowserHost.mount(ResponsiveCloses, {}, container, { key }));
    await userEvent.click(page.getByRole("button", { name: "Post", exact: true }));
    await vi.waitFor(() => {
      const names = [...rootOf("Saved").querySelectorAll('[data-slot="toast-close"]')].map((close) =>
        close.getAttribute("aria-label")
      );
      expect(names).toEqual([CLOSE_COPY["sv-SE"], "Dismiss"]);
    });
  });

  it("draws the consumer's action as a small outline Button that sends its message with the toast's id", async () => {
    await post({ undo: true, toasts: [{ id: "deleted", title: "Item deleted" }] });
    const undo = page.getByRole("button", { name: "Undo", exact: true });
    await expect.element(undo).toHaveAttribute("data-slot", "toast-action");
    await expect.element(undo).toHaveAttribute("data-size", "sm");
    await expect.element(undo).toHaveAttribute("type", "button");
    await userEvent.click(undo);
    await vi.waitFor(() => {
      expect(record()).toBe("undo:deleted");
    });
    expect(toastRoot("Item deleted"), "the action leaves the toast open").not.toBeNull();
  });

  it("keeps a disabled action disabled through its Button", async () => {
    // React Fuse's `Toast.Action` passes `disabled` on to its Button, so the press does nothing.
    await post({ undo: true, undoDisabled: true, toasts: [{ id: "deleted", title: "Item deleted" }] });
    const undo = page.getByRole("button", { name: "Undo", exact: true });
    await expect.element(undo).toHaveAttribute("data-slot", "toast-action");
    await expect.element(undo).toBeDisabled();
    await expect.element(undo).toHaveAttribute("data-disabled", "");
  });

  it("places the stack by the recipe and draws the older toast behind the front one, a tenth smaller", async () => {
    await post({
      toasts: [
        { id: "first", title: "First" },
        { id: "second", title: "Second" },
      ],
    });
    const front = rootOf("Second");
    const behind = rootOf("First");
    // Below `sm`, the recipe puts the stack 1rem in from the sides and the bottom of the 414 by 896
    // frame, whatever box the browser gives the viewport as a popover.
    const box = front.getBoundingClientRect();
    expect([box.left, box.right, box.bottom]).toEqual([16, 398, 880]);
    expect(scaleOf(front)).toBeCloseTo(1, 5);
    expect(scaleOf(behind)).toBeCloseTo(0.9, 5);
    expect(behind.querySelector('[data-slot="toast-content"]')?.hasAttribute("data-behind")).toBe(true);
    expect(front.querySelector('[data-slot="toast-content"]')?.hasAttribute("data-behind")).toBe(false);
  });

  it("takes focus in with F6, closes the focused toast with Escape and gives focus back to the page", async () => {
    await post({ toasts: [{ id: "synced", title: "Synced" }] });
    const pageButton = page.getByRole("button", { name: "Page", exact: true });
    const pageElement = pageButton.element();
    if (!(pageElement instanceof HTMLElement)) throw new Error("Expected the page button");
    pageElement.focus();
    await userEvent.keyboard("{F6}");
    await expect.element(page.getByRole("region", { name: "Notifications" })).toHaveFocus();
    await userEvent.keyboard("{Tab}");
    await expect.element(page.getByRole("dialog", { name: "Synced" })).toHaveFocus();
    await userEvent.keyboard("{Escape}");
    await vi.waitFor(() => {
      expect(toastRoot("Synced")).toBeNull();
    });
    await expect.element(pageButton).toHaveFocus();
    expect(record()).toBe("dismissed:synced");
  });

  // React Fuse's swipe table applies from `sm` up, where the placement moves the stack, so these run
  // in an 800px frame. The first swipe of each placement also holds the toast to the viewport
  // recipe's place for it there: 2rem in from its edges, a 340px column, centered for `top-center`.
  it.each([
    ["bottom-right", 80, true],
    ["bottom-right", -80, false],
    ["top-left", -80, true],
    ["top-left", 80, false],
    ["top-center", 80, true],
  ] as const)(
    "in the %s placement from sm up, a %ipx swipe dismisses: %s",
    async (placement, dx, dismisses) => {
      await page.viewport(800, 896);
      onTestFinished(() => page.viewport(414, 896));
      await post({ placement, toasts: [{ id: "moved", title: "Moved" }] });
      const root = rootOf("Moved");
      const box = root.getBoundingClientRect();
      const place = {
        "bottom-right": { left: 800 - 32 - 340, top: 896 - 32 - box.height },
        "top-left": { left: 32, top: 32 },
        "top-center": { left: (800 - 340) / 2, top: 32 },
      }[placement];
      expect({ left: box.left, top: box.top, width: box.width }).toEqual({ ...place, width: 340 });
      await drag(root, dx);
      if (dismisses) {
        await vi.waitFor(() => {
          expect(root.getAttribute("data-swipe-direction")).toBe(dx > 0 ? "right" : "left");
        });
        await vi.waitFor(() => {
          expect(record()).toBe("dismissed:moved");
        });
      } else {
        await vi.waitFor(() => {
          expect(root.hasAttribute("data-swiping")).toBe(false);
        });
        expect(root.isConnected && !root.hasAttribute("data-ending-style")).toBe(true);
        expect(record()).toBe("");
      }
    }
  );

  it("paints a toast above an open modal Dialog", async () => {
    mount({ dialog: true, toasts: [{ id: "copied", title: "Copied to clipboard" }] });
    await userEvent.click(page.getByRole("button", { name: "Open modal", exact: true }));
    await expect.element(page.getByRole("dialog", { name: "Order details" })).toBeInTheDocument();
    // The modal makes the page outside it inert, so the poster is pressed by its element, not the mouse.
    const poster = page.getByRole("button", { name: "Post", exact: true, includeHidden: true }).element();
    if (!(poster instanceof HTMLElement)) throw new Error("Expected the poster");
    poster.click();
    await vi.waitFor(() => {
      const root = rootOf("Copied to clipboard");
      const box = root.getBoundingClientRect();
      const topmost = document.elementFromPoint(box.left + box.width / 2, box.top + box.height / 2);
      const covering = topmost?.closest("[data-slot]")?.getAttribute("data-slot");
      expect(topmost !== null && root.contains(topmost), `covered by ${covering}`).toBe(true);
    });
  });

  it("has no axe violations with a stack of toasts", async () => {
    const { host } = await post({
      undo: true,
      toasts: [
        { id: "a", title: "Saved", type: "success" },
        { id: "b", title: "Failed", description: "Try again.", type: "error", priority: "high" },
      ],
    });
    await assertNoAxeViolations(host);
  });
});

describe("Toast with a Toaster", () => {
  it("replays a Toaster's posts made before the relay listens, in order", async () => {
    // React Fuse's module manager queues calls made before its provider connects and replays them in
    // call order: here an update and a close that name toasts added earlier in the queue.
    mountRelayed(false, (toaster) =>
      Effect.gen(function* () {
        yield* toaster.add({ id: "alpha", title: "Alpha" });
        yield* toaster.add({ id: "beta", title: "Beta" });
        yield* toaster.update({ id: "alpha", description: "Updated" });
        yield* toaster.close("beta");
      })
    );
    await expect.element(page.getByRole("dialog", { name: "Alpha" })).toHaveAccessibleDescription("Updated");
    await vi.waitFor(() => {
      expect(toastRoot("Beta")).toBeNull();
    });
  });

  it("draws the consumer's labelled close part as a small ghost Button that dismisses its toast", async () => {
    const { post } = mountRelayed(false);
    await expect.element(page.getByRole("region", { name: "Notifications" })).toBeInTheDocument();
    await post((toaster) => toaster.add({ id: "copied", title: "Copied" }));
    const close = page.getByRole("button", { name: "Dismiss", exact: true });
    await expect.element(close).toHaveAttribute("data-slot", "toast-close");
    await expect.element(close).toHaveAttribute("data-size", "sm");
    await userEvent.click(close);
    await vi.waitFor(() => {
      expect(toastRoot("Copied")).toBeNull();
    });
    expect(record()).toBe("dismissed:copied");
  });

  it("keeps a disabled close part disabled through its Button", async () => {
    // React Fuse's `Toast.Close` passes `disabled` on to its Button, so the press closes nothing.
    const { post } = mountRelayed(false, undefined, true);
    await expect.element(page.getByRole("region", { name: "Notifications" })).toBeInTheDocument();
    await post((toaster) => toaster.add({ id: "copied", title: "Copied" }));
    const close = page.getByRole("button", { name: "Dismiss", exact: true });
    await expect.element(close).toHaveAttribute("data-slot", "toast-close");
    await expect.element(close).toBeDisabled();
    await expect.element(close).toHaveAttribute("data-disabled", "");
  });

  it("draws an action on a bare element builder as a small outline Button that sends its message", async () => {
    // A kit part takes any builder of its tag; the base builder has no `disabled` or `children`.
    const { post } = mountRelayed(false, undefined, false, true);
    await expect.element(page.getByRole("region", { name: "Notifications" })).toBeInTheDocument();
    await post((toaster) => toaster.add({ id: "failed", title: "Upload failed" }));
    const retry = page.getByRole("button", { name: "Retry", exact: true });
    await expect.element(retry).toHaveAttribute("data-slot", "toast-action");
    await expect.element(retry).toHaveAttribute("data-size", "sm");
    await expect.element(retry).toHaveAttribute("type", "button");
    await userEvent.click(retry);
    await vi.waitFor(() => {
      expect(record()).toBe("retry:failed");
    });
  });

  it("swaps a loading toast's status and spinning icon for its result's", async () => {
    const { host, post } = mountRelayed(true);
    stampTheme(host, fkasPrivate);
    await expect.element(page.getByRole("region", { name: "Notifications" })).toBeInTheDocument();
    await post((toaster) => toaster.add({ id: "sync", title: "Syncing", type: "loading" }));
    await expect.element(page.getByRole("dialog", { name: "Syncing" })).toBeInTheDocument();
    const iconOf = (title: string) => {
      const icon = rootOf(title).querySelector("[data-toast-icon]");
      if (icon === null) throw new Error(`Expected the icon of ${title}`);
      return getComputedStyle(icon);
    };
    expect(iconOf("Syncing").animationName, "the loading icon spins").toBe("spin");
    await post((toaster) =>
      toaster.update({ id: "sync", title: "Synced", type: "success", description: "All readings are in." })
    );
    await expect
      .element(page.getByRole("dialog", { name: "Synced" }))
      .toHaveAccessibleDescription("All readings are in.");
    expect(rootOf("Synced").getAttribute("data-status")).toBe("success");
    expect(iconOf("Synced").animationName).toBe("none");
    expect(iconOf("Synced").color, "the success icon's color").toBe(cssVarColor(host, "--success"));
  });
});

/** The root of the toast whose title or description is `text`, or `null`. */
function toastWith(text: string): HTMLElement | null {
  const copy = [
    ...document.querySelectorAll('[data-slot="toast-title"], [data-slot="toast-description"]'),
  ].find((element) => element.textContent === text);
  const root = copy?.closest('[data-slot="toast-root"]');
  return root instanceof HTMLElement ? root : null;
}

async function waitForToastWith(text: string): Promise<HTMLElement> {
  await vi.waitFor(() => {
    expect(toastWith(text)).not.toBeNull();
  });
  const root = toastWith(text);
  if (root === null) throw new Error(`Expected the toast ${text}`);
  return root;
}

/** The status and role of the toast whose title or description is `text`. */
async function faceOf(text: string): Promise<readonly [string | null, string | null]> {
  const root = await waitForToastWith(text);
  return [root.getAttribute("data-status"), root.getAttribute("role")];
}

/** The text of the viewport's assertive live region, which announces the high-priority toasts. */
const announced = () =>
  document.querySelector('[data-slot="toast-viewport"] [aria-live="assertive"]')?.textContent ?? "";

const awaitExit = <A, E>(fiber: Fiber.Fiber<A, E>) => Effect.runPromise(Fiber.await(fiber));

// React Fuse's manager tests are the oracle here: its priority table, its update that keeps omitted
// fields and clears the ones set to undefined, and its promise walk. A posted marker toast shows
// that every earlier request has reached the provider, since the relay passes them on in order.
describe("Toast helpers with a Toaster", () => {
  it("adds toasts with minted ids and React Fuse's priority for each status", async () => {
    const { fork } = mountRelayed(false);
    await expect.element(page.getByRole("region", { name: "Notifications" })).toBeInTheDocument();
    const cases = [
      [{ type: "error", title: "Outage", description: "Grid is down." }, "error", "alertdialog"],
      [{ type: "info", title: "Info note" }, "info", "dialog"],
      [{ type: "success", title: "Done note" }, "success", "dialog"],
      [{ type: "warning", title: "Careful note" }, "warning", "dialog"],
      [{ type: "loading", title: "Busy note" }, "loading", "dialog"],
      [{ title: "Plain", id: "" }, "neutral", "dialog"],
      [{ type: "error", priority: "low", title: "Quiet error" }, "error", "dialog"],
      [{ type: "success", priority: "high", title: "Loud success" }, "success", "alertdialog"],
    ] as const;
    const ids = await Promise.all(
      cases.map(([toast]) => Effect.runPromise(Fiber.join(fork(addToast(toast)))))
    );
    expect(
      ids.every((id) => /^fuse-toast-\d+$/.test(id)),
      ids.join()
    ).toBe(true);
    expect(new Set(ids).size).toBe(cases.length);
    for (const [toast, status, role] of cases) {
      expect(await faceOf(toast.title), toast.title).toEqual([status, role]);
    }
    for (const [toast, , role] of cases) {
      expect(announced().includes(toast.title), toast.title).toBe(role === "alertdialog");
    }
    expect(await Effect.runPromise(Fiber.join(fork(addToast({ id: "save", title: "Saving" }))))).toBe("save");
  });

  it("keeps the fields an update leaves out and clears the ones it sets to undefined", async () => {
    const { fork } = mountRelayed(false);
    await expect.element(page.getByRole("region", { name: "Notifications" })).toBeInTheDocument();
    const id = await Effect.runPromise(
      Fiber.join(fork(addToast({ type: "error", title: "Failed", description: "Try again" })))
    );
    expect(await faceOf("Failed")).toEqual(["error", "alertdialog"]);
    await awaitExit(fork(updateToast(id, { description: "Retry now" })));
    await waitForToastWith("Retry now");
    expect(await faceOf("Failed")).toEqual(["error", "alertdialog"]);
    await awaitExit(fork(updateToast(id, { type: undefined, description: undefined })));
    await vi.waitFor(() => {
      expect(toastWith("Retry now")).toBeNull();
    });
    expect(await faceOf("Failed")).toEqual(["neutral", "dialog"]);
  });

  it("walks an effect's toast from loading to its result, with a state's type and priority over the defaults", async () => {
    const { fork } = mountRelayed(false);
    await expect.element(page.getByRole("region", { name: "Notifications" })).toBeInTheDocument();
    const [ok, failing, loudOk, quietFail] = await Effect.runPromise(
      Effect.all(
        [
          Deferred.make<string, string>(),
          Deferred.make<string, string>(),
          Deferred.make<string, string>(),
          Deferred.make<string, string>(),
        ],
        { concurrency: "unbounded" }
      )
    );
    const saving = fork(
      withToast(Deferred.await(ok), {
        loading: "Saving…",
        success: { title: "Saved", description: "Stored." },
        error: "Failed",
      })
    );
    const uploading = fork(
      withToast(Deferred.await(failing), {
        loading: "Uploading…",
        success: "Uploaded",
        error: { title: "Upload failed", description: "Try again." },
      })
    );
    const loud = fork(
      withToast(Deferred.await(loudOk), {
        loading: "Working…",
        success: { title: "Loud save", priority: "high" },
        error: { title: "Quiet fail", priority: "low" },
      })
    );
    const quiet = fork(
      withToast(Deferred.await(quietFail), {
        loading: "Retrying…",
        success: "ok",
        error: (error) => ({ title: "Quiet fail", description: error, priority: "low" }),
      })
    );
    expect(await faceOf("Saving…")).toEqual(["loading", "dialog"]);
    for (const loading of ["Uploading…", "Working…", "Retrying…"]) await waitForToastWith(loading);
    expect(announced()).toBe("");

    await Effect.runPromise(
      Effect.all(
        [
          Deferred.succeed(ok, "done"),
          Deferred.fail(failing, "nope"),
          Deferred.succeed(loudOk, "ok"),
          Deferred.fail(quietFail, "quiet nope"),
        ],
        { concurrency: "unbounded" }
      )
    );
    expect(await awaitExit(saving)).toStrictEqual(Exit.succeed("done"));
    expect(await awaitExit(uploading)).toStrictEqual(Exit.fail("nope"));
    expect(await awaitExit(loud)).toStrictEqual(Exit.succeed("ok"));
    expect(await awaitExit(quiet)).toStrictEqual(Exit.fail("quiet nope"));

    expect(await faceOf("Saved")).toEqual(["success", "dialog"]);
    expect(toastWith("Stored.")).toBe(toastWith("Saved"));
    expect(toastWith("Saving…")).toBeNull();
    expect(await faceOf("Upload failed")).toEqual(["error", "alertdialog"]);
    expect(await faceOf("Loud save")).toEqual(["success", "alertdialog"]);
    expect(await faceOf("Quiet fail")).toEqual(["error", "dialog"]);
    expect(toastWith("quiet nope")).toBe(toastWith("Quiet fail"));

    // A returned `type` replaces the settled default, and the priority follows it. Without
    // `loading`, the settled toast is the first one shown.
    const warned = fork(
      withToast(Effect.succeed(3), {
        loading: "Recalculating…",
        success: (count) => ({ type: "warning", title: "Recalculated", description: `${count} warnings` }),
        error: "Failed",
      })
    );
    const refused = fork(
      Effect.succeed("refused").pipe(
        withToast({ success: { type: "error", title: "Order refused" }, error: "Failed" })
      )
    );
    expect(await awaitExit(warned)).toStrictEqual(Exit.succeed(3));
    expect(await awaitExit(refused)).toStrictEqual(Exit.succeed("refused"));
    expect(await faceOf("Recalculated")).toEqual(["warning", "dialog"]);
    expect(await faceOf("Order refused")).toEqual(["error", "alertdialog"]);
  });

  it("gives the settled toast the provider's timeout in place of the loading state's", async () => {
    const { fork } = mountRelayed(false);
    await expect.element(page.getByRole("region", { name: "Notifications" })).toBeInTheDocument();
    const gate = await Effect.runPromise(Deferred.make<string>());
    const fiber = fork(
      withToast(Deferred.await(gate), {
        loading: { title: "Held", timeout: 50 },
        success: "Kept",
        error: "Failed",
      })
    );
    await waitForToastWith("Held");
    await Effect.runPromise(Deferred.succeed(gate, "done"));
    await awaitExit(fiber);
    await waitForToastWith("Kept");
    // The pointer rests away from the stack, which pauses the timers while it is expanded.
    await commands.movePointerTo(1, 1);
    // The scene's provider never times a toast out. A toast with a 50 ms timeout, added after the
    // settled one, closes after the 50 ms a settled toast that kept the loading state's would have.
    await awaitExit(fork(addToast({ title: "Brief", timeout: 50 })));
    const brief = await waitForToastWith("Brief");
    await vi.waitFor(() => {
      expect(brief.hasAttribute("data-ending-style") || !brief.isConnected).toBe(true);
    });
    const kept = toastWith("Kept");
    expect(kept !== null && !kept.hasAttribute("data-ending-style")).toBe(true);
  });

  it("closes the loading toast after a defect, an interruption or a throwing state, with no settled toast", async () => {
    const { fork } = mountRelayed(false);
    await expect.element(page.getByRole("region", { name: "Notifications" })).toBeInTheDocument();
    const crashed = fork(
      withToast(Effect.die("boom"), { loading: "Crashing…", success: "Crash done", error: "Crash failed" })
    );
    const thrown = fork(
      withToast(Effect.succeed(1), {
        loading: "Rendering…",
        success: () => {
          throw new Error("render failed");
        },
        error: "Render failed",
      })
    );
    const waiting = fork(
      withToast(Effect.never, { loading: "Waiting…", success: "Wait done", error: "Wait failed" })
    );
    await waitForToastWith("Waiting…");
    await Effect.runPromise(Fiber.interrupt(waiting));

    const crashExit = await awaitExit(crashed);
    expect(Exit.isFailure(crashExit) && Cause.squash(crashExit.cause)).toBe("boom");
    const thrownExit = await awaitExit(thrown);
    expect(Exit.isFailure(thrownExit) && Cause.squash(thrownExit.cause)).toStrictEqual(
      new Error("render failed")
    );
    const waitExit = await awaitExit(waiting);
    expect(Exit.isFailure(waitExit) && Cause.hasInterruptsOnly(waitExit.cause)).toBe(true);

    await awaitExit(fork(addToast({ title: "Marker" })));
    await waitForToastWith("Marker");
    await vi.waitFor(() => {
      for (const text of ["Crashing…", "Rendering…", "Waiting…"]) expect(toastWith(text), text).toBeNull();
    });
    for (const text of ["Crash done", "Crash failed", "Render failed", "Wait done", "Wait failed"]) {
      expect(toastWith(text), text).toBeNull();
    }
  });

  it("closes the loading toast when the effect is interrupted while the Toaster's add still runs", async () => {
    // A Toaster whose `add` publishes the toast, then waits on something that never answers, as a
    // Toaster that waits for its relay to acknowledge would. Interrupted there, before the effect
    // starts, `withToast` must still close the loading toast it published.
    const { fork, toaster } = mountRelayed(false);
    await expect.element(page.getByRole("region", { name: "Notifications" })).toBeInTheDocument();
    const [published, acknowledged] = await Effect.runPromise(
      Effect.all([Deferred.make<void>(), Deferred.make<void>()], { concurrency: "unbounded" })
    );
    const scene = await toaster();
    const waitingAdd = Toaster.of({
      ...scene,
      add: (toast) =>
        scene
          .add(toast)
          .pipe(
            Effect.andThen(Deferred.succeed(published, undefined)),
            Effect.andThen(Deferred.await(acknowledged))
          ),
    });
    let started = false;
    const fiber = Effect.runFork(
      Effect.provideService(
        withToast(
          Effect.sync(() => {
            started = true;
          }),
          { loading: "Queued…", success: "Queued done", error: "Queued failed" }
        ),
        Toaster,
        waitingAdd
      )
    );
    await Effect.runPromise(Deferred.await(published));
    await waitForToastWith("Queued…");
    await Effect.runPromise(Fiber.interrupt(fiber));
    expect(started, "the interrupt landed inside the Toaster's add").toBe(false);

    await awaitExit(fork(addToast({ title: "Marker" })));
    await waitForToastWith("Marker");
    await vi.waitFor(() => {
      expect(toastWith("Queued…")).toBeNull();
    });
    for (const text of ["Queued done", "Queued failed"]) expect(toastWith(text), text).toBeNull();
  });

  it("shows no settled toast when the loading toast closed first", async () => {
    const { fork } = mountRelayed(true);
    await expect.element(page.getByRole("region", { name: "Notifications" })).toBeInTheDocument();
    const gate = await Effect.runPromise(Deferred.make<string>());
    const fiber = fork(
      withToast(Deferred.await(gate), { loading: "Exporting…", success: "Exported", error: "Failed" })
    );
    const loading = await waitForToastWith("Exporting…");
    const close = loading.querySelector('[data-slot="toast-close"]');
    if (!(close instanceof HTMLElement)) throw new Error("Expected the close button");
    await userEvent.click(close);
    await vi.waitFor(() => {
      expect(toastWith("Exporting…")).toBeNull();
    });
    await Effect.runPromise(Deferred.succeed(gate, "done"));
    expect(await awaitExit(fiber)).toStrictEqual(Exit.succeed("done"));
    await awaitExit(fork(addToast({ title: "Marker" })));
    await waitForToastWith("Marker");
    expect(toastWith("Exported")).toBeNull();
  });
});

describe("tall toasts", () => {
  /** The built-in stack fed by a `Toaster`, under the kit's default `limit` of 3. */
  const TallScene = Html.component({
    name: "TallScene",
    props: Schema.Struct({}),
    model: Schema.Struct({}),
    message: Schema.Never,
  }).make({
    init: () => ({}),
    update: ($) => $.model,
    view: (h) =>
      h.div.children(
        h.button
          .attr("type", "button")
          .attr("style", "position:fixed;inset:0;width:100%;height:100%")
          .children("Page"),
        Toast(h, {
          props: { timeout: 0 },
          view: (toasts) =>
            h.div.children(
              ToasterRelay(h, {}),
              toasts.viewport(h.div).children(...toasts.toasts.map((toast) => toasts.toast(toast)))
            ),
        })
      ),
  });

  let toaster: Promise<Toaster["Service"]> | undefined;

  const scene: ToastScene = {
    mount: async (toasts) => {
      const built = Promise.withResolvers<Toaster["Service"]>();
      toaster = built.promise;
      const capture = Layer.effectDiscard(
        Effect.gen(function* () {
          built.resolve(yield* Toaster);
        })
      );
      mountEffect((container, key) =>
        BrowserHost.mount(
          Component.provide(TallScene, Layer.provideMerge(capture, Toaster.layer)),
          {},
          container,
          {
            key,
          }
        )
      );
      const service = await built.promise;
      await expect.element(page.getByRole("region", { name: "Notifications" })).toBeInTheDocument();
      for (const toast of toasts) await Effect.runPromise(service.add(toast));
      await vi.waitFor(() => {
        expect(toastRoot(toasts.at(-1)?.title ?? "")).not.toBeNull();
      });
    },
    add: async (toast) => {
      if (toaster === undefined) throw new Error("The scene is not mounted");
      await Effect.runPromise((await toaster).add(toast));
      await vi.waitFor(() => {
        expect(toastRoot(toast.title)).not.toBeNull();
      });
    },
  };

  tallToastChecks(scene);
  restingMouseChecks(scene, { cappedBehind: true });

  // The kit measures a grown toast as its text lands and writes the new `--toast-height` in a later
  // task, and the recipe glides a toast's height. A page that lays out between the two, as a frame
  // between them does, starts that glide from the old height. The check lays the toast out as the
  // text lands, after the kit's measure, so the glide would start wherever the update falls in a
  // frame. It goes red only at the write, before a frame draws it: without the snap, the toast stands
  // at its new height by the next frame. Oracle: the description's box, which must end inside the
  // root's at the write.
  it("holds a grown toast's text inside it as its new height is written", async () => {
    await scene.mount([{ id: "grown", title: "Sending", description: "Wait." }]);
    if (toaster === undefined) throw new Error("The scene is not mounted");
    const service = await toaster;
    const root = rootOf("Sending");
    const description = part(root, "toast-description");
    await settle();
    const before = root.style.getPropertyValue("--toast-height");
    expect(before, "the measured height before the update").not.toBe("");
    const laidOut: number[] = [];
    const layout = new MutationObserver(() => {
      laidOut.push(root.getBoundingClientRect().height);
    });
    layout.observe(description, { childList: true, subtree: true, characterData: true });
    const { promise: written, resolve } = Promise.withResolvers<number>();
    // Reads the boxes in the microtask after the write, before any frame draws it, where a glide
    // from the old height has just started.
    const write = new MutationObserver(() => {
      if (root.style.getPropertyValue("--toast-height") === before) return;
      write.disconnect();
      resolve(description.getBoundingClientRect().bottom - root.getBoundingClientRect().bottom);
    });
    write.observe(root, { attributes: true, attributeFilter: ["style"] });
    onTestFinished(() => {
      layout.disconnect();
      write.disconnect();
    });
    await Effect.runPromise(
      service.update({
        id: "grown",
        description:
          "We could not reach your meter for the March reading. The next bill shows an estimate until you send one.",
      })
    );
    const past = await written;
    expect(laidOut[0], "the height laid out as the text landed, before the write").toBe(
      Number.parseFloat(before)
    );
    expect(
      Number.parseFloat(root.style.getPropertyValue("--toast-height")),
      "the grown height the kit wrote"
    ).toBeGreaterThan(Number.parseFloat(before));
    expect(past, "how far the grown text reaches past the toast at the write").toBeLessThanOrEqual(0.5);
  });
});
