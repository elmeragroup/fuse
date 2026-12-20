import { Fragment, useState } from "react";
import type { ReactNode } from "react";

import { describe, expect, it, vi } from "vitest";
import { page, userEvent } from "vitest/browser";

import "../../../dist/styles.css";
import "../../../dist/themes.css";
import { nextFrames } from "../../../test/animation-frames";
import { expectFocusRing } from "../../../test/assert-focus-ring";
import { expectStateFill } from "../../../test/forced-highlight";
import { SUPPORTED_LOCALES, withLocale } from "../../../test/locale-matrix";
import { withForcedColors } from "../../../test/media-emulation";
import { finishPopupEntrance } from "../../../test/screenshot-pixels";
import { MUTED, expectSameColor, roleFill, toSrgb } from "../../../test/surface-paint";
import { fieldBoxOf, formNamed, renderThemed, roleNamed } from "../../../test/themed-browser-render";
import { Field } from "../field";
import { Form } from "../form/form";
import { InputGroup } from "../input-group";
import { Autocomplete } from "./index";

const FRUITS = ["Apple", "Banana", "Cherry", "Date"] as const;

type Company = { readonly name: string; readonly orgNumber: string };

const NORDLYS: Company = { name: "Nordlys Energi AS", orgNumber: "912345670" };
const FJELLKRAFT: Company = { name: "Fjellkraft AS", orgNumber: "998877665" };
const HAVBRIS: Company = { name: "Havbris Strøm AS", orgNumber: "987654321" };
const COMPANIES: readonly Company[] = [NORDLYS, FJELLKRAFT, HAVBRIS];

const EMPTY_COPY = {
  "nb-NO": "Ingen resultater.",
  "sv-SE": "Inga resultat.",
  "en-US": "No results.",
  "fi-FI": "Ei tuloksia.",
} as const;

const CLEAR_COPY = {
  "nb-NO": "Tøm teksten",
  "sv-SE": "Rensa texten",
  "en-US": "Clear text",
  "fi-FI": "Tyhjennä teksti",
} as const;

const TOGGLE_COPY = {
  "nb-NO": "Vis eller skjul forslag",
  "sv-SE": "Visa eller dölj förslag",
  "en-US": "Toggle suggestions",
  "fi-FI": "Näytä tai piilota ehdotukset",
} as const;

function renderAutocomplete(node: ReactNode, locale: (typeof SUPPORTED_LOCALES)[number] = "en-US") {
  return renderThemed(withLocale(locale, node));
}

function autocompleteNamed(name: string): HTMLInputElement {
  const element = roleNamed("combobox", name);
  if (!(element instanceof HTMLInputElement)) {
    throw new Error(`expected an <input> combobox named ${name}`);
  }
  return element;
}

/** The addon rail around the caret. */
function addonRail(): HTMLElement {
  const rail = roleNamed("button", TOGGLE_COPY["en-US"]).parentElement;
  if (!(rail instanceof HTMLElement) || rail.getAttribute("data-slot") !== "input-group-addon") {
    throw new Error("expected the addon rail around the caret");
  }
  return rail;
}

/**
 * Base UI mounts the popup a frame or more after the opening event, so wait for it and for its
 * entrance.
 */
async function openedListbox(): Promise<HTMLElement> {
  await expect.element(page.getByRole("listbox")).toBeInTheDocument();
  const listbox = page.getByRole("listbox").element();
  if (!(listbox instanceof HTMLElement)) {
    throw new Error("expected a listbox");
  }
  await finishPopupEntrance(listbox);
  return listbox;
}

async function closedListbox(): Promise<void> {
  await vi.waitFor(() => {
    expect(page.getByRole("listbox").query()).toBeNull();
  });
}

function optionNames(): string[] {
  return page
    .getByRole("option")
    .elements()
    .map((option) => option.textContent);
}

function formEntries(name: string): [string, FormDataEntryValue][] {
  return [...new FormData(formNamed(name)).entries()];
}

