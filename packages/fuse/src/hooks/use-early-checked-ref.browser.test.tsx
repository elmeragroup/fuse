// Checked controls from server HTML to the hydrated tree. Units under test: the components that
// attach `useCheckedInputRef`, each at its own hidden input. Oracles: the choices a user made by
// clicking the labels before the client scripts ran, which each control must keep, post and report
// once, as a click after hydration would be; and React's hydration contract, no recoverable error.
import { StrictMode, useEffect, useState } from "react";
import type { ReactElement } from "react";

import { hydrateRoot } from "react-dom/client";
import { renderToString } from "react-dom/server";
import { expect, it, onTestFinished, vi } from "vitest";
import { page, userEvent } from "vitest/browser";

import "../../dist/styles.css";
import { withLocale } from "../../test/locale-matrix";
import { formNamed } from "../../test/themed-browser-render";
import { CheckboxCard } from "../components/checkbox-card/checkbox-card";
import { Checkbox, CheckboxGroup } from "../components/checkbox/checkbox";
import { CheckboxItem } from "../components/checkbox/checkbox-item";
import { Field } from "../components/field/index";
import { RadioGroup } from "../components/radio-group/radio-group";
import { RadioItem } from "../components/radio-group/radio-item";
import { Switch } from "../components/switch/switch";

type OrderProps = {
  /** Hears each change as the control's label and the new state. */
  onChange: (label: string, value: boolean | string | string[]) => void;
  onHydrated: () => void;
};

/** A form whose terms are kept in the parent. The other controls keep their own state. */
function Order({ onChange, onHydrated }: OrderProps): ReactElement {
  const [terms, setTerms] = useState(false);
  useEffect(() => onHydrated(), [onHydrated]);
  return (
    <form aria-label="Order">
      <Field.Root>
        <Checkbox
          name="terms"
          checked={terms}
          onCheckedChange={(next) => {
            onChange("Terms", next);
            setTerms(next);
          }}
        />
        <Field.Label>Terms</Field.Label>
      </Field.Root>
      <Field.Root>
        <Switch name="alerts" defaultChecked onCheckedChange={(next) => onChange("Alerts", next)} />
        <Field.Label>Alerts</Field.Label>
      </Field.Root>
      <Field.Root>
        <CheckboxCard
          name="insurance"
          title="Insurance"
          description="Covers everything."
          onCheckedChange={(next) => onChange("Insurance", next)}
        />
      </Field.Root>
      <CheckboxGroup
        label="Extras"
        name="extras"
        defaultValue={["map"]}
        onChange={(next) => onChange("Extras", next)}>
        <CheckboxItem value="meter">
          <CheckboxItem.Title>Meter</CheckboxItem.Title>
        </CheckboxItem>
        <CheckboxItem value="map">
          <CheckboxItem.Title>Map</CheckboxItem.Title>
        </CheckboxItem>
      </CheckboxGroup>
      <CheckboxGroup
        label="Channels"
        name="channels"
        allValues={["mail", "sms"]}
        defaultValue={[]}
        onChange={(next) => onChange("Channels", next)}>
        <CheckboxItem parent>
          <CheckboxItem.Title>All channels</CheckboxItem.Title>
        </CheckboxItem>
        <CheckboxItem value="mail">
          <CheckboxItem.Title>Mail</CheckboxItem.Title>
        </CheckboxItem>
        <CheckboxItem value="sms">
          <CheckboxItem.Title>SMS</CheckboxItem.Title>
        </CheckboxItem>
      </CheckboxGroup>
      <RadioGroup label="Plan" name="plan" defaultValue="fixed" onChange={(next) => onChange("Plan", next)}>
        <RadioItem value="fixed">
          <RadioItem.Title>Fixed</RadioItem.Title>
        </RadioItem>
        <RadioItem value="spot">
          <RadioItem.Title>Spot</RadioItem.Title>
        </RadioItem>
      </RadioGroup>
    </form>
  );
}

it("keeps choices made on server-rendered controls before hydration, and reports each once", async () => {
  const onChange = vi.fn<OrderProps["onChange"]>();
  const onHydrated = vi.fn<() => void>();
  const onRecoverableError = vi.fn();
  // StrictMode attaches each ref twice; a choice is still reported once.
  const element = (
    <StrictMode>{withLocale("en-US", <Order onChange={onChange} onHydrated={onHydrated} />)}</StrictMode>
  );
  const host = document.createElement("div");
  host.innerHTML = renderToString(element);
  document.body.append(host);
  onTestFinished(() => host.remove());

  for (const label of ["Terms", "Alerts", "Insurance", "Meter", "All channels", "Mail", "Spot"]) {
    await userEvent.click(page.getByText(label, { exact: true }));
  }
  const root = hydrateRoot(host, element, { onRecoverableError });
  onTestFinished(() => root.unmount());
  await expect.poll(() => onHydrated.mock.calls.length).toBeGreaterThan(0);

  await expect
    .poll(() => Object.fromEntries(onChange.mock.calls))
    .toEqual({
      Terms: true,
      Alerts: false,
      Insurance: true,
      Extras: ["map", "meter"],
      // "All channels" picks Mail too, so Mail is neither added twice nor taken back.
      Channels: ["mail", "sms"],
      Plan: "spot",
    });
  expect(onChange).toHaveBeenCalledTimes(6);
  await expect.element(page.getByRole("checkbox", { name: "Terms" })).toBeChecked();
  await expect.element(page.getByRole("switch", { name: "Alerts" })).not.toBeChecked();
  await expect.element(page.getByRole("radio", { name: "Spot" })).toBeChecked();
  expect([...new FormData(formNamed("Order"))]).toEqual([
    ["terms", "on"],
    ["insurance", "on"],
    ["extras", "meter"],
    ["extras", "map"],
    ["channels", "mail"],
    ["channels", "sms"],
    ["plan", "spot"],
  ]);
  expect(onRecoverableError).not.toHaveBeenCalled();
});
