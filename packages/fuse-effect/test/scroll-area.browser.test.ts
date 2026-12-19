import * as Schema from "effect/Schema";
import * as BrowserHost from "effect/ui/html/BrowserHost";
import * as Html from "effect/ui/html/Html";
import { afterEach, describe, expect, it } from "vitest";
import { page, userEvent } from "vitest/browser";

import { saveFailure } from "../../fuse/test/failure-capture.ts";
import { fkasPrivate, stampTheme } from "../../fuse/test/theme-fixtures.ts";
import "../dist/styles.css";
import "../dist/themes.css";
import { ScrollArea } from "../src/scroll-area";
import { mountEffect } from "./mount";

// Expectations come from React Fuse's scroll-area.browser.test.tsx: an `always` bar shows and a
// `hover` bar shows only while its own area is hovered, an overflowing viewport takes focus and
// scrolls natively on keys and the wheel, the focus outline paints at the root's edge and over the
// thumb, and a vertical area holds its content to the viewport where a horizontal one lets it grow.

afterEach(async ({ task }) => {
  await saveFailure(task);
  for (const styles of document.head.querySelectorAll("[data-scroll-area-test-styles]")) styles.remove();
});

/** The test page's own rules, as React Fuse's suite injects them. */
function injectStyles(): void {
  const styles = document.createElement("style");
  styles.dataset.scrollAreaTestStyles = "";
  // Visibility, not the fade, is the contract, so a hover bar reaches its end opacity at once.
  styles.textContent = '[data-slot="scroll-area-scrollbar"] { transition: none; }';
  document.head.append(styles);
}

const LONG_LINE = "A single line of text far longer than the narrow scroll area that holds it";

const AreaProps = Schema.Struct({
  label: Schema.String,
  items: Schema.Finite,
  style: Schema.String,
  type: Schema.Literals(["hover", "always", "auto"]),
  orientation: Schema.Literals(["vertical", "horizontal"]),
  line: Schema.Boolean,
  wide: Schema.Boolean,
});
type AreaOptions = typeof AreaProps.Type;

const DEFAULTS: AreaOptions = {
  label: "List",
  items: 30,
  style: "width:320px;height:128px",
  type: "hover",
  orientation: "vertical",
  line: false,
  wide: false,
};

const Areas = Html.component({
  name: "ScrollAreas",
  props: Schema.Struct({ areas: Schema.Array(AreaProps) }),
  model: Schema.Struct({}),
  message: Schema.Never,
}).make({
  init: () => ({}),
  update: ($) => $.model,
  view: (h) =>
    h.div.children(
      h.button.attr("type", "button").children("Before the area"),
      ...h.props.areas.map((area) =>
        ScrollArea(h, {
          key: area.label,
          type: area.type,
          orientation: area.orientation,
          view: (scrollArea) =>
            scrollArea.area(
              h.div.attr("style", area.style),
              area.line
                ? h.p
                    .attr("style", "overflow:hidden;white-space:nowrap;text-overflow:ellipsis")
                    .children(LONG_LINE)
                : h.div.children(
                    ...(area.wide ? [h.div.attr("style", "width:640px;height:8px")] : []),
                    h.ul.children(
                      h.li.children(area.label),
                      ...Array.from({ length: area.items }, (_, index) =>
                        h.li.children(`${area.label} row ${String(index + 1)}`)
                      )
                    )
                  )
            ),
        })
      )
    ),
});

const mount = (...areas: ReadonlyArray<Partial<AreaOptions>>) => {
  injectStyles();
  const mounted = mountEffect((container, key) =>
    BrowserHost.mount(Areas, { areas: areas.map((area) => ({ ...DEFAULTS, ...area })) }, container, { key })
  );
  // Stamped with fkas/private, as React Fuse's suite renders under a ThemeScope, for the color checks.
  stampTheme(mounted.host, fkasPrivate);
  return mounted;
};

function labeledText(name: string): HTMLElement {
  const element = page.getByText(name, { exact: true }).element();
  if (!(element instanceof HTMLElement)) throw new Error(`Expected labeled text ${name}`);
  return element;
}

/** The part with `slot` around the text, located by its data-slot, since the parts have no role. */
function around(name: string, slot: string): HTMLElement {
  const found = labeledText(name).closest(`[data-slot=${slot}]`);
  if (!(found instanceof HTMLElement)) throw new Error(`Expected ${slot} around ${name}`);
  return found;
}

/** The part with `slot` inside the area around the text. The kit hides the bar from assistive technology. */
function partIn(name: string, slot: string): HTMLElement {
  const found = around(name, "scroll-area").querySelector(`[data-slot=${slot}]`);
  if (!(found instanceof HTMLElement)) throw new Error(`Expected ${slot} in the area around ${name}`);
  return found;
}

