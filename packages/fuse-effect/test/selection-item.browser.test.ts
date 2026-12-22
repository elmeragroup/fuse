import * as Effect from "effect/Effect";
import * as Schema from "effect/Schema";
import * as BrowserHost from "effect/ui/html/BrowserHost";
import * as Html from "effect/ui/html/Html";
import * as Mount from "effect/ui/Mount";
import * as UiSchema from "effect/ui/UiSchema";
import { describe, expect, it, onTestFinished, vi } from "vitest";
import { page, userEvent } from "vitest/browser";

import { assertNoAxeViolations } from "../../fuse/test/axe.ts";
import { cssVarColor } from "../../fuse/test/css-var-color.ts";
import { fkasPrivate, stampTheme } from "../../fuse/test/theme-fixtures.ts";
import "../dist/styles.css";
import "../dist/themes.css";
import { CheckboxItem, CheckboxItemGroup } from "../src/checkbox";
import { SelectionItem } from "../src/selection-item";
import { mountEffect } from "./mount";

// Expectations come from React Fuse's selection-item.browser.test.tsx: a row named by its label
// row, toggled from that row and not from a SubSection unless the SubSection is selectable, a
// selectable SubSection that focuses the control and leaves a link its own click, the disabled
// row's fill, hatch, text role and cursor, the checked row's tint, the list and listitem roles of
// an item group, and a hidden SubSection that is inert. A mount on a row's element runs beside the
// SubSection's click routing, as React Fuse's `ref` on the row would.

const PlansProps = Schema.Struct({
  orientation: Schema.Literals(["vertical", "horizontal"]),
  selectable: Schema.Boolean,
  controlPosition: Schema.Literals(["start", "end"]),
  action: Schema.Boolean,
});

type PlansOptions = typeof PlansProps.Type;

const PlansMessage = UiSchema.TaggedEnum({ Updated: { value: Schema.Array(Schema.String) }, Mounted: {} });

/** The consumer's own mount on the "Fixed price" row's element, which reports that it ran. */
const MarkMounted = Mount.make("Test.MarkMounted", {}, () => Effect.succeed(PlansMessage.Mounted()));

/**
 * A CheckboxItemGroup named "Plans" in a form named "Order", under the name `plans`: "Fixed price"
 * with a description and a SubSection holding text and a link, a disabled "Variable price" with a
 * SubSection, and "Spot price" with a hidden SubSection.
 */
const Plans = Html.component({
  name: "Plans",
  props: PlansProps,
  model: Schema.Struct({ value: Schema.Array(Schema.String), mounted: Schema.Boolean }),
  message: PlansMessage,
}).make({
  init: () => ({ value: [], mounted: false }),
  update: {
    Updated: ($, { value }) => $.evolve({ value }),
    Mounted: ($) => $.evolve({ mounted: true }),
  },
  view: (h, model) =>
    h.form.attr("aria-label", "Order").children(
      CheckboxItemGroup(h, {
        orientation: h.props.orientation,
        props: { value: model.value, name: "plans" },
        onEmit: { Updated: ({ value }) => PlansMessage.Updated({ value }) },
        view: (group) =>
          group.root(h.div.attr("aria-label", "Plans")).children(
            group.list(h.div).children(
              CheckboxItem(h, {
                key: "fixed",
                props: { value: "fixed" },
                element: h.div.onMount(MarkMounted()),
                controlPosition: h.props.controlPosition,
                subSectionSelectable: h.props.selectable,
                children: SelectionItem.Content(h.div).children(
                  SelectionItem.Title(h.div).children("Fixed price"),
                  SelectionItem.Description(h.p).children("Twelve months"),
                  h.props.action
                    ? SelectionItem.Actions(h.div).children(
                        h.button.attr("type", "button").children("Edit plan")
                      )
                    : null
                ),
                subSections: [
                  SelectionItem.SubSection(h, {
                    children: [
                      h.p.children("Locked for twelve months."),
                      h.a.attr("href", "#price-terms").children("Price terms"),
                    ],
                  }),
                ],
              }),
              CheckboxItem(h, {
                key: "variable",
                props: { value: "variable", disabled: true },
                subSectionSelectable: h.props.selectable,
                children: SelectionItem.Title(h.div).children("Variable price"),
                subSections: [SelectionItem.SubSection(h, { children: "Follows the market." })],
              }),
              CheckboxItem(h, {
                key: "spot",
                props: { value: "spot" },
                children: SelectionItem.Title(h.div).children("Spot price"),
                subSections: [SelectionItem.SubSection(h, { mode: "hidden", children: "Spot details" })],
              })
            )
          ),
      }),
      h.output.attr("aria-label", "Row mount").children(model.mounted ? "Ran" : "Waiting")
    ),
});