function FruitAutocomplete({
  name,
  showTrigger,
  showClear,
  disabled,
  triggerLabel,
  clearLabel,
  empty,
}: {
  name?: string;
  showTrigger?: boolean;
  showClear?: boolean;
  disabled?: boolean;
  triggerLabel?: string;
  clearLabel?: string;
  empty?: ReactNode;
}) {
  return (
    <Autocomplete.Root items={[...FRUITS]} name={name}>
      <Autocomplete.Input
        aria-label="Fruit"
        showTrigger={showTrigger}
        showClear={showClear}
        disabled={disabled}
        triggerLabel={triggerLabel}
        clearLabel={clearLabel}
      />
      <Autocomplete.Content>
        <Autocomplete.Empty>{empty}</Autocomplete.Empty>
        <Autocomplete.List>
          {(fruit: string) => (
            <Autocomplete.Item key={fruit} value={fruit}>
              {fruit}
            </Autocomplete.Item>
          )}
        </Autocomplete.List>
      </Autocomplete.Content>
    </Autocomplete.Root>
  );
}

/** A company field that fills the organization number from the company the user picks. */
function CompanyForm() {
  const [orgNumber, setOrgNumber] = useState("");
  return (
    <form aria-label="Business">
      <Autocomplete.Root items={COMPANIES} name="company" itemToStringValue={(company) => company.name}>
        <Autocomplete.Input aria-label="Company" />
        <Autocomplete.Content>
          <Autocomplete.List>
            {(company: Company) => (
              <Autocomplete.Item
                key={company.orgNumber}
                value={company}
                onClick={() => {
                  setOrgNumber(company.orgNumber);
                }}>
                {company.name}
              </Autocomplete.Item>
            )}
          </Autocomplete.List>
        </Autocomplete.Content>
      </Autocomplete.Root>
      <input
        aria-label="Organization number"
        name="orgNumber"
        value={orgNumber}
        onChange={(event) => {
          setOrgNumber(event.currentTarget.value);
        }}
      />
    </form>
  );
}

