import * as Effect from "effect/Effect";
import * as Schema from "effect/Schema";
import * as BrowserHost from "effect/ui/html/BrowserHost";
import * as Html from "effect/ui/html/Html";
import * as Mount from "effect/ui/Mount";
import * as UiSchema from "effect/ui/UiSchema";
import { describe, expect, it, vi } from "vitest";
import { page, userEvent } from "vitest/browser";

import { assertNoAxeViolations } from "../../fuse/test/axe.ts";
import { whileKeyHeld } from "../../fuse/test/key-hold.ts";
import { expectVisuallyHidden } from "../../fuse/test/visually-hidden.ts";
import "../dist/styles.css";
import "../dist/themes.css";
import { ConfirmButton } from "../src/confirm-button";
import { Dialog } from "../src/dialog";
import { mountEffect } from "./mount";

// Expectations come from React Fuse's confirm-button.browser.test.tsx: the first press arms, the
// second confirms once, Escape and leaving disarm, an armed button inside a dialog takes the first
// Escape, the label swap survives page translation, text runs lay out as one, and the armed name is
// announced. The model here owns `armed`, so the record prints what each input sent.

const ConfirmMessage = UiSchema.TaggedEnum({
  Armed: {},
  Confirmed: {},
  Disarmed: {},
  Blocked: {},
  RequestedDialog: { open: Schema.Boolean },
});

const ConfirmProps = Schema.Struct({
  /** What `armedChildren` is: text, an element, or left out. */
  armedChildren: Schema.Literals(["text", "element", "none"]),
  armedAriaLabel: Schema.NullOr(Schema.String),
  /** The button's own `aria-label`. */
  ariaLabel: Schema.NullOr(Schema.String),
  /** Whether the button sits in a Dialog, opened from its "Open" trigger. */
  inDialog: Schema.Boolean,
  /** What a press on Block turns on. The model keeps `armed` as it is, to show the derived state. */
  block: Schema.Literals(["disabled", "pending"]),
  /** Button's `wrap`, passed through. */
  wrap: Schema.Boolean,
});

type ConfirmOptions = typeof ConfirmProps.Type;

const DEFAULTS: ConfirmOptions = {
  armedChildren: "text",
  armedAriaLabel: null,
  ariaLabel: null,
  inDialog: false,
  block: "disabled",
  wrap: false,
};

const Confirm = Html.component({
  name: "Confirm",
  props: ConfirmProps,
  model: Schema.Struct({
    armed: Schema.Boolean,
    blocked: Schema.Boolean,
    dialog: Schema.Boolean,
    confirms: Schema.Finite,
    disarms: Schema.Finite,
    arms: Schema.Finite,
  }),
  message: ConfirmMessage,
}).make({
  init: () => ({ armed: false, blocked: false, dialog: false, confirms: 0, disarms: 0, arms: 0 }),
  update: {
    Armed: ($) => $.evolve({ armed: () => true, arms: (count) => count + 1 }),
    Confirmed: ($) => $.evolve({ armed: () => false, confirms: (count) => count + 1 }),
    Disarmed: ($) => $.evolve({ armed: () => false, disarms: (count) => count + 1 }),
    Blocked: ($) => $.evolve({ blocked: (blocked) => !blocked }),
    RequestedDialog: ($, { open }) => $.evolve({ dialog: () => open }),
  },
  view: (h, model) => {
    const props = h.props;
    const named = ConfirmButton(h, {
      element: props.ariaLabel === null ? undefined : h.button.attr("aria-label", props.ariaLabel),
      armed: model.armed,
      onArm: ConfirmMessage.Armed(),
      onConfirm: ConfirmMessage.Confirmed(),
      onDisarm: ConfirmMessage.Disarmed(),
      variant: "destructive",
      wrap: props.wrap,
      pending: props.block === "pending" && model.blocked,
      props: { disabled: props.block === "disabled" && model.blocked },
      children: "Delete",
      armedChildren:
        props.armedChildren === "text"
          ? "Confirm delete"
          : props.armedChildren === "element"
            ? h.strong.key("armed").children("Confirm delete")
            : undefined,
      armedAriaLabel: props.armedAriaLabel ?? undefined,
    });
    const record = h.output
      .attr("aria-label", "Record")
      .children(
        `armed=${String(model.armed)} confirms=${String(model.confirms)} disarms=${String(model.disarms)}`
      );
    const arms = h.output.attr("aria-label", "Arms").children(String(model.arms));
    const block = h.button.attr("type", "button").on("click", ConfirmMessage.Blocked()).children("Block");
    if (!props.inDialog)
      return h.div.children(named, h.button.attr("type", "button").children("After"), block, record, arms);
    return h.div.children(
      Dialog(h, {
        props: { open: model.dialog },
        onEmit: {
          RequestedOpen: () => ConfirmMessage.RequestedDialog({ open: true }),
          RequestedClose: () => ConfirmMessage.RequestedDialog({ open: false }),
          Settled: () => undefined,
        },
        view: (dialog) =>
          h.div.children(
            dialog.trigger(h.button).children("Open"),
            dialog.content({}, dialog.title(h.h2).children("Remove meter"), named)
          ),
      }),
      record
    );
  },
});

