import * as Schema from "effect/Schema";
import * as BrowserHost from "effect/ui/html/BrowserHost";
import * as Html from "effect/ui/html/Html";
import * as UiSchema from "effect/ui/UiSchema";
import { describe, expect, it } from "vitest";
import { page, userEvent } from "vitest/browser";

import { assertFocusRingAtBothDensities } from "../../fuse/test/assert-focus-ring.ts";
import { assertNoAxeViolations } from "../../fuse/test/axe.ts";
import { expectFocusInsideFill, expectStateFill, focusByKeyboard } from "../../fuse/test/forced-highlight.ts";
import { withForcedColors } from "../../fuse/test/media-emulation.ts";
import { fkasPrivate, stampTheme } from "../../fuse/test/theme-fixtures.ts";
import "../dist/styles.css";
import "../dist/themes.css";
import { Toggle } from "../src/toggle";
import { mountEffect } from "./mount";

// Expectations come from React Fuse's toggle.browser.test.tsx: a controlled toggle reports the value
// a press asks for and shows only what its owner stores, a pressed toggle carries `aria-pressed` and
// `data-pressed` on the `toggle` part, keyboard focus paints the shared ring at both densities, and
// forced-colors mode fills a pressed toggle and outlines a focused one inside that fill.

const ToggleMessage = UiSchema.TaggedEnum({
  ToggledBold: { pressed: Schema.Boolean },
  AskedHeld: { pressed: Schema.Boolean },
});

const Editor = Html.component({
  name: "ToggleEditor",
  props: Schema.Struct({ disabled: Schema.Boolean }),
  model: Schema.Struct({ bold: Schema.Boolean, asked: Schema.Array(Schema.Boolean) }),
  message: ToggleMessage,
}).make({
  init: () => ({ bold: true, asked: [] }),
  update: {
    ToggledBold: ($, { pressed }) => $.evolve({ bold: pressed }),
    // The owner records what a press asks for and keeps the toggle unpressed.
    AskedHeld: ($, { pressed }) => $.evolve({ asked: [...$.model.asked, pressed] }),
  },
  view: (h, model) =>
    h.div.children(
      h.button.attr("type", "button").children("Before"),
      Toggle(h, {
        props: { pressed: model.bold, disabled: h.props.disabled },
        onToggle: ({ pressed }) => ToggleMessage.ToggledBold({ pressed }),
        variant: "outline",
        size: "sm",
      }).children("Bold"),
      Toggle(h, {
        props: { pressed: false },
        onToggle: ({ pressed }) => ToggleMessage.AskedHeld({ pressed }),
      }).children("Held"),
      h.output.attr("aria-label", "Asked").children(model.asked.join(","))
    ),
});

const mount = (props: { disabled: boolean }) =>
  mountEffect((container, key) => BrowserHost.mount(Editor, props, container, { key }));

function element(name: string): HTMLElement {
  const found = page.getByRole("button", { name, exact: true }).element();
  if (!(found instanceof HTMLElement)) throw new Error(`Expected an HTML button named ${name}`);
  return found;
}

// Oracle: the `wrap` JSDoc, as React Fuse's toggle test reads it. With `wrap`, a long label wraps:
// the toggle grows taller than one line and its right edge stays inside the 160px container.
// Without it the label keeps one line and runs past the edge.
const WrapScene = Html.component({
  name: "ToggleWrapScene",
  props: Schema.Struct({ wrap: Schema.Boolean }),
  model: Schema.Struct({}),
  message: ToggleMessage,
}).make({
  init: () => ({}),
  update: {
    ToggledBold: ($) => $.model,
    AskedHeld: ($) => $.model,
  },
  view: (h) =>
    h.div.children(
      Toggle(h, {
        props: { pressed: false },
        onToggle: ({ pressed }) => ToggleMessage.ToggledBold({ pressed }),
      }).children("Bold"),
      h.div.attr("style", "width: 160px").children(
        Toggle(h, {
          props: { pressed: false },
          onToggle: ({ pressed }) => ToggleMessage.AskedHeld({ pressed }),
          wrap: h.props.wrap,
        }).children("Show the annual consumption report")
      )
    ),
});

describe("Toggle wrap", () => {
  it.each([
    ["with wrap", true],
    ["without wrap", false],
  ] as const)("lays out a long label in a 160px container %s", async (_label, wrap) => {
    mountEffect((container, key) => BrowserHost.mount(WrapScene, { wrap }, container, { key }));
    await expect
      .element(page.getByRole("button", { name: "Show the annual consumption report" }))
      .toBeInTheDocument();
    const oneLine = element("Bold").getBoundingClientRect().height;
    const toggle = element("Show the annual consumption report");
    const box = toggle.getBoundingClientRect();
    const container = toggle.parentElement?.getBoundingClientRect();
    expect([box.height > oneLine, box.right <= (container?.right ?? 0) + 0.5]).toEqual([wrap, wrap]);
  });
});