const PLANS: PlansOptions = {
  orientation: "vertical",
  selectable: false,
  controlPosition: "start",
  action: false,
};

/** Mounts the plans in a scope themed fkas/private, neutral, so role tokens resolve. */
function mountPlans(options: Partial<PlansOptions> = {}) {
  const scope = document.createElement("div");
  stampTheme(scope, fkasPrivate);
  document.body.append(scope);
  onTestFinished(() => scope.remove());
  return mountEffect(
    (container, key) => BrowserHost.mount(Plans, { ...PLANS, ...options }, container, { key }),
    scope
  );
}

function element(locator: { element: () => Element }): HTMLElement {
  const found = locator.element();
  if (!(found instanceof HTMLElement)) throw new Error("Expected an HTML element");
  return found;
}

const plan = (name: string) => page.getByRole("checkbox", { name, exact: true });
const text = (value: string) => element(page.getByText(value, { exact: true }));

/** The row around a title. */
function rowOf(title: string): HTMLElement {
  const row = text(title).closest("[data-selection-item]");
  if (!(row instanceof HTMLElement)) throw new Error(`Expected the row around ${title}`);
  return row;
}

function submitted(host: Element): Array<string> {
  const form = host.querySelector("form");
  if (form === null) throw new Error("Expected the form");
  return [...new FormData(form).getAll("plans")].map(String);
}

/** Lets the row's color transition finish, so computed colors are the end state. */
async function settled(row: HTMLElement): Promise<void> {
  await Promise.allSettled(row.getAnimations().map((animation) => animation.finished));
}