const mount = (options: Partial<ConfirmOptions> = {}) =>
  mountEffect((container, key) =>
    BrowserHost.mount(Confirm, { ...DEFAULTS, ...options }, container, { key })
  );

/** The button named `name`, once it is drawn. */
async function buttonNamed(name: string): Promise<HTMLElement> {
  const button = page.getByRole("button", { name, exact: true });
  await expect.element(button).toBeInTheDocument();
  const element = button.element();
  if (!(element instanceof HTMLElement)) throw new Error(`Expected a button named ${name}`);
  return element;
}

/** The record, found by its label: an open modal takes the page out of the accessibility tree. */
const record = (): string => document.querySelector('output[aria-label="Record"]')?.textContent ?? "";

/** What the button shows, without the visually hidden live region. */
const visibleLabel = (button: HTMLElement): string =>
  [...button.childNodes]
    .filter((node) => !(node instanceof HTMLElement && node.hasAttribute("aria-live")))
    .map((node) => node.textContent)
    .join("");

/** Replaces every text node of the label with nested `<font>`s, as Chrome's page translation does. */
function translateLabel(button: HTMLElement): void {
  const walker = document.createTreeWalker(button, NodeFilter.SHOW_TEXT);
  const labels: Array<Node> = [];
  for (let node = walker.nextNode(); node !== null; node = walker.nextNode()) {
    if (node.parentElement?.closest("[aria-live]") === null) labels.push(node);
  }
  for (const label of labels) {
    const translated = document.createElement("font");
    translated.innerHTML = "<font>Oversatt</font>";
    label.parentNode?.replaceChild(translated, label);
  }
}

/** A ConfirmButton whose label is interpolated, `["Delete ", "3", " items"]`. */
const Interpolated = Html.component({
  name: "Interpolated",
  model: Schema.Struct({}),
  message: ConfirmMessage,
}).make({
  init: () => ({}),
  update: {
    Armed: ($) => $.model,
    Confirmed: ($) => $.model,
    Disarmed: ($) => $.model,
    Blocked: ($) => $.model,
    RequestedDialog: ($) => $.model,
  },
  view: (h) =>
    ConfirmButton(h, {
      armed: false,
      onArm: ConfirmMessage.Armed(),
      onConfirm: ConfirmMessage.Confirmed(),
      onDisarm: ConfirmMessage.Disarmed(),
      children: ["Delete ", String(3), " items"],
    }),
});

const SubmitMessage = UiSchema.TaggedEnum({ Armed: {}, Confirmed: {}, Disarmed: {}, Submitted: {} });

/** A submit ConfirmButton in a form that counts its submits, focusable once it is disabled. */
const SubmitForm = Html.component({
  name: "SubmitForm",
  model: Schema.Struct({ armed: Schema.Boolean, confirms: Schema.Finite, submits: Schema.Finite }),
  message: SubmitMessage,
}).make({
  init: () => ({ armed: false, confirms: 0, submits: 0 }),
  update: {
    Armed: ($) => $.evolve({ armed: () => true }),
    Confirmed: ($) => $.evolve({ armed: () => false, confirms: (count) => count + 1 }),
    Disarmed: ($) => $.evolve({ armed: () => false }),
    Submitted: ($) => $.evolve({ submits: (count) => count + 1 }),
  },
  view: (h, model) =>
    h.form
      .attr("aria-label", "Removal")
      .on("submit", () => SubmitMessage.Submitted(), { preventDefault: true })
      .children(
        h.input.attr("aria-label", "Name"),
        ConfirmButton(h, {
          armed: model.armed,
          onArm: SubmitMessage.Armed(),
          onConfirm: SubmitMessage.Confirmed(),
          onDisarm: SubmitMessage.Disarmed(),
          props: { type: "submit", focusableWhenDisabled: true },
          children: "Delete",
          armedChildren: "Confirm delete",
        }),
        h.output
          .attr("aria-label", "Record")
          .children(`confirms=${String(model.confirms)} submits=${String(model.submits)}`)
      ),
});