async function waitForOverflow(name: string, attribute: "data-has-overflow-y" | "data-has-overflow-x") {
  await expect.poll(() => around(name, "scroll-area").hasAttribute(attribute)).toBe(true);
}

const before = () => page.getByRole("button", { name: "Before the area" }).element();

describe("ScrollArea", () => {
  it("keeps an always bar visible and reveals a hover bar only while its own area is hovered", async () => {
    mount(
      { label: "Always on", type: "always", style: "height:128px" },
      { label: "Hover gated", type: "hover", style: "height:128px" }
    );
    await waitForOverflow("Always on", "data-has-overflow-y");
    await waitForOverflow("Hover gated", "data-has-overflow-y");

    expect(getComputedStyle(partIn("Always on", "scroll-area-scrollbar")).opacity).toBe("1");
    const hover = partIn("Hover gated", "scroll-area-scrollbar");
    await userEvent.hover(labeledText("Always on"));
    await expect.poll(() => Number.parseFloat(getComputedStyle(hover).opacity)).toBe(0);
    expect(getComputedStyle(hover).pointerEvents).toBe("none");

    await userEvent.hover(labeledText("Hover gated"));
    await expect.poll(() => Number.parseFloat(getComputedStyle(hover).opacity)).toBe(1);
    expect(getComputedStyle(hover).pointerEvents).toBe("auto");
  });

  it("mounts an auto bar only while the content overflows", async () => {
    mount({ label: "Short", type: "auto", items: 1 }, { label: "Long", type: "auto" });
    await waitForOverflow("Long", "data-has-overflow-y");
    expect(around("Long", "scroll-area").querySelector("[data-slot=scroll-area-scrollbar]")).not.toBeNull();
    expect(around("Short", "scroll-area").querySelector("[data-slot=scroll-area-scrollbar]")).toBeNull();
  });

  it.each(["ArrowDown", "PageDown"])("scrolls a focused overflow viewport natively on %s", async (key) => {
    mount({ label: "Keyboard list" });
    await waitForOverflow("Keyboard list", "data-has-overflow-y");
    const viewport = around("Keyboard list", "scroll-area-viewport");
    expect(viewport.tabIndex).toBe(0);
    viewport.focus();
    expect(document.activeElement).toBe(viewport);
    expect(viewport.scrollTop).toBe(0);

    const keydowns: KeyboardEvent[] = [];
    viewport.addEventListener("keydown", (event) => keydowns.push(event));
    await userEvent.keyboard(`{${key}}`);
    await expect.poll(() => viewport.scrollTop).toBeGreaterThan(0);
    // A script can move scrollTop after cancelling the key, so the scroll alone does not prove a native one.
    expect(
      keydowns.map((event) => ({
        key: event.key,
        isTrusted: event.isTrusted,
        defaultPrevented: event.defaultPrevented,
      }))
    ).toEqual([{ key, isTrusted: true, defaultPrevented: false }]);
  });

  it("scrolls an overflow viewport natively on a trusted wheel", async () => {
    mount({ label: "Wheel list" });
    await waitForOverflow("Wheel list", "data-has-overflow-y");
    const viewport = around("Wheel list", "scroll-area-viewport");
    viewport.focus();
    const wheels: WheelEvent[] = [];
    viewport.addEventListener("wheel", (event) => wheels.push(event), { passive: true });
    await userEvent.wheel(viewport, { delta: { y: 160 } });
    await expect.poll(() => viewport.scrollTop).toBeGreaterThan(0);
    expect(wheels.map(({ isTrusted, defaultPrevented }) => ({ isTrusted, defaultPrevented }))).toEqual([
      { isTrusted: true, defaultPrevented: false },
    ]);
  });

  // Oracle: React Fuse's sideways wheel test. A vertical area draws no horizontal bar, so a trusted
  // wheel down and sideways scrolls it down, which shows the wheel landed, and not sideways.
  it("keeps a vertical area from scrolling sideways on a trusted wheel", async () => {
    mount({ label: "Wide list", wide: true });
    await waitForOverflow("Wide list", "data-has-overflow-y");
    const viewport = around("Wide list", "scroll-area-viewport");
    await userEvent.wheel(viewport, { delta: { x: 160, y: 160 } });
    await expect.poll(() => viewport.scrollTop).toBeGreaterThan(0);
    expect(viewport.scrollLeft).toBe(0);
  });

  it("outlines the focused viewport on the indicator that covers the root, above the thumb", async () => {
    mount({ label: "Focus list", type: "always" });
    await waitForOverflow("Focus list", "data-has-overflow-y");
    const root = around("Focus list", "scroll-area");
    const viewport = around("Focus list", "scroll-area-viewport");
    const indicator = partIn("Focus list", "scroll-area-focus-indicator");
    // The indicator is the root's last child and covers its padding box, so it paints over the
    // positioned scrollbar and its thumb, and the pointer passes through it.
    expect(root.lastElementChild).toBe(indicator);
    expect(indicator.getAttribute("aria-hidden")).toBe("true");
    const style = getComputedStyle(indicator);
    expect(style.position).toBe("absolute");
    expect(style.pointerEvents).toBe("none");
    expect(indicator.getBoundingClientRect().height).toBe(root.clientHeight);

    before().focus();
    expect(getComputedStyle(indicator).outlineStyle).toBe("none");
    await userEvent.tab();
    expect(document.activeElement).toBe(viewport);
    expect(viewport.matches(":focus-visible")).toBe(true);
    const focused = getComputedStyle(indicator);
    expect(focused.outlineStyle).toBe("solid");
    expect(focused.outlineWidth).toBe("2px");
    expect(focused.outlineOffset).toBe("-2px");
    // Oracle: the theme's `--ring`, resolved on a probe inside the same scope.
    const probe = document.createElement("span");
    probe.style.color = "var(--ring)";
    root.append(probe);
    const ring = getComputedStyle(probe).color;
    probe.remove();
    expect(focused.outlineColor).toBe(ring);
  });

  it("holds a vertical area's content to the viewport so a truncated line ellipsizes at its edge", async () => {
    mount({ label: "Line", line: true, style: "width:160px;height:96px" });
    await expect.element(page.getByText(LONG_LINE)).toBeInTheDocument();
    const line = labeledText(LONG_LINE);
    const viewport = around(LONG_LINE, "scroll-area-viewport");
    expect(line.scrollWidth).toBeGreaterThan(line.clientWidth);
    expect(line.getBoundingClientRect().width).toBe(viewport.clientWidth);
    expect(viewport.scrollWidth).toBe(viewport.clientWidth);
  });

  it("lets a horizontal area's content grow to its widest line so the viewport scrolls across it", async () => {
    mount({ label: "Line", line: true, orientation: "horizontal", style: "width:160px;height:96px" });
    await expect.element(page.getByText(LONG_LINE)).toBeInTheDocument();
    const line = labeledText(LONG_LINE);
    const viewport = around(LONG_LINE, "scroll-area-viewport");
    expect(line.scrollWidth).toBe(line.clientWidth);
    expect(viewport.scrollWidth).toBeGreaterThan(viewport.clientWidth);
  });

  // The kit hides the native scrollbar with an inline `scrollbar-width: none`, which Chrome 121 and
  // Safari 18.2 first apply. Below them only a `::-webkit-scrollbar` rule hides it.
  it("hides the viewport's native scrollbar below the browsers that apply scrollbar-width", async () => {
    mount({ label: "Native" });
    await waitForOverflow("Native", "data-has-overflow-y");
    const viewport = around("Native", "scroll-area-viewport");
    expect(getComputedStyle(viewport, "::-webkit-scrollbar").display).toBe("none");
  });
});

