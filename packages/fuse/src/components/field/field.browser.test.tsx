import { StrictMode, useState } from "react";
import type { ReactElement } from "react";

import { afterEach, assert, describe, expect, it } from "vitest";
import { page, userEvent } from "vitest/browser";

import { DENSITIES } from "@elmeragroup/fuse-core/theme/density";

import "../../../dist/styles.css";
import "../../../dist/themes.css";
import { saveFailure } from "../../../test/failure-capture";
import { withLocale } from "../../../test/locale-matrix";
import { renderInHost, surfaceHostsNamed } from "../../../test/surface-hosts";
import { THEMED, restoreDocumentThemeAroundEach, srgb } from "../../../test/surface-paint";
import {
  LABEL,
  alertTexts,
  computedContrast,
  cssVarColor,
  fieldRootFrom,
  inputNamed,
  px,
  renderThemed,
  roleNamed,
  stampDensity,
  textNamed,
  textboxNamed,
} from "../../../test/themed-browser-render";
import { wordLineCount } from "../../../test/word-lines";
import { Autocomplete } from "../autocomplete";
import { AutocompleteField } from "../autocomplete-field/autocomplete-field";
import { Button } from "../button/button";
import { Checkbox, CheckboxGroup } from "../checkbox/checkbox";
import { Combobox } from "../combobox";
import { ComboboxField } from "../combobox-field/combobox-field";
import { Form } from "../form/form";
import { Input } from "../input/input";
import { NumberField } from "../number-field/number-field";
import { PhoneNumberField } from "../phone-number-field/phone-number-field";
import { Radio, RadioGroup } from "../radio-group/radio-group";
import { SearchField } from "../search-field/search-field";
import { Select } from "../select";
import { SelectField } from "../select-field/select-field";
import { TextField } from "../text-field/text-field";
import { TextareaField } from "../textarea-field/textarea-field";
import { Textarea } from "../textarea/textarea";
import { Field } from "./index";

/** The `requiredMessage` the cases below give, worded by the consumer. */
const REQUIRED = "Skriv inn navnet ditt.";

/**
 * Starts a paused animation on the alert. Base UI keeps an exiting part mounted until its
 * animations finish, so the paused one keeps it mounted while the test looks.
 */
function holdAlertExit(): void {
  page
    .getByRole("alert")
    .element()
    .animate([{ opacity: 1 }, { opacity: 0.99 }], { duration: 1000 })
    .pause();
}

