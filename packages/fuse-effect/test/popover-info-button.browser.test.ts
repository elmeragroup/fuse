import * as Schema from "effect/Schema";
import * as BrowserHost from "effect/ui/html/BrowserHost";
import * as Html from "effect/ui/html/Html";
import * as Positioning from "effect/ui/kit/Positioning";
import * as UiSchema from "effect/ui/UiSchema";
import { afterEach, describe, expect, it, vi } from "vitest";
import { page, userEvent } from "vitest/browser";

import { SUPPORTED_LOCALES } from "@elmeragroup/fuse-core/intl/supported-locale";
import { remToPx } from "@elmeragroup/fuse-core/theme/css-values";
import { DENSITIES } from "@elmeragroup/fuse-core/theme/density";
import { DENSITY_METRICS } from "@elmeragroup/fuse-core/theme/tokens/density-metrics";

import { assertNoAxeViolations } from "../../fuse/test/axe.ts";
import { saveFailure } from "../../fuse/test/failure-capture.ts";
import "../dist/styles.css";
import "../dist/themes.css";
import { Field } from "../src/field";
import { Input } from "../src/input";
import { LocaleProvider, SupportedLocaleSchema } from "../src/locale-provider";
import { PopoverInfoButton } from "../src/popover-info-button";
import { mountEffect } from "./mount";

// Expectations come from React Fuse's popover-info-button.browser.test.tsx: the trigger and the
// dialog are named by the dictionary default in each locale, or by `label`, and a drawn title names
// the dialog over it; a press or Enter opens it, Escape closes it with focus back on the trigger;
// the trigger is one button with a hidden glyph; it sits on a Field label's line without growing it
// at both densities; and the arrow follows the body and points at the trigger.

const MORE_INFORMATION_COPY = {
  "nb-NO": "Mer informasjon",
  "sv-SE": "Mer information",
  "en-US": "More information",
  "fi-FI": "Lisätietoja",
} as const;

const EXPLAINER = "Grid rent is the fee for using the electricity grid.";

const InfoProps = Schema.Struct({
  locale: SupportedLocaleSchema,
  label: Schema.optional(Schema.String),
  /** Whether the body draws a header with a title and a description instead of a sentence. */
  titled: Schema.Boolean,
  /** Whether the button sits in a Field's label beside its text, before the Field's input. */
  inLabel: Schema.Boolean,
  disabled: Schema.Boolean,
  pending: Schema.Boolean,
  editableBody: Schema.optional(Schema.Boolean),
  /** The button's own `locale` option, which wins over the provider's. */
  localeOption: Schema.optional(SupportedLocaleSchema),
  /** The popover's `sideOffset`, always passed, so a left-out value reaches it as `undefined`. */
  sideOffset: Schema.optional(Schema.Finite),
  /** The popover's `side`, always passed as `sideOffset` is. */
  side: Schema.optional(Positioning.Side),
});

type InfoOptions = typeof InfoProps.Type;

const InfoMessage = UiSchema.TaggedEnum({ Requested: { open: Schema.Boolean }, SetLabel: {} });

const DraftMessage = UiSchema.TaggedEnum({ Edited: { value: Schema.String } });
const Draft = Html.component({
  name: "InfoPopoverDraft",
  model: Schema.Struct({ value: Schema.String }),
  message: DraftMessage,
}).make({
  init: () => ({ value: "" }),
  update: { Edited: ($, { value }) => $.evolve({ value }) },
  view: (h, { value }) =>
    Input(h, {
      element: h.input.attr("aria-label", "Draft"),
      props: { value },
      onUpdate: ({ value }) => DraftMessage.Edited({ value }),
    }),
});

/**
 * A "Before" button, then a Fuse PopoverInfoButton whose open state lives in the model, under a
 * `LocaleProvider`, alone or in a Field's label, and a paragraph outside it.
 */