describe("Autocomplete", () => {
  it("keeps typed text that matches no item after blur and submits it under name", async () => {
    renderAutocomplete(
      <form aria-label="Order">
        <input aria-label="Note" name="note" />
        <FruitAutocomplete name="fruit" />
      </form>
    );
    const input = autocompleteNamed("Fruit");
    // Base UI hides the page outside the field from assistive technology while the popup is
    // open, so the other field is found before it opens. It sits above the field, where the
    // popup does not cover it.
    const note = roleNamed("textbox", "Note");
    await userEvent.fill(input, "Kiwi");
    await expect.element(page.getByText("No results.", { exact: true })).toBeVisible();
    expect(page.getByRole("option").query()).toBeNull();

    await userEvent.click(note);
    await closedListbox();
    expect(input.value).toBe("Kiwi");
    expect(formEntries("Order")).toEqual([
      ["note", ""],
      ["fruit", "Kiwi"],
    ]);
  });

  it("submits one entry inside a Field, under the Field's name, which wins over the Root's, or under the Root's", async () => {
    renderAutocomplete(
      <>
        <form aria-label="Field name">
          <Field.Root name="fruit">
            <Field.Label>Favorite</Field.Label>
            <Autocomplete.Root items={[...FRUITS]}>
              <Autocomplete.Input />
            </Autocomplete.Root>
          </Field.Root>
        </form>
        <form aria-label="Root name">
          <Field.Root>
            <Field.Label>Snack</Field.Label>
            <Autocomplete.Root items={[...FRUITS]} name="snack">
              <Autocomplete.Input />
            </Autocomplete.Root>
          </Field.Root>
        </form>
        <form aria-label="Both names">
          <Field.Root name="dessert">
            <Field.Label>Dessert</Field.Label>
            <Autocomplete.Root items={[...FRUITS]} name="treat">
              <Autocomplete.Input />
            </Autocomplete.Root>
          </Field.Root>
        </form>
      </>
    );
    await userEvent.fill(autocompleteNamed("Favorite"), "Kiwi");
    await userEvent.fill(autocompleteNamed("Snack"), "Plum");
    await userEvent.fill(autocompleteNamed("Dessert"), "Fig");
    expect(formEntries("Field name")).toEqual([["fruit", "Kiwi"]]);
    expect(formEntries("Root name")).toEqual([["snack", "Plum"]]);
    expect(formEntries("Both names")).toEqual([["dessert", "Fig"]]);
  });

  it("filters grouped items through each item's itemToStringValue, names each group by its Label and hides a group with no match", async () => {
    type Fruit = { readonly name: string };
    type FruitGroup = { readonly value: string; readonly items: readonly Fruit[] };
    const groups: readonly FruitGroup[] = [
      { value: "Citrus", items: [{ name: "Lemon" }, { name: "Orange" }] },
      { value: "Berries", items: [{ name: "Blueberry" }, { name: "Strawberry" }] },
      { value: "Stone fruit", items: [{ name: "Cherry" }, { name: "Plum" }] },
    ];
    renderAutocomplete(
      <Autocomplete.Root items={groups} itemToStringValue={(fruit) => fruit.name}>
        <Autocomplete.Input aria-label="Fruit" />
        <Autocomplete.Content>
          <Autocomplete.List>
            <Autocomplete.Collection>
              {(group: FruitGroup, index: number) => (
                <Fragment key={group.value}>
                  {index > 0 ? <Autocomplete.Separator /> : null}
                  <Autocomplete.Group items={group.items}>
                    <Autocomplete.Label>{group.value}</Autocomplete.Label>
                    <Autocomplete.Collection>
                      {(fruit: Fruit) => (
                        <Autocomplete.Item key={fruit.name} value={fruit}>
                          {fruit.name}
                        </Autocomplete.Item>
                      )}
                    </Autocomplete.Collection>
                  </Autocomplete.Group>
                </Fragment>
              )}
            </Autocomplete.Collection>
          </Autocomplete.List>
        </Autocomplete.Content>
      </Autocomplete.Root>
    );

    await userEvent.fill(autocompleteNamed("Fruit"), "rry");
    await openedListbox();
    expect(optionNames()).toEqual(["Blueberry", "Strawberry", "Cherry"]);
    const optionsIn = (name: string) =>
      [...roleNamed("group", name).querySelectorAll('[role="option"]')].map((option) => option.textContent);
    expect(optionsIn("Berries")).toEqual(["Blueberry", "Strawberry"]);
    expect(optionsIn("Stone fruit")).toEqual(["Cherry"]);
    expect(page.getByRole("group", { name: "Citrus", exact: true }).query()).toBeNull();
  });

  it("fills the input with a picked item and submits it, then submits the text the user edits it to", async () => {
    renderAutocomplete(
      <form aria-label="Order">
        <FruitAutocomplete name="fruit" />
      </form>
    );
    const input = autocompleteNamed("Fruit");
    await userEvent.fill(input, "Ba");
    await openedListbox();
    await userEvent.click(roleNamed("option", "Banana"));
    await closedListbox();
    expect(input.value).toBe("Banana");
    expect(formEntries("Order")).toEqual([["fruit", "Banana"]]);

    await userEvent.keyboard("s");
    expect(input.value).toBe("Bananas");
    expect(formEntries("Order")).toEqual([["fruit", "Bananas"]]);
  });

  it("submits an object item's itemToStringValue and runs its onClick, which fills another field, on Enter and on click", async () => {
    renderAutocomplete(<CompanyForm />);
    const input = autocompleteNamed("Company");

    await userEvent.fill(input, "kraft");
    await openedListbox();
    expect(optionNames()).toEqual(["Fjellkraft AS"]);
    await userEvent.keyboard("{ArrowDown}{Enter}");
    await closedListbox();
    expect(input.value).toBe("Fjellkraft AS");
    expect(formEntries("Business")).toEqual([
      ["company", "Fjellkraft AS"],
      ["orgNumber", "998877665"],
    ]);

    await userEvent.fill(input, "Hav");
    await openedListbox();
    await userEvent.click(roleNamed("option", "Havbris Strøm AS"));
    await closedListbox();
    expect(formEntries("Business")).toEqual([
      ["company", "Havbris Strøm AS"],
      ["orgNumber", "987654321"],
    ]);
  });

  it("is named by Field.Label through the id on Root, and a Form error marks and describes it until the user edits it", async () => {
    renderAutocomplete(
      <Form aria-label="Business" errors={{ company: "Enter the registered name." }}>
        <Field.Root name="company">
          <Field.Label>Company</Field.Label>
          <Autocomplete.Root id="company" items={COMPANIES} itemToStringValue={(company) => company.name}>
            <Autocomplete.Input />
          </Autocomplete.Root>
          <Field.Error />
        </Field.Root>
      </Form>
    );
    const input = autocompleteNamed("Company");
    expect(input.id).toBe("company");
    expect(page.getByText("Company", { exact: true }).element().getAttribute("for")).toBe("company");
    expect(input.getAttribute("aria-invalid")).toBe("true");
    await expect.element(input).toHaveAccessibleDescription("Enter the registered name.");

    await userEvent.type(input, "N");
    expect(input.getAttribute("aria-invalid")).toBeNull();
    // Base UI removes Field.Error a frame after the edit that clears it.
    await expect
      .element(page.getByText("Enter the registered name.", { exact: true }))
      .not.toBeInTheDocument();
  });

  it("keeps the Field label and description on the input when a wrapper forwards id and ARIA props as undefined", async () => {
    renderAutocomplete(
      <Field.Root>
        <Field.Label>Fruit</Field.Label>
        <Autocomplete.Root items={[...FRUITS]}>
          <Autocomplete.Input id={undefined} aria-labelledby={undefined} aria-describedby={undefined} />
        </Autocomplete.Root>
        <Field.Description>Type any fruit.</Field.Description>
      </Field.Root>
    );
    const input = autocompleteNamed("Fruit");
    expect(input.getAttribute("aria-labelledby")).toBe(page.getByText("Fruit", { exact: true }).element().id);
    await expect.element(input).toHaveAccessibleDescription("Type any fruit.");
  });

  it("opens and closes from the caret trigger, and the clear button empties the text, hides the caret and returns focus", async () => {
    renderAutocomplete(<FruitAutocomplete showTrigger showClear />);
    const trigger = roleNamed("button", TOGGLE_COPY["en-US"]);
    expect(page.getByRole("button", { name: CLEAR_COPY["en-US"], exact: true }).query()).toBeNull();

    await userEvent.click(trigger);
    await openedListbox();
    expect(optionNames()).toEqual([...FRUITS]);
    await userEvent.click(trigger);
    await closedListbox();

    const input = autocompleteNamed("Fruit");
    await userEvent.fill(input, "Ch");
    await openedListbox();
    // Base UI hides the input's sibling buttons from assistive technology while the popup is
    // open, so the clear button is found by name once it closes.
    await userEvent.keyboard("{Escape}");
    await closedListbox();
    const clear = page.getByRole("button", { name: CLEAR_COPY["en-US"], exact: true });
    await expect.element(clear).toBeVisible();
    await expect.element(trigger).not.toBeVisible();

    await userEvent.click(clear.element());
    expect(input.value).toBe("");
    await expect.element(input).toHaveFocus();
    await vi.waitFor(() => {
      expect(clear.query()).toBeNull();
    });
    await expect.element(trigger).toBeVisible();
  });

  it.each([
    ["Autocomplete.Input disabled", <FruitAutocomplete key="input" showTrigger showClear disabled />],
    [
      "Autocomplete.Root disabled",
      <Autocomplete.Root key="root" items={[...FRUITS]} defaultValue="Apple" disabled>
        <Autocomplete.Input aria-label="Fruit" showTrigger showClear />
      </Autocomplete.Root>,
    ],
    [
      "Field.Root disabled",
      <Field.Root key="field" disabled>
        <Autocomplete.Root items={[...FRUITS]} defaultValue="Apple">
          <Autocomplete.Input aria-label="Fruit" showTrigger showClear />
        </Autocomplete.Root>
      </Field.Root>,
    ],
  ])("disables the input and its buttons through %s", async (_source, node) => {
    renderAutocomplete(node);
    await expect.element(autocompleteNamed("Fruit")).toBeDisabled();
    expect(page.getByRole("button").elements().length).toBeGreaterThan(0);
    for (const button of page.getByRole("button").elements()) {
      await expect.element(button).toBeDisabled();
    }
  });

  it("does not open from a press on the field box while Autocomplete.Input is disabled", async () => {
    // A box narrower than the viewport, so the whole field box is on screen to press.
    function OpenOnPress({ disabled }: { disabled: boolean }) {
      return (
        <div style={{ width: 240 }}>
          <Autocomplete.Root items={[...FRUITS]} openOnInputClick>
            <Autocomplete.Input aria-label="Fruit" showTrigger disabled={disabled} />
            <Autocomplete.Content>
              <Autocomplete.List>
                {(fruit: string) => (
                  <Autocomplete.Item key={fruit} value={fruit}>
                    {fruit}
                  </Autocomplete.Item>
                )}
              </Autocomplete.List>
            </Autocomplete.Content>
          </Autocomplete.Root>
        </div>
      );
    }

    /**
     * Presses the addon rail beside the caret, a part of the field box that is not a control.
     * A disabled input or button gets no mousedown, so only the field box's own handler sees it.
     */
    async function pressAddonRail(): Promise<void> {
      const rail = addonRail();
      const box = rail.getBoundingClientRect();
      const position = { x: box.width - 1, y: box.height / 2 };
      expect(document.elementFromPoint(box.left + position.x, box.top + position.y)).toBe(rail);
      await userEvent.click(rail, { position });
    }

    // The control: the same press on an enabled field box opens the popup.
    const enabled = renderAutocomplete(<OpenOnPress disabled={false} />);
    await pressAddonRail();
    await openedListbox();
    enabled.unmount();

    renderAutocomplete(<OpenOnPress disabled />);
    await pressAddonRail();
    await nextFrames(3);
    expect(page.getByRole("listbox").query()).toBeNull();
  });

  it("leaves a press on a label in a custom addon to the label, without focusing or opening the autocomplete", async () => {
    const events: string[] = [];
    renderAutocomplete(
      <div style={{ width: 320 }}>
        <Autocomplete.Root
          items={[...FRUITS]}
          openOnInputClick
          onOpenChange={(open) => {
            events.push(`open:${String(open)}`);
          }}>
          <Autocomplete.Input
            aria-label="Fruit"
            onFocus={() => {
              events.push("focus");
            }}>
            <InputGroup.Addon align="inline-start">
              <label htmlFor="autocomplete-other">Other</label>
            </InputGroup.Addon>
          </Autocomplete.Input>
        </Autocomplete.Root>
        <input id="autocomplete-other" />
      </div>
    );
    await userEvent.click(page.getByText("Other", { exact: true }));
    await expect.element(roleNamed("textbox", "Other")).toHaveFocus();
    // Base UI focuses the input and requests the open state inside the press's own handlers.
    expect(events).toEqual([]);
  });

  it("focuses an input rendered through a custom element from a click on the addon rail", () => {
    renderAutocomplete(
      <Autocomplete.Root items={[...FRUITS]}>
        <Autocomplete.Input aria-label="Fruit" showTrigger render={<input data-slot="fruit-search" />} />
      </Autocomplete.Root>
    );
    const input = autocompleteNamed("Fruit");
    expect(input.getAttribute("data-slot")).toBe("fruit-search");
    // A click with no mousedown, as assistive tech can send, so Base UI's press handler stays out.
    addonRail().click();
    expect(document.activeElement).toBe(input);
  });

  it("renders the Empty, Clear and caret defaults in all four locales and honors copy overrides", async () => {
    for (const locale of SUPPORTED_LOCALES) {
      const { unmount } = renderAutocomplete(<FruitAutocomplete showTrigger showClear />, locale);
      expect(roleNamed("button", TOGGLE_COPY[locale])).toBeTruthy();
      await userEvent.fill(autocompleteNamed("Fruit"), "zzz");
      await expect.element(page.getByText(EMPTY_COPY[locale], { exact: true })).toBeVisible();
      await userEvent.keyboard("{Escape}");
      await closedListbox();
      await expect
        .element(page.getByRole("button", { name: CLEAR_COPY[locale], exact: true }))
        .toBeInTheDocument();
      unmount();
    }

    renderAutocomplete(
      <FruitAutocomplete showTrigger showClear triggerLabel="Open list" clearLabel="Wipe" empty="Nothing." />,
      "nb-NO"
    );
    expect(roleNamed("button", "Open list")).toBeTruthy();
    await userEvent.fill(autocompleteNamed("Fruit"), "zzz");
    await expect.element(page.getByText("Nothing.", { exact: true })).toBeVisible();
    await userEvent.keyboard("{Escape}");
    await closedListbox();
    await expect.element(page.getByRole("button", { name: "Wipe", exact: true })).toBeInTheDocument();
  });

  it("portals Content into the enclosing ThemeScope instead of the document body", async () => {
    const { host } = renderAutocomplete(<FruitAutocomplete />);
    const scope = host.querySelector("[data-theme-brand]");
    await userEvent.fill(autocompleteNamed("Fruit"), "a");
    const listbox = await openedListbox();
    expect(scope).not.toBeNull();
    expect(scope?.contains(listbox)).toBe(true);
  });

  it("rings the field box of an input rendered through a custom element on keyboard focus", async () => {
    renderAutocomplete(
      <>
        <button type="button">Before</button>
        <Autocomplete.Root items={[...FRUITS]}>
          <Autocomplete.Input aria-label="Fruit" render={<input />} />
        </Autocomplete.Root>
      </>
    );
    roleNamed("button", "Before").focus();
    await userEvent.keyboard("{Tab}");
    const input = autocompleteNamed("Fruit");
    expect(document.activeElement).toBe(input);
    expectFocusRing(fieldBoxOf(input), "the field box rings for its custom input");
  });

  it.each([
    ["disabled", { disabled: true }, [{ role: "--input", alpha: 0.5 }]],
    ["read-only", { readOnly: true }, MUTED],
  ] as const)(
    "gives the field box of a %s input rendered through a custom element its fill",
    (_state, rootProps, fill) => {
      // Unit under test: the fill the InputGroup root paints around a custom `render` input. Oracle:
      // the theme role `field-box.ts` names for the state, `--input` at 50% for a disabled control
      // and `--muted` for a read-only one, read at the box.
      renderAutocomplete(
        <Autocomplete.Root items={[...FRUITS]} {...rootProps}>
          <Autocomplete.Input aria-label="Fruit" render={<input />} />
        </Autocomplete.Root>
      );
      const box = fieldBoxOf(autocompleteNamed("Fruit"));
      expectSameColor(toSrgb(getComputedStyle(box).backgroundColor), roleFill(box, fill));
    }
  );
});

