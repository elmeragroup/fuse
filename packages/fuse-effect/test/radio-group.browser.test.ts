import * as Schema from "effect/Schema";
import * as BrowserHost from "effect/ui/html/BrowserHost";
import * as Html from "effect/ui/html/Html";
import * as UiSchema from "effect/ui/UiSchema";
import { describe, expect, it, onTestFinished, vi } from "vitest";
import { page, userEvent } from "vitest/browser";

import { assertNoAxeViolations } from "../../fuse/test/axe.ts";
import { cssVarColor } from "../../fuse/test/css-var-color.ts";
import { expectFocusInsideFill, expectStateFill, focusByKeyboard } from "../../fuse/test/forced-highlight.ts";
import { withForcedColors } from "../../fuse/test/media-emulation.ts";
import { differsFromCanvas, middleOf } from "../../fuse/test/screenshot-pixels.ts";
import { fkasPrivate, stampTheme } from "../../fuse/test/theme-fixtures.ts";
import "../dist/styles.css";
import "../dist/themes.css";
import { FieldSet } from "../src/field";
import { List } from "../src/icons";
import { RadioGroup, RadioItemGroup } from "../src/radio-group";
import type { RadioGroupParts } from "../src/radio-group";
import { SelectionItem } from "../src/selection-item";
import { mountEffect } from "./mount";

// Expectations come from React Fuse's radio-group.browser.test.tsx: a group named by its legend, a
// label click that picks, a controlled value that only the model moves, arrow keys that wrap and
// skip a disabled radio, the invalid face, a read-only required group's form value, the submitted
// value after a native reset, a disabled row dimmed once, and the icon button.

const CONTRACTS = [
  { value: "fixed", label: "Fixed" },
  { value: "spot", label: "Spot" },
  { value: "hourly", label: "Hourly" },
] as const;

const VIEWS = [
  { value: "list", label: "List" },
  { value: "house", label: "Home" },
] as const;

const PlanProps = Schema.Struct({
  contract: Schema.NullOr(Schema.String),
  /** Whether the model ignores `Picked`, as a controlled React group without `onChange`. */
  ignorePicks: Schema.Boolean,
  spotDisabled: Schema.Boolean,
  readOnly: Schema.Boolean,
  required: Schema.Boolean,
  invalid: Schema.Boolean,
});

type PlanOptions = typeof PlanProps.Type;

const DEFAULTS: PlanOptions = {
  contract: null,
  ignorePicks: false,
  spotDisabled: false,
  readOnly: false,
  required: false,
  invalid: false,
};

const PlanMessage = UiSchema.TaggedEnum({
  PickedContract: { value: Schema.String },
  PickedView: { value: Schema.String },
  Cleared: {},
});

/** A form with a contract group named by its legend, a view group of icon buttons, and buttons around them. */
const Plan = Html.component({
  name: "RadioGroupPlan",
  props: PlanProps,
  model: Schema.Struct({ contract: Schema.NullOr(Schema.String), view: Schema.String }),
  message: PlanMessage,
}).make({
  init: ({ props }) => ({ contract: props.contract, view: "list" }),
  update: {
    PickedContract: ($, { value }) => ($.props.ignorePicks ? $.model : $.evolve({ contract: value })),
    PickedView: ($, { value }) => $.evolve({ view: value }),
    Cleared: ($) => $.evolve({ contract: null }),
  },
  view: (h, model) =>
    h.div.children(
      h.button.attr("type", "button").children("Before"),
      h.form.attr("aria-label", "Plan form").children(
        RadioGroup(h, {
          props: {
            value: model.contract,
            items: CONTRACTS.map(({ value }) => ({
              value,
              disabled: value === "spot" && h.props.spotDisabled ? true : undefined,
            })),
            name: "contract",
            readOnly: h.props.readOnly,
            required: h.props.required,
            invalid: h.props.invalid ? true : undefined,
          },
          onEmit: { Picked: ({ value }) => PlanMessage.PickedContract({ value }) },
          key: "contract",
          label: "Contract",
          errorMessage: "Pick a contract.",
          view: (group) =>
            group
              .root(h.div)
              .children(
                CONTRACTS.map(({ value, label }) => group.radioRow({ element: h.div, value }, label))
              ),
        }),
        RadioGroup(h, {
          props: { value: model.view, items: VIEWS.map(({ value }) => ({ value })), name: "view" },
          key: "view",
          onEmit: { Picked: ({ value }) => PlanMessage.PickedView({ value }) },
          orientation: "horizontal",
          view: (group) =>
            group
              .root(h.div.attr("aria-label", "View"))
              .children(
                VIEWS.map(({ value, label }) =>
                  group.iconButton({ element: h.button.attr("aria-label", label), value, size: "icon-sm" })
                )
              ),
        }),
        h.button.attr("type", "submit").children("Save")
      ),
      h.button.attr("type", "button").on("click", PlanMessage.Cleared()).children("Clear contract"),
      h.button.attr("type", "button").children("After")
    ),
});

