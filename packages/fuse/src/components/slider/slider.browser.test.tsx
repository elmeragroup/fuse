import { useState } from "react";
import type { ReactNode } from "react";

import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { page, userEvent } from "vitest/browser";

import { DENSITIES } from "@elmeragroup/fuse-core/theme/density";

import "../../../dist/styles.css";
import "../../../dist/themes.css";
import { expectInvalidFocusRing, expectInvalidRing } from "../../../test/assert-invalid-ring";
import { saveFailure } from "../../../test/failure-capture";
import { withLocale } from "../../../test/locale-matrix";
import { withForcedColors } from "../../../test/media-emulation";
import { whilePointerPressed } from "../../../test/pointer-press";
import { differsFromCanvas } from "../../../test/screenshot-pixels";
import {
  formNamed,
  renderThemed,
  roleNamed,
  stampDensity,
  textNamed,
} from "../../../test/themed-browser-render";
import { wordLineCount } from "../../../test/word-lines";
import type { SupportedLocale } from "../../intl/locale-context";
import { Slider } from "./slider";
import type { SliderValue } from "./slider";

beforeEach(() => {
  document.documentElement.style.fontSize = "16px";
});

afterEach(async ({ task }) => {
  await saveFailure(task);
  document.documentElement.style.removeProperty("font-size");
});

/** The focusable `role="slider"` input of the thumb named `name`. */
function sliderNamed(name: string): HTMLInputElement {
  const input = roleNamed("slider", name);
  if (!(input instanceof HTMLInputElement)) {
    throw new Error(`expected an <input> slider named ${name}`);
  }
  return input;
}

/** The painted thumb around the slider input named `name`. */
function thumbOf(name: string): HTMLElement {
  const thumb = sliderNamed(name).parentElement;
  if (!(thumb instanceof HTMLElement)) {
    throw new Error(`expected a thumb around ${name}`);
  }
  return thumb;
}

/** The control box the thumb moves in: the thumb's positioned parent. */
function controlOf(name: string): HTMLElement {
  const control = thumbOf(name).parentElement;
  if (!(control instanceof HTMLElement)) {
    throw new Error(`expected a control around ${name}`);
  }
  return control;
}

/** Every slider reads the provider locale, so each suite render supplies one. */
function renderSlider(node: ReactNode, locale: SupportedLocale = "en-US") {
  return renderThemed(withLocale(locale, node));
}

function valueNow(name: string): number {
  return Number(sliderNamed(name).getAttribute("aria-valuenow"));
}

function describedByText(element: HTMLElement): string[] {
  return (element.getAttribute("aria-describedby") ?? "")
    .split(/\s+/)
    .filter(Boolean)
    .map((id) => document.getElementById(id)?.textContent ?? "");
}