describe("Toggle", () => {
  it("reports the value a press asks for and shows only what its owner stores", async () => {
    const { host } = mount({ disabled: false });
    const bold = page.getByRole("button", { name: "Bold", exact: true });
    await expect.element(bold).toHaveAttribute("aria-pressed", "true");
    await expect.element(bold).toHaveAttribute("data-pressed", "");
    await expect.element(bold).toHaveAttribute("data-slot", "toggle");
    await expect.element(bold).toHaveAttribute("data-skeleton-part", "toggle");
    await expect.element(bold).toHaveAttribute("type", "button");

    await userEvent.click(bold);
    await expect.element(bold).toHaveAttribute("aria-pressed", "false");
    expect(element("Bold").hasAttribute("data-pressed")).toBe(false);
    await userEvent.keyboard(" ");
    await expect.element(bold).toHaveAttribute("aria-pressed", "true");

    const held = page.getByRole("button", { name: "Held", exact: true });
    await userEvent.click(held);
    await expect.element(page.getByRole("status", { name: "Asked" })).toHaveTextContent("true");
    await expect.element(held).toHaveAttribute("aria-pressed", "false");
    await assertNoAxeViolations(host);
  });

  it("ignores a press and leaves the tab order while disabled", async () => {
    mount({ disabled: true });
    const bold = page.getByRole("button", { name: "Bold", exact: true });
    await expect.element(bold).toBeDisabled();
    await expect.element(bold).toHaveAttribute("data-disabled", "");
    await userEvent.click(bold, { force: true });
    await expect.element(bold).toHaveAttribute("aria-pressed", "true");
    element("Before").focus();
    await userEvent.keyboard("{Tab}");
    expect(document.activeElement).toBe(element("Held"));
  });

  it("paints the shared ring on keyboard focus-visible and not on mouse focus, at both densities", async () => {
    mount({ disabled: false });
    await assertFocusRingAtBothDensities(element("Before"), element("Bold"));
  });
});

const PairProps = Schema.Struct({
  variant: Schema.Literals(["default", "outline"]),
  /** The host's `transform`, which can put the toggles' edges between device pixels. */
  transform: Schema.String,
});

/** Two toggles labeled "Bold", the first pressed, 16px apart inside an 8px padding. */
const Pair = Html.component({
  name: "TogglePair",
  props: PairProps,
  model: Schema.Struct({}),
  message: Schema.Never,
}).make({
  init: () => ({}),
  update: ($) => $.model,
  view: (h) =>
    h.div.attr("style", `padding: 8px; display: flex; gap: 16px; transform: ${h.props.transform}`).children(
      (["pressed", "unpressed"] as const).map((id) =>
        Toggle(h, {
          props: { pressed: id === "pressed" },
          variant: h.props.variant,
          element: h.button.attr("data-testid", id),
        }).children("Bold")
      )
    ),
});

function mountPair(props: typeof PairProps.Type) {
  const mounted = mountEffect((container, key) => BrowserHost.mount(Pair, props, container, { key }));
  stampTheme(mounted.host, fkasPrivate);
  return mounted;
}

async function testElement(id: string): Promise<HTMLElement> {
  await expect.element(page.getByTestId(id)).toBeInTheDocument();
  const found = page.getByTestId(id).element();
  if (!(found instanceof HTMLElement)) throw new Error(`Expected an HTML element ${id}`);
  return found;
}

// Expectations come from React Fuse's "pressed face in forced-colors mode", standalone; its spaced
// group lives in toggle-group.browser.test.ts.
describe("Toggle pressed face in forced-colors mode", () => {
  it.each(["default", "outline"] as const)(
    "fills a pressed %s toggle, apart from an unpressed one",
    async (variant) => {
      await withForcedColors("active", async () => {
        mountPair({ variant, transform: "none" });
        await expectStateFill(await testElement("pressed"), await testElement("unpressed"), "pressed");
      });
    }
  );

  // A fractional translate puts the toggle's edges and its outline's between device pixels.
  it.each([
    ["on whole pixels", "none"],
    ["at a fractional position", "translate(0.3px, 0.7px)"],
  ])(
    "keeps the fill under keyboard focus and outlines the focused toggle inside its fill, %s",
    async (_position, transform) => {
      await withForcedColors("active", async () => {
        mountPair({ variant: "outline", transform });
        const pressed = await testElement("pressed");
        await focusByKeyboard(pressed);
        await expectFocusInsideFill(pressed, "focused pressed");
        await expectStateFill(pressed, await testElement("unpressed"), "focused pressed");
      });
    }
  );
});
