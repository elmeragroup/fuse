import { StrictMode } from "react";

import { afterEach, describe, expect, it } from "vitest";
import { page, userEvent } from "vitest/browser";

import "../../../dist/styles.css";
import "../../../dist/themes.css";
import { withLocale } from "../../../test/locale-matrix";
import { renderInHost, surfaceHostsNamed } from "../../../test/surface-hosts";
import { THEMED, restoreDocumentThemeAroundEach, srgb } from "../../../test/surface-paint";
import {
  LABEL,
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
import { DENSITIES } from "../../theme/density";
import { Button } from "../button/button";
import { Form } from "../form/form";
import { Input } from "../input/input";
import { TextField } from "../text-field/text-field";
import { Field } from "./index";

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
          <Field.Root validationMode="onBlur">
            <Field.Label>Email</Field.Label>
            <Field.Control type="email" render={<input />} />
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
    renderThemed(
      withLocale(
        "nb-NO",
        <Form aria-label="Adresse" errors={{ city: "Byen finnes ikke." }}>
          <TextField label="By" name="city" isRequired />
          <Field.Root name="street" validate={(value) => (value === "" ? "Skriv gaten din." : null)}>
            <Field.Label>Gate</Field.Label>
            <Input required />
            <Field.Error />
          </Field.Root>
          <TextField label="Postnummer" name="zip" isRequired errorMessage="Postnummeret mangler." />
          <Button type="submit">Send</Button>
        </Form>
      )
    );

    await userEvent.click(roleNamed("button", "Send"));

    await expect
      .poll(() =>
        page
          .getByRole("alert")
          .elements()
          .map((element) => element.textContent)
      )
      .toEqual(["Byen finnes ikke.", "Skriv gaten din.", "Postnummeret mangler."]);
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
    // Base UI keeps an exiting part mounted until its animations finish; paused, this one never
    // does while the test looks.
    page
      .getByRole("alert")
      .element()
      .animate([{ opacity: 1 }, { opacity: 0.99 }], { duration: 1000 })
      .pause();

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

  it("keeps the fieldset named by its legend when a wrapper forwards ARIA props and id as undefined", async () => {
    renderThemed(
      <Field.Set aria-labelledby={undefined}>
        <Field.Legend id={undefined}>Contact</Field.Legend>
      </Field.Set>
    );
    await expect.element(page.getByRole("group", { name: "Contact", exact: true })).toBeInTheDocument();
  });

  it("describes a fieldset with the descriptions it holds outside any root, in DOM order", async () => {
    renderThemed(
      <Field.Set>
        <Field.Legend>Contact</Field.Legend>
        <Field.Description>Pick one.</Field.Description>
        <Field.Description>We reply within a day.</Field.Description>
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
  afterEach(() => {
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
