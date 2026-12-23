// Text controls from server HTML to the hydrated tree, in Chromium and WebKit. Units under test: the
// components that attach `useEarlyInputRef`, each at its own ref. Oracles: the text a user typed
// into the server-rendered control before the client scripts ran, which the control must keep, post
// and report once, as an edit after hydration would be; and React's hydration contract, no
// recoverable error. SearchField's and PhoneNumberField's own engines tests hold the same for them.
import { StrictMode, useEffect, useState } from "react";
import type { ReactElement } from "react";

import { hydrateRoot } from "react-dom/client";
import { renderToString } from "react-dom/server";
import { expect, it, onTestFinished, vi } from "vitest";
import { page } from "vitest/browser";

import "../../dist/styles.css";
import { withLocale } from "../../test/locale-matrix";
import { formNamed } from "../../test/themed-browser-render";
import { Autocomplete } from "../components/autocomplete/index";
import { Combobox } from "../components/combobox/index";
import { InputGroup } from "../components/input-group/index";
import { NumberField } from "../components/number-field/number-field";
import { TextField } from "../components/text-field/text-field";
import { TextareaField } from "../components/textarea-field/textarea-field";
import { Textarea } from "../components/textarea/textarea";
import { Toolbar } from "../components/toolbar/index";

const CITIES = ["Bergen", "Oslo"];

type OrderProps = {
  /** Hears each change as the control's label and the new value. */
  onChange: (label: string, value: string | number) => void;
  onHydrated: () => void;
};

/** A form whose controls keep their value in the parent, but for the textareas, the tags and the search. */
function Order({ onChange, onHydrated }: OrderProps): ReactElement {
  const [name, setName] = useState("");
  const [email, setEmail] = useState("ola@example.com");
  const [quantity, setQuantity] = useState(1);
  const [city, setCity] = useState("");
  useEffect(() => onHydrated(), [onHydrated]);
  return (
    <form aria-label="Order">
      <TextField
        label="Name"
        name="name"
        value={name}
        onChange={(next) => {
          onChange("Name", next);
          setName(next);
        }}
      />
      <TextField
        label="Email"
        name="email"
        value={email}
        onChange={(next) => {
          onChange("Email", next);
          setEmail(next);
        }}
      />
      <TextareaField
        label="Message"
        name="message"
        defaultValue="Hi"
        onChange={(next) => onChange("Message", next)}
      />
      <NumberField
        label="Quantity"
        name="quantity"
        value={quantity}
        onChange={(next) => {
          onChange("Quantity", next);
          setQuantity(next);
        }}
      />
      <Autocomplete.Root
        name="city"
        items={CITIES}
        value={city}
        onValueChange={(next) => {
          onChange("City", next);
          setCity(next);
        }}>
        <Autocomplete.Input aria-label="City" />
      </Autocomplete.Root>
      <Combobox.Root multiple items={CITIES} onInputValueChange={(next) => onChange("Tags", next)}>
        <Combobox.Chips>
          <Combobox.ChipsInput aria-label="Tags" />
        </Combobox.Chips>
      </Combobox.Root>
      <Textarea
        aria-label="Address"
        name="address"
        onChange={(event) => onChange("Address", event.currentTarget.value)}
      />
      <InputGroup.Root>
        <InputGroup.Textarea
          aria-label="Note"
          name="note"
          onChange={(event) => onChange("Note", event.currentTarget.value)}
        />
      </InputGroup.Root>
      <Toolbar.Root aria-label="Orders">
        <Toolbar.Input
          aria-label="Search"
          onChange={(event) => onChange("Search", event.currentTarget.value)}
        />
      </Toolbar.Root>
    </form>
  );
}

function controlNamed(label: string): HTMLInputElement | HTMLTextAreaElement {
  const control = page
    .getByRole("textbox", { name: label, exact: true })
    .or(page.getByRole("combobox", { name: label, exact: true }))
    .element();
  if (!(control instanceof HTMLInputElement || control instanceof HTMLTextAreaElement)) {
    throw new Error(`expected a text control named ${label}`);
  }
  return control;
}

it("keeps text typed into server-rendered controls before hydration, and reports it once", async () => {
  const onChange = vi.fn<OrderProps["onChange"]>();
  const onHydrated = vi.fn<() => void>();
  const onRecoverableError = vi.fn();
  // StrictMode attaches each ref twice; the text is still reported once.
  const element = (
    <StrictMode>{withLocale("en-US", <Order onChange={onChange} onHydrated={onHydrated} />)}</StrictMode>
  );
  const host = document.createElement("div");
  host.innerHTML = renderToString(element);
  document.body.append(host);
  onTestFinished(() => host.remove());

  const typed = {
    Name: "Kari",
    Message: "Hi Kari",
    Quantity: "12",
    City: "Os",
    Tags: "Be",
    Address: "Gate 4",
    Note: "Ring twice",
    Search: "gas",
  };
  for (const [label, text] of Object.entries(typed)) {
    // What typing does before the client scripts attach their listeners.
    controlNamed(label).value = text;
  }
  const root = hydrateRoot(host, element, { onRecoverableError });
  onTestFinished(() => root.unmount());
  await expect.poll(() => onHydrated.mock.calls.length).toBeGreaterThan(0);

  await expect.poll(() => Object.fromEntries(onChange.mock.calls)).toEqual({ ...typed, Quantity: 12 });
  expect(onChange).toHaveBeenCalledTimes(8);
  expect(Object.fromEntries(Object.keys(typed).map((label) => [label, controlNamed(label).value]))).toEqual(
    typed
  );
  expect(Object.fromEntries(new FormData(formNamed("Order")))).toEqual({
    name: "Kari",
    email: "ola@example.com",
    message: "Hi Kari",
    quantity: "12",
    city: "Os",
    address: "Gate 4",
    note: "Ring twice",
  });
  expect(onRecoverableError).not.toHaveBeenCalled();
});