const LayeredMessage = UiSchema.TaggedEnum({
  Armed: {},
  Confirmed: {},
  Disarmed: {},
  Submitted: {},
  Settled: {},
  Clicked: {},
  Mounted: {},
});

/** The consumer's own mount on the button's element, which reports each time it runs. */
const MarkMounted = Mount.make("Test.MarkMounted", {}, () => Effect.succeed(LayeredMessage.Mounted()));

/**
 * A submit ConfirmButton whose element carries the consumer's own click handler and mount. The
 * confirming press starts the action, which leaves the button pending until Settle. The record counts
 * the mount's runs, so an element the button replaces counts twice.
 */
const Layered = Html.component({
  name: "Layered",
  model: Schema.Struct({
    armed: Schema.Boolean,
    pending: Schema.Boolean,
    submits: Schema.Finite,
    clicks: Schema.Finite,
    mounts: Schema.Finite,
  }),
  message: LayeredMessage,
}).make({
  init: () => ({ armed: false, pending: false, submits: 0, clicks: 0, mounts: 0 }),
  update: {
    Armed: ($) => $.evolve({ armed: () => true }),
    Confirmed: ($) => $.evolve({ armed: () => false, pending: () => true }),
    Disarmed: ($) => $.evolve({ armed: () => false }),
    Submitted: ($) => $.evolve({ submits: (count) => count + 1 }),
    Settled: ($) => $.evolve({ pending: () => false }),
    Clicked: ($) => $.evolve({ clicks: (count) => count + 1 }),
    Mounted: ($) => $.evolve({ mounts: (count) => count + 1 }),
  },
  view: (h, model) =>
    h.form
      .attr("aria-label", "Removal")
      .on("submit", () => LayeredMessage.Submitted(), { preventDefault: true })
      .children(
        ConfirmButton(h, {
          element: h.button.on("click", LayeredMessage.Clicked()).onMount(MarkMounted()),
          armed: model.armed,
          pending: model.pending,
          onArm: LayeredMessage.Armed(),
          onConfirm: LayeredMessage.Confirmed(),
          onDisarm: LayeredMessage.Disarmed(),
          props: { type: "submit" },
          children: "Delete",
          armedChildren: "Confirm delete",
        }),
        h.button.attr("type", "button").on("click", LayeredMessage.Settled()).children("Settle"),
        h.output
          .attr("aria-label", "Record")
          .children(
            `armed=${String(model.armed)} pending=${String(model.pending)} submits=${String(model.submits)} clicks=${String(model.clicks)} mounts=${String(model.mounts)}`
          )
      ),
});

