import { Fragment, useState } from "react";
import type { ReactNode } from "react";

import { describe, expect, it, vi } from "vitest";
import { page, userEvent } from "vitest/browser";

import { DENSITIES } from "@elmeragroup/fuse-core/theme/density";

import "../../../dist/styles.css";
import "../../../dist/themes.css";
import {
  cssVarColor,
  formNamed,
  renderThemed,
  stampDensity,
  textNamed,
} from "../../../test/themed-browser-render";
import { wordLineCount } from "../../../test/word-lines";
import { Field } from "../field";
import { Form } from "../form/form";
import { Checkbox, CheckboxDescription, CheckboxGroup } from "./checkbox";
import { CheckboxItem } from "./checkbox-item";

function checkboxNamed(name: string, checked?: boolean): HTMLElement {
  const element = page.getByRole("checkbox", { name, exact: true, checked }).element();
  if (!(element instanceof HTMLElement)) {
    throw new Error(`expected checkbox named ${name}`);
  }
  return element;
}

/** The `<fieldset>` named `name`. A CheckboxGroup's options group inside it carries the same name. */
function fieldsetNamed(name: string): HTMLFieldSetElement {
  const element = page
    .getByRole("group", { name, exact: true })
    .elements()
    .find((group) => group instanceof HTMLFieldSetElement);
  if (!(element instanceof HTMLFieldSetElement)) {
    throw new Error(`expected fieldset named ${name}`);
  }
  return element;
}

describe("Checkbox", () => {
  it("keeps the Field label and description when a wrapper forwards id and ARIA props as undefined", async () => {
    renderThemed(
      <Field.Root orientation="horizontal">
        <Checkbox id={undefined} aria-labelledby={undefined} aria-describedby={undefined} />
        <Field.Label>Accept terms</Field.Label>
        <Field.Description>Required to continue.</Field.Description>
      </Field.Root>
    );
    await expect.element(checkboxNamed("Accept terms")).toHaveAccessibleDescription("Required to continue.");
  });

  it("toggles from Tab focus with Space", async () => {
    renderThemed(
      <>
        <button type="button">Before</button>
        <Field.Root orientation="horizontal">
          <Checkbox />
          <Field.Label>Alerts</Field.Label>
        </Field.Root>
      </>
    );

    page.getByRole("button", { name: "Before" }).element().focus();
    await userEvent.keyboard("{Tab}");
    expect(document.activeElement).toBe(checkboxNamed("Alerts", false));
    expect(checkboxNamed("Alerts").getAttribute("data-slot")).toBe("checkbox");
    expect(checkboxNamed("Alerts").getAttribute("aria-checked")).toBe("false");
    await userEvent.keyboard(" ");
    expect(checkboxNamed("Alerts", true).getAttribute("aria-checked")).toBe("true");
  });

  it("follows a controlled checked prop and reports each toggle", async () => {
    const onCheckedChange = vi.fn<(checked: boolean) => void>();
    function Controlled() {
      const [checked, setChecked] = useState(true);
      return (
        <>
          <Checkbox
            aria-label="Alerts"
            checked={checked}
            onCheckedChange={(next) => {
              onCheckedChange(next);
              setChecked(next);
            }}
          />
          <Checkbox aria-label="Pinned" checked />
        </>
      );
    }
    renderThemed(<Controlled />);

    await userEvent.click(checkboxNamed("Alerts", true));
    expect(onCheckedChange.mock.calls.map(([next]) => next)).toEqual([false]);
    expect(checkboxNamed("Alerts").getAttribute("aria-checked")).toBe("false");
    // With no state behind it, a controlled box shows its prop whatever is clicked.
    await userEvent.click(checkboxNamed("Pinned"));
    expect(checkboxNamed("Pinned").getAttribute("aria-checked")).toBe("true");
  });

  it("blocks toggling when disabled or readOnly", async () => {
    const onCheckedChange = vi.fn();
    renderThemed(
      <>
        <Checkbox aria-label="Disabled" disabled onCheckedChange={onCheckedChange} />
        <Checkbox aria-label="Locked" readOnly onCheckedChange={onCheckedChange} />
      </>
    );

    await expect.element(page.getByRole("checkbox", { name: "Disabled" })).toBeDisabled();
    expect(checkboxNamed("Locked").getAttribute("aria-readonly")).toBe("true");
    checkboxNamed("Disabled").click();
    await userEvent.click(checkboxNamed("Locked"));
    await userEvent.keyboard(" ");
    expect(onCheckedChange).not.toHaveBeenCalled();
    expect(checkboxNamed("Disabled").getAttribute("aria-checked")).toBe("false");
    expect(checkboxNamed("Locked").getAttribute("aria-checked")).toBe("false");
  });

  it("submits what each box shows after native reset, controlled or not", async () => {
    function Marketing() {
      const [checked, setChecked] = useState(true);
      return (
        <Field.Root name="marketing">
          <Checkbox checked={checked} onCheckedChange={setChecked} />
          <Field.Label>Marketing</Field.Label>
        </Field.Root>
      );
    }
    renderThemed(
      <form aria-label="Consents">
        <Field.Root name="terms">
          <Checkbox />
          <Field.Label>Terms</Field.Label>
        </Field.Root>
        <Marketing />
        <input name="note" aria-label="Note" defaultValue="" />
      </form>
    );
    await userEvent.fill(page.getByRole("textbox", { name: "Note", exact: true }), "Call first");
    await userEvent.click(checkboxNamed("Terms"));
    await userEvent.click(checkboxNamed("Marketing"));

    formNamed("Consents").reset();
    // The native note empties; each box keeps what it shows and submits that.
    await vi.waitFor(() => {
      expect([...new FormData(formNamed("Consents")).entries()]).toEqual([
        ["terms", "on"],
        ["note", ""],
      ]);
    });
    expect(checkboxNamed("Marketing").getAttribute("aria-checked")).toBe("false");
  });

  it("submits what the box shows after a form action resets the form", async () => {
    const send = vi.fn<(data: FormData) => Promise<void>>(() => Promise.resolve());
    renderThemed(
      <form aria-label="Order" action={send}>
        <Field.Root name="terms">
          <Checkbox defaultChecked />
          <Field.Label>Terms</Field.Label>
        </Field.Root>
        <input name="note" aria-label="Note" />
        <button type="submit">Send</button>
      </form>
    );
    const note = page.getByRole("textbox", { name: "Note", exact: true });
    await userEvent.fill(note, "Call first");
    await userEvent.click(checkboxNamed("Terms"));
    await userEvent.click(page.getByRole("button", { name: "Send", exact: true }));
    expect(send.mock.calls[0]?.[0].has("terms")).toBe(false);

    // React's reset after the action empties the note; the box then submits what it shows.
    await expect.element(note).toHaveValue("");
    await vi.waitFor(() => {
      expect([...new FormData(formNamed("Order")).entries()]).toEqual([["note", ""]]);
    });
    expect(checkboxNamed("Terms").getAttribute("aria-checked")).toBe("false");
  });
});

