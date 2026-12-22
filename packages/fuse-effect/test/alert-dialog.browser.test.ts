import * as Layer from "effect/Layer";
import * as Scheduler from "effect/Scheduler";
import * as Schema from "effect/Schema";
import * as BrowserHost from "effect/ui/html/BrowserHost";
import * as Html from "effect/ui/html/Html";
import * as HtmlScheduler from "effect/ui/html/HtmlScheduler";
import * as UiSchema from "effect/ui/UiSchema";
import { describe, expect, it, vi } from "vitest";
import { page, userEvent } from "vitest/browser";

import { assertNoAxeViolations } from "../../fuse/test/axe.ts";
import { whileKeyHeld } from "../../fuse/test/key-hold.ts";
import "../dist/styles.css";
import "../dist/themes.css";
import { AlertDialog } from "../src/alert-dialog";
import { Button } from "../src/button";
import { Dialog } from "../src/dialog";
import { Form } from "../src/form";
import { LocaleProvider } from "../src/locale-provider";
import { mountEffect } from "./mount";

// Expectations come from React Fuse's alert-dialog.browser.test.tsx: the popup is an alertdialog
// named by its title and described by its body, focus lands on Cancel or the action by variant,
// Tab stays inside, Escape and Cancel close it and return focus to the trigger, a press on the
// scrim does not, Cancel is named in each locale, and a held Enter cannot answer it.

const TITLE = "Delete this order?";
const ACTION = "Delete";
const BODY = "This permanently removes the order.";

const CANCEL_COPY = { "nb-NO": "Avbryt", "sv-SE": "Avbryt", "en-US": "Cancel", "fi-FI": "Peruuta" } as const;
const CLOSE_COPY = { "nb-NO": "Lukk", "sv-SE": "Stäng", "en-US": "Close", "fi-FI": "Sulje" } as const;
const LOCALES = ["nb-NO", "sv-SE", "en-US", "fi-FI"] as const;

const ConfirmMessage = UiSchema.TaggedEnum({
  RequestedOpen: {},
  RequestedClose: { reason: Schema.String },
  Acted: {},
  Submitted: {},
  Checked: {},
  Finished: {},
  Relabeled: {},
});

const ConfirmProps = Schema.Struct({
  variant: Schema.Literals(["destructive", "neutral"]),
  isActionDisabled: Schema.Boolean,
  /** Where the dialog is drawn: beside a "Behind" button, or inside a form that opens it on submit. */
  inForm: Schema.Boolean,
  composed: Schema.Boolean,
  /** Whether an element in the body takes the first focus, marked with the kit's part. */
  bodyFocus: Schema.Boolean,
  cancelLabel: Schema.NullOr(Schema.String),
  /** The dialog's `locale` option. */
  locale: Schema.NullOr(Schema.Literals(LOCALES)),
  /** The locale of a `LocaleProvider` around the dialog, or none. */
  provider: Schema.NullOr(Schema.Literals(LOCALES)),
  /** Whether the action starts running when pressed, ended by a Finish button in the body. */
  runsAction: Schema.Boolean,
  /** Whether the action closes the dialog, which then stays in its exit. */
  closesOnAction: Schema.Boolean,
});

type ConfirmOptions = typeof ConfirmProps.Type;

const DEFAULTS: ConfirmOptions = {
  variant: "destructive",
  isActionDisabled: false,
  inForm: false,
  composed: false,
  bodyFocus: false,
  cancelLabel: null,
  locale: null,
  provider: null,
  runsAction: false,
  closesOnAction: false,
};

/**
 * A Fuse alert dialog whose open state lives in the model. It prints the close reasons, the
 * actions, the form's submits and a checkpoint, so a test reads what each input sent.
 */
