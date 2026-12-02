// The message a bare `Field.Error` shows for a native constraint, in Chromium and WebKit. Unit
// under test: Field.Error with no children, inside the labeled composites and fields built from
// parts. Oracle: the Norwegian sentences written below, which a submit of a form under
// `LocaleProvider locale="nb-NO"` must show in an English browser while the form stays unsent
// (issue #1203).
import { describe, expect, it, vi } from "vitest";
import { page, userEvent } from "vitest/browser";

import "../../../dist/styles.css";
import { withLocale } from "../../../test/locale-matrix";
import { renderThemed } from "../../../test/themed-browser-render";
import { Autocomplete } from "../autocomplete";
import { AutocompleteField } from "../autocomplete-field/autocomplete-field";
import { Button } from "../button/button";
import { Checkbox } from "../checkbox/checkbox";
import { Combobox } from "../combobox";
import { FileUpload } from "../file-upload";
import { Form } from "../form/form";
import { Input } from "../input/input";
import { Radio, RadioGroup } from "../radio-group/radio-group";
import { Select } from "../select";
import { SelectField } from "../select-field/select-field";
import { Switch } from "../switch/switch";
import { TextField } from "../text-field/text-field";
import { Field } from "./index";

const plans = { basic: "Basis", plus: "Pluss" } as const;
const fruits = { apple: "Eple", pear: "Pære" } as const;

/** Each alert's text, in document order. */
function alertTexts(): string[] {
  return page
    .getByRole("alert")
    .elements()
    .map((element) => element.textContent);
}

async function submit(): Promise<void> {
  await userEvent.click(page.getByRole("button", { name: "Send", exact: true }));
}

