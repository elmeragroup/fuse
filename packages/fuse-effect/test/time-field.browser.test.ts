import * as Schema from "effect/Schema";
import * as BrowserHost from "effect/ui/html/BrowserHost";
import * as Html from "effect/ui/html/Html";
import { TimeOfDay } from "effect/ui/kit";
import * as UiSchema from "effect/ui/UiSchema";
import { describe, expect, it } from "vitest";
import { page, userEvent } from "vitest/browser";

import { assertNoAxeViolations } from "../../fuse/test/axe.ts";
import "../dist/styles.css";
import "../dist/themes.css";
import { Field } from "../src/field";
import { LocaleProvider, SupportedLocaleSchema } from "../src/locale-provider";
import { TimeField } from "../src/time-field";
import { mountEffect } from "./mount";

// React Fuse has no TimeField, so the expectations are the kit's documented behavior through
// Fuse's parts, written out by hand: the locale's text for a time, the time a typed text commits,
// a revert on blur for text that does not parse, the field's label as the input's name, the
// submitted `TimeOfDay`, and the input's slot and size.

const FixtureProps = Schema.Struct({
  provider: Schema.NullOr(SupportedLocaleSchema),
  size: Schema.Literals(["default", "sm"]),
  invalid: Schema.Boolean,
  /** Whether the time is required, and starts empty. */
  required: Schema.Boolean,
});

type FixtureOptions = typeof FixtureProps.Type;

const Message = UiSchema.TaggedEnum({ Committed: { time: Schema.NullOr(TimeOfDay) }, Submitted: {} });

/** A Fuse TimeField in a Fuse Field inside a form, its time in the model and its commits printed. */
const Fixture = Html.component({
  name: "TimeFieldFixture",
  props: FixtureProps,
  model: Schema.Struct({
    time: Schema.NullOr(TimeOfDay),
    commits: Schema.Array(Schema.String),
    submits: Schema.Finite,
  }),
  message: Message,
}).make({
  init: ({ props }) => ({ time: props.required ? null : TimeOfDay.make("14:30"), commits: [], submits: 0 }),
  update: {
    Committed: ($, { time }) => $.evolve({ time, commits: (commits) => [...commits, time ?? "null"] }),
    Submitted: ($) => $.evolve({ submits: (submits) => submits + 1 }),
  },
  view: (h, model) => {
    const p = h.props;
    // The form never navigates, so Enter's implicit submission keeps the page.
    const body = h.form
      .attr("aria-label", "Meeting")
      .on("submit", () => Message.Submitted(), { preventDefault: true })
      .children(
        Field(h, {
          props: { invalid: p.invalid ? true : undefined },
          view: (field) =>
            field.root(h.div).children(
              field.label(h.label).children("Starts at"),
              TimeField(h, {
                props: { value: model.time, name: "start", required: p.required, disabled: field.disabled },
                size: p.size,
                onEmit: { Committed: ({ time }) => Message.Committed({ time }) },
                view: (timeField) =>
                  timeField.input(field.control(h.input)).attr("placeholder", timeField.pattern),
              })
            ),
        }),
        h.button.attr("type", "button").children("After"),
        h.output.attr("aria-label", "Commits").children(model.commits.join(",")),
        h.output.attr("aria-label", "Submits").children(String(model.submits))
      );
    return p.provider === null
      ? body
      : LocaleProvider(h, { props: { locale: p.provider }, view: () => body });
  },
});

const mount = (options: Partial<FixtureOptions> = {}) =>
  mountEffect((container, key) =>
    BrowserHost.mount(
      Fixture,
      { provider: null, size: "default", invalid: false, required: false, ...options },
      container,
      { key }
    )
  );

const input = () => page.getByRole("textbox", { name: "Starts at", exact: true });
const commits = () => page.getByRole("status", { name: "Commits" });
const submits = () => page.getByRole("status", { name: "Submits" });

describe("TimeField", () => {
  it("shows the time in en-US without a provider, named by its label, with the pattern as placeholder", async () => {
    const { host } = mount();

    // Chromium's ICU writes a plain space before the day period, where Node's writes U+202F.
    await expect.element(input()).toHaveValue("2:30 PM");
    await expect.element(input()).toHaveAttribute("placeholder", "hh:mm am");
    await expect.element(input()).toHaveAttribute("data-slot", "time-field-input");
    await expect.element(input()).toHaveAttribute("data-size", "default");
    expect(host.querySelector<HTMLInputElement>("input[type=hidden][name=start]")?.value).toBe("14:30");
    await assertNoAxeViolations(host);
  });

  it("writes the provider locale's 24-hour text", async () => {
    mount({ provider: "nb-NO" });

    await expect.element(input()).toHaveValue("14:30");
  });

  it("commits the typed time on Enter and on blur, and reverts text that does not parse", async () => {
    mount();

    await userEvent.fill(input(), "9:15 am");
    await userEvent.keyboard("{Enter}");
    await expect.element(commits()).toHaveTextContent("09:15");

    await userEvent.fill(input(), "21:05");
    await userEvent.click(page.getByRole("button", { name: "After" }));
    await expect.element(commits()).toHaveTextContent("09:15,21:05");
    await expect.element(input()).toHaveValue("9:05 PM");

    await userEvent.fill(input(), "25:00");
    await userEvent.click(page.getByRole("button", { name: "After" }));
    await expect.element(input()).toHaveValue("9:05 PM");
    await expect.element(commits()).toHaveTextContent("09:15,21:05");
  });

  it("takes Input's small size and the invalid face from its Field", async () => {
    mount({ size: "sm", invalid: true });

    await expect.element(input()).toHaveAttribute("data-size", "sm");
    await expect.element(input()).toHaveAttribute("aria-invalid", "true");
    const style = getComputedStyle(input().element());
    expect(style.fontVariantNumeric).toBe("tabular-nums");
  });

  it("blocks Enter's submit while a required time is empty and its text does not parse", async () => {
    const { host } = mount({ required: true });

    await userEvent.fill(input(), "25:00");
    await userEvent.keyboard("{Enter}");

    await expect.element(input()).toHaveFocus();
    expect(submits().element().textContent).toBe("0");
    expect(host.querySelector("form")?.checkValidity()).toBe(false);
  });

  it("submits a required time on the Enter that commits it", async () => {
    mount({ required: true });

    await userEvent.fill(input(), "9:30 am");
    await userEvent.keyboard("{Enter}");

    await expect.element(commits()).toHaveTextContent("09:30");
    await expect.element(submits()).toHaveTextContent("1");
  });
});