/** Mounts the plan in a host stamped with fkas/private, as React Fuse's suite renders under a ThemeScope. */
const mount = (options: Partial<PlanOptions> = {}) => {
  const mounted = mountEffect((container, key) =>
    BrowserHost.mount(Plan, { ...DEFAULTS, ...options }, container, { key })
  );
  stampTheme(mounted.host, fkasPrivate);
  return mounted;
};

const radio = (name: string) => page.getByRole("radio", { name, exact: true });

function element(locator: ReturnType<typeof radio>): HTMLElement {
  const found = locator.element();
  if (!(found instanceof HTMLElement)) throw new Error("Expected an HTML element");
  return found;
}

function entries(host: Element): Array<[string, string]> {
  const form = host.querySelector("form");
  if (form === null) throw new Error("Expected the form");
  return [...new FormData(form).entries()].map(([name, value]) => [
    name,
    value instanceof File ? value.name : value,
  ]);
}

/** The product of the element's and its ancestors' opacities. */
function effectiveOpacity(from: Element): number {
  let opacity = 1;
  for (let node: Element | null = from; node !== null; node = node.parentElement) {
    opacity *= Number.parseFloat(getComputedStyle(node).opacity);
  }
  return opacity;
}

describe("RadioGroup", () => {
  it("is named by its legend, picks from a click on a row's label text, and passes axe", async () => {
    const { host } = mount();
    await expect.element(page.getByRole("radiogroup", { name: "Contract", exact: true })).toBeVisible();
    await expect.element(radio("Fixed")).toHaveAttribute("aria-checked", "false");
    await userEvent.click(page.getByText("Fixed", { exact: true }));
    await expect.element(radio("Fixed")).toHaveAttribute("aria-checked", "true");
    expect(entries(host)).toEqual([
      ["contract", "fixed"],
      ["view", "list"],
    ]);
    await assertNoAxeViolations(host);
  });

  it("writes Fuse's parts, and draws the indicator only while its radio is checked", async () => {
    mount({ contract: "fixed" });
    const group = page.getByRole("radiogroup", { name: "Contract", exact: true });
    await expect.element(group).toHaveAttribute("data-slot", "radio-group");
    await expect.element(group).toHaveAttribute("data-direction", "vertical");
    await expect.element(radio("Fixed")).toHaveAttribute("data-slot", "radio-group-item");
    await expect.element(radio("Fixed")).toHaveAttribute("data-skeleton-part", "radio-group-item");
    expect(element(radio("Fixed")).querySelector('[data-slot="radio-group-indicator"]')).not.toBeNull();
    expect(element(radio("Spot")).querySelector('[data-slot="radio-group-indicator"]')).toBeNull();
    await userEvent.click(radio("Spot"));
    await vi.waitFor(() => {
      expect(element(radio("Fixed")).querySelector('[data-slot="radio-group-indicator"]')).toBeNull();
    });
    expect(element(radio("Spot")).querySelector('[data-slot="radio-group-indicator"]')).not.toBeNull();
  });

  it("keeps a controlled value when the model ignores the pick", async () => {
    mount({ contract: "fixed", ignorePicks: true });
    await userEvent.click(radio("Spot"));
    await expect.element(radio("Fixed")).toHaveAttribute("aria-checked", "true");
    await expect.element(radio("Spot")).toHaveAttribute("aria-checked", "false");
  });

  it("clears every radio when the model's value turns to null", async () => {
    mount({ contract: "fixed" });
    await expect.element(radio("Fixed")).toHaveAttribute("aria-checked", "true");
    await userEvent.click(page.getByRole("button", { name: "Clear contract", exact: true }));
    for (const name of ["Fixed", "Spot", "Hourly"]) {
      await expect.element(radio(name)).toHaveAttribute("aria-checked", "false");
    }
  });

  it("moves the pick with arrows, wraps, skips a disabled radio, and Tabs out of the group", async () => {
    mount({ contract: "fixed", spotDisabled: true });
    element(page.getByRole("button", { name: "Before", exact: true })).focus();
    await userEvent.keyboard("{Tab}");
    expect(document.activeElement).toBe(element(radio("Fixed")));

    await userEvent.keyboard("{ArrowDown}");
    await expect.element(radio("Hourly")).toHaveAttribute("aria-checked", "true");
    expect(document.activeElement).toBe(element(radio("Hourly")));
    await expect.element(radio("Spot")).toHaveAttribute("aria-checked", "false");

    await userEvent.keyboard("{ArrowDown}");
    await expect.element(radio("Fixed")).toHaveAttribute("aria-checked", "true");
    expect(document.activeElement).toBe(element(radio("Fixed")));

    await userEvent.keyboard("{Tab}");
    expect(document.activeElement).toBe(element(radio("List")));
  });

  it("shows the invalid face on every radio of an invalid group, a checked one keeping its primary border", async () => {
    mount({ contract: "fixed", invalid: true });
    const group = page.getByRole("radiogroup", { name: "Contract", exact: true });
    await expect.element(group).toHaveAttribute("aria-invalid", "true");
    await expect.element(page.getByRole("alert")).toHaveTextContent("Pick a contract.");
    const fixed = element(radio("Fixed"));
    const spot = element(radio("Spot"));
    expect(fixed.hasAttribute("data-invalid")).toBe(true);
    expect(spot.hasAttribute("data-invalid")).toBe(true);
    expect(getComputedStyle(fixed).borderTopColor).toBe(cssVarColor(fixed, "--primary"));
    expect(getComputedStyle(spot).borderTopColor).toBe(cssVarColor(spot, "--error"));
  });

  it("marks a read-only required group, keeps its value on a click, and submits it", async () => {
    const { host } = mount({ contract: "fixed", readOnly: true, required: true });
    const group = page.getByRole("radiogroup", { name: "Contract", exact: true });
    await expect.element(group).toHaveAttribute("aria-readonly", "true");
    await expect.element(group).toHaveAttribute("aria-required", "true");
    await userEvent.click(radio("Spot"));
    await expect.element(radio("Fixed")).toHaveAttribute("aria-checked", "true");
    await expect.element(radio("Spot")).toHaveAttribute("aria-checked", "false");
    expect(entries(host)).toEqual([
      ["contract", "fixed"],
      ["view", "list"],
    ]);
  });

  it("submits each group's shown pick after a native reset, and keeps focus", async () => {
    const { host } = mount({ contract: "fixed" });
    await userEvent.click(radio("Spot"));
    await userEvent.click(radio("Home"));
    await expect.element(radio("Home")).toHaveAttribute("aria-checked", "true");
    host.querySelector("form")?.reset();
    await vi.waitFor(() => {
      expect(entries(host)).toEqual([
        ["contract", "spot"],
        ["view", "house"],
      ]);
    });
    await expect.element(radio("Spot")).toHaveAttribute("aria-checked", "true");
    await expect.element(radio("Home")).toHaveAttribute("aria-checked", "true");
    expect(document.activeElement).toBe(element(radio("Home")));
  });
});