describe("ConfirmButton", () => {
  // Oracle: the `wrap` JSDoc on Button's options, which ConfirmButton's options take, so the
  // button writes its `data-wrap`.
  it("passes wrap to its Button", async () => {
    mount({ wrap: true });
    const button = await buttonNamed("Delete");
    expect(button.getAttribute("data-wrap")).toBe("true");
  });

  it.each([
    ["the pointer", (button: HTMLElement) => userEvent.click(button)],
    [
      "Enter",
      async (button: HTMLElement) => {
        button.focus();
        await userEvent.keyboard("{Enter}");
      },
    ],
    [
      "Space",
      async (button: HTMLElement) => {
        button.focus();
        await userEvent.keyboard(" ");
      },
    ],
  ] as const)("arms on the first press and confirms once on the second, from %s", async (_input, press) => {
    const { host } = mount();
    const resting = await buttonNamed("Delete");
    expect(resting.hasAttribute("data-armed")).toBe(false);
    await press(resting);
    const armed = await buttonNamed("Confirm delete");
    expect(armed.getAttribute("data-armed")).toBe("true");
    expect(record()).toBe("armed=true confirms=0 disarms=0");
    await assertNoAxeViolations(host);
    await press(armed);
    await expect
      .element(page.getByRole("button", { name: "Delete", exact: true }))
      .not.toHaveAttribute("data-armed");
    expect(record()).toBe("armed=false confirms=1 disarms=0");
    await press(await buttonNamed("Delete"));
    await expect
      .element(page.getByRole("button", { name: "Confirm delete", exact: true }))
      .toBeInTheDocument();
    expect(record()).toBe("armed=true confirms=1 disarms=0");
  });

  it.each([
    ["Escape", () => userEvent.keyboard("{Escape}")],
    ["leaving it", () => userEvent.keyboard("{Tab}")],
  ] as const)("disarms on %s without confirming", async (_input, leave) => {
    mount();
    await userEvent.click(await buttonNamed("Delete"));
    await buttonNamed("Confirm delete");
    await leave();
    await expect
      .element(page.getByRole("button", { name: "Delete", exact: true }))
      .not.toHaveAttribute("data-armed");
    expect(record()).toBe("armed=false confirms=0 disarms=1");
  });

  it("arms once on a held Enter, so the key's auto-repeat never confirms", async () => {
    mount();
    (await buttonNamed("Delete")).focus();
    await whileKeyHeld("Enter", async (repeat) => {
      await expect.poll(record).toBe("armed=true confirms=0 disarms=0");
      for (let press = 0; press < 3; press += 1) await repeat();
    });
    await expect.poll(record).toBe("armed=true confirms=0 disarms=0");
    expect(page.getByRole("status", { name: "Arms" }).element().textContent).toBe("1");
    await userEvent.keyboard("{Enter}");
    await expect.poll(record).toBe("armed=false confirms=1 disarms=0");
  });

  it("sends nothing for a held Enter while pending", async () => {
    mount({ block: "pending" });
    await userEvent.click(await buttonNamed("Block"));
    const button = await buttonNamed("Delete");
    await expect.element(button).toHaveAttribute("aria-busy", "true");
    button.focus();
    await whileKeyHeld("Enter", async (repeat) => {
      for (let press = 0; press < 3; press += 1) await repeat();
    });
    await userEvent.click(await buttonNamed("Block"));
    await expect.element(button).not.toHaveAttribute("aria-busy");
    expect(record()).toBe("armed=false confirms=0 disarms=0");
  });

  it("requires a fresh Enter to confirm an implicit form submission", async () => {
    mountEffect((container, key) => BrowserHost.mount(SubmitForm, {}, container, { key }));
    await userEvent.click(page.getByRole("textbox", { name: "Name" }));
    await whileKeyHeld("Enter", async (repeat) => {
      await buttonNamed("Confirm delete");
      await repeat();
    });
    expect(record()).toBe("confirms=0 submits=0");
    await userEvent.keyboard("{Enter}");
    await expect.poll(record).toBe("confirms=1 submits=1");
  });

  it("submits its form only on the confirming press when it is a submit button that stays focusable while disabled", async () => {
    mountEffect((container, key) => BrowserHost.mount(SubmitForm, {}, container, { key }));
    await userEvent.click(await buttonNamed("Delete"));
    const armed = await buttonNamed("Confirm delete");
    expect(record()).toBe("confirms=0 submits=0");
    await userEvent.click(armed);
    await expect.poll(record).toBe("confirms=1 submits=1");
  });

  it("disarms on the first Escape inside a Dialog and closes the Dialog on the second", async () => {
    mount({ inDialog: true });
    await userEvent.click(await buttonNamed("Open"));
    await userEvent.click(await buttonNamed("Delete"));
    await buttonNamed("Confirm delete");
    await userEvent.keyboard("{Escape}");
    await buttonNamed("Delete");
    // The record has landed, and the dialog stays open: a closing one keeps its element until its
    // exit ends, so its state is read from `data-open`.
    expect(record()).toBe("armed=false confirms=0 disarms=1");
    expect(page.getByRole("dialog").element().hasAttribute("data-open")).toBe(true);
    await userEvent.keyboard("{Escape}");
    await vi.waitFor(() => {
      expect(page.getByRole("dialog").query()).toBeNull();
    });
  });

  it.each(["text", "element"] as const)(
    "arms to %s armedChildren and disarms back to the resting label on a page that translation rewrote",
    async (armedChildren) => {
      mount({ armedChildren });
      const button = await buttonNamed("Delete");
      translateLabel(button);
      await userEvent.click(button);
      await expect.element(button).toHaveAttribute("data-armed", "true");
      expect(button.isConnected).toBe(true);
      expect(visibleLabel(button)).toBe("Confirm delete");
      translateLabel(button);
      await userEvent.keyboard("{Escape}");
      await expect.element(button).not.toHaveAttribute("data-armed");
      expect(visibleLabel(button)).toBe("Delete");
    }
  );

  it.each([
    [
      "armedAriaLabel over text armedChildren and the button's aria-label",
      "Really delete",
      "text",
      "Really delete",
    ],
    ["text armedChildren over the button's aria-label", null, "text", "Confirm delete"],
    ["the button's aria-label when armedChildren is an element", null, "element", "Delete row"],
  ] as const)("announces %s", async (_case, armedAriaLabel, armedChildren, announced) => {
    mount({ armedAriaLabel, armedChildren, ariaLabel: "Delete row" });
    await userEvent.click(await buttonNamed("Delete row"));
    const armed = await buttonNamed(announced);
    await expect.element(armed).toHaveAttribute("data-armed", "true");
    expect(armed.getAttribute("aria-label")).toBe(announced);
    const live = armed.querySelector("[aria-live]");
    if (live === null) throw new Error("Expected the live region");
    expectVisuallyHidden(live, "announcement");
    expect(live.getAttribute("aria-live")).toBe("polite");
    expect(live.textContent).toBe(announced);
    await userEvent.keyboard("{Escape}");
    const restored = await buttonNamed("Delete row");
    await expect.element(restored).not.toHaveAttribute("data-armed");
    expect(restored.querySelector("[aria-live]")).toBeNull();
  });

  it.each(["disabled", "pending"] as const)(
    "draws disarmed and ignores presses while %s, whatever the model's armed says",
    async (block) => {
      mount({ block });
      await userEvent.click(await buttonNamed("Delete"));
      const button = await buttonNamed("Confirm delete");
      const blocker = page.getByRole("button", { name: "Block" }).element();
      if (!(blocker instanceof HTMLElement)) throw new Error("Expected Block");
      blocker.click();
      await expect.element(button).not.toHaveAttribute("data-armed");
      expect(visibleLabel(button)).toBe("Delete");
      button.click();
      blocker.click();
      // The model kept `armed`, and the press while blocked sent nothing.
      await expect.element(button).toHaveAttribute("data-armed", "true");
      expect(record()).toBe("armed=true confirms=0 disarms=0");
    }
  );

  // Button spaces its flex items with a gap, so a label split into several spans comes out wider
  // than one run of text.
  it("draws an interpolated label as one run of text", async () => {
    mountEffect((container, key) => BrowserHost.mount(Interpolated, {}, container, { key }));
    const button = await buttonNamed("Delete 3 items");
    expect([...button.children].map((child) => [child.localName, child.textContent])).toEqual([
      ["span", "Delete 3 items"],
    ]);
  });
  it("keeps one element, with the consumer's click handler and mount, through arming, confirming, pending and the next submit", async () => {
    mountEffect((container, key) => BrowserHost.mount(Layered, {}, container, { key }));
    await expect.poll(record).toBe("armed=false pending=false submits=0 clicks=0 mounts=1");
    await userEvent.click(await buttonNamed("Delete"));
    const button = await buttonNamed("Confirm delete");
    // The arming press sends the consumer's click too, and leaves the form alone.
    await expect.poll(record).toBe("armed=true pending=false submits=0 clicks=1 mounts=1");
    await userEvent.click(button);
    await expect.poll(record).toBe("armed=false pending=true submits=1 clicks=2 mounts=1");
    await expect.element(button).toHaveAttribute("aria-busy", "true");
    expect(document.activeElement).toBe(button);
    // While pending the press reaches the consumer's handler, and the button sends and submits
    // nothing. The pointer cannot press an `aria-disabled` button, so the click is the DOM's.
    button.click();
    await expect.poll(record).toBe("armed=false pending=true submits=1 clicks=3 mounts=1");
    expect(document.activeElement).toBe(button);
    await userEvent.click(await buttonNamed("Settle"));
    await expect.element(button).not.toHaveAttribute("aria-busy");
    await userEvent.click(button);
    await expect.poll(record).toBe("armed=true pending=false submits=1 clicks=4 mounts=1");
    await userEvent.click(button);
    await expect.poll(record).toBe("armed=false pending=true submits=2 clicks=5 mounts=1");
  });
});