describe("CheckboxGroup", () => {
  it("exposes members through the legend name and calls onChange with string[]", async () => {
    const onChange = vi.fn();
    renderThemed(
      <CheckboxGroup label="Toppings" description="Choose extras." onChange={onChange}>
        <CheckboxItem value="pepperoni">Pepperoni</CheckboxItem>
        <CheckboxItem value="mushroom">Mushroom</CheckboxItem>
      </CheckboxGroup>
    );

    expect(fieldsetNamed("Toppings")).toBeTruthy();
    expect(checkboxNamed("Pepperoni", false).getAttribute("aria-checked")).toBe("false");
    await userEvent.click(page.getByRole("checkbox", { name: "Pepperoni", exact: true }));
    expect(onChange).toHaveBeenCalledTimes(1);
    expect(onChange.mock.calls[0]?.[0]).toEqual(["pepperoni"]);
    expect(checkboxNamed("Pepperoni", true).getAttribute("aria-checked")).toBe("true");
  });

  it("keeps a controlled value when clicks have no onChange feedback", async () => {
    renderThemed(
      <CheckboxGroup label="Toppings" value={["pepperoni"]}>
        <CheckboxItem value="pepperoni">Pepperoni</CheckboxItem>
        <CheckboxItem value="mushroom">Mushroom</CheckboxItem>
      </CheckboxGroup>
    );

    expect(checkboxNamed("Pepperoni", true).getAttribute("aria-checked")).toBe("true");
    expect(checkboxNamed("Mushroom", false).getAttribute("aria-checked")).toBe("false");
    await userEvent.click(page.getByRole("checkbox", { name: "Mushroom", exact: true }));
    expect(checkboxNamed("Pepperoni", true).getAttribute("aria-checked")).toBe("true");
    expect(checkboxNamed("Mushroom", false).getAttribute("aria-checked")).toBe("false");
  });

  it("shows mixed on a parent over a partial selection, then checks and unchecks all", async () => {
    renderThemed(
      <CheckboxGroup label="Toppings" allValues={["a", "b", "c"]} defaultValue={["a", "b"]}>
        <CheckboxItem parent>All toppings</CheckboxItem>
        <CheckboxItem value="a">Pepperoni</CheckboxItem>
        <CheckboxItem value="b">Mushroom</CheckboxItem>
        <CheckboxItem value="c">Olive</CheckboxItem>
      </CheckboxGroup>
    );
    const states = () =>
      ["All toppings", "Pepperoni", "Mushroom", "Olive"].map((name) =>
        checkboxNamed(name).getAttribute("aria-checked")
      );

    expect(states()).toEqual(["mixed", "true", "true", "false"]);
    await userEvent.click(checkboxNamed("All toppings"));
    expect(states()).toEqual(["true", "true", "true", "true"]);
    await userEvent.click(checkboxNamed("All toppings"));
    expect(states()).toEqual(["false", "false", "false", "false"]);
  });

  it("renders a ReactNode error as role=alert and stamps invalid on members", () => {
    renderThemed(
      <>
        <CheckboxGroup label="Valid toppings" defaultValue={["pepperoni"]}>
          <CheckboxItem value="pepperoni">Valid pepperoni</CheckboxItem>
        </CheckboxGroup>
        <CheckboxGroup
          label="Toppings"
          isInvalid
          defaultValue={["pepperoni"]}
          errorMessage={<a href="#help">Fix toppings</a>}>
          <CheckboxItem value="pepperoni">Pepperoni</CheckboxItem>
          <CheckboxItem value="mushroom">Mushroom</CheckboxItem>
        </CheckboxGroup>
      </>
    );

    const alert = page.getByRole("alert").element();
    expect(page.getByRole("link", { name: "Fix toppings", exact: true }).element().parentElement).toBe(alert);
    const pepperoni = checkboxNamed("Pepperoni", true);
    expect(pepperoni.getAttribute("aria-invalid")).toBe("true");
    expect(pepperoni.hasAttribute("data-invalid")).toBe(true);
    expect(checkboxNamed("Mushroom", false).getAttribute("aria-invalid")).toBe("true");
    expect(getComputedStyle(pepperoni).borderTopColor).toBe(cssVarColor(pepperoni, "--primary"));
    expect(getComputedStyle(checkboxNamed("Mushroom", false)).borderTopColor).toBe(
      cssVarColor(pepperoni, "--error")
    );
  });

  it("names the options group by its legend and describes it by the error after a failed submit", async () => {
    renderThemed(
      <Form aria-label="Order">
        <CheckboxGroup name="terms" label="Vilkår">
          <Field.Item>
            <Field.Label>
              <Checkbox value="accept" required />
              Jeg godtar
            </Field.Label>
          </Field.Item>
        </CheckboxGroup>
        <button type="submit">Send</button>
      </Form>
    );

    await userEvent.click(page.getByRole("button", { name: "Send", exact: true }));
    await expect.element(page.getByRole("alert")).toBeInTheDocument();
    const error = page.getByRole("alert").element().textContent;
    expect(error).not.toBe("");
    const options = fieldsetNamed("Vilkår").querySelector('[role="group"]');
    if (!(options instanceof HTMLElement)) {
      throw new Error("expected a group inside the fieldset");
    }
    await expect.element(options).toHaveAccessibleName("Vilkår");
    await expect.element(options).toHaveAccessibleDescription(error);
  });

  it("threads the Field name onto member hidden inputs", async () => {
    const submitted: string[][] = [];
    renderThemed(
      <form
        onSubmit={(event) => {
          event.preventDefault();
          submitted.push(new FormData(event.currentTarget).getAll("toppings").map(String));
        }}>
        <CheckboxGroup name="toppings" label="Toppings" defaultValue={["pepperoni"]}>
          <CheckboxItem value="pepperoni">Pepperoni</CheckboxItem>
          <CheckboxItem value="mushroom">Mushroom</CheckboxItem>
        </CheckboxGroup>
        <button type="submit">Save</button>
      </form>
    );

    await userEvent.click(page.getByRole("button", { name: "Save", exact: true }));
    expect(submitted).toEqual([["pepperoni"]]);
  });

  it("submits each group's shown selection after native reset and keeps a Form error", async () => {
    function Extras() {
      const [value, setValue] = useState<string[]>([]);
      return (
        <CheckboxGroup name="extras" label="Extras" value={value} onChange={setValue}>
          <CheckboxItem value="insurance">Insurance</CheckboxItem>
        </CheckboxGroup>
      );
    }
    renderThemed(
      <Form aria-label="Add-ons" errors={{ sauces: "Pick a sauce." }}>
        <CheckboxGroup name="toppings" label="Toppings" defaultValue={["pepperoni"]}>
          <CheckboxItem value="pepperoni">Pepperoni</CheckboxItem>
          <CheckboxItem value="mushroom">Mushroom</CheckboxItem>
        </CheckboxGroup>
        <Extras />
        <CheckboxGroup name="sauces" label="Sauces">
          <CheckboxItem value="garlic">Garlic</CheckboxItem>
        </CheckboxGroup>
      </Form>
    );
    await expect.element(page.getByText("Pick a sauce.", { exact: true })).toBeInTheDocument();
    await userEvent.click(checkboxNamed("Pepperoni"));
    await userEvent.click(checkboxNamed("Mushroom"));
    await userEvent.click(checkboxNamed("Insurance"));

    formNamed("Add-ons").reset();
    await vi.waitFor(() => {
      expect([...new FormData(formNamed("Add-ons")).entries()]).toEqual([
        ["toppings", "mushroom"],
        ["extras", "insurance"],
      ]);
    });
    expect(checkboxNamed("Pepperoni").getAttribute("aria-checked")).toBe("false");
    expect(checkboxNamed("Mushroom").getAttribute("aria-checked")).toBe("true");
    expect(checkboxNamed("Insurance").getAttribute("aria-checked")).toBe("true");
    expect(page.getByText("Pick a sauce.", { exact: true }).query()).not.toBeNull();
  });
});