describe("RadioGroup radioRow", () => {
  it("dims a disabled row's circle and content once each", async () => {
    mount({ spotDisabled: true });
    await expect.element(radio("Spot")).toBeDisabled();
    expect(effectiveOpacity(element(radio("Spot")))).toBe(0.5);
    expect(effectiveOpacity(element(page.getByText("Spot", { exact: true })))).toBe(0.5);
    expect(effectiveOpacity(element(radio("Fixed")))).toBe(1);
    expect(effectiveOpacity(element(page.getByText("Fixed", { exact: true })))).toBe(1);
  });
});

describe("RadioGroup iconButton", () => {
  it("writes its slot and picks from a click", async () => {
    mount();
    await expect.element(radio("List")).toHaveAttribute("data-slot", "radio-icon-button");
    await expect.element(radio("List")).toHaveAttribute("aria-checked", "true");
    await userEvent.click(radio("Home"));
    await expect.element(radio("Home")).toHaveAttribute("aria-checked", "true");
    await expect.element(radio("List")).toHaveAttribute("aria-checked", "false");
  });
});

const PairProps = Schema.Struct({ kind: Schema.Literals(["rows", "icons"]) });

/**
 * A radio group named "Plan" of rows, "Fixed" picked over "Spot", or one named "View" of two icon
 * buttons with the same glyph, "List" picked over "Grid", 8px inside a host.
 */
const Pair = Html.component({
  name: "RadioGroupPair",
  props: PairProps,
  model: Schema.Struct({}),
  message: Schema.Never,
}).make({
  init: () => ({}),
  update: ($) => $.model,
  view: (h) =>
    h.div.attr("style", "padding: 8px").children(
      h.props.kind === "rows"
        ? RadioGroup(h, {
            props: { value: "fixed", items: [{ value: "fixed" }, { value: "spot" }] },
            view: (group) =>
              group
                .root(h.div.attr("aria-label", "Plan"))
                .children(
                  group.radioRow({ element: h.div, value: "fixed" }, "Fixed"),
                  group.radioRow({ element: h.div, value: "spot" }, "Spot")
                ),
          })
        : RadioGroup(h, {
            props: { value: "list", items: [{ value: "list" }, { value: "grid" }] },
            orientation: "horizontal",
            view: (group) =>
              group
                .root(h.div.attr("aria-label", "View"))
                .children(
                  group
                    .iconButton({ element: h.button.attr("aria-label", "List"), value: "list" })
                    .children(List(h)),
                  group
                    .iconButton({ element: h.button.attr("aria-label", "Grid"), value: "grid" })
                    .children(List(h))
                ),
          })
    ),
});

