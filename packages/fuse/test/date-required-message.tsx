import type { ReactElement } from "react";

import { describe, expect, it } from "vitest";
import { page, userEvent } from "vitest/browser";

import { Form } from "../src/components/form/form";
import "../src/temporal-polyfill";
import { withLocale } from "./locale-matrix";
import { alertTexts, formNamed, renderThemed, roleNamed } from "./themed-browser-render";

/** The `nb-NO` message for a half-typed date, from DateField's dictionary. */
export const INCOMPLETE_NB = "Angi en gyldig verdi. Feltet er ufullstendig eller har en ugyldig dato.";

/**
 * The `en-US` message for a half-typed date, from DateField's dictionary, which Fuse installs with
 * `setCustomValidity`.
 */
export const INCOMPLETE_EN = "Please enter a valid value. The field is incomplete or has an invalid date.";

/** What the suite passes a required single-date field: its label is "Startdato", its name "start". */
export type RequiredDateFieldProps = {
  readonly requiredMessage?: string;
  readonly minValue?: Temporal.PlainDate;
};

/**
 * Defines the required-message cases DateField and DatePickerField share, in `nb-NO`. They cover
 * an empty submit, the incomplete and out-of-range messages that `requiredMessage` leaves alone,
 * and a native `<form>` that the browser's own `valueMissing` blocks.
 *
 * @param title - The suite's title.
 * @param field - Renders the field, `isRequired`, with the label "Startdato" and the name "start".
 */
export function describeRequiredDateMessage(
  title: string,
  field: (props: RequiredDateFieldProps) => ReactElement
): void {
  describe(title, () => {
    it.each([
      { requiredMessage: undefined, shown: "Fyll ut dette feltet." },
      { requiredMessage: "Velg en startdato.", shown: "Velg en startdato." },
    ])("words an empty required submit as $shown", async ({ requiredMessage, shown }) => {
      renderThemed(
        withLocale(
          "nb-NO",
          <Form aria-label="Bestilling" onFormSubmit={() => undefined}>
            {field(requiredMessage === undefined ? {} : { requiredMessage })}
            <button type="submit">Lagre</button>
          </Form>
        )
      );
      await userEvent.click(roleNamed("button", "Lagre"));

      await expect
        .element(page.getByRole("spinbutton", { name: "dag, Startdato", exact: true }))
        .toHaveFocus();
      await expect.poll(alertTexts).toEqual([shown]);
    });

    it("keeps the incomplete and out-of-range messages under requiredMessage", async () => {
      renderThemed(
        withLocale(
          "nb-NO",
          <Form aria-label="Bestilling" onFormSubmit={() => undefined}>
            {field({
              requiredMessage: "Velg en startdato.",
              minValue: Temporal.PlainDate.from("2026-11-09"),
            })}
            <button type="submit">Lagre</button>
          </Form>
        )
      );
      await userEvent.click(roleNamed("button", "Lagre"));
      await userEvent.keyboard("10");
      await userEvent.click(roleNamed("button", "Lagre"));
      await expect.poll(alertTexts).toEqual([INCOMPLETE_NB]);

      await userEvent.keyboard("10102026");
      await userEvent.click(roleNamed("button", "Lagre"));
      await expect.poll(alertTexts).toEqual(["Verdien må være 09.11.2026 eller senere."]);
    });

    it("blocks a native form's submit with the browser's valueMissing and no custom message", async () => {
      let submits = 0;
      renderThemed(
        withLocale(
          "nb-NO",
          <form
            aria-label="Bestilling"
            onSubmit={(event) => {
              event.preventDefault();
              submits += 1;
            }}>
            {field({})}
            <button type="submit">Lagre</button>
          </form>
        )
      );
      await userEvent.click(roleNamed("button", "Lagre"));

      const input = formNamed("Bestilling").elements.namedItem("start");
      if (!(input instanceof HTMLInputElement)) {
        throw new Error("expected the input named start");
      }
      expect(submits).toBe(0);
      expect(input.validity.valueMissing).toBe(true);
      expect(input.validity.customError).toBe(false);
    });
  });
}
