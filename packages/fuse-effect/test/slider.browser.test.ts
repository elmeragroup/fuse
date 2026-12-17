import * as Schema from "effect/Schema";
import * as BrowserHost from "effect/ui/html/BrowserHost";
import * as Html from "effect/ui/html/Html";
import * as UiSchema from "effect/ui/UiSchema";
import { describe, expect, it, onTestFinished } from "vitest";
import { commands, page, userEvent } from "vitest/browser";

import { expectInvalidFocusRing, expectInvalidRing } from "../../fuse/test/assert-invalid-ring.ts";
import { assertNoAxeViolations } from "../../fuse/test/axe.ts";
import { withForcedColors } from "../../fuse/test/media-emulation.ts";
import "../../fuse/test/pointer-press.ts";
import { differsFromCanvas } from "../../fuse/test/screenshot-pixels.ts";
import { fkasPrivate } from "../../fuse/test/theme-fixtures.ts";
import "../dist/styles.css";
import "../dist/themes.css";
import { Field } from "../src/field";
import { LocaleProvider } from "../src/locale-provider";
import { Slider } from "../src/slider";
import { themeAttributes } from "../src/theme";
import { mountEffect } from "./mount";

// Expectations come from React Fuse's slider.browser.test.tsx: the thumb is a slider named by its
// Field label, moves by step, largeStep and to the bounds, reports every move and commits once per
// key or drag, formats its value text in the locale, names a range's thumbs from the strings, and
// shows the disabled and invalid faces. React Fuse's uncontrolled `defaultValue` and its native
// reset remount have no counterpart: the kit's slider is controlled.

const Value = Schema.Union([Schema.Finite, Schema.Array(Schema.Finite)]);

const SliderProps = Schema.Struct({
  label: Schema.String,
  initial: Value,
  min: Schema.optional(Schema.Finite),
  max: Schema.optional(Schema.Finite),
  step: Schema.optional(Schema.Finite),
  largeStep: Schema.optional(Schema.Finite),
  disabled: Schema.optional(Schema.Boolean),
  invalid: Schema.optional(Schema.Boolean),
  /** Whether the model ignores `Moved`, so the slider stays at `initial`. */
  pinned: Schema.optional(Schema.Boolean),
  percent: Schema.optional(Schema.Boolean),
  showValue: Schema.optional(Schema.Boolean),
  thumbLabels: Schema.optional(Schema.Array(Schema.String)),
  locale: Schema.optional(Schema.Literals(["en-US", "nb-NO"])),
});

type SliderFixtureProps = typeof SliderProps.Type;

const SliderMessage = UiSchema.TaggedEnum({
  Moved: { value: Value },
  Committed: { value: Value },
  SetLocale: {},
});

/** The value as text: a number, or a range's numbers joined with commas. */
const show = (value: typeof Value.Type): string => [value].flat().join(",");

/**
 * A Fuse slider in a Fuse Field inside a form, whose value lives in the model. A single thumb's
 * input is the Field's control, named "level"; a range's inputs are plain, named "level-<index>".
 */