// Unit under test: the CheckboxDescription row. The children share the first column side by side
// at their own width, capped at the row less 5rem and the gap, and the note, a string or a node,
// fills the rest and breaks anywhere, so the note wraps first. A long label wraps at its spaces,
// and a field with its own width keeps it. A note that renders nothing leaves one column. Oracles:
// the rendered lines of a word or the label, read through a DOM `Range`, the left edges of the note
// and its links against the label's right edge, the vertical overlap of a checkbox and its sibling
// label, the panel's scroll width against its client width, the width of a plain `div` with the
// same width class, and the same children in a row with no note.
describe("CheckboxDescription", () => {
  const sentence = "You'll receive an email when your bill is ready.";
  const email = "customer-support-scheduling@elmeragroup.example";
  const link = (
    <a key="link" href="#policy">
      {sentence}
    </a>
  );
  const twoLinks = (
    <Fragment key="fragment">
      Read the <a href="#terms">terms</a> and the <a href="#privacy">privacy policy</a>.
    </Fragment>
  );

  function renderRow(note: ReactNode) {
    renderThemed(
      <div style={{ width: 216 }}>
        <CheckboxDescription describedBy={note}>
          <Field.Root orientation="horizontal">
            <Checkbox />
            <Field.Label>Insurance</Field.Label>
          </Field.Root>
        </CheckboxDescription>
      </div>
    );
  }

  describe.each([
    ["a sentence", sentence],
    ["an email address", email],
    ["a link", link],
    ["a fragment with two links", twoLinks],
  ])("with %s as the note", (_kind, note) => {
    it.each(DENSITIES)("keeps the label's word on one line in a 216px row at %s", (density) => {
      stampDensity(density);
      renderRow(note);
      expect(wordLineCount(textNamed("Insurance"), "Insurance")).toBe(1);
    });
  });

  it.each([
    ["a link", link, 1],
    ["a fragment with two links", twoLinks, 2],
  ])("keeps every link of %s beside the field", (_kind, note, linkCount) => {
    renderRow(note);
    expect(page.getByRole("link").elements()).toHaveLength(linkCount);
    const field = textNamed("Insurance").closest("[data-slot=field]");
    if (field === null) {
      throw new Error("expected the field around Insurance");
    }
    const fieldRight = field.getBoundingClientRect().right;
    for (const anchor of page.getByRole("link").elements()) {
      expect(anchor.getBoundingClientRect().left, anchor.textContent).toBeGreaterThan(fieldRight);
    }
  });

  it("breaks an email note over several lines inside a 216px clipping panel", () => {
    renderThemed(
      <div data-testid="panel" style={{ width: 216, overflow: "hidden" }}>
        <CheckboxDescription describedBy={email}>
          <Field.Root orientation="horizontal">
            <Checkbox />
            <Field.Label>Insurance</Field.Label>
          </Field.Root>
        </CheckboxDescription>
      </div>
    );
    const panel = page.getByTestId("panel").element();
    expect(wordLineCount(panel, email)).toBeGreaterThan(1);
    expect(panel.scrollWidth).toBeLessThanOrEqual(panel.clientWidth);
  });

  it("keeps a checkbox and its sibling label together before the note", () => {
    renderThemed(
      <div style={{ width: 400 }}>
        <CheckboxDescription describedBy="Billed monthly.">
          <Checkbox aria-labelledby="insurance-label" />
          <span id="insurance-label">Insurance</span>
        </CheckboxDescription>
      </div>
    );
    const box = checkboxNamed("Insurance").getBoundingClientRect();
    const label = textNamed("Insurance").getBoundingClientRect();
    expect(label.top).toBeLessThan(box.bottom);
    expect(box.top).toBeLessThan(label.bottom);
    expect(textNamed("Billed monthly.").getBoundingClientRect().left).toBeGreaterThan(label.right);
  });

  it.each(DENSITIES)("wraps a long label at its spaces and keeps a link note readable at %s", (density) => {
    stampDensity(density);
    const label = "I agree to receive my invoices electronically";
    renderThemed(
      <div data-testid="panel" style={{ width: 216, overflow: "hidden" }}>
        <CheckboxDescription describedBy={<a href="#terms">Read terms</a>}>
          <Field.Root orientation="horizontal">
            <Checkbox />
            <Field.Label>{label}</Field.Label>
          </Field.Root>
        </CheckboxDescription>
      </div>
    );
    const panel = page.getByTestId("panel").element();
    expect(wordLineCount(textNamed(label), label)).toBeGreaterThan(1);
    expect(wordLineCount(textNamed(label), "electronically")).toBe(1);
    expect(wordLineCount(page.getByRole("link").element(), "terms")).toBe(1);
    expect(page.getByRole("link").element().getBoundingClientRect().right).toBeLessThanOrEqual(
      panel.getBoundingClientRect().right
    );
    expect(panel.scrollWidth).toBeLessThanOrEqual(panel.clientWidth);
  });

  it("keeps the width the field's own w-72 gives it", () => {
    renderThemed(
      <div style={{ width: 400 }}>
        <CheckboxDescription describedBy="Billed monthly.">
          <Field.Root orientation="horizontal" className="w-72">
            <Checkbox />
            <Field.Label>Insurance</Field.Label>
          </Field.Root>
        </CheckboxDescription>
        <div data-testid="reference" className="w-72" />
      </div>
    );
    const field = textNamed("Insurance").closest("[data-slot=field]");
    expect(field?.getBoundingClientRect().width).toBe(
      page.getByTestId("reference").element().getBoundingClientRect().width
    );
  });

  it("keeps a w-72 field and its note inside a 350px clipping panel", () => {
    renderThemed(
      <div data-testid="panel" style={{ width: 350, overflow: "hidden" }}>
        <CheckboxDescription describedBy="Billed monthly.">
          <Field.Root orientation="horizontal" className="w-72">
            <Checkbox />
            <Field.Label>Insurance</Field.Label>
          </Field.Root>
        </CheckboxDescription>
        <div data-testid="reference" className="w-72" />
      </div>
    );
    const panel = page.getByTestId("panel").element();
    const field = textNamed("Insurance").closest("[data-slot=field]");
    expect(field?.getBoundingClientRect().width).toBe(
      page.getByTestId("reference").element().getBoundingClientRect().width
    );
    expect(panel.scrollWidth).toBeLessThanOrEqual(panel.clientWidth);
    expect(textNamed("Billed monthly.").getBoundingClientRect().right).toBeLessThanOrEqual(
      panel.getBoundingClientRect().right
    );
  });

  it.each([
    ["false", false],
    ["true", true],
    ["an empty string", ""],
  ])("gives the children the whole row when the note is %s", (_kind, note) => {
    renderThemed(
      <>
        <div style={{ width: 216 }}>
          <CheckboxDescription describedBy={note}>
            <span data-testid="absent">{sentence}</span>
          </CheckboxDescription>
        </div>
        <div style={{ width: 216 }}>
          <CheckboxDescription>
            <span data-testid="none">{sentence}</span>
          </CheckboxDescription>
        </div>
      </>
    );
    expect(page.getByTestId("absent").element().getBoundingClientRect().width).toBe(
      page.getByTestId("none").element().getBoundingClientRect().width
    );
  });

  it.each([
    ["a w-fit block", "w-fit"],
    ["a flex row", "flex"],
  ])("keeps the label's word whole beside a short note in %s", (_kind, parentClass) => {
    renderThemed(
      <div className={parentClass}>
        <CheckboxDescription describedBy="New">
          <Field.Root orientation="horizontal">
            <Checkbox />
            <Field.Label>Insurance</Field.Label>
          </Field.Root>
        </CheckboxDescription>
      </div>
    );
    expect(wordLineCount(textNamed("Insurance"), "Insurance")).toBe(1);
  });

  it("renders a 0 note as text", async () => {
    renderThemed(
      <CheckboxDescription describedBy={0}>
        <Checkbox aria-label="Insurance" />
      </CheckboxDescription>
    );
    await expect.element(page.getByText("0", { exact: true })).toBeVisible();
  });
});