describe("Autocomplete highlighted option in forced-colors mode", () => {
  function optionNamed(name: string): HTMLElement {
    return roleNamed("option", name);
  }

  function highlighted(): Element | undefined {
    return page
      .getByRole("option")
      .elements()
      .find((option) => option.hasAttribute("data-highlighted"));
  }

  it("fills the option the keyboard highlights, apart from its neighbor", async () => {
    await withForcedColors("active", async () => {
      renderAutocomplete(<FruitAutocomplete />);
      autocompleteNamed("Fruit").focus();
      await userEvent.keyboard("{ArrowDown}");
      await openedListbox();
      // The key that opens the list highlights nothing; the next one highlights the first option.
      await userEvent.keyboard("{ArrowDown}");
      await vi.waitFor(() => expect(highlighted()).toBe(optionNamed("Apple")));
      await expectStateFill(optionNamed("Apple"), optionNamed("Banana"), "keyboard-highlighted option");
    });
  });

  it("fills the option the pointer highlights in a list opened by its trigger, apart from its neighbor", async () => {
    await withForcedColors("active", async () => {
      renderAutocomplete(<FruitAutocomplete showTrigger />);
      await userEvent.click(roleNamed("button", TOGGLE_COPY["en-US"]));
      await openedListbox();
      await userEvent.hover(optionNamed("Banana"));
      await vi.waitFor(() => expect(highlighted()).toBe(optionNamed("Banana")));
      await expectStateFill(optionNamed("Banana"), optionNamed("Date"), "pointer-highlighted option");
    });
  });
});