async function mountPair(kind: (typeof PairProps.Type)["kind"]) {
  const { host } = mountEffect((container, key) => BrowserHost.mount(Pair, { kind }, container, { key }));
  stampTheme(host, fkasPrivate);
  await expect.element(page.getByRole("radiogroup")).toBeInTheDocument();
  return host;
}

// Expectations come from React Fuse's radio-group.browser.test.tsx: in forced-colors mode the checked
// radio shows its dot and an unchecked one shows Canvas, and a checked icon button fills apart from an
// unchecked one and keeps that fill, with an outline inside it, under keyboard focus.
describe("RadioGroup in forced-colors mode", () => {
  it("marks the checked radio", async () => {
    await withForcedColors("active", async () => {
      await mountPair("rows");
      const regions = [middleOf(element(radio("Fixed")), 4), middleOf(element(radio("Spot")), 4)];
      const group = element(page.getByRole("radiogroup", { name: "Plan", exact: true }));
      expect(await differsFromCanvas(group, regions)).toEqual([true, false]);
    });
  });

  it("fills the checked icon button, apart from an unchecked one", async () => {
    await withForcedColors("active", async () => {
      await mountPair("icons");
      await expectStateFill(element(radio("List")), element(radio("Grid")), "checked");
    });
  });

  it("keeps the icon button's fill under keyboard focus and outlines it inside its fill", async () => {
    await withForcedColors("active", async () => {
      await mountPair("icons");
      const checked = element(radio("List"));
      await focusByKeyboard(checked);
      await expectFocusInsideFill(checked, "focused checked");
      await expectStateFill(checked, element(radio("Grid")), "focused checked");
    });
  });
});

const PlansProps = Schema.Struct({
  orientation: Schema.Literals(["vertical", "horizontal"]),
  selectable: Schema.Boolean,
  /** Whether the rows sit in a plain RadioGroup, with no list, instead of a RadioItemGroup. */
  plain: Schema.Boolean,
  /** Whether each circle sits at its row's end, after an "Edit" button in the label row. */
  end: Schema.Boolean,
});

type PlansOptions = typeof PlansProps.Type;

const PlansMessage = UiSchema.TaggedEnum({ Picked: { value: Schema.String } });

const PLANS = [
  { value: "fixed", title: "Fixed price", band: "Locked for twelve months." },
  { value: "variable", title: "Variable price", band: "Follows the market." },
  { value: "spot", title: "Spot price", band: "Changes by the hour." },
] as const;

/**
 * Three `radioItem` rows named "Fixed price", "Variable price" (disabled) and "Spot price", each with
 * a SubSection, under the name `plan` in a form named "Order", in a RadioItemGroup named "Plans" or a
 * plain RadioGroup.
 */
const Plans = Html.component({
  name: "RadioItemPlans",
  props: PlansProps,
  model: Schema.Struct({ value: Schema.NullOr(Schema.String) }),
  message: PlansMessage,
}).make({
  init: () => ({ value: null }),
  update: { Picked: ($, { value }) => $.evolve({ value }) },
  view: (h, model) => {
    const props = {
      value: model.value,
      items: PLANS.map(({ value }) => ({ value, disabled: value === "variable" ? true : undefined })),
      name: "plan",
    };
    const onEmit = { Picked: ({ value }: { readonly value: string }) => PlansMessage.Picked({ value }) };
    // The rows take no `key`, so each is told apart by its value.
    const rows = (group: RadioGroupParts<typeof PlansMessage.Type>) =>
      PLANS.map(({ value, title, band }) =>
        group.radioItem({
          value,
          controlPosition: h.props.end ? "end" : undefined,
          subSectionSelectable: h.props.selectable,
          children: [
            SelectionItem.Title(h.div).children(title),
            h.props.end
              ? SelectionItem.Actions(h.div).children(h.button.attr("type", "button").children("Edit"))
              : null,
          ],
          subSections: [SelectionItem.SubSection(h, { children: band })],
        })
      );
    return h.form.attr("aria-label", "Order").children(
      h.props.plain
        ? RadioGroup(h, {
            props,
            onEmit,
            orientation: h.props.orientation,
            view: (group) => group.root(h.div.attr("aria-label", "Plans")).children(rows(group)),
          })
        : RadioItemGroup(h, {
            props,
            onEmit,
            orientation: h.props.orientation,
            view: (group) =>
              group.root(h.div.attr("aria-label", "Plans")).children(group.list(h.div).children(rows(group))),
          })
    );
  },
});