const Fixture = Html.component({
  name: "SliderFixture",
  props: SliderProps,
  model: Schema.Struct({ value: Value, commits: Schema.Array(Schema.String), override: Schema.Boolean }),
  message: SliderMessage,
}).make({
  init: ({ props }) => ({ value: props.initial, commits: [], override: false }),
  update: {
    Moved: ($, { value }) => ($.props.pinned === true ? $.model : $.evolve({ value: () => value })),
    Committed: ($, { value }) => $.evolve({ commits: (commits) => [...commits, show(value)] }),
    SetLocale: ($) => $.evolve({ override: true }),
  },
  view: (h, model) => {
    const slider = Field(h, {
      props: { invalid: h.props.invalid, disabled: h.props.disabled, described: true },
      view: (field) =>
        field.root(h.div).children(
          Slider(h, {
            props: {
              value: model.value,
              min: h.props.min,
              max: h.props.max,
              step: h.props.step,
              largeStep: h.props.largeStep,
              disabled: field.disabled,
            },
            invalid: field.invalid,
            locale: model.override ? "en-US" : undefined,
            label: h.props.label,
            thumbLabels: h.props.thumbLabels,
            formatOptions: h.props.percent === true ? { style: "percent" } : undefined,
            onEmit: {
              Moved: ({ value }) => SliderMessage.Moved({ value }),
              Committed: ({ value }) => SliderMessage.Committed({ value }),
            },
            view: (parts) =>
              parts.root(h.div).children(
                parts
                  .labelRow(h.div)
                  .children(
                    field.label(h.label).children(h.props.label),
                    h.props.showValue === true ? parts.value(h.output) : null
                  ),
                parts.control(h.div).children(
                  parts.track(h.div).children(parts.indicator(h.div)),
                  ...parts.values.map((_, index) =>
                    parts.thumb({
                      element: h.div,
                      input:
                        parts.values.length === 1
                          ? field.control(h.input).attr("name", "level")
                          : h.input.attr("name", `level-${String(index)}`),
                      index,
                    })
                  )
                )
              ),
          }),
          field.description(h.p).children("Master output."),
          field.error(h.div)?.children("Too high.")
        ),
    });
    return h.form
      .attrs({ "aria-label": "Mixer", "data-override": String(model.override) })
      .on("keyup", ({ key }) => (key === "F2" ? SliderMessage.SetLocale() : undefined))
      .children(
        h.button.attr("type", "button").children("Before"),
        h.props.locale === undefined
          ? slider
          : LocaleProvider(h, { props: { locale: h.props.locale }, view: () => slider }),
        h.output.attr("aria-label", "Value").children(show(model.value)),
        h.output.attr("aria-label", "Commits").children(model.commits.join(" "))
      );
  },
});

const mount = (props: SliderFixtureProps, parent?: Element) =>
  mountEffect((container, key) => BrowserHost.mount(Fixture, props, container, { key }), parent);

/** A scope that stamps a theme's attributes, as a host does, for the checks that read its colors. */
function themeScope(): HTMLElement {
  const scope = document.createElement("div");
  for (const [name, value] of Object.entries(themeAttributes(fkasPrivate))) scope.setAttribute(name, value);
  document.body.append(scope);
  return scope;
}

/** The range input named `name`. */
function sliderNamed(name: string): HTMLInputElement {
  const input = page.getByRole("slider", { name, exact: true }).element();
  if (!(input instanceof HTMLInputElement)) throw new Error(`expected an <input> slider named ${name}`);
  return input;
}

/** The painted thumb around the slider input named `name`. */
function thumbOf(name: string): HTMLElement {
  const thumb = sliderNamed(name).parentElement;
  if (!(thumb instanceof HTMLElement)) throw new Error(`expected a thumb around ${name}`);
  return thumb;
}

const statusText = (name: string): string => page.getByRole("status", { name }).element().textContent;

function describedByText(element: HTMLElement): Array<string> {
  return (element.getAttribute("aria-describedby") ?? "")
    .split(/\s+/u)
    .filter(Boolean)
    .map((id) => document.getElementById(id)?.textContent ?? "");
}

