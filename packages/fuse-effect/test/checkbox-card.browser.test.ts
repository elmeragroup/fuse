import * as Schema from "effect/Schema";
import * as BrowserHost from "effect/ui/html/BrowserHost";
import * as Html from "effect/ui/html/Html";
import * as UiSchema from "effect/ui/UiSchema";
import { describe, expect, it, onTestFinished } from "vitest";
import { page, userEvent } from "vitest/browser";

import { assertFocusRingOnKeyboardAbsentOnMouse } from "../../fuse/test/assert-focus-ring.ts";
import { assertNoAxeViolations } from "../../fuse/test/axe.ts";
import { cssVarColor } from "../../fuse/test/css-var-color.ts";
import { fkasPrivate, stampTheme } from "../../fuse/test/theme-fixtures.ts";
import "../dist/styles.css";
import "../dist/themes.css";
import { CheckboxGroup } from "../src/checkbox";
import { CheckboxCard } from "../src/checkbox-card";
import { mountEffect } from "./mount";

// Expectations come from React Fuse's checkbox-card.browser.test.tsx: a card toggled by a press on
// its title or description but not on its right content, by Space after Tab, skipped while
// disabled, its tags drawn as badges, its fill and disabled face, and its glyphs crossfaded by the
// checked state.

const PlansMessage = UiSchema.TaggedEnum({
  Updated: { value: Schema.Array(Schema.String) },
  ToggledAlone: { checked: Schema.Boolean },
});

/**
 * A "Before" button, then a form named "Plans" with three Fuse CheckboxCards in a group under the
 * legend "Plans" and the name `plans`, each a member of the group's field, which shows "Pick a
 * plan." while invalid: Insurance, tagged "Popular" with a "Details" button outside its label, Roadside on
 * the muted fill with an empty tag list, and Glass, disabled. After the group, a card on its own,
 * Gift wrap, under the name `wrap`.
 */
const Plans = Html.component({
  name: "Plans",
  props: Schema.Struct({ invalid: Schema.Boolean, groupDisabled: Schema.Boolean }),
  model: Schema.Struct({ value: Schema.Array(Schema.String), wrap: Schema.Boolean }),
  message: PlansMessage,
}).make({
  init: () => ({ value: [], wrap: false }),
  update: {
    Updated: ($, { value }) => $.evolve({ value }),
    ToggledAlone: ($, { checked }) => $.evolve({ wrap: checked }),
  },
  view: (h, model) =>
    h.div.children(
      h.button.attr("type", "button").children("Before"),
      h.form.attr("aria-label", "Plans").children(
        CheckboxGroup(h, {
          label: "Plans",
          errorMessage: "Pick a plan.",
          invalid: h.props.invalid,
          props: { value: model.value, name: "plans", disabled: h.props.groupDisabled },
          onEmit: { Updated: ({ value }) => PlansMessage.Updated({ value }) },
          view: (group) =>
            group.root(h.div).children(
              CheckboxCard(h, {
                key: "insurance",
                control: group.member(h.button),
                props: { value: "insurance" },
                title: "Insurance",
                tags: ["Popular"],
                description: "Covers everything.",
                rightContent: h.button.attr("type", "button").children("Details"),
              }),
              CheckboxCard(h, {
                key: "roadside",
                control: group.member(h.button),
                props: { value: "roadside" },
                variant: "muted",
                title: "Roadside",
                tags: [],
                description: "Towing included.",
              }),
              CheckboxCard(h, {
                key: "glass",
                control: group.member(h.button),
                props: { value: "glass", disabled: true },
                title: "Glass",
                description: "Windscreen repairs.",
              })
            ),
        }),
        CheckboxCard(h, {
          key: "wrap",
          props: { checked: model.wrap, name: "wrap" },
          onEmit: { Toggled: ({ checked }) => PlansMessage.ToggledAlone({ checked }) },
          title: "Gift wrap",
          description: "Wrapped in paper.",
        })
      )
    ),
});

const mount = (parent?: Element, invalid = false, groupDisabled = false) =>
  mountEffect(
    (container, key) => BrowserHost.mount(Plans, { invalid, groupDisabled }, container, { key }),
    parent
  );

// Substring match on purpose: the card's name joins its tags, title and description.
const card = (name: string) => page.getByRole("checkbox", { name, exact: false });

function element(locator: ReturnType<typeof page.getByRole>): HTMLElement {
  const found = locator.element();
  if (!(found instanceof HTMLElement)) throw new Error("Expected an HTML element");
  return found;
}

function submitted(host: Element): Array<[string, string]> {
  const form = host.querySelector("form");
  if (form === null) throw new Error("Expected the form");
  return [...new FormData(form).entries()].map(([name, value]) => [
    name,
    value instanceof File ? value.name : value,
  ]);
}

/** The card surface around a checkbox: the `card` part. */
function surface(name: string): HTMLElement {
  const found = element(card(name)).closest('[data-slot="card"]');
  if (!(found instanceof HTMLElement)) throw new Error(`Expected the card around ${name}`);
  return found;
}