// Unit under test: the `Field.Label` around a CheckboxGroup member's Checkbox, when the label is
// taller than its text. A two-column grid stretches each row to its tallest cell, so a one-line
// member beside a wrapped one gets a label taller than its line. Oracle: the vertical center of the
// label text's line, read through a DOM `Range`.
describe("A CheckboxGroup member in a grid row that a wrapped neighbor makes taller", () => {
  it("keeps the Checkbox level with its one-line label", () => {
    renderThemed(
      <div data-testid="toppings" style={{ width: 300 }}>
        <style>
          {
            "[data-testid=toppings] [data-slot=checkbox-group] { display: grid; grid-template-columns: 1fr 1fr; }"
          }
        </style>
        <CheckboxGroup label="Toppings">
          <Field.Item className="flex">
            <Field.Label>
              <Checkbox value="pepperoni" />
              Pepperoni
            </Field.Label>
          </Field.Item>
          <Field.Item className="flex">
            <Field.Label>
              <Checkbox value="mushroom" />
              Mushroom with extra cheese and a long name that wraps
            </Field.Label>
          </Field.Item>
        </CheckboxGroup>
      </div>
    );
    const text = [...textNamed("Pepperoni").childNodes].find(
      (node) => node.nodeType === Node.TEXT_NODE && node.textContent?.trim() === "Pepperoni"
    );
    if (text === undefined) {
      throw new Error("expected the label's text node");
    }
    const range = document.createRange();
    range.selectNodeContents(text);
    const lines = [...range.getClientRects()];
    expect(lines).toHaveLength(1);
    const line = range.getBoundingClientRect();
    const box = checkboxNamed("Pepperoni").getBoundingClientRect();
    expect(Math.abs(box.top + box.height / 2 - (line.top + line.height / 2))).toBeLessThanOrEqual(1);
  });
});

