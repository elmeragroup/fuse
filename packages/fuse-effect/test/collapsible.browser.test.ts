import * as Layer from "effect/Layer";
import * as Scheduler from "effect/Scheduler";
import * as Schema from "effect/Schema";
import * as BrowserHost from "effect/ui/html/BrowserHost";
import * as Html from "effect/ui/html/Html";
import * as HtmlScheduler from "effect/ui/html/HtmlScheduler";
import * as UiSchema from "effect/ui/UiSchema";
import { describe, expect, it, vi } from "vitest";
import { page, userEvent } from "vitest/browser";

import { nextFrames, pollFrames } from "../../fuse/test/animation-frames.ts";
import { assertFocusRingOnKeyboardAbsentOnMouse } from "../../fuse/test/assert-focus-ring.ts";
import { assertNoAxeViolations } from "../../fuse/test/axe.ts";
import { panelControlledBy } from "../../fuse/test/panel-transition.ts";
import "../dist/styles.css";
import { Collapsible } from "../src/collapsible";
import { drawnOpen, matchAndRunRevealTimer, matchAndRunRevealTimerAfterOpen } from "./find-in-page";
import { mountEffect } from "./mount";

// Expectations come from React Fuse's collapsible.browser.test.tsx: the trigger toggles the panel
// on click, Enter and Space with `aria-expanded` and `aria-controls`, the open panel follows the
// trigger in the tab order, a disabled collapsible asks nothing, the trigger paints the keyboard
// ring, and a hidden-until-found panel opens on a find-in-page match. A found panel stays shown once
// it opens, and a match that opens nothing hides the panel again, as Base UI's does.

const DetailsProps = Schema.Struct({
  open: Schema.Boolean,
  disabled: Schema.Boolean,
  hiddenUntilFound: Schema.Boolean,
});

const DetailsMessage = UiSchema.TaggedEnum({ Toggled: { open: Schema.Boolean, reason: Schema.String } });

const Details = Html.component({
  name: "CollapsibleDetails",
  props: DetailsProps,
  model: Schema.Struct({ open: Schema.Boolean, asked: Schema.Array(Schema.String) }),
  message: DetailsMessage,
}).make({
  init: ({ props }) => ({ open: props.open, asked: [] }),
  update: {
    Toggled: ($, { open, reason }) =>
      $.evolve({ open, asked: (asked) => [...asked, `${String(open)}:${reason}`] }),
  },
  view: (h, model) =>
    h.div.children(
      h.button.attr("type", "button").children("Before"),
      Collapsible(h, {
        props: {
          open: model.open,
          disabled: h.props.disabled,
          hiddenUntilFound: h.props.hiddenUntilFound,
        },
        onEmit: {
          Toggled: ({ open, reason }) => DetailsMessage.Toggled({ open, reason }),
          Settled: () => undefined,
        },
        view: (collapsible) =>
          collapsible
            .root(h.div)
            .children(
              collapsible.trigger(h.button).children("Show details"),
              collapsible.panel(h.div)?.children(h.a.attr("href", "#window").children("Delivery window"))
            ),
      }),
      h.button.attr("type", "button").children("After"),
      h.output.attr("aria-label", "Asked").children(model.asked.join(","))
    ),
});

const DEFAULTS = { open: false, disabled: false, hiddenUntilFound: false };

const mount = (props: Partial<typeof DEFAULTS> = {}) =>
  mountEffect((container, key) => BrowserHost.mount(Details, { ...DEFAULTS, ...props }, container, { key }));

const ComposedMessage = UiSchema.TaggedEnum({
  Toggled: { open: Schema.Boolean },
  Settled: { open: Schema.Boolean },
});

/**
 * A hidden-until-found collapsible whose panel is also the root of an open inner collapsible, which
 * writes `data-open` on the panel whether or not the outer one is open.
 */
const Composed = Html.component({
  name: "CollapsibleComposed",
  model: Schema.Struct({ open: Schema.Boolean, closes: Schema.Finite }),
  message: ComposedMessage,
}).make({
  init: () => ({ open: true, closes: 0 }),
  update: {
    Toggled: ($, { open }) => $.evolve({ open }),
    Settled: ($, { open }) => (open ? $.model : $.evolve({ closes: (closes) => closes + 1 })),
  },
  view: (h, model) =>
    h.div.children(
      Collapsible(h, {
        props: { open: model.open, hiddenUntilFound: true },
        onEmit: {
          Toggled: ({ open }) => ComposedMessage.Toggled({ open }),
          Settled: ({ open }) => ComposedMessage.Settled({ open }),
        },
        view: (outer) =>
          outer.root(h.div).children(
            outer.trigger(h.button).children("Show details"),
            Collapsible(h, {
              props: { open: true },
              onEmit: { Toggled: () => undefined, Settled: () => undefined },
              // A hidden-until-found panel stays in the page, so `outer.panel` always returns it.
              view: (inner) => inner.root(outer.panel(h.div) ?? h.div).children("Delivery window"),
            })
          ),
      }),
      h.output.attr("aria-label", "Closes").children(String(model.closes))
    ),
});