/** Mounts the plans in a scope themed fkas/private, so role tokens resolve. */
function mountPlans(options: Partial<PlansOptions> = {}) {
  const scope = document.createElement("div");
  stampTheme(scope, fkasPrivate);
  document.body.append(scope);
  onTestFinished(() => scope.remove());
  return mountEffect(
    (container, key) =>
      BrowserHost.mount(
        Plans,
        { orientation: "vertical", selectable: false, plain: false, end: false, ...options },
        container,
        { key }
      ),
    scope
  );
}

/** The row around a title. */
function rowOf(title: string): HTMLElement {
  const row = element(page.getByText(title, { exact: true })).closest("[data-selection-item]");
  if (!(row instanceof HTMLElement)) throw new Error(`Expected the row around ${title}`);
  return row;
}

/** Lets the row's color transition finish, so computed colors are the end state. */
async function settled(row: HTMLElement): Promise<void> {
  await Promise.allSettled(row.getAnimations().map((animation) => animation.finished));
}

// Expectations come from React Fuse's selection-item.browser.test.tsx for RadioItem: a row in the
// `radio-item` slot that is a `listitem` of its group's list, named by its label row, picked from
// it and not from a SubSection unless the SubSection is selectable, a selectable SubSection that
// picks and focuses the radio so the arrow keys carry on, the disabled row, and the checked row's
// `--muted` tint.
describe("RadioItemGroup radioItem", () => {
  it("lists radio-item rows named by their titles, picks from a row but not its SubSection, and passes axe", async () => {
    const { host } = mountPlans();
    const fixed = radio("Fixed price");
    await expect.element(fixed).toHaveAttribute("aria-checked", "false");
    expect(page.getByRole("list").elements()).toHaveLength(1);
    expect(page.getByRole("listitem").elements()).toHaveLength(3);
    expect(rowOf("Fixed price").getAttribute("data-slot")).toBe("radio-item");
    expect(element(fixed).getAttribute("data-slot")).toBe("radio-group-item");

    await userEvent.click(page.getByText("Locked for twelve months.", { exact: true }));
    await expect.element(fixed).toHaveAttribute("aria-checked", "false");
    await userEvent.click(page.getByText("Fixed price", { exact: true }));
    await expect.element(fixed).toHaveAttribute("aria-checked", "true");
    expect(entries(host)).toEqual([["plan", "fixed"]]);
    await assertNoAxeViolations(host);
  });

  // The kit gives a radio no id, so the row gives it one for its label to point at.
  it("names and picks an end-aligned radio from its title, past the Edit button before it", async () => {
    mountPlans({ end: true });
    const edits = vi.fn();
    for (const edit of page.getByRole("button", { name: "Edit", exact: true }).elements()) {
      edit.addEventListener("click", edits);
    }
    // Oracle: the accessible-name computation. A label names the control it points at with all of
    // its text, the button's included.
    const fixed = radio("Fixed price Edit");
    const spot = radio("Spot price Edit");
    await userEvent.click(page.getByText("Fixed price", { exact: true }));
    await expect.element(fixed).toHaveAttribute("aria-checked", "true");
    // The picks redraw the rows, and the labels still point at their radios.
    await userEvent.click(page.getByText("Spot price", { exact: true }));
    await expect.element(spot).toHaveAttribute("aria-checked", "true");
    await userEvent.click(page.getByText("Fixed price", { exact: true }));
    await expect.element(fixed).toHaveAttribute("aria-checked", "true");
    expect(edits).not.toHaveBeenCalled();
  });

  it("picks and focuses a radio from its selectable SubSection's text, so the arrow keys carry on", async () => {
    mountPlans({ selectable: true });
    await userEvent.click(page.getByText("Locked for twelve months.", { exact: true }));
    await expect.element(radio("Fixed price")).toHaveAttribute("aria-checked", "true");
    await expect.element(radio("Fixed price")).toHaveFocus();
    await userEvent.keyboard("{ArrowDown}");
    await expect.element(radio("Spot price")).toHaveAttribute("aria-checked", "true");
  });

  // Oracle: the theme's documented roles. A disabled row fills with `--selection-disabled-background`
  // and shows the not-allowed cursor; a checked row fills with `--muted`.
  it("draws a disabled item's row, which ignores a press, and tints the checked row", async () => {
    mountPlans();
    await expect.element(radio("Variable price")).toBeDisabled();
    const variable = rowOf("Variable price");
    expect(variable.hasAttribute("data-disabled")).toBe(true);
    expect(rowOf("Fixed price").hasAttribute("data-disabled")).toBe(false);
    await settled(variable);
    expect(getComputedStyle(variable).backgroundColor).toBe(
      cssVarColor(variable, "--selection-disabled-background")
    );
    expect(getComputedStyle(variable).cursor).toBe("not-allowed");
    await userEvent.click(page.getByText("Variable price", { exact: true }), { force: true });
    await expect.element(radio("Variable price")).toHaveAttribute("aria-checked", "false");

    const fixed = rowOf("Fixed price");
    await userEvent.click(page.getByText("Fixed price", { exact: true }));
    await expect.element(radio("Fixed price")).toHaveAttribute("aria-checked", "true");
    await settled(fixed);
    expect(getComputedStyle(fixed).backgroundColor).toBe(cssVarColor(fixed, "--muted"));
  });

  // Oracle: the shell's documented layout. A vertical group joins its rows into one card, so only
  // the outer corners round; a horizontal group makes each row a card of its own on one line.
  it.each([
    ["vertical", false],
    ["horizontal", true],
  ] as const)("lays a %s group's rows out as one card or as their own", async (orientation, own) => {
    mountPlans({ orientation });
    await expect.element(radio("Spot price")).toBeInTheDocument();
    expect(getComputedStyle(rowOf("Variable price")).borderTopLeftRadius !== "0px").toBe(own);
    const tops = ["Fixed price", "Spot price"].map((title) => rowOf(title).getBoundingClientRect().top);
    expect(tops[0] === tops[1]).toBe(own);
  });

  it("draws rows with no list role in a plain RadioGroup", async () => {
    mountPlans({ plain: true });
    await expect.element(radio("Fixed price")).toBeInTheDocument();
    expect(page.getByRole("list").query()).toBeNull();
    expect(rowOf("Fixed price").hasAttribute("role")).toBe(false);
    expect(rowOf("Fixed price").getAttribute("data-slot")).toBe("radio-item");
  });
});