// Unit under test: the horizontal row's heading wrap for a choice control. A Checkbox beside its
// `Field.Label` or inside it, at any depth, keeps `overflow-wrap: anywhere`, so a long word breaks and the row fits
// a content-sized parent in a clipping panel. Oracles: the rendered lines of the word, read through
// a DOM `Range`, and the panel's scroll width against its client width.
describe("A horizontal Checkbox row with a long label word", () => {
  const longWord = "Stromlieferantenwechselbestätigung";

  describe.each([
    [
      "beside the Checkbox",
      <Field.Root key="beside" orientation="horizontal">
        <Checkbox />
        <Field.Label>{longWord}</Field.Label>
      </Field.Root>,
    ],
    [
      "around the Checkbox",
      <Field.Root key="around" orientation="horizontal">
        <Field.Label>
          <Checkbox />
          {longWord}
        </Field.Label>
      </Field.Root>,
    ],
    [
      "around a span that holds the Checkbox",
      <Field.Root key="wrapped" orientation="horizontal">
        <Field.Label>
          <span>
            <Checkbox />
          </span>
          {longWord}
        </Field.Label>
      </Field.Root>,
    ],
  ])("with the label %s", (_composition, row) => {
    it.each(DENSITIES)("breaks the word inside a 216px clipping panel at %s", (density) => {
      stampDensity(density);
      renderThemed(
        <div data-testid="panel" style={{ width: 216, overflow: "hidden" }}>
          <div style={{ display: "inline-block" }}>{row}</div>
        </div>
      );
      const panel = page.getByTestId("panel").element();
      expect(wordLineCount(panel, longWord)).toBeGreaterThan(1);
      expect(panel.scrollWidth).toBeLessThanOrEqual(panel.clientWidth);
    });
  });
});