describe("Slider", () => {
  it("exposes the thumb as a slider named by its Field label and described by its description, and passes axe", async () => {
    const { host } = mount({ label: "Volume", initial: 30, min: 10, max: 90 });
    await expect.element(page.getByRole("slider", { name: "Volume" })).toBeInTheDocument();
    const input = sliderNamed("Volume");
    expect(input.getAttribute("aria-valuenow")).toBe("30");
    expect(input.getAttribute("min")).toBe("10");
    expect(input.getAttribute("max")).toBe("90");
    expect(input.getAttribute("aria-orientation")).toBe("horizontal");
    expect(input.getAttribute("aria-label")).toBeNull();
    expect(describedByText(input)).toContain("Master output.");
    expect(new FormData(host.querySelector("form") ?? undefined).get("level")).toBe("30");
    await assertNoAxeViolations(host);
  });

  it("moves by step on the arrows and by largeStep on PageUp/PageDown, and to the bounds on Home/End", async () => {
    mount({ label: "Size", initial: 50, step: 5, largeStep: 20 });
    await expect.element(page.getByRole("slider", { name: "Size" })).toBeInTheDocument();
    sliderNamed("Size").focus();
    const expected: Array<[string, number]> = [
      ["{ArrowRight}", 55],
      ["{ArrowLeft}", 50],
      ["{PageUp}", 70],
      ["{PageDown}", 50],
      ["{End}", 100],
      ["{Home}", 0],
    ];
    for (const [key, value] of expected) {
      await userEvent.keyboard(key);
      await expect
        .element(page.getByRole("status", { name: "Value" }), { timeout: 1000 })
        .toHaveTextContent(String(value));
      expect(sliderNamed("Size").getAttribute("aria-valuenow"), key).toBe(String(value));
    }
  });

  it("commits each key press with the value it reached, and holds when the model ignores the move", async () => {
    mount({ label: "Controlled", initial: 40 });
    await expect.element(page.getByRole("slider", { name: "Controlled" })).toBeInTheDocument();
    sliderNamed("Controlled").focus();
    await userEvent.keyboard("{ArrowRight}{ArrowRight}");
    await expect.element(page.getByRole("status", { name: "Commits" })).toHaveTextContent("41 42");
    expect(sliderNamed("Controlled").getAttribute("aria-valuenow")).toBe("42");
  });

  it("stays at the model's value when the model ignores the move", async () => {
    mount({ label: "Pinned", initial: 10, pinned: true });
    await expect.element(page.getByRole("slider", { name: "Pinned" })).toBeInTheDocument();
    sliderNamed("Pinned").focus();
    await userEvent.keyboard("{ArrowRight}");
    await expect.element(page.getByRole("status", { name: "Commits" })).toHaveTextContent("11");
    expect(sliderNamed("Pinned").getAttribute("aria-valuenow")).toBe("10");
    expect(sliderNamed("Pinned").value).toBe("10");
  });

  it("changes the value along a thumb drag and commits once when it ends", async () => {
    mount({ label: "Drag", initial: 20 });
    await expect.element(page.getByRole("slider", { name: "Drag" })).toBeInTheDocument();
    const control = thumbOf("Drag").parentElement;
    if (!(control instanceof HTMLElement)) throw new Error("expected the control");
    const thumb = thumbOf("Drag").getBoundingClientRect();
    const box = control.getBoundingClientRect();
    const y = box.top + box.height / 2;
    await commands.movePointerTo(thumb.left + thumb.width / 2, y);
    await commands.pointerDown();
    try {
      await commands.movePointerTo(box.left + box.width * 0.5, y);
      await commands.movePointerTo(box.left + box.width * 0.6, y);
      await expect.element(page.getByRole("status", { name: "Value" })).not.toHaveTextContent("20");
      expect(statusText("Commits")).toBe("");
    } finally {
      await commands.pointerUp();
    }
    await expect.element(page.getByRole("status", { name: "Commits" })).not.toHaveTextContent("");
    expect(statusText("Commits").split(" ")).toEqual([statusText("Value")]);
    expect(Number(statusText("Value"))).toBeGreaterThan(50);
  });

  it("keeps a drag active when an equivalent locale override is added", async () => {
    const { host } = mount({ label: "Drag", initial: 20 });
    const control = thumbOf("Drag").parentElement;
    if (control === null) throw new Error("expected the control");
    const thumb = thumbOf("Drag").getBoundingClientRect();
    const box = control.getBoundingClientRect();
    const y = box.top + box.height / 2;
    await commands.movePointerTo(thumb.left + thumb.width / 2, y);
    await commands.pointerDown();
    try {
      await commands.movePointerTo(box.left + box.width * 0.6, y);
      await expect.element(control).toHaveAttribute("data-dragging");
      await userEvent.keyboard("{F2}");
      await expect
        .element(page.getByRole("form", { name: "Mixer" }))
        .toHaveAttribute("data-override", "true");
      expect(host.querySelector("[data-slider-control]")).toHaveAttribute("data-dragging");
    } finally {
      await commands.pointerUp();
    }
    await expect.element(page.getByRole("status", { name: "Commits" })).toHaveTextContent("60");
  });

  it("shows and announces a formatOptions value after a key step: 25%, not 0.25", async () => {
    mount({ label: "Opacity", initial: 0.25, min: 0, max: 1, step: 0.05, percent: true, showValue: true });
    await expect.element(page.getByText("25%", { exact: true })).toBeInTheDocument();
    const output = page.getByText("25%", { exact: true }).element().closest("output");
    expect(output?.dataset.slot).toBe("slider-value");
    expect(sliderNamed("Opacity").getAttribute("aria-valuetext")).toBe("25%");
    sliderNamed("Opacity").focus();
    await userEvent.keyboard("{ArrowRight}");
    await expect.element(page.getByText("30%", { exact: true })).toBeInTheDocument();
    expect(sliderNamed("Opacity").getAttribute("aria-valuetext")).toBe("30%");
  });

  it("names each range thumb and announces its value alone, in the provider locale", async () => {
    mount({ label: "Pris", initial: [0.5, 2.5], max: 5, step: 0.5, locale: "nb-NO" });
    await expect.element(page.getByRole("slider", { name: "Pris, minimum" })).toBeInTheDocument();
    expect(sliderNamed("Pris, minimum").getAttribute("aria-valuetext")).toBe("0,5");
    expect(sliderNamed("Pris, maksimum").getAttribute("aria-valuetext")).toBe("2,5");
    sliderNamed("Pris, maksimum").focus();
    await userEvent.keyboard("{ArrowLeft}");
    await expect
      .element(page.getByRole("slider", { name: "Pris, maksimum" }))
      .toHaveAttribute("aria-valuetext", "2");
  });

  it("lets thumbLabels override the range strings", async () => {
    mount({ label: "Hours", initial: [8, 16], max: 24, thumbLabels: ["Opens", "Closes"] });
    await expect.element(page.getByRole("slider", { name: "Opens" })).toHaveAttribute("aria-valuenow", "8");
    await expect.element(page.getByRole("slider", { name: "Closes" })).toHaveAttribute("aria-valuenow", "16");
  });

  it("blocks input when disabled and shows the disabled state face", async () => {
    mount({ label: "Locked", initial: 20, disabled: true });
    await expect.element(page.getByRole("slider", { name: "Locked" })).toBeDisabled();
    expect(getComputedStyle(thumbOf("Locked")).cursor).toBe("not-allowed");
    const control = thumbOf("Locked").parentElement;
    if (!(control instanceof HTMLElement)) throw new Error("expected the control");
    const box = control.getBoundingClientRect();
    await userEvent.click(page.elementLocator(control), {
      position: { x: box.width * 0.9, y: box.height / 2 },
      force: true,
    });
    sliderNamed("Locked").focus();
    await userEvent.keyboard("{ArrowRight}");
    expect(sliderNamed("Locked").getAttribute("aria-valuenow")).toBe("20");
    expect(statusText("Commits")).toBe("");
  });

  it("wires the invalid Field to the thumb, with a solid error line inside the halo for keyboard focus and the halo alone at rest", async () => {
    const scope = themeScope();
    mount({ label: "Invalid budget", initial: 30, invalid: true }, scope);
    await expect
      .element(page.getByRole("slider", { name: "Invalid budget" }))
      .toHaveAttribute("aria-invalid", "true");
    expect(describedByText(sliderNamed("Invalid budget"))).toContain("Too high.");
    page.getByRole("button", { name: "Before" }).element().focus();
    await userEvent.keyboard("{Tab}");
    expect(sliderNamed("Invalid budget").matches(":focus-visible")).toBe(true);
    expectInvalidFocusRing("focused thumb", thumbOf("Invalid budget"));
    sliderNamed("Invalid budget").blur();
    expectInvalidRing("thumb at rest", thumbOf("Invalid budget"));
    scope.remove();
  });

  it("keeps the model's value in the input and the form data through a native reset", async () => {
    const { host } = mount({ label: "Reset", initial: 30 });
    await expect.element(page.getByRole("slider", { name: "Reset" })).toBeInTheDocument();
    sliderNamed("Reset").focus();
    await userEvent.keyboard("{ArrowRight}");
    await expect.element(page.getByRole("status", { name: "Value" })).toHaveTextContent("31");
    const form = host.querySelector("form");
    if (form === null) throw new Error("expected the form");
    form.reset();
    await expect.poll(() => sliderNamed("Reset").value).toBe("31");
    expect(new FormData(form).get("level")).toBe("31");
  });
});