describe("SelectionItem", () => {
  it("names each checkbox by its label row, lists the rows, and toggles from the row but not the SubSection", async () => {
    const { host } = mountPlans();
    await expect.element(plan("Fixed price Twelve months")).toHaveAttribute("aria-checked", "false");
    expect(page.getByRole("list").elements()).toHaveLength(1);
    expect(page.getByRole("listitem").elements()).toHaveLength(3);
    expect(text("Locked for twelve months.").closest("label")).toBeNull();

    await userEvent.click(page.getByText("Fixed price", { exact: true }));
    await expect.element(plan("Fixed price Twelve months")).toHaveAttribute("aria-checked", "true");
    expect(submitted(host)).toEqual(["fixed"]);

    await userEvent.click(page.getByText("Locked for twelve months.", { exact: true }));
    await expect.element(plan("Fixed price Twelve months")).toHaveAttribute("aria-checked", "true");
    await assertNoAxeViolations(host);
  });

  it("toggles and focuses the control from a selectable SubSection's text, and leaves a link its own click", async () => {
    mountPlans({ selectable: true });
    // The consumer's mount on the row's element ran, beside the SubSection's click routing.
    await expect.element(page.getByRole("status", { name: "Row mount" })).toHaveTextContent("Ran");
    const fixed = plan("Fixed price Twelve months");
    await userEvent.click(page.getByText("Locked for twelve months.", { exact: true }));
    await expect.element(fixed).toHaveAttribute("aria-checked", "true");
    await expect.element(fixed).toHaveFocus();
    await userEvent.keyboard(" ");
    await expect.element(fixed).toHaveAttribute("aria-checked", "false");

    await userEvent.click(page.getByRole("link", { name: "Price terms" }));
    await expect.element(fixed).toHaveAttribute("aria-checked", "false");
    expect(getComputedStyle(text("Locked for twelve months.")).cursor).toBe("pointer");
    expect(getComputedStyle(text("Follows the market.")).cursor).toBe("not-allowed");
  });

  // Oracle: the theme's documented roles. A disabled row fills with `--selection-disabled-background`
  // under the 45° hatch and takes `--selection-disabled-foreground`; a resting row fills with
  // `--card`, and a checked one with `--muted`.
  it("draws the disabled row, which ignores a press, and tints a checked row", async () => {
    mountPlans();
    const disabled = rowOf("Variable price");
    await settled(disabled);
    const style = getComputedStyle(disabled);
    expect(style.backgroundColor).toBe(cssVarColor(disabled, "--selection-disabled-background"));
    expect(style.backgroundImage).toMatch(/^repeating-linear-gradient\(45deg, /);
    expect(style.cursor).toBe("not-allowed");
    expect(getComputedStyle(text("Variable price")).color).toBe(
      cssVarColor(disabled, "--selection-disabled-foreground")
    );
    await userEvent.click(page.getByText("Variable price", { exact: true }), { force: true });
    await expect.element(plan("Variable price")).toHaveAttribute("aria-checked", "false");

    const fixed = rowOf("Fixed price");
    expect(getComputedStyle(fixed).backgroundColor).toBe(cssVarColor(fixed, "--card"));
    expect(getComputedStyle(fixed).backgroundImage).toBe("none");
    await userEvent.click(page.getByText("Fixed price", { exact: true }));
    await expect.element(plan("Fixed price Twelve months")).toHaveAttribute("aria-checked", "true");
    await settled(fixed);
    expect(getComputedStyle(fixed).backgroundColor).toBe(cssVarColor(fixed, "--muted"));
  });

  it("makes a hidden SubSection inert and a shown one not", async () => {
    mountPlans();
    await expect.element(plan("Spot price")).toBeInTheDocument();
    expect(text("Spot details").closest("[inert]")).not.toBeNull();
    expect(text("Locked for twelve months.").closest("[inert]")).toBeNull();
  });

  // Oracle: the shell's documented layout. A vertical group joins its rows into one card, so only
  // the outer corners round; a horizontal group makes each row a card of its own on one line.
  it.each([
    ["vertical", false],
    ["horizontal", true],
  ] as const)("lays a %s group's rows out as one card or as their own", async (orientation, own) => {
    mountPlans({ orientation });
    await expect.element(plan("Spot price")).toBeInTheDocument();
    const middle = getComputedStyle(rowOf("Variable price"));
    expect(middle.borderTopLeftRadius !== "0px").toBe(own);
    const tops = ["Fixed price", "Spot price"].map((title) => rowOf(title).getBoundingClientRect().top);
    expect(tops[0] === tops[1]).toBe(own);
  });

  it("puts the control after the label row at end", async () => {
    mountPlans({ controlPosition: "end" });
    await expect.element(plan("Fixed price Twelve months")).toBeVisible();
    const control = element(plan("Fixed price Twelve months")).getBoundingClientRect();
    expect(control.left).toBeGreaterThan(text("Fixed price").getBoundingClientRect().right);
  });

  it("names and selects the end-aligned checkbox from its title when an action precedes it", async () => {
    const { host } = mountPlans({ controlPosition: "end", action: true });
    // Oracle: the accessible-name computation. A label names the control it points at with all of
    // its text, the action's included, and leaves the action named by its own text.
    await expect.element(plan("Fixed price Twelve months Edit plan")).toBeInTheDocument();
    await expect.element(page.getByRole("button", { name: "Edit plan", exact: true })).toBeInTheDocument();
    const action = text("Edit plan");
    const pressed = vi.fn();
    action.addEventListener("click", pressed);
    await userEvent.click(page.getByText("Fixed price", { exact: true }));
    expect([submitted(host), pressed.mock.calls.length]).toEqual([["fixed"], 0]);
  });
});

const RenamedMessage = UiSchema.TaggedEnum({ Renamed: {}, Toggled: { checked: Schema.Boolean } });

/**
 * An end-aligned CheckboxItem whose control id changes on "Rename", written through `props.id` or
 * on the `control` builder.
 */
const Renamed = Html.component({
  name: "RenamedControl",
  props: Schema.Struct({ through: Schema.Literals(["props", "control"]) }),
  model: Schema.Struct({ id: Schema.String, checked: Schema.Boolean }),
  message: RenamedMessage,
}).make({
  init: () => ({ id: "plan-before", checked: false }),
  update: {
    Renamed: ($) => $.evolve({ id: () => "plan-after" }),
    Toggled: ($, { checked }) => $.evolve({ checked: () => checked }),
  },
  view: (h, { id, checked }) =>
    h.div.children(
      h.button.attr("type", "button").on("click", RenamedMessage.Renamed()).children("Rename"),
      CheckboxItem(h, {
        controlPosition: "end",
        props: h.props.through === "props" ? { id, checked } : { checked },
        control: h.props.through === "control" ? h.button.attr("id", id) : undefined,
        onEmit: { Toggled: ({ checked }) => RenamedMessage.Toggled({ checked }) },
        children: SelectionItem.Title(h.div).children("Monthly plan"),
      })
    ),
});

describe("SelectionItem control id", () => {
  it.each(["props", "control"] as const)(
    "names and toggles the end-aligned control after its id changes through %s",
    async (through) => {
      mountEffect((container, key) => BrowserHost.mount(Renamed, { through }, container, { key }));
      const control = page.getByRole("checkbox", { name: "Monthly plan", exact: true });
      await expect.element(control).toHaveAttribute("id", "plan-before");
      await userEvent.click(page.getByRole("button", { name: "Rename", exact: true }));
      await expect.element(control).toHaveAttribute("id", "plan-after");
      await userEvent.click(page.getByText("Monthly plan", { exact: true }));
      await expect.element(control).toHaveAttribute("aria-checked", "true");
    }
  );
});

const MovedMessage = UiSchema.TaggedEnum({ Moved: {}, Toggled: { checked: Schema.Boolean } });

/** A CheckboxItem whose control moves from `start` to `end` on "Move", over a field that holds its own text. */
const Moved = Html.component({
  name: "MovedControl",
  model: Schema.Struct({ atEnd: Schema.Boolean, checked: Schema.Boolean }),
  message: MovedMessage,
}).make({
  init: () => ({ atEnd: false, checked: false }),
  update: {
    Moved: ($) => $.evolve({ atEnd: () => true }),
    Toggled: ($, { checked }) => $.evolve({ checked: () => checked }),
  },
  view: (h, { atEnd, checked }) =>
    h.div.children(
      h.button.attr("type", "button").on("click", MovedMessage.Moved()).children("Move"),
      CheckboxItem(h, {
        controlPosition: atEnd ? "end" : "start",
        props: { checked },
        onEmit: { Toggled: ({ checked: next }) => MovedMessage.Toggled({ checked: next }) },
        children: [
          SelectionItem.Title(h.div).children("Monthly plan"),
          h.button.attr("type", "button").children("Edit"),
        ],
        subSections: [SelectionItem.SubSection(h, { children: h.input.attr("aria-label", "Email") })],
      })
    ),
});

describe("SelectionItem control position", () => {
  it("keeps the text in a SubSection when the control moves to the end, and the label names the control", async () => {
    mountEffect((container, key) => BrowserHost.mount(Moved, {}, container, { key }));
    const email = page.getByRole("textbox", { name: "Email", exact: true });
    await userEvent.click(email);
    await userEvent.keyboard("ada@");
    await userEvent.click(page.getByRole("button", { name: "Move", exact: true }));
    const control = page.getByRole("checkbox", { name: "Monthly plan Edit", exact: true });
    await vi.waitFor(() =>
      expect(element(control).getBoundingClientRect().left).toBeGreaterThan(
        text("Monthly plan").getBoundingClientRect().right
      )
    );
    await expect.element(email).toHaveValue("ada@");
    await userEvent.click(page.getByText("Monthly plan", { exact: true }));
    await expect.element(control).toHaveAttribute("aria-checked", "true");
  });
});