/**
 * Every Fuse option of the group and its composed parts given as `undefined`, as a wrapper that
 * forwards its own optional props does: a group named "Undefined" with a row "Defaulted", an icon
 * button "Defaulted icon" beside one sized `icon` named "Sized icon", and a `radioItem` row
 * "Defaulted item".
 */
const Forwarded = Html.component({
  name: "RadioGroupForwarded",
  model: Schema.Struct({}),
  message: Schema.Never,
}).make({
  init: () => ({}),
  update: ($) => $.model,
  view: (h) =>
    RadioGroup(h, {
      props: {
        value: null,
        items: ["row", "icon", "sized", "item"].map((value) => ({ value })),
      },
      orientation: undefined,
      pending: undefined,
      label: undefined,
      labelHidden: undefined,
      description: undefined,
      errorMessage: undefined,
      requiredMessage: undefined,
      view: (group) =>
        group.root(h.div.attr("aria-label", "Undefined")).children(
          group.radioRow({ element: h.div, value: "row", control: undefined }, "Defaulted"),
          group
            .iconButton({
              element: h.button.attr("aria-label", "Defaulted icon"),
              value: "icon",
              size: undefined,
            })
            .children(List(h)),
          group
            .iconButton({ element: h.button.attr("aria-label", "Sized icon"), value: "sized", size: "icon" })
            .children(List(h)),
          group.radioItem({
            value: "item",
            key: undefined,
            control: undefined,
            controlPosition: undefined,
            subSectionSelectable: undefined,
            element: undefined,
            subSections: undefined,
            children: SelectionItem.Title(h.div).children("Defaulted item"),
          })
        ),
    }),
});

// Expectations come from React Fuse's radio-group.browser.test.tsx: a wrapper that forwards its own
// optional props as `undefined` keeps the defaults and the wiring.
describe("RadioGroup with options forwarded as undefined", () => {
  it("keeps the defaults: a vertical, idle group, named radios on Fuse's parts, and the icon size", async () => {
    mountEffect((container, key) => BrowserHost.mount(Forwarded, {}, container, { key }));
    const group = page.getByRole("radiogroup", { name: "Undefined", exact: true });
    await expect.element(group).toHaveAttribute("data-direction", "vertical");
    expect(element(group).hasAttribute("aria-busy")).toBe(false);
    await expect.element(radio("Defaulted")).toHaveAttribute("data-slot", "radio-group-item");
    await expect.element(radio("Defaulted item")).toHaveAttribute("data-slot", "radio-group-item");
    const row = element(radio("Defaulted item")).closest("[data-selection-item]");
    expect(row?.tagName).toBe("DIV");
    expect(row?.getAttribute("data-slot")).toBe("radio-item");
    // The control sits before the label row at the default `start`.
    const control = element(radio("Defaulted item")).getBoundingClientRect();
    expect(control.right).toBeLessThan(
      element(page.getByText("Defaulted item")).getBoundingClientRect().left
    );
    expect(row?.querySelector('[data-slot="selection-item-sub-sections"]')).toBeNull();
    const defaulted = element(radio("Defaulted icon")).getBoundingClientRect();
    const sized = element(radio("Sized icon")).getBoundingClientRect();
    expect([defaulted.width, defaulted.height]).toEqual([sized.width, sized.height]);
  });
});