describe("Field", () => {
  it("omits Error from the DOM when an invalid field has no message, and alerts with given children", () => {
    const { rerender } = renderThemed(
      <Field.Root invalid>
        <Field.Label>Email</Field.Label>
        <Field.Control render={<input />} />
        <Field.Error />
      </Field.Root>
    );

    expect(page.getByRole("alert").query()).toBeNull();
    expect(textboxNamed("Email").getAttribute("aria-invalid")).toBe("true");
    const root = fieldRootFrom("Email");
    expect(root.getAttribute("data-invalid")).toBe("");
    expect(getComputedStyle(root).color).toBe(cssVarColor(root, "--error"));

    rerender(
      <Field.Root invalid>
        <Field.Label>Email</Field.Label>
        <Field.Control render={<input />} />
        <Field.Error>Required</Field.Error>
      </Field.Root>
    );
    const alert = page.getByRole("alert").element();
    expect(alert.getAttribute("data-slot")).toBe("field-error");
    expect(alert.textContent).toBe("Required");
  });

  it("describes the control with the validate result and Fuse's constraint message on blur", async () => {
    renderThemed(
      withLocale(
        "en-US",
        <>
          <Field.Root
            validationMode="onBlur"
            validate={(value) => (String(value).length < 3 ? "Use at least 3 characters." : null)}>
            <Field.Label>Name</Field.Label>
            <Field.Control render={<input />} />
            <Field.Error />
          </Field.Root>
          {/* A missing value is not the constraint this email fails, so the requiredMessage stays hidden. */}
          <Field.Root validationMode="onBlur" requiredMessage="Enter your email.">
            <Field.Label>Email</Field.Label>
            <Field.Control type="email" required render={<input />} />
            <Field.Error />
          </Field.Root>
        </>
      )
    );
    expect(page.getByRole("alert").query()).toBeNull();

    await userEvent.type(textboxNamed("Name"), "Al");
    await userEvent.type(textboxNamed("Email"), "ada");
    await userEvent.keyboard("{Tab}");

    await expect.element(textboxNamed("Name")).toHaveAccessibleDescription("Use at least 3 characters.");
    expect(textboxNamed("Name").getAttribute("aria-invalid")).toBe("true");
    // Fuse's en-US wording for a failed `type="email"`, in place of the browser's own.
    await expect.element(textboxNamed("Email")).toHaveAccessibleDescription("Enter an email address.");
  });

  it("keeps a press on a button below a click when the press's blur shows the field's error", async () => {
    let clicks = 0;
    // The page re-renders the root, with a new ref, from the blur the press brings.
    function Page(): ReactElement {
      const [blurs, setBlurs] = useState(0);
      return (
        <>
          <Field.Root
            ref={(element) => void element}
            data-blurs={blurs}
            validationMode="onBlur"
            validate={(value) => (String(value).length < 3 ? "Use at least 3 characters." : null)}>
            <Field.Label>Name</Field.Label>
            <Field.Control render={<input />} onBlur={() => setBlurs((count) => count + 1)} />
            <Field.Error />
          </Field.Root>
          <Button onClick={() => (clicks += 1)}>Next</Button>
        </>
      );
    }
    renderThemed(<Page />);
    const root = fieldRootFrom("Name");
    await userEvent.type(textboxNamed("Name"), "Al");

    // The press blurs the input, and the blur shows the error above the button before the release.
    await userEvent.click(roleNamed("button", "Next"));

    await expect.element(textboxNamed("Name")).toHaveAccessibleDescription("Use at least 3 characters.");
    expect(root).toHaveAttribute("data-blurs", "1");
    expect(clicks).toBe(1);
    // Once the click has run, the field takes its own size again.
    await expect.poll(() => root.hasAttribute("data-press-layout-hold")).toBe(false);
    const alert = page.getByRole("alert").element().getBoundingClientRect();
    expect(alert.bottom).toBeLessThanOrEqual(roleNamed("button", "Next").getBoundingClientRect().top);
  });

  it("keeps a block size the field's own style takes during a press", async () => {
    let clicks = 0;
    function Growing(): ReactElement {
      const [tall, setTall] = useState(false);
      return (
        <>
          <Field.Root style={tall ? { blockSize: "200px" } : {}}>
            <Field.Label>Name</Field.Label>
            <Field.Control render={<input />} />
          </Field.Root>
          <Button onPointerDown={() => setTall(true)} onClick={() => (clicks += 1)}>
            Grow
          </Button>
        </>
      );
    }
    renderThemed(<Growing />);
    const root = fieldRootFrom("Name");
    await userEvent.click(textboxNamed("Name"));

    // The press grows the field above the button before the release.
    await userEvent.click(roleNamed("button", "Grow"));

    expect(clicks).toBe(1);
    // Once the click has run, the field takes the block size its own inline style gives it, which
    // the hold never writes.
    expect(root.style.blockSize).toBe("200px");
    await expect
      .poll(() => root.getBoundingClientRect().height)
      .toBe(Number.parseFloat(root.style.blockSize));
  });

  it("gives the field its own inline height back once a press's click has run", async () => {
    renderThemed(
      <>
        <Field.Root style={{ blockSize: "auto", height: "200px" }}>
          <Field.Label>Name</Field.Label>
          <Field.Control render={<input />} />
        </Field.Root>
        <Button>Next</Button>
      </>
    );
    const root = fieldRootFrom("Name");
    const style = root.getAttribute("style");
    const height = root.getBoundingClientRect().height;
    await userEvent.click(textboxNamed("Name"));

    await userEvent.click(roleNamed("button", "Next"));

    await expect.poll(() => root.hasAttribute("data-press-layout-hold")).toBe(false);
    expect(root.getBoundingClientRect().height).toBe(height);
    expect(root.getAttribute("style")).toBe(style);
  });

  it("leaves a growing field's share of a flex column alone at the press", async () => {
    renderThemed(
      <div style={{ display: "flex", flexDirection: "column", blockSize: "400px" }}>
        <Field.Root style={{ flex: "1 1 auto" }}>
          <Field.Label>Name</Field.Label>
          <Field.Control render={<input />} />
        </Field.Root>
        <div style={{ flex: "1 1 auto" }}>
          <Button>Save</Button>
        </div>
      </div>
    );
    await userEvent.click(textboxNamed("Name"));
    const save = roleNamed("button", "Save");
    const before = save.getBoundingClientRect().top;
    let atPress = Number.NaN;
    save.addEventListener("pointerdown", () => (atPress = save.getBoundingClientRect().top));

    await userEvent.click(save);

    expect(atPress).toBe(before);
  });

  it("shows the browser's constraint message without a LocaleProvider", async () => {
    renderThemed(
      <Field.Root validationMode="onBlur">
        <Field.Label>Email</Field.Label>
        <Field.Control type="email" render={<input />} />
        <Field.Error />
      </Field.Root>
    );

    await userEvent.type(textboxNamed("Email"), "ada");
    await userEvent.keyboard("{Tab}");

    // The oracle is the browser's own message for the failed `type="email"` constraint.
    const nativeMessage = inputNamed("Email").validationMessage;
    expect(nativeMessage).not.toBe("");
    await expect.element(textboxNamed("Email")).toHaveAccessibleDescription(nativeMessage);
  });

  it("keeps a consumer's message from Form errors, validate and errorMessage as written", async () => {
    // The browser's own message for an empty required text input, which the Form error repeats.
    const missingMessage = Object.assign(document.createElement("input"), {
      required: true,
    }).validationMessage;
    expect(missingMessage).not.toBe("");
    renderThemed(
      withLocale(
        "nb-NO",
        <Form aria-label="Adresse" errors={{ city: "Byen finnes ikke.", email: missingMessage }}>
          <TextField label="By" name="city" isRequired requiredMessage={REQUIRED} />
          <Field.Root
            name="street"
            requiredMessage={REQUIRED}
            validate={(value) => (value === "" ? "Skriv gaten din." : null)}>
            <Field.Label>Gate</Field.Label>
            <Input required />
            <Field.Error />
          </Field.Root>
          <Field.Root name="email" requiredMessage={REQUIRED}>
            <Field.Label>E-post</Field.Label>
            <Input required />
            <Field.Error />
            {/* A part that names a validity state shows the field's own error over the Form's, as in Base UI. */}
            <Field.Error match="valueMissing" />
          </Field.Root>
          <TextField
            label="Postnummer"
            name="zip"
            isRequired
            requiredMessage={REQUIRED}
            errorMessage="Postnummeret mangler."
          />
          <Button type="submit">Send</Button>
        </Form>
      )
    );

    await userEvent.click(roleNamed("button", "Send"));

    await expect
      .poll(alertTexts)
      .toEqual(["Byen finnes ikke.", "Skriv gaten din.", missingMessage, REQUIRED, "Postnummeret mangler."]);
  });

  it("shows each composite's own requiredMessage once an empty submit fails", async () => {
    renderThemed(
      withLocale(
        "nb-NO",
        <Form aria-label="Kunde">
          <TextField label="Navn" name="name" isRequired requiredMessage="Skriv inn navnet ditt." />
          <TextareaField label="Melding" name="message" isRequired requiredMessage="Skriv en melding." />
          <NumberField label="Antall" name="count" isRequired requiredMessage="Oppgi et antall." />
          <SelectField
            label="Plan"
            name="plan"
            items={{ basic: "Basis" }}
            isRequired
            requiredMessage="Velg en plan.">
            <Select.Item value="basic">Basis</Select.Item>
          </SelectField>
          <ComboboxField
            label="Frukt"
            name="fruit"
            items={["Eple"]}
            isRequired
            requiredMessage="Velg en frukt.">
            <Combobox.List>
              {(fruit: string) => (
                <Combobox.Item key={fruit} value={fruit}>
                  {fruit}
                </Combobox.Item>
              )}
            </Combobox.List>
          </ComboboxField>
          <RadioGroup label="Avtale" name="contract" isRequired requiredMessage="Velg en avtale.">
            <Radio value="fixed">Fast</Radio>
          </RadioGroup>
          <SearchField label="Søk" name="query" isRequired requiredMessage="Skriv et søkeord." />
          <AutocompleteField
            label="Bær"
            name="berry"
            items={["Bringebær"]}
            isRequired
            requiredMessage="Velg et bær.">
            <Autocomplete.List>
              {(berry: string) => (
                <Autocomplete.Item key={berry} value={berry}>
                  {berry}
                </Autocomplete.Item>
              )}
            </Autocomplete.List>
          </AutocompleteField>
          <PhoneNumberField
            label="Mobil"
            name="phone"
            countryCode="NO"
            isRequired
            requiredMessage="Oppgi mobilnummeret."
          />
          {/* An element, which the part renders as given. */}
          <CheckboxGroup label="Vilkår" name="terms" requiredMessage={<strong>Godta vilkårene.</strong>}>
            <Field.Item>
              <Field.Label>
                <Checkbox value="accept" required />
                Godtatt
              </Field.Label>
            </Field.Item>
          </CheckboxGroup>
          <Button type="submit">Send</Button>
        </Form>
      )
    );
    expect(alertTexts()).toEqual([]);

    await userEvent.click(roleNamed("button", "Send"));

    // Each control is described by its own field's alert.
    const described: readonly (readonly [HTMLElement, string])[] = [
      [roleNamed("textbox", "Navn"), "Skriv inn navnet ditt."],
      [roleNamed("textbox", "Melding"), "Skriv en melding."],
      [roleNamed("textbox", "Antall"), "Oppgi et antall."],
      [roleNamed("combobox", "Plan"), "Velg en plan."],
      [roleNamed("combobox", "Frukt"), "Velg en frukt."],
      [roleNamed("radiogroup", "Avtale"), "Velg en avtale."],
      [roleNamed("searchbox", "Søk"), "Skriv et søkeord."],
      [roleNamed("combobox", "Bær"), "Velg et bær."],
      [roleNamed("textbox", "Mobil"), "Oppgi mobilnummeret."],
      [roleNamed("checkbox", "Godtatt"), "Godta vilkårene."],
    ];
    for (const [control, message] of described) {
      await expect.element(control).toHaveAccessibleDescription(message);
    }
    expect(alertTexts()).toHaveLength(described.length);
    const termsAlert = page
      .getByRole("alert")
      .elements()
      .find((alert) => alert.textContent === "Godta vilkårene.");
    expect(termsAlert?.querySelector("strong")?.textContent).toBe("Godta vilkårene.");
  });

  it("drops a removed requiredMessage from a part that exits", async () => {
    const field = (requiredMessage?: string) => (
      <Field.Root validationMode="onChange" requiredMessage={requiredMessage}>
        <Field.Label>Name</Field.Label>
        <Field.Control required render={<input />} />
        <Field.Error />
      </Field.Root>
    );
    const { rerender } = renderThemed(field(REQUIRED));
    await userEvent.type(textboxNamed("Name"), "A");
    await userEvent.clear(textboxNamed("Name"));
    await expect.element(page.getByRole("alert")).toHaveTextContent(REQUIRED);

    rerender(field());

    // The oracle is the browser's own message for the empty required input.
    const nativeMessage = inputNamed("Name").validationMessage;
    expect(nativeMessage).not.toBe("");
    await expect.poll(alertTexts).toEqual([nativeMessage]);
    holdAlertExit();

    await userEvent.type(textboxNamed("Name"), "A");

    await expect.element(page.getByRole("alert")).toHaveAttribute("data-ending-style");
    expect(page.getByRole("alert").element().textContent).toBe(nativeMessage);
  });

  it("keeps the shown message on a part that exits as a requiredMessage arrives", async () => {
    const field = (props: { readonly disabled?: boolean; readonly requiredMessage?: string }) => (
      <Field.Root validationMode="onChange" {...props}>
        <Field.Label>Name</Field.Label>
        <Field.Control required render={<input />} />
        <Field.Error />
      </Field.Root>
    );
    const { rerender } = renderThemed(field({}));
    await userEvent.type(textboxNamed("Name"), "A");
    await userEvent.clear(textboxNamed("Name"));
    // The oracle is the browser's own message for the empty required input.
    const nativeMessage = inputNamed("Name").validationMessage;
    expect(nativeMessage).not.toBe("");
    await expect.poll(alertTexts).toEqual([nativeMessage]);
    holdAlertExit();

    // Disabling the field hides its error, so the part exits in the same render that brings the
    // requiredMessage it never showed.
    rerender(field({ disabled: true, requiredMessage: REQUIRED }));

    await expect.element(page.getByRole("alert")).toHaveAttribute("data-ending-style");
    expect(page.getByRole("alert").element().textContent).toBe(nativeMessage);
  });

  it("shows the requiredMessage, never the browser's, when a field emptied during the exit reopens it", async () => {
    renderThemed(
      <Field.Root validationMode="onChange" requiredMessage={REQUIRED}>
        <Field.Label>Name</Field.Label>
        <Field.Control required minLength={3} render={<input />} />
        <Field.Error />
      </Field.Root>
    );
    await userEvent.type(textboxNamed("Name"), "ab");
    // The oracle is the browser's own message for the input that is too short.
    const tooShortMessage = inputNamed("Name").validationMessage;
    expect(tooShortMessage).not.toBe("");
    await expect.poll(alertTexts).toEqual([tooShortMessage]);
    holdAlertExit();
    await userEvent.type(textboxNamed("Name"), "c");
    await expect.element(page.getByRole("alert")).toHaveAttribute("data-ending-style");

    // Every text an alert shows from here on, commit by commit.
    const shownTexts: (string | null)[] = [];
    const observer = new MutationObserver(() => shownTexts.push(...alertTexts()));
    observer.observe(document.body, { subtree: true, childList: true, characterData: true });
    await userEvent.clear(textboxNamed("Name"));
    // The oracle is the browser's own message for the empty required input.
    const missingMessage = inputNamed("Name").validationMessage;
    expect(missingMessage).not.toBe("");
    await expect.poll(alertTexts).toEqual([REQUIRED]);
    observer.disconnect();

    expect(shownTexts).not.toContain(missingMessage);
  });

  it("shows a Field.Root's requiredMessage without a LocaleProvider, and the browser's other messages", async () => {
    renderThemed(
      <Form aria-label="Contact">
        <Field.Root name="email" requiredMessage={REQUIRED}>
          <Field.Label>Email</Field.Label>
          <Input type="email" required />
          <Field.Error />
        </Field.Root>
        <Button type="submit">Send</Button>
      </Form>
    );
    expect(alertTexts()).toEqual([]);

    await userEvent.click(roleNamed("button", "Send"));
    await expect.poll(alertTexts).toEqual([REQUIRED]);

    await userEvent.type(textboxNamed("Email"), "abc");
    await userEvent.click(roleNamed("button", "Send"));

    // The oracle is the browser's own message for the failed `type="email"` constraint.
    const nativeMessage = inputNamed("Email").validationMessage;
    expect(nativeMessage).not.toBe("");
    await expect.poll(alertTexts).toEqual([nativeMessage]);
  });

  it("clears a matched alert's constraint message once the value is valid, keeping the alert", async () => {
    renderThemed(
      withLocale(
        "en-US",
        <Field.Root validationMode="onChange">
          <Field.Label>Name</Field.Label>
          <Field.Control required render={<input />} />
          <Field.Error match />
        </Field.Root>
      )
    );
    await userEvent.type(textboxNamed("Name"), "A");
    await userEvent.clear(textboxNamed("Name"));
    await expect.element(page.getByRole("alert")).toHaveTextContent("Fill out this field.");
    const alert = page.getByRole("alert").element();

    await userEvent.type(textboxNamed("Name"), "Ada");

    // Base UI keeps an alert with `match` mounted and empties it when the field is valid.
    await expect.poll(() => alert.textContent).toBe("");
    expect(alert.isConnected).toBe(true);
  });

  it("keeps the same alert element when children replace Fuse's constraint message", async () => {
    const field = (override?: string) =>
      withLocale(
        "en-US",
        <Field.Root validationMode="onChange">
          <Field.Label>Name</Field.Label>
          <Field.Control required render={<input />} />
          <Field.Error match>{override}</Field.Error>
        </Field.Root>
      );
    const { rerender } = renderThemed(field());
    await userEvent.type(textboxNamed("Name"), "A");
    await userEvent.clear(textboxNamed("Name"));
    await expect.element(page.getByRole("alert")).toHaveTextContent("Fill out this field.");
    const alert = page.getByRole("alert").element();

    rerender(field("Enter your name."));

    await expect.element(page.getByRole("alert")).toHaveTextContent("Enter your name.");
    expect(page.getByRole("alert").element()).toBe(alert);
  });

  it("keeps Fuse's message while a `match` part exits for another failed constraint", async () => {
    renderThemed(
      withLocale(
        "nb-NO",
        <Field.Root validationMode="onChange">
          <Field.Label>Navn</Field.Label>
          <Field.Control required minLength={3} render={<input />} />
          <Field.Error match="valueMissing" />
        </Field.Root>
      )
    );
    await userEvent.type(textboxNamed("Navn"), "A");
    await userEvent.clear(textboxNamed("Navn"));
    await expect.element(page.getByRole("alert")).toHaveTextContent("Fyll ut dette feltet.");
    holdAlertExit();

    // "A" is too short, so the field's error is now the browser's `tooShort` message, and the
    // `valueMissing` part exits.
    await userEvent.type(textboxNamed("Navn"), "A");

    await expect.element(page.getByRole("alert")).toHaveAttribute("data-ending-style");
    expect(page.getByRole("alert").element().textContent).toBe("Fyll ut dette feltet.");
  });

  it("renders Fuse's constraint message into the element a `render` prop names", async () => {
    renderThemed(
      withLocale(
        "en-US",
        <Field.Root validationMode="onChange">
          <Field.Label>Name</Field.Label>
          <Field.Control required render={<input />} />
          <Field.Error render={<p />} />
        </Field.Root>
      )
    );
    await userEvent.type(textboxNamed("Name"), "A");
    await userEvent.clear(textboxNamed("Name"));

    await expect.element(page.getByRole("alert")).toHaveTextContent("Fill out this field.");
    expect(page.getByRole("alert").element().localName).toBe("p");
  });

  it("shows given children instead of the field's own error", () => {
    renderThemed(
      <Form errors={{ email: "Already registered." }}>
        <Field.Root>
          <Field.Label>Email</Field.Label>
          <Field.Control name="email" render={<input />} />
          <Field.Error>Ask your administrator.</Field.Error>
        </Field.Root>
      </Form>
    );
    expect(page.getByRole("alert").element().textContent).toBe("Ask your administrator.");
  });

  it("keeps the label, description and error wiring when a wrapper forwards id and ARIA props as undefined", async () => {
    renderThemed(
      <Field.Root invalid>
        <Field.Label id={undefined}>Email</Field.Label>
        <Field.Control
          render={<input />}
          id={undefined}
          aria-labelledby={undefined}
          aria-describedby={undefined}
        />
        <Field.Description id={undefined}>Work address preferred.</Field.Description>
        <Field.Error id={undefined}>Required</Field.Error>
      </Field.Root>
    );
    // The label's `for` also names the input, so the wiring is read off `aria-labelledby`.
    expect(textboxNamed("Email").getAttribute("aria-labelledby")).toBe(textNamed("Email").id);
    await expect
      .element(textboxNamed("Email"))
      .toHaveAccessibleDescription("Work address preferred. Required");
  });

  it("names the set by its direct legend even with a nested legend and undefined ARIA props and id", async () => {
    renderThemed(
      <Field.Set aria-labelledby={undefined}>
        <Field.Legend id={undefined}>Contact</Field.Legend>
        <Field.Root>
          <Field.Legend>Tax</Field.Legend>
        </Field.Root>
      </Field.Set>
    );
    await expect.element(page.getByRole("group", { name: "Contact", exact: true })).toBeInTheDocument();
  });

  it("keeps fieldset descriptions outside any root in order as their slots change", async () => {
    const first = document.createElement("slot");
    const last = document.createElement("slot");
    last.name = "last";
    renderThemed(
      <Field.Set>
        <Field.Legend>Contact</Field.Legend>
        <div
          ref={(host) => {
            if (!host || host.shadowRoot) return;
            host.attachShadow({ mode: "open" }).append(first, last);
          }}>
          <div>
            <Field.Description>Pick one.</Field.Description>
          </div>
          <div>
            <Field.Description>We reply within a day.</Field.Description>
          </div>
        </div>
        <Field.Root>
          <Field.Label>Email</Field.Label>
          <Field.Control render={<input />} />
        </Field.Root>
      </Field.Set>
    );
    const group = page.getByRole("group", { name: "Contact", exact: true });
    await expect.element(group).toHaveAccessibleDescription("Pick one. We reply within a day.");
    expect(group.element().getAttribute("aria-describedby")).toBe(
      `${textNamed("Pick one.").id} ${textNamed("We reply within a day.").id}`
    );
    expect(textNamed("Pick one.").getAttribute("data-slot")).toBe("field-description");
    expect(textboxNamed("Email").hasAttribute("aria-describedby")).toBe(false);
    const wrapper = textNamed("Pick one.").parentElement;
    assert(wrapper);
    wrapper.slot = "last";
    await expect.element(group).toHaveAccessibleDescription("We reply within a day. Pick one.");
    first.name = "last";
    last.name = "";
    await expect.element(group).toHaveAccessibleDescription("Pick one. We reply within a day.");
  });

  it("registers each fieldset description once under StrictMode's double mount", async () => {
    renderThemed(
      <StrictMode>
        <Field.Set>
          <Field.Legend>Contact</Field.Legend>
          <Field.Description>Pick one.</Field.Description>
          <Field.Description>We reply within a day.</Field.Description>
        </Field.Set>
      </StrictMode>
    );
    const group = page.getByRole("group", { name: "Contact", exact: true });
    await expect.element(group).toHaveAccessibleDescription("Pick one. We reply within a day.");
    expect(group.element().getAttribute("aria-describedby")).toBe(
      `${textNamed("Pick one.").id} ${textNamed("We reply within a day.").id}`
    );
  });

  it("lets a description inside a root in a fieldset describe the control, not the fieldset", async () => {
    renderThemed(
      <Field.Root>
        <Field.Set>
          <Field.Legend>Contact</Field.Legend>
          <Field.Description>Pick one.</Field.Description>
          <Field.Control aria-label="Email" render={<input />} />
        </Field.Set>
      </Field.Root>
    );
    await expect.element(textboxNamed("Email")).toHaveAccessibleDescription("Pick one.");
    expect(roleNamed("group", "Contact").hasAttribute("aria-describedby")).toBe(false);
  });

  it("renders a description with neither root nor fieldset as plain text, resolving a className callback", () => {
    renderThemed(
      <Field.Description className={(state) => (state.disabled ? "is-disabled" : "is-enabled")}>
        Standalone note.
      </Field.Description>
    );
    const description = textNamed("Standalone note.");
    expect(description.tagName).toBe("P");
    expect(description.getAttribute("data-slot")).toBe("field-description");
    expect(description.classList.contains("is-enabled")).toBe(true);
  });

  it("cascades disabled from Root onto the control", () => {
    renderThemed(
      <Field.Root disabled>
        <Field.Label>Email</Field.Label>
        <Field.Title>Account</Field.Title>
        <Field.Control render={<input />} />
      </Field.Root>
    );
    expect(textboxNamed("Email")).toHaveProperty("disabled", true);
    const root = fieldRootFrom("Email");
    expect(root.getAttribute("data-disabled")).toBe("");
    const label = textNamed("Email");
    const title = textNamed("Account");
    expect(label.getAttribute("data-slot")).toBe("field-label");
    expect(title.getAttribute("data-slot")).toBe("field-title");
    expect(label.hasAttribute("data-field-heading")).toBe(true);
    expect(title.hasAttribute("data-field-heading")).toBe(true);
    expect(getComputedStyle(label).opacity).toBe("0.5");
    expect(getComputedStyle(title).opacity).toBe("0.5");
  });

  it("focuses the control when the label is clicked and Tab reaches it", async () => {
    renderThemed(
      <>
        <button type="button">Before</button>
        <Field.Root>
          <Field.Label>Email</Field.Label>
          <Field.Control render={<input />} />
        </Field.Root>
      </>
    );
    await userEvent.click(page.getByText("Email", { exact: true }));
    expect(document.activeElement).toBe(textboxNamed("Email"));

    roleNamed("button", "Before").focus();
    await userEvent.keyboard("{Tab}");
    expect(document.activeElement).toBe(textboxNamed("Email"));
  });
});