/** The control box the thumb moves in: the thumb's positioned parent. */
function controlOf(name: string): HTMLElement {
  const control = thumbOf(name).parentElement;
  if (!(control instanceof HTMLElement)) throw new Error(`expected a control around ${name}`);
  return control;
}

// Expectations come from React Fuse's slider.browser.test.tsx: in forced-colors mode the track's
// filled part paints apart from Canvas, the unfilled part shows Canvas, and an outline draws the
// track's edge, enabled and disabled.
describe("Slider in forced-colors mode", () => {
  it.each([
    { state: "enabled", disabled: false },
    { state: "disabled", disabled: true },
  ])("draws the $state track and its fill apart", async ({ disabled }) => {
    await withForcedColors("active", async () => {
      const scope = themeScope();
      onTestFinished(() => scope.remove());
      mount({ label: "Volume", initial: 50, disabled }, scope);
      await expect.element(page.getByRole("slider", { name: "Volume", exact: true })).toBeInTheDocument();
      const control = controlOf("Volume");
      const track = control.querySelector('[data-slot="slider-track"]');
      if (!(track instanceof HTMLElement)) throw new Error("expected the track");
      const box = track.getBoundingClientRect();
      const thumb = thumbOf("Volume").getBoundingClientRect();
      // The rounded ends are left out, where an outline curves into the track's box.
      const start = box.x + box.height;
      const end = box.right - box.height;
      const fill = new DOMRect(start, box.y, thumb.left - 2 - start, box.height);
      const unfilled = new DOMRect(thumb.right + 2, box.y + 1, end - thumb.right - 2, box.height - 2);
      const edge = new DOMRect(thumb.right + 2, box.y - 3, end - thumb.right - 2, 3);
      expect(await differsFromCanvas(control, [fill, unfilled, edge])).toEqual([true, false, true]);
    });
  });
});