const Confirm = Html.component({
  name: "Confirm",
  props: ConfirmProps,
  model: Schema.Struct({
    open: Schema.Boolean,
    closes: Schema.Array(Schema.String),
    actions: Schema.Finite,
    submits: Schema.Finite,
    checked: Schema.Boolean,
    performing: Schema.Boolean,
    relabeled: Schema.Boolean,
  }),
  message: ConfirmMessage,
}).make({
  init: () => ({
    open: false,
    closes: [],
    actions: 0,
    submits: 0,
    checked: false,
    performing: false,
    relabeled: false,
  }),
  update: {
    RequestedOpen: ($) => $.evolve({ open: () => true }),
    RequestedClose: ($, { reason }) => $.evolve({ open: () => false, closes: (all) => [...all, reason] }),
    Acted: ($) =>
      $.evolve({
        open: (open) => open && !$.props.closesOnAction,
        actions: (count) => count + 1,
        performing: (performing) => performing || $.props.runsAction,
      }),
    Submitted: ($) => $.evolve({ open: () => true, submits: (count) => count + 1 }),
    Checked: ($) => $.evolve({ checked: () => true }),
    Finished: ($) => $.evolve({ performing: () => false }),
    Relabeled: ($) => $.evolve({ relabeled: () => true }),
  },
  view: (h, model) => {
    const props = h.props;
    const dialog = AlertDialog(h, {
      props: { open: model.open, holdExit: props.closesOnAction },
      locale: props.locale ?? undefined,
      isPerformingAction: model.performing,
      onEmit: {
        RequestedOpen: () => ConfirmMessage.RequestedOpen(),
        RequestedClose: ({ reason }) => ConfirmMessage.RequestedClose({ reason }),
        Settled: () => undefined,
      },
      view: (alert) =>
        h.div.children(
          props.inForm ? null : alert.trigger(h.button).children("Delete order"),
          props.composed
            ? alert.portal(h.div)?.children(
                alert.backdrop(h.div, { backdropBlur: false }),
                alert.popup(h.div).children(
                  alert.title(h.h2).children(TITLE),
                  alert.description(h.p).children(BODY),
                  Button(h, {
                    element: alert.initialFocus(h.button),
                    onPress: ConfirmMessage.Acted(),
                  }).children(ACTION),
                  alert.close(h.button).children("Not now")
                )
              )
            : alert.content(
                {
                  title: TITLE,
                  actionLabel: ACTION,
                  variant: props.variant,
                  isActionDisabled: props.isActionDisabled,
                  cancelLabel: model.relabeled ? "Keep order" : (props.cancelLabel ?? undefined),
                  onAction: ConfirmMessage.Acted(),
                },
                props.bodyFocus
                  ? alert.initialFocus(h.span.attr("tabindex", "-1")).children("Custom focus target")
                  : null,
                BODY,
                props.runsAction
                  ? h.button.attr("type", "button").on("click", ConfirmMessage.Finished()).children("Finish")
                  : null
              )
        ),
    });
    const scene = props.inForm
      ? Form(h, {
          onEmit: { Submitted: () => ConfirmMessage.Submitted() },
          view: (form) =>
            form
              .root(h.form.attr("aria-label", "Payment"))
              .children(
                h.input.attrs({ "aria-label": "Amount", name: "amount" }),
                h.button.attr("type", "submit").children("Send"),
                dialog
              ),
        })
      : h.div.children(h.button.attr("type", "button").children("Behind"), dialog);
    // F2 anywhere in the scene, the open popup included, gives Cancel its own label.
    const body = h.div
      .on("keyup", ({ key }) => (key === "F2" ? ConfirmMessage.Relabeled() : undefined))
      .children(
        scene,
        h.button
          .attr("type", "button")
          .on("click", () => ConfirmMessage.Checked())
          .children("Checkpoint"),
        h.output
          .attr("aria-label", "Record")
          .children(
            `${model.checked ? "Checked" : "Pending"} closes=${model.closes.join(",")} actions=${String(model.actions)} submits=${String(model.submits)}`
          )
      );
    return props.provider === null
      ? body
      : LocaleProvider(h, { props: { locale: props.provider }, view: () => body });
  },
});

const TransferMessage = UiSchema.TaggedEnum({ Started: {}, ClosedDetails: {}, ClosedAlert: {} });