describe("Field text follows density", () => {
  afterEach(async ({ task }) => {
    await saveFailure(task);
    document.documentElement.removeAttribute("data-density");
  });

  /** The font size and line height of the element whose text is `text`, in px. */
  function typeOf(text: string) {
    const style = getComputedStyle(textNamed(text));
    return { font: px(style.fontSize), leading: px(style.lineHeight) };
  }

  it.each(DENSITIES)(
    "sets label, title, description, error and a label legend in the label type at %s",
    (density) => {
      stampDensity(density);
      renderThemed(
        <Field.Set>
          <Field.Legend>Legend title</Field.Legend>
          <Field.Legend variant="label">Label legend</Field.Legend>
          <Field.Root invalid>
            <Field.Label>Email label</Field.Label>
            <Field.Title>Field title</Field.Title>
            <Field.Description>Field description</Field.Description>
            <Field.Error>Field error</Field.Error>
          </Field.Root>
        </Field.Set>
      );
      for (const text of ["Label legend", "Email label", "Field title", "Field description", "Field error"]) {
        expect(typeOf(text), `${density} ${text}`).toEqual(LABEL[density]);
      }
      // The legend variant titles the fieldset at a fixed 16/24px at both densities.
      expect(typeOf("Legend title"), `${density} legend`).toEqual({ font: 16, leading: 24 });
    }
  );

  // Oracle: Tailwind's `text-sm`, 14px with a 20px line height, against the comfortable label pair
  // of 16/24px. The consumer's size replaces the label's line height too.
  it("gives a label the size and line height of a consumer text-sm at comfortable", () => {
    stampDensity("comfortable");
    renderThemed(
      <Field.Root>
        <Field.Label className="text-sm">Email label</Field.Label>
      </Field.Root>
    );
    expect(typeOf("Email label")).toEqual({ font: 14, leading: 20 });
  });
});

