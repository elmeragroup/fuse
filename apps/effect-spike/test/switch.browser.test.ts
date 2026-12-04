import { describe, expect, it, vi } from "vitest";
import { page, userEvent } from "vitest/browser";

import * as CssColor from "@elmeragroup/color/css-color";
import { getOrThrow } from "@elmeragroup/color/result";

import { assertNoAxeViolations } from "../../../packages/fuse/test/axe";
import { cssVarColor, formNamed } from "../../../packages/fuse/test/themed-browser-render";
import "../src/standalone.css";
import { stampDocumentPerTest } from "./document-stamp";
import { mountSwitch, SWITCH_DEFAULTS } from "./fixtures/effect-fixtures";
import { renderSwitchOracle } from "./fixtures/react-fixtures";

// Expectations come from React Fuse's switch.browser.test.tsx, or from React Fuse's Switch rendered
// beside the adapter's.

stampDocumentPerTest();

const BASE = SWITCH_DEFAULTS;

function switchNamed(name: string, within: Element = document.body): HTMLElement {
  const named = page.getByRole("switch", { name, exact: true }).elements();
  const match = named.find((candidate) => within.contains(candidate));
  if (!(match instanceof HTMLElement)) throw new Error(`Expected a switch named ${name}`);
  return match;
}

function entries(form: HTMLFormElement = formNamed("Settings")): Array<[string, string]> {
  return [...new FormData(form).entries()].map(([key, value]) => [
    key,
    value instanceof File ? value.name : value,
  ]);
}

function formIn(host: Element): HTMLFormElement {
  const form = host.querySelector("form");
  if (form === null) throw new Error("Expected the fixture's form");
  return form;
}

describe("Switch on the kit", () => {
  it("is named by its Field label, puts its value in the form data only while on, and passes axe", async () => {
    const { host } = mountSwitch(BASE);
    await expect.element(page.getByRole("switch", { name: "Alerts", checked: false })).toBeInTheDocument();
    expect(entries()).toEqual([]);

    await userEvent.click(switchNamed("Alerts"));
    await expect.element(page.getByRole("switch", { name: "Alerts", checked: true })).toBeInTheDocument();
    expect(entries()).toEqual([["alerts", "on"]]);

    await userEvent.click(switchNamed("Alerts"));
    await expect.element(page.getByRole("switch", { name: "Alerts", checked: false })).toBeInTheDocument();
    expect(entries()).toEqual([]);
    await assertNoAxeViolations(host);
  });

  it.each([
    { from: false, to: true },
    { from: true, to: false },
  ])(
    "submits what a controlled switch shows after a native reset, turned from $from to $to",
    async ({ from, to }) => {
      mountSwitch({ ...BASE, checked: from });
      await expect.element(page.getByRole("switch", { name: "Alerts", checked: from })).toBeInTheDocument();
      await userEvent.click(switchNamed("Alerts"));
      await expect.element(page.getByRole("switch", { name: "Alerts", checked: to })).toBeInTheDocument();

      formNamed("Settings").reset();
      await vi.waitFor(() => {
        expect(entries()).toEqual(to ? [["alerts", "on"]] : []);
      });
      expect(switchNamed("Alerts").getAttribute("aria-checked")).toBe(String(to));
    }
  );

  it("leaves the unchecked track unfilled, as React Fuse's span track is", async () => {
    mountSwitch(BASE);
    await expect.element(page.getByRole("switch", { name: "Alerts" })).toBeInTheDocument();
    const fill = getComputedStyle(switchNamed("Alerts")).backgroundColor;
    expect(getOrThrow(CssColor.parse(fill)).alpha).toBe(0);
  });

  it.each([false, true])(
    "draws the invalid border inside an invalid Field and is described by its error as React Fuse's is, checked: %s",
    async (checked) => {
      const { host: oracleHost } = renderSwitchOracle({ ...BASE, checked, invalid: true });
      const { host } = mountSwitch({ ...BASE, checked, invalid: true });
      await vi.waitFor(() => {
        switchNamed("Alerts", host);
      });
      const control = switchNamed("Alerts", host);
      expect(control.getAttribute("aria-invalid")).toBe("true");
      expect(getComputedStyle(control).borderTopColor).toBe(cssVarColor(control, "--error"));
      // Both render the error "Alerts is required"; a reference to any other element changes it.
      const description = "Alerts is required";
      await expect
        .element(page.elementLocator(switchNamed("Alerts", oracleHost)))
        .toHaveAccessibleDescription(description);
      await expect.element(page.elementLocator(control)).toHaveAccessibleDescription(description);
    }
  );

  it("disables a checked switch by its own prop in an enabled Field, draws React Fuse's face, and leaves it out of the form data as React Fuse does", async () => {
    // An enabled Field, so only the switch's `disabled` prop can disable it, and checked, so an
    // enabled switch would put "alerts=on" in the form data.
    const state = { ...BASE, checked: true, disabled: true };
    const { host: oracleHost } = renderSwitchOracle({ ...state, label: "Oracle" });
    const { host } = mountSwitch(state);
    await expect.element(page.getByRole("switch", { name: "Alerts" })).toBeInTheDocument();
    const adapter = switchNamed("Alerts", host);
    const oracle = switchNamed("Oracle", oracleHost);
    await expect.element(page.getByRole("switch", { name: "Oracle", disabled: true })).toBeInTheDocument();
    expect(page.getByRole("switch", { name: "Alerts", disabled: true }).query()).toBe(adapter);
    for (const property of ["opacity", "cursor", "border-top-color"] as const) {
      expect(getComputedStyle(adapter).getPropertyValue(property), property).toBe(
        getComputedStyle(oracle).getPropertyValue(property)
      );
    }
    expect(entries(formIn(host))).toEqual(entries(formIn(oracleHost)));
    expect(entries(formIn(host))).toEqual([]);
    await userEvent.click(adapter, { force: true });
    expect(adapter.getAttribute("aria-checked")).toBe("true");
  });
});