const Info = Html.component({
  name: "Info",
  props: InfoProps,
  model: Schema.Struct({ open: Schema.Boolean, override: Schema.Boolean }),
  message: InfoMessage,
}).make({
  init: () => ({ open: false, override: false }),
  update: { Requested: ($, { open }) => $.evolve({ open }), SetLabel: ($) => $.evolve({ override: true }) },
  view: (h, model) => {
    const {
      locale,
      titled,
      inLabel,
      disabled,
      pending,
      localeOption,
      side,
      sideOffset,
      editableBody,
      label,
    } = h.props;
    const info = PopoverInfoButton(h, {
      label: model.override ? "About rates" : label,
      locale: localeOption,
      disabled,
      pending,
      props: { open: model.open, side, sideOffset },
      onEmit: {
        RequestedOpen: () => InfoMessage.Requested({ open: true }),
        RequestedClose: () => InfoMessage.Requested({ open: false }),
        Settled: () => undefined,
      },
      view: (parts) =>
        editableBody
          ? Draft(h, {})
          : titled
            ? parts
                .header(h.div)
                .children(
                  parts.title(h.h2).children("What is grid rent?"),
                  parts.description(h.p).children(EXPLAINER)
                )
            : [h.p.children("Grid rent is set by the network operator."), h.p.children(EXPLAINER)],
    });
    const placed = inLabel
      ? Field(h, {
          view: (field) =>
            field
              .root(h.div)
              .children(
                field.label(h.label).children("Grid rent", info),
                Input(h, { element: field.control(h.input), props: { value: "" } })
              ),
        })
      : info;
    return LocaleProvider(h, {
      props: { locale },
      view: () =>
        h.div
          .attr("style", "padding: 120px 16px")
          .on("keyup", ({ key }) => (key === "F2" ? InfoMessage.SetLabel() : undefined))
          .children(
            h.button.attr("type", "button").children("Before"),
            h.div.children(placed),
            h.p.children("Outside")
          ),
    });
  },
});

const DEFAULTS: InfoOptions = {
  locale: "en-US",
  titled: false,
  inLabel: false,
  disabled: false,
  pending: false,
};

const mount = (options: Partial<InfoOptions> = {}) =>
  mountEffect((container, key) => BrowserHost.mount(Info, { ...DEFAULTS, ...options }, container, { key }));

const named = (name: string) => page.getByRole("button", { name, exact: true });

function elementOf(locator: ReturnType<typeof page.getByRole>): HTMLElement {
  const element = locator.element();
  if (!(element instanceof HTMLElement)) throw new Error("Expected an HTML element");
  return element;
}

/** The popup once it shows and its enter transition has finished, so its box is at rest. */
async function popup(): Promise<HTMLElement> {
  await expect.element(page.getByRole("dialog")).toBeInTheDocument();
  const element = elementOf(page.getByRole("dialog"));
  await vi.waitFor(() => {
    expect(element.hasAttribute("data-starting-style")).toBe(false);
  });
  await Promise.allSettled(element.getAnimations().map((animation) => animation.finished));
  return element;
}

async function closed(): Promise<void> {
  await vi.waitFor(() => {
    expect(page.getByRole("dialog").query()).toBeNull();
  });
}

afterEach(async ({ task }) => {
  await saveFailure(task);
  document.documentElement.removeAttribute("data-density");
});

