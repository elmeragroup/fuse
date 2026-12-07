import type { ReactElement } from "react";

import { createPortal } from "react-dom";
import { describe, expect, it } from "vitest";
import { page, userEvent } from "vitest/browser";

import "../../../dist/styles.css";
// Role tokens live in themes.css only; the fill parity test reads --card and --background.
import "../../../dist/themes.css";
import { countryAddon, phoneInput } from "../../../test/phone-browser-queries";
import {
  fieldBoxOf,
  inputNamed,
  renderThemed,
  roleNamed,
  textNamed,
  textboxNamed,
} from "../../../test/themed-browser-render";
import { LocaleProvider } from "../../intl/locale-context";
import { PhoneNumberField } from "../phone-number-field/phone-number-field";
import { InputGroup } from "./index";

describe("InputGroup", () => {
  it("renders the group chrome around a named control, with the root as its only group", () => {
    renderThemed(
      <InputGroup.Root>
        <InputGroup.Addon>
          <InputGroup.Text>NO</InputGroup.Text>
        </InputGroup.Addon>
        <InputGroup.Input aria-label="Account" />
      </InputGroup.Root>
    );
    const root = fieldBoxOf(textboxNamed("Account"));
    const addon = textNamed("NO").parentElement;
    const control = textboxNamed("Account");
    // One group per input group (#568): the addon is a rail inside the root, not a group of its own.
    expect(page.getByRole("group").elements()).toEqual([root]);
    expect(root.getAttribute("data-slot")).toBe("input-group");
    expect(addon?.getAttribute("data-slot")).toBe("input-group-addon");
    expect(control.getAttribute("data-slot")).toBe("input-group-control");
    expect(control.hasAttribute("data-focus-ring-control")).toBe(true);
    expect(textNamed("NO").getAttribute("data-slot")).toBe("input-group-text");
  });

  // Query and Message carry a custom `data-slot`, so the addon must find each control without it.
  it("focuses the sibling input when the addon is clicked, but not through a nested button", async () => {
    const clicks: string[] = [];
    renderThemed(
      <InputGroup.Root>
        <InputGroup.Addon
          onClick={() => {
            clicks.push("addon");
          }}>
          <InputGroup.Text>Search</InputGroup.Text>
        </InputGroup.Addon>
        <InputGroup.Input aria-label="Query" data-slot="search-query" />
        <InputGroup.Addon align="inline-end">
          <InputGroup.Button
            onClick={() => {
              clicks.push("button");
            }}>
            Clear
          </InputGroup.Button>
        </InputGroup.Addon>
      </InputGroup.Root>
    );
    const control = textboxNamed("Query");
    expect(control.getAttribute("data-slot")).toBe("search-query");

    await userEvent.click(page.getByText("Search"));
    expect(document.activeElement).toBe(control);
    expect(clicks).toEqual(["addon"]);

    control.blur();
    await userEvent.click(page.getByRole("button", { name: "Clear", exact: true }));
    expect(document.activeElement).not.toBe(control);
    expect(clicks).toEqual(["addon", "button"]);
  });

  it("focuses the group's own control from addon chrome, leaving a field nested in an addon its own focus", async () => {
    renderThemed(
      <>
        <InputGroup.Root>
          <InputGroup.Textarea aria-label="Message" data-slot="message-body" />
          <InputGroup.Addon align="block-end">
            <InputGroup.Text>0/200</InputGroup.Text>
          </InputGroup.Addon>
        </InputGroup.Root>
        <InputGroup.Root>
          <InputGroup.Addon>
            <InputGroup.Text>Amount</InputGroup.Text>
            <input aria-label="Nested amount" />
          </InputGroup.Addon>
          <InputGroup.Input aria-label="Total" />
          <InputGroup.Addon align="inline-end">
            <InputGroup.Text>kr</InputGroup.Text>
          </InputGroup.Addon>
        </InputGroup.Root>
      </>
    );

    expect(textboxNamed("Message").getAttribute("data-slot")).toBe("message-body");
    await userEvent.click(page.getByText("0/200", { exact: true }));
    expect(document.activeElement).toBe(textboxNamed("Message"));

    await userEvent.click(page.getByText("kr", { exact: true }));
    expect(document.activeElement).toBe(textboxNamed("Total"));

    await userEvent.click(textboxNamed("Nested amount"));
    await userEvent.keyboard("42");
    expect(document.activeElement).toBe(textboxNamed("Nested amount"));
    expect(inputNamed("Nested amount").value).toBe("42");
    expect(inputNamed("Total").value).toBe("");

    await userEvent.click(page.getByText("Amount", { exact: true }));
    expect(document.activeElement).toBe(textboxNamed("Total"));
  });

  it("leaves focus off the own control for a label nested in an addon and for a portaled button", async () => {
    const totalFocus: string[] = [];
    function PortaledButton(): ReactElement {
      return createPortal(<button type="button">Portaled</button>, document.body);
    }
    renderThemed(
      <InputGroup.Root>
        <InputGroup.Addon>
          <label htmlFor="addon-quantity">Quantity</label>
          <input id="addon-quantity" />
          <PortaledButton />
        </InputGroup.Addon>
        <InputGroup.Input
          aria-label="Total"
          onFocus={() => {
            totalFocus.push("focus");
          }}
        />
      </InputGroup.Root>
    );

    await userEvent.click(page.getByText("Quantity", { exact: true }));
    expect(document.activeElement).toBe(textboxNamed("Quantity"));
    expect(totalFocus).toEqual([]);

    await userEvent.click(page.getByRole("button", { name: "Portaled", exact: true }));
    expect(document.activeElement).toBe(roleNamed("button", "Portaled"));
    expect(totalFocus).toEqual([]);
  });

  it("focuses a PhoneNumberField's number input from its country addon chrome", () => {
    renderThemed(
      <LocaleProvider locale="en-US">
        <PhoneNumberField label="Mobile" />
      </LocaleProvider>
    );
    countryAddon().dispatchEvent(new MouseEvent("click", { bubbles: true }));
    expect(document.activeElement).toBe(phoneInput());
  });

  it("defaults the addon button to type=button so Enter never triggers it", async () => {
    const events: string[] = [];
    renderThemed(
      <form
        onSubmit={(event) => {
          event.preventDefault();
          events.push("submit");
        }}>
        <InputGroup.Root>
          <InputGroup.Input aria-label="Address" />
          <InputGroup.Addon align="inline-end">
            <InputGroup.Button
              onClick={() => {
                events.push("click");
              }}>
              Look up
            </InputGroup.Button>
          </InputGroup.Addon>
        </InputGroup.Root>
      </form>
    );
    expect(roleNamed("button", "Look up").getAttribute("type")).toBe("button");
    textboxNamed("Address").focus();
    await userEvent.keyboard("{Enter}");
    expect(events).not.toContain("click");
  });

  it("keeps button addons inside a full-width group, a spacing step closer to the border than the icon inset", () => {
    renderThemed(
      <InputGroup.Root>
        <InputGroup.Addon>
          <InputGroup.Button>Paste</InputGroup.Button>
        </InputGroup.Addon>
        <InputGroup.Input aria-label="Reference" />
        <InputGroup.Addon align="inline-end">
          <InputGroup.Button>Look up</InputGroup.Button>
        </InputGroup.Addon>
      </InputGroup.Root>
    );
    const root = fieldBoxOf(textboxNamed("Reference"));
    const box = root.getBoundingClientRect();
    const border = Number.parseFloat(getComputedStyle(root).borderLeftWidth);
    const style = getComputedStyle(document.documentElement);
    const inset =
      Number.parseFloat(style.getPropertyValue("--control-px-icon-md")) * Number.parseFloat(style.fontSize) -
      Number.parseFloat(style.getPropertyValue("--spacing")) * Number.parseFloat(style.fontSize);
    const start = roleNamed("button", "Paste");
    const end = roleNamed("button", "Look up");
    for (const addon of [start.parentElement, end.parentElement]) {
      const rect = addon?.getBoundingClientRect();
      expect(rect?.left).toBeGreaterThanOrEqual(box.left);
      expect(rect?.right).toBeLessThanOrEqual(box.right);
    }
    expect(start.getBoundingClientRect().left - box.left - border).toBeCloseTo(inset, 1);
    expect(box.right - border - end.getBoundingClientRect().right).toBeCloseTo(inset, 1);
    expect(document.documentElement.scrollWidth).toBeLessThanOrEqual(document.documentElement.clientWidth);
  });

  it("keeps an enabled field editable and undimmed beside a disabled addon", async () => {
    renderThemed(
      <InputGroup.Root>
        <InputGroup.Input aria-label="Editable meter" />
        <InputGroup.Addon align="inline-end">
          <InputGroup.Button disabled>Copy meter</InputGroup.Button>
        </InputGroup.Addon>
      </InputGroup.Root>
    );
    expect(getComputedStyle(fieldBoxOf(textboxNamed("Editable meter"))).opacity).toBe("1");
    await userEvent.fill(page.getByRole("textbox", { name: "Editable meter" }), "12345");
    await expect.element(page.getByRole("textbox", { name: "Editable meter" })).toHaveValue("12345");
    expect(roleNamed("button", "Copy meter").matches(":disabled")).toBe(true);
  });
});

describe("InputGroup", () => {
  it("filters the input to digits beside a text addon, counting maxLength in digits", async () => {
    renderThemed(
      <InputGroup.Root>
        <InputGroup.Addon>
          <InputGroup.Text>+47</InputGroup.Text>
        </InputGroup.Addon>
        <InputGroup.Input aria-label="Phone" filter="numeric" maxLength={8} />
      </InputGroup.Root>
    );
    const phone = textboxNamed("Phone");
    if (!(phone instanceof HTMLInputElement)) {
      throw new Error("expected an <input> named Phone");
    }
    expect(phone).toHaveProperty("inputMode", "numeric");

    await userEvent.type(page.getByRole("textbox", { name: "Phone", exact: true }), "9a1");
    expect(phone).toHaveProperty("value", "91");

    // A dictated run with separators: six digits fit after the two typed ones.
    phone.setSelectionRange(2, 2);
    phone.dispatchEvent(
      new InputEvent("beforeinput", {
        inputType: "insertText",
        data: "234 567 8",
        bubbles: true,
        cancelable: true,
      })
    );
    expect(phone).toHaveProperty("value", "91234567");
  });
});