// Unit under test: the horizontal row beside a text control. Without a message, its heading
// wraps with `break-word`, which keeps a whole word in its least width. Beside a direct message,
// an Input that keeps its recipe's `w-full` shares the label's line and the message takes the
// next one, and an Input with its own width class keeps that width. Oracles: the rendered lines of
// the label's word, read through a DOM `Range`, the rects of the label, the Input and the message,
// and the width of a plain `div` with the same width class.
describe("A horizontal Field.Root with an Input", () => {
  it.each(DENSITIES)("keeps a one-word label on one line in a 320px row at %s", (density) => {
    stampDensity(density);
    renderThemed(
      <div style={{ width: 320 }}>
        <Field.Root orientation="horizontal">
          <Field.Label>Email</Field.Label>
          <Input />
        </Field.Root>
      </div>
    );
    expect(wordLineCount(textNamed("Email"), "Email")).toBe(1);
  });

  it.each([
    ["alone", null],
    [
      "beside a direct Field.Description",
      <Field.Description key="description">Four digits.</Field.Description>,
    ],
  ])("keeps the width an Input's own w-10 gives it %s", (_composition, message) => {
    renderThemed(
      <div style={{ width: 320 }}>
        <Field.Root orientation="horizontal">
          <Field.Label>Postal code</Field.Label>
          <Input className="w-10" />
          {message}
        </Field.Root>
        <div data-testid="reference" className="w-10" />
      </div>
    );
    expect(textboxNamed("Postal code").getBoundingClientRect().width).toBe(
      page.getByTestId("reference").element().getBoundingClientRect().width
    );
  });

  it("keeps an unsized Input on a short label's line and puts a direct Field.Description below it", () => {
    renderThemed(
      <div style={{ width: 320 }}>
        <Field.Root orientation="horizontal">
          <Field.Label>Email</Field.Label>
          <Input />
          <Field.Description>We reply within a day.</Field.Description>
        </Field.Root>
      </div>
    );
    const label = textNamed("Email").getBoundingClientRect();
    const input = textboxNamed("Email").getBoundingClientRect();
    const description = textNamed("We reply within a day.").getBoundingClientRect();
    expect(label.top).toBeGreaterThanOrEqual(input.top);
    expect(label.bottom).toBeLessThanOrEqual(input.bottom);
    expect(description.top).toBeGreaterThanOrEqual(input.bottom);
  });
});