/** A 200px vertical area holding a 600px row whose button sits at the row's end. */
const FarButtonArea = Html.component({
  name: "ScrollAreaFarButton",
  model: Schema.Struct({}),
  message: Schema.Never,
}).make({
  init: () => ({}),
  update: ($) => $.model,
  view: (h) =>
    ScrollArea(h, {
      view: (scrollArea) =>
        scrollArea.area(
          h.div.attr("style", "width:200px;height:100px"),
          h.div
            .attr("style", "width:600px;height:300px;display:flex;justify-content:flex-end")
            .children(h.button.attr("type", "button").children("Far"))
        ),
    }),
});

describe("ScrollArea sideways focus", () => {
  // Oracle: React Fuse's case. Focus scrolls its target's scroll container to reveal it, so a
  // vertical area whose content clips its sideways overflow stays at its start, and the control
  // still takes focus.
  it("keeps a vertical area at its start when focus lands on a control past its edge", async () => {
    mountEffect((container, key) => BrowserHost.mount(FarButtonArea, {}, container, { key }));
    const button = page.getByRole("button", { name: "Far" });
    await expect.element(button).toBeInTheDocument();
    const far = button.element();
    if (!(far instanceof HTMLElement)) throw new Error("Expected the button");
    const viewport = far.closest("[data-slot=scroll-area-viewport]");
    if (!(viewport instanceof HTMLElement)) throw new Error("Expected the area's viewport");
    await expect.poll(() => viewport.scrollHeight > viewport.clientHeight).toBe(true);
    far.focus();
    expect([document.activeElement === far, viewport.scrollLeft]).toEqual([true, 0]);
  });
});