const PendingProps = Schema.Struct({
  pending: Schema.Boolean,
  label: Schema.NullOr(Schema.String),
  option: Schema.String,
});

/**
 * A radio group of one row, `pending` or not, named by a legend `label` or by nothing. The legend
 * goes in the label row with the spinner, as React Fuse's header row holds it.
 */
const Pending = Html.component({
  name: "RadioGroupPending",
  props: PendingProps,
  model: Schema.Struct({}),
  message: Schema.Never,
}).make({
  init: () => ({}),
  update: ($) => $.model,
  view: (h) =>
    RadioGroup(h, {
      props: { value: null, items: [{ value: "fixed" }] },
      pending: h.props.pending,
      label: h.props.label ?? undefined,
      view: (group) =>
        group.root(h.div).children(group.radioRow({ element: h.div, value: "fixed" }, h.props.option)),
    }),
});

function groupHosting(control: Element): HTMLElement | null {
  const found = page
    .getByRole("radiogroup")
    .elements()
    .find((group) => group.contains(control));
  return found instanceof HTMLElement ? found : null;
}

// Expectations come from React Fuse's radio-group.browser.test.tsx: a group that is not pending has
// no header row and no `aria-busy`; a pending group, labeled or not, has `aria-busy` and a header
// row before it whose spinner is decorative, so no image or status role shows.
describe("RadioGroup pending", () => {
  it("draws no header row and no aria-busy while idle, and a decorative spinner row while pending", async () => {
    for (const props of [
      { pending: false, label: null, option: "Bare fixed" },
      { pending: true, label: null, option: "Pending unlabeled" },
      { pending: true, label: "Contract", option: "Pending fixed" },
    ]) {
      const { host } = mountEffect((container, key) => BrowserHost.mount(Pending, props, container, { key }));
      stampTheme(host, fkasPrivate);
    }
    await expect.element(radio("Pending fixed")).toBeInTheDocument();

    const bare = groupHosting(element(radio("Bare fixed")));
    if (bare === null) throw new Error("expected the idle radiogroup");
    expect(bare.hasAttribute("aria-busy")).toBe(false);
    expect(bare.getAttribute("aria-labelledby")).toBeFalsy();
    expect(bare.previousElementSibling).toBeNull();

    const pendingGroups = page
      .getByRole("radiogroup")
      .elements()
      .filter((group) => group !== bare);
    expect(pendingGroups).toHaveLength(2);
    for (const group of pendingGroups) {
      expect(group.getAttribute("aria-busy")).toBe("true");
      const row = group.previousElementSibling;
      if (!(row instanceof HTMLElement)) throw new Error("expected a pending header row before the group");
      expect(row.querySelector("svg")?.getAttribute("aria-hidden")).toBe("true");
      expect(getComputedStyle(row).display).toBe("flex");
    }
    await expect.element(page.getByRole("radiogroup", { name: "Contract", exact: true })).toBeInTheDocument();
    expect(page.getByRole("img").query()).toBeNull();
    expect(page.getByRole("status").query()).toBeNull();
  });
});

const FramedProps = Schema.Struct({
  label: Schema.NullOr(Schema.String),
  labelHidden: Schema.Boolean,
  description: Schema.NullOr(Schema.String),
  errorMessage: Schema.NullOr(Schema.String),
  requiredMessage: Schema.NullOr(Schema.String),
  value: Schema.NullOr(Schema.String),
  invalid: Schema.Boolean,
  required: Schema.Boolean,
  setDisabled: Schema.Boolean,
});

type FramedOptions = typeof FramedProps.Type;

const FRAMED: FramedOptions = {
  label: "Contract",
  labelHidden: false,
  description: null,
  errorMessage: null,
  requiredMessage: null,
  value: null,
  invalid: false,
  required: false,
  setDisabled: false,
};