// Unit under test: the basis of a Textarea beside a direct message in a horizontal row. A
// Textarea sizes to its text, so a basis read from its width would follow the value. Oracle: the
// rects of the label and the Textarea. The Textarea starts above the label's bottom only when the
// two share a line.
describe("A horizontal Field.Root with a Textarea beside a direct Field.Description", () => {
  it.each([
    ["a short value", "Late twice."],
    ["a value wider than the row", "Great service, but the invoice was late twice this year."],
  ])("keeps the Textarea on its label's line with %s", (_value, value) => {
    renderThemed(
      <div style={{ width: 320 }}>
        <Field.Root orientation="horizontal">
          <Field.Label>Comment</Field.Label>
          <Field.Control render={<Textarea />} defaultValue={value} />
          <Field.Description>Max 200 characters.</Field.Description>
        </Field.Root>
      </div>
    );
    const label = textNamed("Comment").getBoundingClientRect();
    const textarea = textboxNamed("Comment").getBoundingClientRect();
    expect(textarea.top).toBeLessThan(label.bottom);
    expect(textarea.left).toBeGreaterThanOrEqual(label.right);
  });
});

// Unit under test: the fill of the separator label, which hides the rule under it, and its muted
// text. Oracles: the computed `background-color` of the host the separator rests on, and WCAG
// 1.4.3's 4.5:1 between the label's computed text and that fill. The chart surface suite covers
// every host's `--surface`; this one holds the label to the hosts a form rests in, and to the soft
// Alerts, whose fill the page's muted text does not read on.
describe("Field.Separator's label", () => {
  const HOSTS = surfaceHostsNamed([
    "Card",
    "Frame.Panel",
    "Dialog",
    "the page",
    "the warning Alert",
    "the info Alert",
  ]);
  restoreDocumentThemeAroundEach();

  for (const { theme, scheme, name } of THEMED) {
    it.each(HOSTS)(`paints the fill of $label and reads on it in ${name}`, async (host) => {
      const element = await renderInHost(host, theme, scheme, <Field.Separator>or</Field.Separator>);
      const fill = getComputedStyle(element).backgroundColor;
      const label = getComputedStyle(textNamed("or"));
      expect(srgb(label.backgroundColor)).toEqual(srgb(fill));
      expect(computedContrast(label.color, fill)).toBeGreaterThanOrEqual(4.5);
    });
  }
});