describe("Slider", () => {
  it("exposes the thumb as a slider with its value and bounds", () => {
    renderSlider(<Slider label="Volume" defaultValue={30} minValue={10} maxValue={90} />);
    const input = sliderNamed("Volume");
    expect(input.getAttribute("aria-valuenow")).toBe("30");
    expect(input.getAttribute("min")).toBe("10");
    expect(input.getAttribute("max")).toBe("90");
    expect(input.getAttribute("aria-orientation")).toBe("horizontal");
  });

  it("names the thumb through the Field label, and through aria-label without one", () => {
    renderSlider(
      <>
        <Slider label="Volume" description="Master output." defaultValue={30} />
        <Slider aria-label="Radius" defaultValue={8} />
      </>
    );
    const labelled = sliderNamed("Volume");
    expect(labelled.getAttribute("aria-label")).toBeNull();
    const labelledBy = labelled.getAttribute("aria-labelledby") ?? "";
    expect(document.getElementById(labelledBy)?.textContent).toBe("Volume");
    expect(describedByText(labelled)).toContain("Master output.");
    expect(valueNow("Radius")).toBe(8);
  });

  it("moves by step on the arrows and by largeStep on PageUp/PageDown, and to the bounds on Home/End", async () => {
    const onChange = vi.fn();
    renderSlider(
      <Slider
        label="Size"
        defaultValue={50}
        minValue={0}
        maxValue={100}
        step={5}
        largeStep={20}
        onChange={onChange}
      />
    );
    sliderNamed("Size").focus();
    const expected: [string, number][] = [
      ["{ArrowRight}", 55],
      ["{ArrowLeft}", 50],
      ["{PageUp}", 70],
      ["{PageDown}", 50],
      ["{End}", 100],
      ["{Home}", 0],
    ];
    for (const [key, value] of expected) {
      await userEvent.keyboard(key);
      expect(valueNow("Size"), key).toBe(value);
      expect(onChange, key).toHaveBeenLastCalledWith(value);
    }
  });

  it("round-trips a controlled value through onChange and onValueCommitted, and holds when the parent ignores it", async () => {
    const commits: number[] = [];
    function Controlled() {
      const [value, setValue] = useState(40);
      return (
        <>
          <Slider
            label="Controlled"
            value={value}
            onChange={setValue}
            onValueCommitted={(next) => commits.push(next)}
          />
          <Slider label="Pinned" value={10} onChange={vi.fn()} />
          <p>Parent {value}</p>
        </>
      );
    }
    renderSlider(<Controlled />);
    sliderNamed("Controlled").focus();
    await userEvent.keyboard("{ArrowRight}{ArrowRight}");
    expect(valueNow("Controlled")).toBe(42);
    expect(page.getByText("Parent 42", { exact: true }).query()).toBeTruthy();
    expect(commits).toEqual([41, 42]);

    sliderNamed("Pinned").focus();
    await userEvent.keyboard("{ArrowRight}");
    expect(valueNow("Pinned")).toBe(10);
  });

  it("keeps an uncontrolled range's thumbs and values when defaultValue changes after mount", () => {
    const { rerender } = renderSlider(<Slider label="Pris" defaultValue={[20, 80]} />);
    rerender(withLocale("en-US", <Slider label="Pris" defaultValue={50} />));
    expect(valueNow("Pris, minimum")).toBe(20);
    expect(valueNow("Pris, maximum")).toBe(80);
  });

  it("shows and announces a formatOptions value after a key step: 25%, not 0.25", async () => {
    renderSlider(
      <Slider
        label="Opacity"
        showValue
        defaultValue={0.25}
        minValue={0}
        maxValue={1}
        step={0.05}
        formatOptions={{ style: "percent" }}
      />
    );
    const output = page.getByText("25%", { exact: true }).element().closest("output");
    expect(output?.dataset.slot).toBe("slider-value");
    expect(sliderNamed("Opacity").getAttribute("aria-valuetext")).toBe("25%");

    sliderNamed("Opacity").focus();
    await userEvent.keyboard("{ArrowRight}");
    expect(output?.textContent).toBe("30%");
    expect(sliderNamed("Opacity").getAttribute("aria-valuetext")).toBe("30%");
  });

  it("names each range thumb and announces its value alone, in the provider locale", async () => {
    // nb-NO, written by hand: the dictionary's thumb names and a decimal comma.
    renderSlider(<Slider label="Pris" defaultValue={[0.5, 2.5]} maxValue={5} step={0.5} />, "nb-NO");
    expect(sliderNamed("Pris, minimum").getAttribute("aria-valuetext")).toBe("0,5");
    expect(sliderNamed("Pris, maksimum").getAttribute("aria-valuetext")).toBe("2,5");

    sliderNamed("Pris, maksimum").focus();
    await userEvent.keyboard("{ArrowLeft}");
    expect(sliderNamed("Pris, maksimum").getAttribute("aria-valuetext")).toBe("2");
  });

  it("names range thumbs from aria-label, and lets thumbLabels override the dictionary", () => {
    renderSlider(
      <>
        <Slider aria-label="Spacing" defaultValue={[2, 6]} />
        <Slider label="Hours" defaultValue={[8, 16]} thumbLabels={["Opens", "Closes"]} />
      </>
    );
    expect(valueNow("Spacing, minimum")).toBe(2);
    expect(valueNow("Spacing, maximum")).toBe(6);
    expect(valueNow("Opens")).toBe(8);
    expect(valueNow("Closes")).toBe(16);
  });

  it("blocks input when disabled and shows the disabled state face", async () => {
    const onChange = vi.fn();
    renderSlider(
      <div style={{ width: 400 }}>
        <Slider label="Locked" isDisabled defaultValue={20} onChange={onChange} />
      </div>
    );
    const input = sliderNamed("Locked");
    expect(input.disabled).toBe(true);
    expect(getComputedStyle(thumbOf("Locked")).cursor).toBe("not-allowed");

    const box = controlOf("Locked").getBoundingClientRect();
    await userEvent.click(page.elementLocator(controlOf("Locked")), {
      position: { x: box.width * 0.9, y: box.height / 2 },
      force: true,
    });
    input.focus();
    await userEvent.keyboard("{ArrowRight}");
    expect(valueNow("Locked")).toBe(20);
    expect(onChange).not.toHaveBeenCalled();
  });

  it("wires isInvalid and errorMessage through the Field, with a solid error line inside the halo for keyboard focus and the halo alone at rest", async () => {
    renderSlider(
      <>
        <button type="button">Before</button>
        <Slider label="Invalid budget" isInvalid errorMessage="Too high." defaultValue={30} />
      </>
    );
    expect(sliderNamed("Invalid budget").getAttribute("aria-invalid")).toBe("true");
    expect(describedByText(sliderNamed("Invalid budget"))).toContain("Too high.");
    roleNamed("button", "Before").focus();
    await userEvent.keyboard("{Tab}");
    expect(sliderNamed("Invalid budget").matches(":focus-visible")).toBe(true);
    expectInvalidFocusRing("focused thumb", thumbOf("Invalid budget"));

    sliderNamed("Invalid budget").blur();
    expectInvalidRing("thumb at rest", thumbOf("Invalid budget"));
  });
  it.each([
    { state: "enabled", isDisabled: false },
    { state: "disabled", isDisabled: true },
  ])("draws the $state track and its fill apart in forced-colors mode", async ({ isDisabled }) => {
    await withForcedColors("active", async () => {
      renderSlider(<Slider label="Volume" defaultValue={50} isDisabled={isDisabled} />);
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

describe("Slider onValueCommitted", () => {
  it("changes the value along a thumb drag and commits once when it ends, not while it moves", async () => {
    const commits: number[] = [];
    const onChange = vi.fn();
    renderSlider(
      <div style={{ width: 400 }}>
        <Slider
          label="Drag"
          defaultValue={0}
          onChange={onChange}
          onValueCommitted={(value) => commits.push(value)}
        />
      </div>
    );
    const control = controlOf("Drag");
    const box = control.getBoundingClientRect();
    await userEvent.hover(page.elementLocator(thumbOf("Drag")));
    const midDrag = await whilePointerPressed(async () => {
      await userEvent.hover(page.elementLocator(control), {
        position: { x: box.width * 0.75, y: box.height / 2 },
      });
      return { changes: onChange.mock.calls.length, commits: [...commits] };
    });
    // The thumb moved while the button was held, and nothing committed until the release.
    expect(midDrag.changes).toBeGreaterThan(0);
    expect(midDrag.commits).toEqual([]);
    // The thumb centers on the control edges, so 75% of the control's width is 75.
    expect(commits).toHaveLength(1);
    expect(commits[0]).toBeGreaterThanOrEqual(73);
    expect(commits[0]).toBeLessThanOrEqual(77);
    expect(commits[0]).toBe(valueNow("Drag"));
    expect(onChange).toHaveBeenLastCalledWith(valueNow("Drag"));
  });

  it("commits the starting value once when a drag moves away and comes back", async () => {
    const start = 40;
    const commits: number[] = [];
    const onChange = vi.fn();
    renderSlider(
      <div style={{ width: 400 }}>
        <Slider
          label="Return"
          defaultValue={start}
          onChange={onChange}
          onValueCommitted={(value) => commits.push(value)}
        />
      </div>
    );
    const control = controlOf("Return");
    const box = control.getBoundingClientRect();
    const thumb = thumbOf("Return").getBoundingClientRect();
    // The press starts on the thumb's center, so returning the pointer there returns the value.
    const origin = { x: thumb.left + thumb.width / 2 - box.left, y: box.height / 2 };
    await userEvent.hover(page.elementLocator(control), { position: origin });
    await whilePointerPressed(async () => {
      await userEvent.hover(page.elementLocator(control), {
        position: { x: box.width * 0.75, y: box.height / 2 },
      });
      await userEvent.hover(page.elementLocator(control), { position: origin });
    });
    expect(onChange).toHaveBeenLastCalledWith(start);
    expect(commits).toEqual([start]);
  });

  it("does not commit a press that never moves the value", async () => {
    const commits: number[] = [];
    const onChange = vi.fn();
    renderSlider(
      <div style={{ width: 400 }}>
        <Slider
          label="Still"
          defaultValue={40}
          onChange={onChange}
          onValueCommitted={(value) => commits.push(value)}
        />
      </div>
    );
    await userEvent.hover(page.elementLocator(thumbOf("Still")));
    await whilePointerPressed(() => undefined);
    expect(onChange).not.toHaveBeenCalled();
    expect(commits).toEqual([]);
    expect(valueNow("Still")).toBe(40);
  });

  it("commits once for a press on the track", async () => {
    const commits: number[] = [];
    renderSlider(
      <div style={{ width: 400 }}>
        <Slider label="Press" defaultValue={0} onValueCommitted={(value) => commits.push(value)} />
      </div>
    );
    const control = controlOf("Press");
    const box = control.getBoundingClientRect();
    await userEvent.click(page.elementLocator(control), {
      position: { x: box.width * 0.25, y: box.height / 2 },
    });
    expect(commits).toHaveLength(1);
    expect(commits[0]).toBeGreaterThanOrEqual(23);
    expect(commits[0]).toBeLessThanOrEqual(27);
  });

  it("commits each key press with the value it reached", async () => {
    const commits: number[] = [];
    renderSlider(<Slider label="Size" defaultValue={50} onValueCommitted={(value) => commits.push(value)} />);
    sliderNamed("Size").focus();
    await userEvent.keyboard("{ArrowRight}{ArrowRight}{Home}");
    expect(commits).toEqual([51, 52, 0]);
  });
});

/**
 * The reset listener's plumbing is proved in `use-form-reset.browser.test.tsx`. Slider
 * remounts its base-ui root on reset, as NumberField does, so these cases prove the remount
 * restores the uncontrolled value and what the form submits, and keeps focus on its thumb.
 */
describe("Slider native form reset", () => {
  it("restores an uncontrolled value on native reset, and submits it", async () => {
    const onChange = vi.fn();
    renderSlider(
      <form aria-label="Volume form">
        <Slider label="Volume" name="volume" defaultValue={30} onChange={onChange} />
      </form>
    );
    sliderNamed("Volume").focus();
    await userEvent.keyboard("{ArrowRight}{ArrowRight}");
    expect(valueNow("Volume")).toBe(32);
    const edits = onChange.mock.calls.length;

    formNamed("Volume form").reset();

    await expect.poll(() => valueNow("Volume")).toBe(30);
    expect(document.activeElement, "the remount keeps focus on the thumb").toBe(sliderNamed("Volume"));
    expect(onChange, "native reset does not call onChange").toHaveBeenCalledTimes(edits);
    expect(new FormData(formNamed("Volume form")).getAll("volume")).toEqual(["30"]);
  });

  it("restores an uncontrolled range on native reset, and keeps focus on the thumb that held it", async () => {
    renderSlider(
      <form aria-label="Price form">
        <Slider label="Price" name="price" defaultValue={[20, 80]} />
      </form>
    );
    sliderNamed("Price, maximum").focus();
    await userEvent.keyboard("{ArrowLeft}{ArrowLeft}{ArrowLeft}");
    expect(valueNow("Price, maximum")).toBe(77);

    formNamed("Price form").reset();

    await expect.poll(() => valueNow("Price, maximum")).toBe(80);
    expect(valueNow("Price, minimum")).toBe(20);
    expect(document.activeElement).toBe(sliderNamed("Price, maximum"));
    expect(new FormData(formNamed("Price form")).getAll("price")).toEqual(["20", "80"]);
  });

  it("keeps a controlled value parent-owned through native reset", async () => {
    function ControlledVolume() {
      const [current, setCurrent] = useState(30);
      return (
        <form aria-label="Volume form">
          <Slider label="Volume" name="volume" value={current} onChange={setCurrent} />
          <Slider label="Balance" defaultValue={50} />
        </form>
      );
    }
    renderSlider(<ControlledVolume />);
    sliderNamed("Volume").focus();
    await userEvent.keyboard("{ArrowRight}{ArrowRight}");
    expect(valueNow("Volume")).toBe(32);
    sliderNamed("Balance").focus();
    await userEvent.keyboard("{ArrowRight}");

    formNamed("Volume form").reset();
    // The uncontrolled sibling resets in the same task a controlled remount would, so once it
    // is back the controlled slider has had its chance to reset.
    await expect.poll(() => valueNow("Balance")).toBe(50);

    expect(valueNow("Volume")).toBe(32);
    expect(new FormData(formNamed("Volume form")).getAll("volume")).toEqual(["32"]);
  });

  it("keeps focus on the surviving thumb when a reset shrinks the range, and resets again", async () => {
    const price = (defaultValue: SliderValue) =>
      withLocale(
        "en-US",
        <form aria-label="Price form">
          <Slider label="Price" name="price" defaultValue={defaultValue} />
        </form>
      );
    const { rerender } = renderThemed(price([20, 80]));
    sliderNamed("Price, maximum").focus();
    rerender(price(50));

    formNamed("Price form").reset();

    await expect.poll(() => valueNow("Price")).toBe(50);
    expect(document.activeElement, "focus moves to the one thumb left").toBe(sliderNamed("Price"));

    await userEvent.keyboard("{ArrowRight}");
    expect(valueNow("Price")).toBe(51);
    formNamed("Price form").reset();

    await expect.poll(() => valueNow("Price")).toBe(50);
    expect(document.activeElement).toBe(sliderNamed("Price"));
    expect(new FormData(formNamed("Price form")).getAll("price")).toEqual(["50"]);
  });
});

// Unit under test: the label row of a slider with `showValue`. Each formatted value is one box that
// a line breaks around and not inside. A value narrower than the room the label leaves sits beside
// the label, and a wider one moves onto a line of its own. The label leaves the value a minimum
// width, so a long label wraps first. An `nb-NO` amount joins its digit groups with no-break spaces
// and stays whole. Each fixture clears its placement by 20px or more at both densities, in serif and
// sans-serif text. Oracles: the rendered lines of the label's word and of one formatted value, read
// through a DOM `Range`, and the label's edges.
describe("Slider label row", () => {
  describe.each([
    [
      "a short USD range value",
      "Budget",
      "$20",
      "beside",
      "en-US",
      <Slider
        key="range"
        label="Budget"
        showValue
        minValue={0}
        maxValue={100}
        defaultValue={[10, 20]}
        formatOptions={{ style: "currency", currency: "USD", maximumFractionDigits: 0 }}
      />,
    ],
    [
      "an nb-NO NOK amount wider than the room beside the label",
      "Totalbudsjett",
      "5\u00a0000\u00a0000\u00a0000,00\u00a0NOK",
      "below",
      "nb-NO",
      <Slider
        key="amount"
        label="Totalbudsjett"
        showValue
        minValue={0}
        maxValue={5000000000}
        defaultValue={5000000000}
        formatOptions={{ style: "currency", currency: "NOK", currencyDisplay: "code" }}
      />,
    ],
  ] as const)("with %s", (_kind, word, amount, placement, locale, slider) => {
    it.each(DENSITIES)(
      "keeps the label's word and one value each on one line, apart, in a 192px row at %s",
      (density) => {
        stampDensity(density);
        renderSlider(<div style={{ width: 192 }}>{slider}</div>, locale);
        const label = textNamed(word);
        expect(wordLineCount(label, word)).toBe(1);
        const value = label.parentElement?.querySelector("[data-slot=slider-value]");
        if (!(value instanceof HTMLElement)) {
          throw new Error("expected the slider value in the label row");
        }
        expect(wordLineCount(value, amount)).toBe(1);
        const labelBox = label.getBoundingClientRect();
        const valueBox = value.getBoundingClientRect();
        const placed =
          valueBox.left > labelBox.right
            ? "beside"
            : valueBox.top >= labelBox.bottom
              ? "below"
              : "overlapping";
        expect(placed).toBe(placement);
      }
    );
  });

  it.each(DENSITIES)(
    "keeps a short value on one line beside a long label in a 192px row at %s",
    (density) => {
      stampDensity(density);
      renderSlider(
        <div style={{ width: 192 }}>
          <Slider
            label="Maximum annual electricity spend"
            showValue
            minValue={0}
            maxValue={500}
            defaultValue={250}
            formatOptions={{ style: "currency", currency: "USD" }}
          />
        </div>
      );
      const label = textNamed("Maximum annual electricity spend");
      expect(wordLineCount(label, "electricity")).toBe(1);
      const value = label.parentElement?.querySelector("[data-slot=slider-value]");
      if (!(value instanceof HTMLElement)) {
        throw new Error("expected the slider value beside the label");
      }
      expect(wordLineCount(value, "$250.00")).toBe(1);
      expect(value.getBoundingClientRect().left).toBeGreaterThan(label.getBoundingClientRect().right);
    }
  );
});