const Transfer = Html.component({
  name: "Transfer",
  model: Schema.Struct({ alert: Schema.Boolean, details: Schema.Boolean, pending: Schema.Boolean }),
  message: TransferMessage,
}).make({
  init: () => ({ alert: true, details: true, pending: false }),
  update: {
    Started: ($) => $.evolve({ alert: () => true, pending: () => true }),
    ClosedDetails: ($) => $.evolve({ details: () => false }),
    ClosedAlert: ($) => $.evolve({ alert: () => false }),
  },
  view: (h, model) =>
    h.div.children(
      AlertDialog(h, {
        props: { open: model.alert, holdExit: true },
        isPerformingAction: model.pending,
        onEmit: (event) => (event._tag === "RequestedClose" ? TransferMessage.ClosedAlert() : undefined),
        view: (alert) =>
          h.div.children(
            alert
              .portal(h.div)
              ?.children(
                alert.backdrop(h.div),
                alert
                  .popup(h.div.key(model.pending ? "pending" : "ready"))
                  .children(
                    alert.title(h.h2).children("Confirm transfer"),
                    model.pending ? "Transferring" : "Ready"
                  )
              )
          ),
      }),
      Dialog(h, {
        props: { open: model.details },
        onEmit: (event) => (event._tag === "RequestedClose" ? TransferMessage.ClosedDetails() : undefined),
        view: (dialog) =>
          h.div.children(
            dialog.content(
              {},
              dialog.title(h.h2).children("Transfer details"),
              h.button
                .attr("type", "button")
                .on("click", TransferMessage.ClosedAlert())
                .children("Begin alert exit"),
              h.button
                .attr("type", "button")
                .on("click", TransferMessage.Started())
                .children("Authorize transfer")
            )
          ),
      })
    ),
});

const mount = (options: Partial<ConfirmOptions> = {}) =>
  mountEffect((container, key) =>
    BrowserHost.mount(Confirm, { ...DEFAULTS, ...options }, container, { key })
  );

async function open(): Promise<HTMLElement> {
  await userEvent.click(page.getByRole("button", { name: "Delete order", exact: true }));
  return popup();
}

async function popup(): Promise<HTMLElement> {
  const dialog = page.getByRole("alertdialog", { name: TITLE });
  await expect.element(dialog).toBeInTheDocument();
  const element = dialog.element();
  if (!(element instanceof HTMLElement)) throw new Error("Expected the popup");
  return element;
}

/**
 * The record once every message sent so far has landed. A later message marks that moment: the
 * checkpoint's press while the dialog is closed or closing, or Escape while it is open, since the
 * modal makes the checkpoint inert. Escape then adds `escape-key` to the closes it prints.
 */
async function record(): Promise<string> {
  const open = page.getByRole("alertdialog").query()?.hasAttribute("data-open") === true;
  if (open) await userEvent.keyboard("{Escape}");
  else await userEvent.click(page.getByRole("button", { name: "Checkpoint" }));
  // Found by its label, not its role: the open modal takes the page out of the accessibility tree.
  const output = document.querySelector('output[aria-label="Record"]');
  if (output === null) throw new Error("Expected the record");
  await vi.waitFor(() => {
    expect(output.textContent).toMatch(open ? /escape-key actions/ : /^Checked/);
  });
  return output.textContent;
}

const named = (name: string) => page.getByRole("button", { name, exact: true });