// In a right-to-left layout the minimum is at the track's right edge, and a range fills between
// its thumbs.
describe("Slider fill in a right-to-left direction", () => {
  it.each([
    {
      fill: "from the thumb to the right edge",
      label: "Volume",
      thumb: "Volume",
      initial: 25,
      edges: [300, 400],
    },
    {
      fill: "between a range's thumbs",
      label: "Price",
      thumb: "Price, minimum",
      initial: [20, 60],
      edges: [160, 320],
    },
  ])("fills $fill", async ({ label, thumb, initial, edges }) => {
    const scope = document.createElement("div");
    scope.dir = "rtl";
    scope.style.width = "400px";
    document.body.append(scope);
    onTestFinished(() => scope.remove());
    mount({ label, initial }, scope);
    await expect.element(page.getByRole("slider", { name: thumb, exact: true })).toBeInTheDocument();
    const control = controlOf(thumb);
    const track = control.querySelector('[data-slot="slider-track"]');
    const indicator = control.querySelector('[data-slot="slider-indicator"]');
    if (track === null || indicator === null) throw new Error("expected the track and its indicator");
    await expect
      .poll(() => {
        const box = track.getBoundingClientRect();
        const filled = indicator.getBoundingClientRect();
        return {
          track: Math.round(box.width),
          edges: [filled.left, filled.right].map((x) => Math.round(x - box.left)),
        };
      })
      .toEqual({ track: 400, edges });
  });
});