function button(name: string): HTMLElement {
  const found = page.getByRole("button", { name, exact: true }).element();
  if (!(found instanceof HTMLElement)) throw new Error(`Expected an HTML button named ${name}`);
  return found;
}

const link = page.getByRole("link", { name: "Delivery window", exact: true });

/** The panel, which is out of the accessibility tree while it is hidden until found. */
const panelIn = (host: HTMLElement) =>
  vi.waitFor(() => {
    const found = host.querySelector('[data-slot="collapsible-content"]');
    if (!(found instanceof HTMLElement)) throw new Error("Expected the panel in the page");
    return found;
  });

describe("Collapsible", () => {
  it("toggles the panel on click, Enter and Space, wiring aria-expanded and aria-controls", async () => {
    const { host } = mount();
    const trigger = button("Show details");
    expect(trigger.getAttribute("data-slot")).toBe("collapsible-trigger");
    expect(trigger.getAttribute("aria-expanded")).toBe("false");
    expect(link.query()).toBeNull();
    expect(panelControlledBy(trigger)).toBeNull();

    await userEvent.click(trigger);
    await vi.waitFor(() => {
      expect(trigger.getAttribute("aria-expanded")).toBe("true");
      expect(link.query()).not.toBeNull();
    });
    const panel = panelControlledBy(trigger);
    expect(panel?.getAttribute("data-slot")).toBe("collapsible-content");
    expect(panel?.contains(link.element())).toBe(true);
    expect(host.querySelector('[data-slot="collapsible"]')?.hasAttribute("data-open")).toBe(true);
    await assertNoAxeViolations(host);

    await userEvent.click(trigger);
    await vi.waitFor(() => {
      expect(trigger.getAttribute("aria-expanded")).toBe("false");
      expect(link.query()).toBeNull();
    });

    button("Before").focus();
    await userEvent.keyboard("{Tab}");
    expect(document.activeElement).toBe(button("Show details"));
    await userEvent.keyboard("{Enter}");
    await vi.waitFor(() => expect(link.query()).not.toBeNull());
    await userEvent.keyboard(" ");
    await vi.waitFor(() => expect(link.query()).toBeNull());
    await expect
      .element(page.getByRole("status", { name: "Asked" }))
      .toHaveTextContent("true:trigger-press,false:trigger-press,true:trigger-press,false:trigger-press");
  });

  it("puts the open panel's content in the tab order right after the trigger", async () => {
    mount();
    button("Before").focus();
    await userEvent.keyboard("{Tab}");
    await userEvent.keyboard("{Tab}");
    expect(document.activeElement).toBe(button("After"));

    button("Show details").focus();
    await userEvent.keyboard("{Enter}");
    await vi.waitFor(() => expect(link.query()).not.toBeNull());
    button("Show details").focus();
    await userEvent.keyboard("{Tab}");
    expect(document.activeElement).toBe(link.element());
    await userEvent.keyboard("{Tab}");
    expect(document.activeElement).toBe(button("After"));
  });

  it("asks nothing while disabled and marks the trigger data-disabled", async () => {
    mount({ disabled: true });
    const trigger = page.getByRole("button", { name: "Show details", exact: true });
    await expect.element(trigger).toBeDisabled();
    await expect.element(trigger).toHaveAttribute("data-disabled", "");
    await userEvent.click(trigger, { force: true });
    button("Show details").click();
    expect(button("Show details").getAttribute("aria-expanded")).toBe("false");
    expect(link.query()).toBeNull();
    await expect.element(page.getByRole("status", { name: "Asked" })).toHaveTextContent("");
  });

  it("gives the trigger the shared keyboard focus ring", async () => {
    mount();
    await assertFocusRingOnKeyboardAbsentOnMouse(button("Before"), button("Show details"));
  });

  it("keeps a hidden-until-found panel in the page and opens it on a find-in-page match", async () => {
    // The scheduler yields after two operations, so the repair's observer sees the timer's `hidden`
    // before the mount receives `open`, and only the repair on `open` can show the panel.
    const scheduler = HtmlScheduler.make();
    const { host } = mountEffect((container, key) =>
      BrowserHost.mount(Details, { ...DEFAULTS, hiddenUntilFound: true }, container, { key }).pipe(
        Layer.provide(Layer.succeed(Scheduler.Scheduler, scheduler)),
        Layer.provide(Layer.succeed(Scheduler.MaxOpsBeforeYield, 2))
      )
    );
    const panel = await panelIn(host);
    expect(panel.getAttribute("hidden")).toBe("until-found");
    // The panel can reach the page before either mount adds its `beforematch` listener.
    scheduler.makeDispatcher().flush();

    // The kit's reveal timer runs after the open is drawn, as it can on a busy page.
    await matchAndRunRevealTimerAfterOpen(panel);
    await expect.element(page.getByRole("status", { name: "Asked" })).toHaveTextContent("true:find-in-page");
    expect(button("Show details").getAttribute("aria-expanded")).toBe("true");
  });

  it("shows an open panel again when the kit's reveal timer hides it after a match", async () => {
    const { host } = mount({ open: true, hiddenUntilFound: true });
    const panel = await panelIn(host);
    await pollFrames(() => drawnOpen(panel), true);

    // The panel is open before the match, so the repair has `open: true` from its first arguments
    // when the kit's timer hides the panel, as on a busy page where the repair receives the open
    // before the timer runs. With no new `open`, only the repair's observer sees the timer's
    // `hidden`. The timer checks `hiddenUntilFound` and not `open`, and the helper runs it before
    // an update to the kit's panel args can cancel it.
    matchAndRunRevealTimer(panel);
    expect(panel.getAttribute("hidden")).toBe("until-found");
    await pollFrames(() => drawnOpen(panel), true);
  });

  it("hides the panel until found again when a match on a disabled collapsible opens nothing", async () => {
    const { host } = mount({ hiddenUntilFound: true, disabled: true });
    const panel = await panelIn(host);
    panel.dispatchEvent(new Event("beforematch", { bubbles: true }));
    // The browser removes `hidden` after `beforematch` to show the match.
    panel.removeAttribute("hidden");
    await pollFrames(() => panel.getAttribute("hidden"), "until-found");
    expect(panel.hasAttribute("data-closed")).toBe(true);
    expect(button("Show details").getAttribute("aria-expanded")).toBe("false");
  });

  it("leaves a `hidden` other than the kit's on a panel a match opened", async () => {
    const { host } = mount({ hiddenUntilFound: true });
    const panel = await panelIn(host);
    panel.dispatchEvent(new Event("beforematch", { bubbles: true }));
    panel.removeAttribute("hidden");
    await expect.element(page.getByRole("status", { name: "Asked" })).toHaveTextContent("true:find-in-page");
    expect(button("Show details").getAttribute("aria-expanded")).toBe("true");
    // Another writer, such as a tab panel composed onto this one, hides the open panel.
    panel.setAttribute("hidden", "");
    await nextFrames(1);
    expect(panel.getAttribute("hidden")).toBe("");
  });

  // The outer panel carries the inner root's `data-open` while it is closed, and only its own
  // collapsible's `open` and a match on it decide whether the kit's `hidden` comes back off.
  it("hides a closed panel until found while a part composed on it writes `data-open`", async () => {
    mountEffect((container, key) => BrowserHost.mount(Composed, {}, container, { key }));
    const trigger = button("Show details");
    const panel = panelControlledBy(trigger);
    if (panel === null) throw new Error("Expected the open trigger to control the panel");
    const closes = page.getByRole("status", { name: "Closes" });

    await userEvent.click(trigger);
    await expect.element(closes).toHaveTextContent("1");
    expect(trigger.getAttribute("aria-expanded")).toBe("false");
    expect(panel.hasAttribute("data-open")).toBe(true);
    expect(panel.getAttribute("hidden")).toBe("until-found");

    panel.dispatchEvent(new Event("beforematch", { bubbles: true }));
    // The browser removes `hidden` after `beforematch` to show the match.
    panel.removeAttribute("hidden");
    await expect
      .element(page.getByRole("button", { name: "Show details" }))
      .toHaveAttribute("aria-expanded", "true");
    await userEvent.click(trigger);
    await expect.element(closes).toHaveTextContent("2");
    expect(trigger.getAttribute("aria-expanded")).toBe("false");
    expect(panel.getAttribute("hidden")).toBe("until-found");
  });
});