describe("PopoverInfoButton", () => {
  it("keeps its open popup's draft when an explicit label arrives", async () => {
    mount({ editableBody: true });
    await userEvent.click(named("More information"));
    const draft = page.getByRole("textbox", { name: "Draft" });
    await userEvent.fill(draft, "Calculate winter rates");
    await expect.element(draft).toHaveValue("Calculate winter rates");
    await userEvent.keyboard("{F2}");
    await expect.element(page.getByRole("dialog", { name: "About rates" })).toBeVisible();
    expect(draft.element()).toHaveValue("Calculate winter rates");
  });

  // Oracle: the dictionary copy above, written out per locale. The same name labels the trigger
  // and the dialog it opens, because a plain body draws no title.
  it.each(SUPPORTED_LOCALES)(
    "names the trigger and the dialog with the dictionary default in %s",
    async (locale) => {
      const name = MORE_INFORMATION_COPY[locale];
      mount({ locale });
      await userEvent.click(named(name));
      await popup();
      await expect.element(page.getByRole("dialog", { name, exact: true })).toBeInTheDocument();
    }
  );

  it("names the trigger in its locale option over the provider's", async () => {
    mount({ locale: "nb-NO", localeOption: "sv-SE" });
    await userEvent.click(named("Mer information"));
    await popup();
    await expect
      .element(page.getByRole("dialog", { name: "Mer information", exact: true }))
      .toBeInTheDocument();
  });

  it("names the trigger and the dialog with an explicit label", async () => {
    mount({ locale: "nb-NO", label: "About grid rent" });
    expect(page.getByRole("button", { name: "Mer informasjon", exact: true }).query()).toBeNull();
    await userEvent.click(named("About grid rent"));
    await popup();
    await expect
      .element(page.getByRole("dialog", { name: "About grid rent", exact: true }))
      .toBeInTheDocument();
  });

  // Oracle: the title text. `aria-labelledby` outranks `aria-label` in the accessible-name
  // computation, so a drawn title names the dialog while the label still names the trigger.
  it("lets a title in the body name the dialog over the label", async () => {
    mount({ label: "About grid rent", titled: true });
    await userEvent.click(named("About grid rent"));
    await popup();
    await expect
      .element(page.getByRole("dialog", { name: "What is grid rent?", exact: true }))
      .toBeInTheDocument();
    expect(page.getByRole("dialog", { name: "About grid rent", exact: true }).query()).toBeNull();
  });

  it("opens from a press and Enter, toggles aria-expanded, closes on Escape with focus back, and passes axe", async () => {
    const { host } = mount();
    const trigger = elementOf(named("More information"));
    expect(trigger.getAttribute("data-slot")).toBe("popover-trigger");
    expect(trigger.getAttribute("aria-expanded")).not.toBe("true");
    expect(trigger.querySelectorAll("button")).toHaveLength(0);
    expect(trigger.querySelector("svg")?.getAttribute("aria-hidden")).toBe("true");

    await userEvent.click(trigger);
    const dialog = await popup();
    expect(dialog.textContent).toContain(EXPLAINER);
    expect(dialog.querySelector('[data-slot="popover-info-button-body"]')?.textContent).toContain(EXPLAINER);
    expect(trigger.getAttribute("aria-expanded")).toBe("true");
    await assertNoAxeViolations(host);

    await userEvent.keyboard("{Escape}");
    await closed();
    await expect.element(named("More information")).toHaveFocus();
    expect(trigger.getAttribute("aria-expanded")).not.toBe("true");

    await userEvent.keyboard("{Enter}");
    expect((await popup()).textContent).toContain(EXPLAINER);
  });

  it("takes no press while disabled", async () => {
    mount({ disabled: true });
    const trigger = elementOf(named("More information"));
    expect(trigger.hasAttribute("disabled")).toBe(true);
    await userEvent.click(trigger, { force: true });
    await userEvent.click(page.getByText("Outside", { exact: true }));
    expect(page.getByRole("dialog").query()).toBeNull();
  });

  // Oracle: React Fuse's popover-info-button and button suites: a pending Button stays focusable,
  // announces busy and cancels its press, so the popup stays closed. Playwright waits for an
  // `aria-disabled` element to enable, so the press is forced.
  it("stays focusable and opens nothing from a press, Enter or Space while pending", async () => {
    mount({ pending: true });
    const trigger = elementOf(named("More information"));
    expect(trigger.getAttribute("aria-busy")).toBe("true");
    expect(trigger.getAttribute("aria-disabled")).toBe("true");
    expect(trigger.hasAttribute("disabled")).toBe(false);
    expect(trigger.getAttribute("data-pending")).toBe("true");
    expect(trigger.querySelector('[data-slot="button-pending-indicator"]')).not.toBeNull();

    await userEvent.click(trigger, { force: true });
    trigger.focus();
    await expect.element(named("More information")).toHaveFocus();
    await userEvent.keyboard("{Enter}");
    await userEvent.keyboard(" ");
    // A frame for a popup that would open to draw.
    await new Promise(requestAnimationFrame);
    expect(page.getByRole("dialog").query()).toBeNull();
    expect(trigger.getAttribute("aria-expanded")).not.toBe("true");
  });

  // Oracle: the label's line height from the density metrics, `--label-leading`. The trigger sits
  // on the label's line, so the label stays one line tall and the glyph centers on that line.
  it.each(DENSITIES)("sits on a Field label's line without growing it at %s", async (density) => {
    document.documentElement.setAttribute("data-density", density);
    mount({ inLabel: true });
    const line = remToPx(DENSITY_METRICS["label-leading"][density]);
    const trigger = elementOf(named("More information"));
    const label = trigger.closest("label");
    const glyph = trigger.querySelector("svg");
    if (label === null || glyph === null)
      throw new Error("Expected the trigger and its glyph inside the label");
    await vi.waitFor(() => {
      expect(label.getBoundingClientRect().height, "label height").toBe(line);
    });
    const labelBox = label.getBoundingClientRect();
    const triggerBox = trigger.getBoundingClientRect();
    const glyphBox = glyph.getBoundingClientRect();
    expect(triggerBox.height, "trigger height").toBe(line);
    expect(triggerBox.width, "trigger width").toBe(line);
    expect(glyphBox.top + glyphBox.height / 2 - labelBox.top, "glyph center").toBeCloseTo(line / 2, 3);
    // The label's text and the trigger's name name the field while the popover is closed.
    await expect.element(page.getByRole("textbox")).toHaveAccessibleName("Grid rent More information");
  });

  // Oracle: the trigger the popup opens beside, read from the page. The popup opens on its right,
  // 8px away and inside the 414px page, and the arrow sits beside the popup, outside the body, and
  // points at the trigger's center, along the side the popup took.
  it.each([["alone", false]] as const)(
    "opens %s on the trigger's right, 8px away, with the arrow beside the popup pointing at the trigger",
    async (_, inLabel) => {
      mount({ inLabel });
      await userEvent.click(named("More information"));
      const dialog = await popup();
      const trigger = elementOf(named("More information")).getBoundingClientRect();
      expect(dialog.getAttribute("data-side")).toBe("right");
      const box = dialog.getBoundingClientRect();
      expect(box.left).toBeCloseTo(trigger.right + 8, 0);
      expect(box.right).toBeLessThanOrEqual(window.innerWidth);
      const arrow = dialog.parentElement?.querySelector(":scope > [data-slot=popover-arrow]") ?? null;
      if (arrow === null) throw new Error("Expected the arrow");
      expect(arrow.getAttribute("aria-hidden")).toBe("true");
      expect(arrow.textContent).toBe("");
      // Unit under test: the popup's width. Oracle: each paragraph's own line height. The popup is as
      // wide as its content up to `max-w-md`, so each short paragraph takes one line.
      for (const paragraph of dialog.querySelectorAll("p")) {
        expect(paragraph.getBoundingClientRect().height).toBe(
          Number.parseFloat(getComputedStyle(paragraph).lineHeight)
        );
      }
      const arrowBox = arrow.getBoundingClientRect();
      expect(
        Math.abs(arrowBox.top + arrowBox.height / 2 - (trigger.top + trigger.height / 2))
      ).toBeLessThanOrEqual(1);
      // The recipe's 12px by 6px arrow, 9px past the popup's left edge and turned a quarter, spans
      // the 6px before that edge, so its center is 3px before it.
      expect(arrowBox.left + arrowBox.width / 2).toBeCloseTo(box.left - 3, 0);
    }
  );

  // The fixture passes `side` and `sideOffset`, so the test above sees them as `undefined`, which
  // keeps the right side and the 8px gap. An explicit 0 must win over the 8px.
  it("takes an explicit 0 sideOffset against the trigger over the 8px default", async () => {
    mount({ sideOffset: 0 });
    await userEvent.click(named("More information"));
    const dialog = await popup();
    expect(dialog.getAttribute("data-side")).toBe("right");
    // Oracle: the trigger's own box, with the right side and no offset applied by hand.
    expect(dialog.getBoundingClientRect().left).toBeCloseTo(
      elementOf(named("More information")).getBoundingClientRect().right,
      0
    );
  });
});