describe("Field.Error without children", () => {
  it("words each empty required control in the LocaleProvider locale, free text apart from a choice", async () => {
    const onFormSubmit = vi.fn<() => void>();
    renderThemed(
      withLocale(
        "nb-NO",
        <Form aria-label="Bestilling" onFormSubmit={onFormSubmit}>
          <TextField label="Navn" name="name" isRequired />
          <Field.Root name="terms">
            <Checkbox required />
            <Field.Label>Vilkår</Field.Label>
            <Field.Error />
          </Field.Root>
          <Field.Root name="newsletter">
            <Field.Label>Nyhetsbrev</Field.Label>
            <Switch required />
            <Field.Error />
          </Field.Root>
          <RadioGroup label="Avtale" name="contract" isRequired>
            <Radio value="fixed">Fast</Radio>
            <Radio value="spot">Spot</Radio>
          </RadioGroup>
          <SelectField label="Plan" name="plan" items={plans} isRequired>
            <Select.Item value="basic">Basis</Select.Item>
            <Select.Item value="plus">Pluss</Select.Item>
          </SelectField>
          <Field.Root name="receipts">
            <Field.Label>Kvitteringer</Field.Label>
            <FileUpload.Root files={[]} required>
              <FileUpload.Trigger>Legg til</FileUpload.Trigger>
            </FileUpload.Root>
            <Field.Error />
          </Field.Root>
          <AutocompleteField label="Kommentar" name="comment" items={["Ring meg"]} isRequired>
            <Autocomplete.List>
              {(note: string) => (
                <Autocomplete.Item key={note} value={note}>
                  {note}
                </Autocomplete.Item>
              )}
            </Autocomplete.List>
          </AutocompleteField>
          <Button type="submit">Send</Button>
        </Form>
      )
    );

    await submit();

    await expect
      .poll(alertTexts)
      .toEqual([
        "Fyll ut dette feltet.",
        "Kryss av i denne boksen for å fortsette.",
        "Slå på denne for å fortsette.",
        "Velg et alternativ.",
        "Velg et alternativ.",
        "Velg en fil.",
        "Fyll ut dette feltet.",
      ]);
    expect(onFormSubmit).not.toHaveBeenCalled();
  });

  // Each `multiple` control is the form's only invalid field, so a control that shows the alert
  // but no longer blocks the submit sends the form.
  it.each([
    {
      label: "Frukt",
      control: (
        <Select.Root items={fruits} multiple required>
          <Select.Trigger>
            <Select.Value placeholder="Velg frukt" />
          </Select.Trigger>
          <Select.Content>
            <Select.Item value="apple">Eple</Select.Item>
            <Select.Item value="pear">Pære</Select.Item>
          </Select.Content>
        </Select.Root>
      ),
    },
    {
      label: "Kurv",
      control: (
        <Combobox.Root items={["Eple", "Pære"]} multiple required>
          <Combobox.Chips>
            <Combobox.ChipsInput />
          </Combobox.Chips>
        </Combobox.Root>
      ),
    },
  ])(
    "words an empty required multiple $label as a choice and blocks the submit",
    async ({ label, control }) => {
      const onFormSubmit = vi.fn<() => void>();
      renderThemed(
        withLocale(
          "nb-NO",
          <Form aria-label="Bestilling" onFormSubmit={onFormSubmit}>
            <Field.Root name="picks">
              <Field.Label>{label}</Field.Label>
              {control}
              <Field.Error />
            </Field.Root>
            <Button type="submit">Send</Button>
          </Form>
        )
      );

      await submit();

      await expect.poll(alertTexts).toEqual(["Velg et alternativ."]);
      expect(onFormSubmit).not.toHaveBeenCalled();
    }
  );

  it("words a failed type for the control's type, and a range or step without its number", async () => {
    renderThemed(
      withLocale(
        "nb-NO",
        <Form aria-label="Kontakt">
          <Field.Root name="email">
            <Field.Label>E-post</Field.Label>
            <Input type="email" defaultValue="abc" />
            <Field.Error />
          </Field.Root>
          <Field.Root name="code">
            <Field.Label>Kode</Field.Label>
            <Input type="number" min={1000} defaultValue={5} />
            <Field.Error />
          </Field.Root>
          <Field.Root name="share">
            <Field.Label>Andel</Field.Label>
            <Input type="number" max={1} defaultValue={5} />
            <Field.Error />
          </Field.Root>
          <Field.Root name="half">
            <Field.Label>Halv</Field.Label>
            <Input type="number" min={0} step={0.5} defaultValue={0.25} />
            <Field.Error />
          </Field.Root>
          <Field.Root name="night">
            <Field.Label>Natt</Field.Label>
            <Input type="time" min="22:00" max="06:00" defaultValue="12:00" />
            <Field.Error />
          </Field.Root>
          <Field.Root name="count">
            <Field.Label>Antall</Field.Label>
            <Input type="number" required />
            <Field.Error />
          </Field.Root>
          <Button type="submit">Send</Button>
        </Form>
      )
    );
    // A required number holding only a minus sign fails both `badInput` and `valueMissing`.
    await userEvent.type(page.getByRole("spinbutton", { name: "Antall", exact: true }), "-");

    await submit();

    // Noon lies between 06:00 and 22:00, outside the reversed range, so the browser flags it as
    // both below `min` and above `max`.
    await expect
      .poll(alertTexts)
      .toEqual([
        "Skriv inn en e-postadresse.",
        "Verdien er for lav.",
        "Verdien er for høy.",
        "Angi en gyldig verdi.",
        "Skriv inn en verdi innenfor det tillatte området.",
        "Skriv inn et tall.",
      ]);
  });

  it("words what the browser reports, whichever validity state `match` shows the part for", async () => {
    renderThemed(
      withLocale(
        "nb-NO",
        <Form aria-label="Kontakt">
          <Field.Root name="count" requiredMessage="Oppgi et antall.">
            <Field.Label>Antall</Field.Label>
            <Input type="number" required />
            <Field.Error match="valueMissing" />
          </Field.Root>
          <Field.Root name="email">
            <Field.Label>E-post</Field.Label>
            <Input type="email" pattern=".+@elmera\.no" defaultValue="abc" />
            <Field.Error match="patternMismatch" />
          </Field.Root>
          <Button type="submit">Send</Button>
        </Form>
      )
    );
    // A minus sign alone fails `badInput` and `valueMissing`, and "abc" fails the email syntax and
    // the pattern. The browser reports the first of each pair, so the count shows the number
    // message, not its `requiredMessage`.
    await userEvent.type(page.getByRole("spinbutton", { name: "Antall", exact: true }), "-");

    await submit();

    await expect.poll(alertTexts).toEqual(["Skriv inn et tall.", "Skriv inn en e-postadresse."]);
  });

  it("drops a length from the message once the input no longer fails it", async () => {
    const form = (minLength: number) =>
      withLocale(
        "nb-NO",
        <Form aria-label="Bestilling">
          <Field.Root name="code">
            <Field.Label>Kode</Field.Label>
            <Input minLength={minLength} />
            <Field.Error />
          </Field.Root>
          <Button type="submit">Send</Button>
        </Form>
      );
    const { rerender } = renderThemed(form(5));
    // A browser checks `minlength` only against text the user typed.
    await userEvent.type(page.getByRole("textbox", { name: "Kode", exact: true }), "Ab");
    await submit();
    // The no-break space keeps the count on its word's line.
    await expect.poll(alertTexts).toEqual(["Bruk minst 5\u00a0tegn."]);

    // Base UI keeps the validity it read at the submit until the field validates again, while the
    // input now holds the new `minlength`. The submit left focus on the field, so leaving it renders
    // the field again after React wrote the attribute.
    rerender(form(1));
    await userEvent.tab();

    await expect.poll(alertTexts).toEqual(["Angi en gyldig verdi."]);
  });
});