describe("Autocomplete option label element", () => {
  it("wraps an email the consumer puts in a span inside its row", async () => {
    const email = "accounts.receivable.department@nordic-energy-example.com";
    renderAutocomplete(
      <div style={{ width: "160px" }}>
        <Autocomplete.Root items={[email]} defaultOpen>
          <Autocomplete.Input aria-label="Contact" />
          <Autocomplete.Content>
            <Autocomplete.List>
              {(item: string) => (
                <Autocomplete.Item key={item} value={item}>
                  <span>{item}</span>
                </Autocomplete.Item>
              )}
            </Autocomplete.List>
          </Autocomplete.Content>
        </Autocomplete.Root>
      </div>
    );
    const row = await page.getByRole("option", { name: email, exact: true }).findElement();
    // The popup takes its width from the input once the positioner has measured it.
    await vi.waitFor(() => expect(getComputedStyle(row).getPropertyValue("--anchor-width")).not.toBe(""));
    await finishPopupEntrance(row);
    const label = row.querySelector("span");
    if (label === null) throw new Error("expected the label span");
    // Oracle: the row's content box, its border box less its padding.
    const box = row.getBoundingClientRect();
    const style = getComputedStyle(row);
    const text = label.getBoundingClientRect();
    expect(text.left).toBeGreaterThanOrEqual(box.left + Number.parseFloat(style.paddingLeft));
    expect(text.right).toBeLessThanOrEqual(box.right - Number.parseFloat(style.paddingRight));
  });
});