describe("AlertDialog", () => {
  it("opens in the top layer as an alertdialog named by its title and described by its body, and passes axe", async () => {
    const { host } = mount();
    const dialog = await open();
    expect(dialog.getAttribute("data-slot")).toBe("dialog-content");
    expect(dialog.closest('[data-slot="dialog-portal"]')?.matches(":popover-open")).toBe(true);
    expect(page.getByRole("dialog").query()).toBeNull();
    await expect.element(page.getByRole("alertdialog")).toHaveAccessibleDescription(BODY);
    await assertNoAxeViolations(host);
    await assertNoAxeViolations(dialog);
  });

  it("focuses Cancel for a destructive confirmation, keeps Tab inside, and returns focus on Escape", async () => {
    mount();
    const dialog = await open();
    await expect.element(named("Cancel")).toHaveFocus();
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
    await userEvent.keyboard("{Escape}");
    await vi.waitFor(() => {
      expect(page.getByRole("alertdialog").query()).toBeNull();
    });
    await expect.element(named("Delete order")).toHaveFocus();
    expect(await record()).toBe("Checked closes=escape-key actions=0 submits=0");
  });

  it("sends nothing on a press on the scrim", async () => {
    mount();
    const dialog = await open();
    const scrim = document.querySelector('[data-slot="dialog-overlay"]');
    if (!(scrim instanceof HTMLElement)) throw new Error("Expected the scrim");
    // The corner sits clear of the centered popup, so the pointer lands on the scrim.
    await userEvent.click(scrim, { position: { x: 2, y: 2 } });
    expect(dialog.hasAttribute("data-open")).toBe(true);
    // Escape's close is the first: the press on the scrim sent none before it.
    expect(await record()).toBe("Pending closes=escape-key actions=0 submits=0");
  });

  it.each([
    ["the action for a neutral confirmation", { variant: "neutral" }, () => named(ACTION)],
    [
      "Cancel for a neutral confirmation whose action is disabled",
      { variant: "neutral", isActionDisabled: true },
      () => named("Cancel"),
    ],
    [
      "an element the body marks with initialFocus over the variant's",
      { bodyFocus: true },
      () => page.getByText("Custom focus target", { exact: true }),
    ],
  ] as const)("focuses %s", async (_label, options, target) => {
    mount(options);
    await open();
    await expect.element(target()).toHaveFocus();
  });

  it("sends the action's message and stays open, and closes from Cancel with close-press", async () => {
    mount();
    await open();
    await userEvent.click(named(ACTION));
    expect((await popup()).hasAttribute("data-open")).toBe(true);
    await userEvent.click(named("Cancel"));
    await vi.waitFor(() => {
      expect(page.getByRole("alertdialog").query()).toBeNull();
    });
    expect(await record()).toBe("Checked closes=close-press actions=1 submits=0");
  });

  it("sends the action's message once when a second press lands while the dialog closes", async () => {
    mount({ closesOnAction: true });
    const dialog = await open();
    const action = named(ACTION).element();
    await userEvent.click(action);
    await expect.element(dialog).toHaveAttribute("data-closed");
    // Enter's click on the action, whose focus the browser clears only on the next frame.
    action.dispatchEvent(new MouseEvent("click", { bubbles: true, cancelable: true }));
    expect(await record()).toBe("Checked closes= actions=1 submits=0");
  });

  it("disables the action natively and leaves Cancel enabled", async () => {
    mount({ isActionDisabled: true });
    await open();
    await expect.element(named(ACTION)).toBeDisabled();
    await expect.element(named("Cancel")).toBeEnabled();
  });

  it("shows the action pending and holds Cancel focusable but disabled while its action runs", async () => {
    mount({ runsAction: true });
    await open();
    await userEvent.click(named(ACTION));
    const action = named(ACTION).element();
    const cancel = named("Cancel").element();
    await expect.element(named(ACTION)).toHaveAttribute("data-pending", "true");
    // Both stay focusable and are blocked through aria-disabled, as in React Fuse.
    for (const button of [action, cancel]) {
      expect(button.hasAttribute("disabled")).toBe(false);
      expect(button.getAttribute("aria-disabled")).toBe("true");
    }
    expect(action.getAttribute("aria-busy")).toBe("true");
    expect(cancel.hasAttribute("aria-busy")).toBe(false);
    await expect.element(named(ACTION)).toHaveFocus();
    await userEvent.keyboard("{Shift>}{Tab}{/Shift}");
    await expect.element(named("Cancel")).toHaveFocus();
  });

  it("closes the dialog above on Escape after the alert reopens with a new pending popup", async () => {
    mountEffect((container, key) => BrowserHost.mount(Transfer, {}, container, { key }));
    const details = page.getByRole("dialog", { name: "Transfer details" });
    await expect.element(details).toHaveAttribute("data-open");
    // The upper dialog keeps the alert out of the accessibility tree until it closes.
    const alert = () => document.querySelector('[role="alertdialog"]');
    await userEvent.click(named("Begin alert exit"));
    await expect.poll(() => alert()?.hasAttribute("data-ending-style")).toBe(true);
    const original = alert();
    await userEvent.click(named("Authorize transfer"));
    await expect.poll(() => alert()?.textContent).toContain("Transferring");
    expect(original?.isConnected).toBe(false);
    await expect.element(details).toHaveAttribute("data-open");
    await userEvent.keyboard("{Escape}");
    await expect.poll(() => details.query()?.hasAttribute("data-open") ?? false).toBe(false);
    await expect
      .element(page.getByRole("alertdialog", { name: "Confirm transfer" }))
      .toHaveAttribute("data-open");
  });

  it("keeps the alert open when the action finishes before the kit delivers Escape", async () => {
    // Yield during the kit's Escape delivery. Finish updates the consumer in the same turn,
    // before the kit can ask it to close. Drain the scheduler before reading the result.
    const scheduler = HtmlScheduler.make();
    mountEffect((container, key) =>
      BrowserHost.mount(Confirm, { ...DEFAULTS, runsAction: true }, container, { key }).pipe(
        Layer.provide(Layer.succeed(Scheduler.Scheduler, scheduler)),
        Layer.provide(Layer.succeed(Scheduler.MaxOpsBeforeYield, 2))
      )
    );
    const dialog = await open();
    await userEvent.click(named(ACTION));
    await expect.element(named(ACTION)).toHaveAttribute("data-pending", "true");
    const finish = named("Finish").element();
    if (!(finish instanceof HTMLElement)) throw new Error("Expected Finish");
    const dispatcher = scheduler.makeDispatcher();
    dispatcher.flush();
    const escape = new KeyboardEvent("keydown", { key: "Escape", bubbles: true, cancelable: true });
    dialog.dispatchEvent(escape);
    finish.click();
    dispatcher.flush();
    await expect.element(named(ACTION)).not.toHaveAttribute("data-pending");
    dispatcher.flush();
    expect(escape.defaultPrevented).toBe(true);
    expect(dialog.isConnected).toBe(true);
    expect(dialog.getAttribute("data-open"), "held open while the action ran").toBe("");
  });

  it.each([
    ["Escape", () => userEvent.keyboard("{Escape}")],
    // Forced: Playwright waits for an aria-disabled button to enable, and the press must land.
    ["Cancel", () => userEvent.click(named("Cancel"), { force: true })],
  ] as const)(
    "ignores %s while its action runs and closes on Escape once it ends",
    async (_label, dismiss) => {
      mount({ runsAction: true });
      const dialog = await open();
      await userEvent.click(named(ACTION));
      await expect.element(named(ACTION)).toHaveAttribute("data-pending", "true");
      await dismiss();
      expect(dialog.isConnected && dialog.hasAttribute("data-open")).toBe(true);
      // A result that arrives ends the action without moving focus.
      const finish = named("Finish").element();
      if (!(finish instanceof HTMLElement)) throw new Error("Expected Finish");
      finish.click();
      await expect.element(named(ACTION)).not.toHaveAttribute("data-pending");
      await userEvent.keyboard("{Escape}");
      await vi.waitFor(() => {
        expect(page.getByRole("alertdialog").query()).toBeNull();
      });
      // Escape's close is the only one: the dismissal while the action ran sent none.
      expect(await record()).toBe("Checked closes=escape-key actions=1 submits=0");
    }
  );

  it("names Cancel from the nearest LocaleProvider in every locale, and draws no corner close button", async () => {
    for (const provider of LOCALES) {
      const { stop } = mount({ provider });
      await open();
      await expect.element(named(CANCEL_COPY[provider])).toBeInTheDocument();
      expect(named(CLOSE_COPY[provider]).query(), provider).toBeNull();
      await stop();
    }
  });

  it.each([
    ["the locale option over the provider's", { locale: "fi-FI", provider: "nb-NO" }, "Peruuta"],
    ["cancelLabel over both", { cancelLabel: "Keep it", locale: "fi-FI", provider: "nb-NO" }, "Keep it"],
    ["en-US with neither", {}, "Cancel"],
  ] as const)("names Cancel with %s", async (_label, options, name) => {
    mount(options);
    await open();
    await expect.element(named(name)).toBeInTheDocument();
  });

  it.each([
    ["destructive", "Cancel"],
    ["neutral", ACTION],
  ] as const)(
    "ignores the repeats of the Enter that opened a %s dialog in a form, and takes a fresh press on %s",
    async (variant, focused) => {
      mount({ variant, inForm: true });
      page.getByRole("textbox", { name: "Amount" }).element().focus();
      await whileKeyHeld("Enter", async (repeat) => {
        await expect.element(named(focused)).toHaveFocus();
        for (let press = 0; press < 3; press += 1) await repeat();
      });
      expect((await popup()).hasAttribute("data-open")).toBe(true);

      // A repeat that pressed Cancel would have closed the dialog, and this Enter would land on the
      // field and submit again; one that pressed the action would count more than one action.
      // Cancel and the action are `type="button"`, so neither submits the form around them.
      await userEvent.keyboard("{Enter}");
      if (variant === "destructive")
        await vi.waitFor(() => {
          expect(page.getByRole("alertdialog").query()).toBeNull();
        });
      expect(await record()).toBe(
        variant === "destructive"
          ? "Checked closes=close-press actions=0 submits=1"
          : "Pending closes=escape-key actions=1 submits=1"
      );
    }
  );

  it("keeps focus on Cancel when a cancel label arrives while the dialog is open", async () => {
    mount();
    await open();
    const cancel = page.getByRole("button", { name: "Cancel", exact: true });
    await expect.element(cancel).toHaveFocus();
    const button = cancel.element();
    await userEvent.keyboard("{F2}");
    const kept = page.getByRole("button", { name: "Keep order", exact: true });
    await expect.element(kept).toHaveFocus();
    expect(kept.element()).toBe(button);
  });

  // React Fuse's `AlertDialog.Content` writes these slots on the portal, scrim, popup, title and
  // description, centers its popup in the viewport, and its `backdropBlur={false}` drops the
  // scrim's blur. React Fuse's `Dialog.Close` writes `dialog-close`.
  it("draws the slots of content on an alert dialog composed from its parts, with an unblurred scrim", async () => {
    mount({ composed: true });
    const dialog = await open();
    expect(dialog.getAttribute("data-slot")).toBe("dialog-content");
    expect(getComputedStyle(dialog).position).toBe("fixed");
    expect(dialog.closest('[data-slot="dialog-portal"]')?.matches(":popover-open")).toBe(true);
    expect(named("Not now").element().getAttribute("data-slot")).toBe("dialog-close");
    expect(dialog.querySelector("h2")?.getAttribute("data-slot")).toBe("dialog-title");
    expect(dialog.querySelector("p")?.getAttribute("data-slot")).toBe("dialog-description");
    const overlay = document.querySelector('[data-slot="dialog-overlay"]');
    if (overlay === null) throw new Error("Expected the scrim");
    expect(getComputedStyle(overlay).backdropFilter).toBe("none");
  });

  it("ignores the Enter repeat that opened a composed alert dialog", async () => {
    mount({ inForm: true, composed: true, variant: "neutral" });
    page.getByRole("textbox", { name: "Amount" }).element().focus();
    await whileKeyHeld("Enter", async (repeat) => {
      await expect.element(named(ACTION)).toHaveFocus();
      await repeat();
    });
    const output = document.querySelector('output[aria-label="Record"]');
    expect(output?.textContent).toBe("Pending closes= actions=0 submits=1");
    await userEvent.keyboard("{Enter}");
    expect(output?.textContent).toBe("Pending closes= actions=1 submits=1");
  });
});