describe("CheckboxCard", () => {
  it("is named by its label, toggles from its title and description, ignores its right content, and passes axe", async () => {
    const { host } = mount();
    await expect.element(card("Insurance")).toHaveAccessibleName("Popular Insurance Covers everything.");
    const details = element(page.getByRole("button", { name: "Details", exact: true }));
    expect(details.closest("label")).toBeNull();

    await userEvent.click(page.getByText("Insurance", { exact: true }));
    await expect.element(card("Insurance")).toHaveAttribute("aria-checked", "true");
    expect(submitted(host)).toEqual([["plans", "insurance"]]);
    await userEvent.click(page.getByText("Covers everything.", { exact: true }));
    await expect.element(card("Insurance")).toHaveAttribute("aria-checked", "false");
    await userEvent.click(details);
    await expect.element(card("Insurance")).toHaveAttribute("aria-checked", "false");
    expect(submitted(host)).toEqual([]);
    await assertNoAxeViolations(host);
  });

  it("toggles from Tab focus with Space, and skips and ignores a disabled card", async () => {
    mount();
    element(page.getByRole("button", { name: "Before" })).focus();
    await userEvent.keyboard("{Tab}");
    await expect.element(card("Insurance")).toHaveFocus();
    await userEvent.keyboard(" ");
    await expect.element(card("Insurance")).toHaveAttribute("aria-checked", "true");
    // Details, then Roadside, then past the disabled Glass to Gift wrap.
    await userEvent.keyboard("{Tab}{Tab}{Tab}");
    await expect.element(card("Gift wrap")).toHaveFocus();
    await expect.element(card("Glass")).toBeDisabled();
    await userEvent.click(page.getByText("Glass", { exact: true }), { force: true });
    await expect.element(card("Glass")).toHaveAttribute("aria-checked", "false");
  });

  it("marks each card in an invalid group invalid and describes it by the group's error", async () => {
    mount(undefined, true);
    for (const name of ["Insurance", "Roadside"]) {
      await expect.element(card(name)).toHaveAttribute("aria-invalid", "true");
      await expect.element(card(name)).toHaveAccessibleDescription("Pick a plan.");
    }
    await expect.element(card("Gift wrap")).not.toHaveAttribute("aria-invalid");
  });

  it("submits a card on its own under its name while checked", async () => {
    const { host } = mount();
    await userEvent.click(card("Gift wrap"));
    await expect.element(card("Gift wrap")).toHaveAttribute("aria-checked", "true");
    expect(submitted(host)).toEqual([["wrap", "on"]]);
  });

  it("draws tags as badges and no tag row for an empty list", async () => {
    mount();
    const badge = page.getByText("Popular", { exact: true });
    await expect.element(badge).toHaveAttribute("data-slot", "badge");
    expect(surface("Roadside").querySelector('[data-slot="badge"]')).toBeNull();
    expect(surface("Roadside").querySelector(".gap-2")).toBeNull();
  });

  // Oracle: the theme's role tokens and the recipe's documented disabled face.
  it("paints the card fill, the muted fill, and the disabled face", async () => {
    const scope = document.createElement("div");
    stampTheme(scope, fkasPrivate);
    document.body.append(scope);
    onTestFinished(() => scope.remove());
    mount(scope);
    await expect.element(card("Insurance")).toBeInTheDocument();
    const plain = surface("Insurance");
    const muted = surface("Roadside");
    expect(getComputedStyle(plain).backgroundColor).toBe(cssVarColor(plain, "--card"));
    expect(getComputedStyle(muted).backgroundColor).toBe(cssVarColor(muted, "--muted"));
    expect(getComputedStyle(surface("Glass")).opacity).toBe("0.5");
    expect(getComputedStyle(plain).opacity).toBe("1");
  });

  it("paints the disabled face when the card inherits disabled from the group", async () => {
    mount(undefined, false, true);
    await expect.element(card("Insurance")).toBeDisabled();
    expect(getComputedStyle(surface("Insurance")).opacity).toBe("0.5");
  });

  it("crossfades the circle out and the filled check in as the card is checked", async () => {
    mount();
    const glyphs = () => [...element(card("Insurance")).querySelectorAll("svg")];
    expect(glyphs()).toHaveLength(2);
    expect(glyphs().map((glyph) => getComputedStyle(glyph).opacity)).toEqual(["1", "0"]);
    await userEvent.click(card("Insurance"));
    await expect.poll(() => glyphs().map((glyph) => getComputedStyle(glyph).opacity)).toEqual(["0", "1"]);
  });

  it("gives the checkbox the shared keyboard focus ring", async () => {
    mount();
    await assertFocusRingOnKeyboardAbsentOnMouse(
      element(page.getByRole("button", { name: "Before" })),
      element(card("Insurance"))
    );
  });
});