/** A radio group of two rows with its labeled options, in a Fuse FieldSet that can disable it. */
const Framed = Html.component({
  name: "RadioGroupFramed",
  props: FramedProps,
  model: Schema.Struct({}),
  message: Schema.Never,
}).make({
  init: () => ({}),
  update: ($) => $.model,
  view: (h) =>
    FieldSet(h, {
      props: { disabled: h.props.setDisabled ? true : undefined },
      view: (set) =>
        set.root(h.fieldset).children(
          set.legend(h.div).children("Billing"),
          RadioGroup(h, {
            props: {
              value: h.props.value,
              items: CONTRACTS.slice(0, 2).map(({ value }) => ({ value })),
              invalid: h.props.invalid ? true : undefined,
              required: h.props.required,
            },
            label: h.props.label ?? undefined,
            labelHidden: h.props.labelHidden,
            description: h.props.description ?? undefined,
            errorMessage: h.props.errorMessage ?? undefined,
            requiredMessage: h.props.requiredMessage ?? undefined,
            view: (group) =>
              group
                .root(h.props.label === null ? h.div.attr("aria-label", "Unlabeled") : h.div)
                .children(
                  CONTRACTS.slice(0, 2).map(({ value, label }) =>
                    group.radioRow({ element: h.div, value }, label)
                  )
                ),
          })
        ),
    }),
});

const mountFramed = (options: Partial<FramedOptions> = {}) => {
  const mounted = mountEffect((container, key) =>
    BrowserHost.mount(Framed, { ...FRAMED, ...options }, container, { key })
  );
  stampTheme(mounted.host, fkasPrivate);
  return mounted;
};

// Expectations come from React Fuse's field-frame.browser.test.tsx and radio-group.browser.test.tsx:
// the legend names the fieldset and the radiogroup, the description and the error describe them,
// a group without a label points at no legend, and a required group left empty words the missing
// choice.
describe("RadioGroup frame", () => {
  it("names the fieldset and the radiogroup by the legend, describes the group and its radios, and passes axe", async () => {
    const { host } = mountFramed({
      description: "Billed monthly.",
      invalid: true,
      errorMessage: "Pick one.",
    });
    const group = page.getByRole("radiogroup", { name: "Contract", exact: true });
    await expect.element(group).toHaveAccessibleDescription("Billed monthly. Pick one.");
    await expect.element(radio("Fixed")).toHaveAccessibleDescription("Billed monthly. Pick one.");
    await expect
      .element(page.getByRole("group", { name: "Contract", exact: true }))
      .toHaveAttribute("data-slot", "field-set");
    const legend = page.getByText("Contract", { exact: true });
    await expect.element(legend).toHaveAttribute("data-slot", "field-legend");
    await expect.element(legend).toHaveAttribute("data-variant", "label");
    // The description opens the fieldset under the legend, and the error follows the group.
    const fieldset = element(page.getByRole("group", { name: "Contract", exact: true }));
    expect([...fieldset.children].map((child) => child.getAttribute("data-slot") ?? child.tagName)).toEqual([
      "DIV",
      "field-description",
      "radio-group",
      "field-error",
    ]);
    await assertNoAxeViolations(host);
  });

  it("points an unlabeled group at no legend and draws no label row", async () => {
    mountFramed({ label: null });
    const group = page.getByRole("radiogroup", { name: "Unlabeled", exact: true });
    await expect.element(group).toBeInTheDocument();
    expect(element(group).getAttribute("aria-labelledby")).toBeNull();
    expect(element(group).previousElementSibling).toBeNull();
  });

  it("hides the legend visually and keeps it as the group's name", async () => {
    mountFramed({ labelHidden: true });
    await expect.element(page.getByRole("radiogroup", { name: "Contract", exact: true })).toBeInTheDocument();
    const style = getComputedStyle(element(page.getByText("Contract", { exact: true })));
    // Visually hidden as `sr-only` draws it: one pixel, out of flow.
    expect([style.position, style.width, style.height]).toEqual(["absolute", "1px", "1px"]);
  });

  it.each([
    ["the locale's message for a choice", {}, "Choose an option."],
    ["requiredMessage", { requiredMessage: "Pick a contract." }, "Pick a contract."],
  ] as const)(
    "shows %s for an invalid, required group with nothing picked",
    async (_label, options, message) => {
      mountFramed({ required: true, invalid: true, ...options });
      await expect.element(page.getByRole("alert")).toHaveTextContent(message);
      await expect.element(radio("Fixed")).toHaveAccessibleDescription(message);
    }
  );

  it("disables every radio inside a disabled FieldSet", async () => {
    mountFramed({ setDisabled: true });
    await expect.element(radio("Fixed")).toBeDisabled();
    await expect.element(radio("Spot")).toBeDisabled();
  });
});
