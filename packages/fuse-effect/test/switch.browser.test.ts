import * as Schema from "effect/Schema";
import * as BrowserHost from "effect/ui/html/BrowserHost";
import * as Html from "effect/ui/html/Html";
import * as UiSchema from "effect/ui/UiSchema";
import { describe, expect, it, vi } from "vitest";
import { page, userEvent } from "vitest/browser";

import { assertNoAxeViolations } from "../../fuse/test/axe.ts";
import { withForcedColors } from "../../fuse/test/media-emulation.ts";
import { differsFromCanvas, middleOf } from "../../fuse/test/screenshot-pixels.ts";
import { fkasPrivate, stampTheme } from "../../fuse/test/theme-fixtures.ts";
import "../dist/styles.css";
import "../dist/themes.css";
import { Field } from "../src/field";
import { Switch } from "../src/switch";
import { mountEffect } from "./mount";

// Expectations come from React Fuse's switch.browser.test.tsx: a switch named by its Field label,
// its value in the form data only while on, nothing submitted while disabled, and a thumb that
// shows on and off in forced-colors mode.

const SwitchMessage = UiSchema.TaggedEnum({ Toggled: { checked: Schema.Boolean } });

const Settings = Html.component({
  name: "SwitchSettings",
  props: Schema.Struct({ disabled: Schema.Boolean, fieldDisabled: Schema.Boolean, checked: Schema.Boolean }),
  model: Schema.Struct({ checked: Schema.Boolean }),
  message: SwitchMessage,
}).make({
  init: ({ props }) => ({ checked: props.checked }),
  update: { Toggled: ($, { checked }) => $.evolve({ checked }) },
  view: (h, model) =>
    h.form.attr("aria-label", "Settings").children(
      Field(h, {
        orientation: "horizontal",
        props: { disabled: h.props.fieldDisabled ? true : undefined },
        view: (field) =>
          field.root(h.div).children(
            Switch(h, {
              props: { checked: model.checked, name: "alerts", disabled: h.props.disabled, required: true },
              onToggle: ({ checked }) => SwitchMessage.Toggled({ checked }),
              size: "sm",
              view: (parts) => parts.root(field.control(h.button)).children(parts.thumb(h.span)),
            }),
            field.label(h.label).children("Alerts")
          ),
      })
    ),
});

const mount = (props: { disabled: boolean; fieldDisabled: boolean; checked: boolean }) =>
  mountEffect((container, key) => BrowserHost.mount(Settings, props, container, { key }));

function entries(host: Element): Array<[string, string]> {
  const form = host.querySelector("form");
  if (form === null) throw new Error("Expected the form");
  return [...new FormData(form).entries()].map(([name, value]) => [
    name,
    value instanceof File ? value.name : value,
  ]);
}

describe("Switch", () => {
  it("is named by its Field label, puts its value in the form data only while on, and passes axe", async () => {
    const { host } = mount({ disabled: false, fieldDisabled: false, checked: false });
    const control = page.getByRole("switch", { name: "Alerts" });
    await expect.element(control).toHaveAttribute("aria-checked", "false");
    expect(entries(host)).toEqual([]);
    await userEvent.click(control);
    await expect.element(control).toHaveAttribute("aria-checked", "true");
    expect(entries(host)).toEqual([["alerts", "on"]]);
    await userEvent.keyboard(" ");
    await expect.element(control).toHaveAttribute("aria-checked", "false");
    expect(entries(host)).toEqual([]);
    await assertNoAxeViolations(host);
  });

  it("writes Fuse's parts on the track and thumb, and marks a required switch for assistive technology", async () => {
    mount({ disabled: false, fieldDisabled: false, checked: false });
    const track = page.getByRole("switch", { name: "Alerts" });
    await expect.element(track).toHaveAttribute("data-slot", "switch");
    await expect.element(track).toHaveAttribute("data-size", "sm");
    await expect.element(track).toHaveAttribute("aria-required", "true");
    expect(track.element().querySelector('[data-slot="switch-thumb"]')).not.toBeNull();
  });

  it.each([
    ["its own prop", { disabled: true, fieldDisabled: false }],
    ["its Field", { disabled: false, fieldDisabled: true }],
  ] as const)("submits nothing and ignores a click while disabled by %s", async (_by, state) => {
    const { host } = mount({ ...state, checked: true });
    const control = page.getByRole("switch", { name: "Alerts" });
    await expect.element(control).toBeDisabled();
    expect(entries(host)).toEqual([]);
    await userEvent.click(control, { force: true });
    await expect.element(control).toHaveAttribute("aria-checked", "true");
  });

  it.each([
    { from: false, to: true },
    { from: true, to: false },
  ])(
    "submits what a controlled switch shows after a native reset, turned from $from to $to",
    async ({ from, to }) => {
      const { host } = mount({ disabled: false, fieldDisabled: false, checked: from });
      const control = page.getByRole("switch", { name: "Alerts" });
      await expect.element(control).toHaveAttribute("aria-checked", String(from));
      await userEvent.click(control);
      await expect.element(control).toHaveAttribute("aria-checked", String(to));
      host.querySelector("form")?.reset();
      await vi.waitFor(() => {
        expect(entries(host)).toEqual(to ? [["alerts", "on"]] : []);
      });
      await expect.element(control).toHaveAttribute("aria-checked", String(to));
    }
  );
});

/** Two switches, "On" checked and "Off" not, 8px inside a host. */
const Pair = Html.component({
  name: "SwitchPair",
  model: Schema.Struct({}),
  message: Schema.Never,
}).make({
  init: () => ({}),
  update: ($) => $.model,
  view: (h) =>
    h.div.attr("style", "padding: 8px").children(
      Switch(h, {
        props: { checked: true },
        view: (parts) => parts.root(h.button.attr("aria-label", "On")).children(parts.thumb(h.span)),
      }),
      Switch(h, {
        props: { checked: false },
        view: (parts) => parts.root(h.button.attr("aria-label", "Off")).children(parts.thumb(h.span)),
      })
    ),
});

describe("Switch in forced-colors mode", () => {
  it("draws the thumb on and off", async () => {
    await withForcedColors("active", async () => {
      const { host } = mountEffect((container, key) => BrowserHost.mount(Pair, {}, container, { key }));
      stampTheme(host, fkasPrivate);
      await expect.element(page.getByRole("switch", { name: "Off", exact: true })).toBeInTheDocument();
      for (const animation of document.getAnimations()) animation.finish();
      const thumbs = ["On", "Off"].map((name) => {
        const thumb = page
          .getByRole("switch", { name, exact: true })
          .element()
          .querySelector('[data-slot="switch-thumb"]');
        if (thumb === null) throw new Error(`Expected a thumb inside ${name}`);
        return middleOf(thumb, 4);
      });
      expect(await differsFromCanvas(host, thumbs)).toEqual([true, true]);
    });
  });
});