const PairMessage = UiSchema.TaggedEnum({ Requested: { which: Schema.String, open: Schema.Boolean } });

/**
 * Two default-named PopoverInfoButtons side by side under one provider, each with its own state and
 * its own `key`, as sibling kit components need.
 */
const Pair = Html.component({
  name: "Pair",
  model: Schema.Struct({ open: Schema.Array(Schema.String) }),
  message: PairMessage,
}).make({
  init: () => ({ open: [] }),
  update: {
    Requested: ($, { which, open }) =>
      $.evolve({ open: (all) => [...all.filter((other) => other !== which), ...(open ? [which] : [])] }),
  },
  view: (h, model) => {
    const info = (which: string) =>
      PopoverInfoButton(h, {
        key: which,
        props: { open: model.open.includes(which) },
        onEmit: {
          RequestedOpen: () => PairMessage.Requested({ which, open: true }),
          RequestedClose: () => PairMessage.Requested({ which, open: false }),
          Settled: () => undefined,
        },
        view: () => `About ${which}`,
      });
    return LocaleProvider(h, {
      props: { locale: "en-US" },
      view: () => h.div.attr("style", "padding: 120px 16px").children(info("first"), info("second")),
    });
  },
});

describe("PopoverInfoButton pair", () => {
  it("opens each sibling's own popup", async () => {
    mountEffect((container, key) => BrowserHost.mount(Pair, {}, container, { key }));
    const [first, second] = page.getByRole("button", { name: "More information", exact: true }).elements();
    if (!(first instanceof HTMLElement) || !(second instanceof HTMLElement))
      throw new Error("Expected two triggers");
    await userEvent.click(second);
    const dialog = await popup();
    expect(dialog.textContent).toBe("About second");
    expect(second.getAttribute("aria-expanded")).toBe("true");
    expect(first.getAttribute("aria-expanded")).not.toBe("true");
  });
});
