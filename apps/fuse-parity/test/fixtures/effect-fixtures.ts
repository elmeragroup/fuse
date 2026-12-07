import * as Schema from "effect/Schema";
import * as BrowserHost from "effect/ui/html/BrowserHost";
import * as Html from "effect/ui/html/Html";
import * as UiSchema from "effect/ui/UiSchema";

import { Accordion } from "@elmeragroup/fuse-effect/accordion";
import { Button } from "@elmeragroup/fuse-effect/button";
import { Dialog } from "@elmeragroup/fuse-effect/dialog";
import { Field } from "@elmeragroup/fuse-effect/field";
import { Form } from "@elmeragroup/fuse-effect/form";
import { Input } from "@elmeragroup/fuse-effect/input";
import { Switch } from "@elmeragroup/fuse-effect/switch";

import { mountEffect } from "../../../../packages/fuse-effect/test/mount.ts";

const SwitchFixtureProps = Schema.Struct({
  label: Schema.String,
  name: Schema.String,
  checked: Schema.Boolean,
  /** The switch's own `disabled` prop. */
  disabled: Schema.Boolean,
  /** Whether the Field around the switch is disabled, which disables its control on its own. */
  fieldDisabled: Schema.Boolean,
  invalid: Schema.Boolean,
  required: Schema.Boolean,
  size: Schema.Literals(["default", "sm"]),
  /**
   * Where the consumer class goes: chained on the builder before the part, after it, or written by
   * a `forward` hook of the consumer's own registered before the part.
   */
  rootClass: Schema.NullOr(
    Schema.Struct({ value: Schema.String, at: Schema.Literals(["before", "after", "forward-before"]) })
  ),
});

const SwitchMessage = UiSchema.TaggedEnum({ Toggled: { checked: Schema.Boolean } });

/** A Fuse switch in a Fuse Field with a label, inside a form named "Settings", whose value lives in the model. */
const SwitchFixture = Html.component({
  name: "SwitchFixture",
  props: SwitchFixtureProps,
  model: Schema.Struct({ checked: Schema.Boolean }),
  message: SwitchMessage,
}).make({
  init: ({ props }) => ({ checked: props.checked }),
  update: { Toggled: ($, { checked }) => $.evolve({ checked }) },
  view: (h, model) =>
    h.form.attr("aria-label", "Settings").children(
      Field(h, {
        orientation: "horizontal",
        props: {
          invalid: h.props.invalid ? true : undefined,
          disabled: h.props.fieldDisabled ? true : undefined,
        },
        view: (field) =>
          field.root(h.div).children(
            Switch(h, {
              props: {
                checked: model.checked,
                name: h.props.name,
                disabled: h.props.disabled,
                required: h.props.required,
              },
              onToggle: ({ checked }) => SwitchMessage.Toggled({ checked }),
              size: h.props.size,
              view: (p) => {
                const own = h.props.rootClass;
                const builder =
                  own?.at === "before"
                    ? h.button.class(own.value)
                    : own?.at === "forward-before"
                      ? h.button.forward((node) => node.attr("class", own.value))
                      : h.button;
                const control = field.control(builder);
                const root = p.root(control);
                return (own?.at === "after" ? root.class(own.value) : root).children(p.thumb(h.span));
              },
            }),
            field.label(h.label).children(h.props.label),
            field.error(h.div)?.children(`${h.props.label} is required`)
          ),
      })
    ),
});

/** The switch fixture's props. */
export type SwitchFixtureOptions = typeof SwitchFixtureProps.Type;

/** An enabled, valid, optional, unchecked default-size switch named "Alerts" in an enabled Field, with no consumer class. */
export const SWITCH_DEFAULTS: SwitchFixtureOptions = {
  label: "Alerts",
  name: "alerts",
  checked: false,
  disabled: false,
  fieldDisabled: false,
  invalid: false,
  required: false,
  size: "default",
  rootClass: null,
};

/**
 * Mounts a Fuse switch in a Fuse Field, in a form named "Settings".
 *
 * @param options - The fixture's props.
 * @param parent - Where the container goes, the body when left out.
 * @returns The container and `stop`, which unmounts the switch before the test ends.
 */
export const mountSwitch = (options: SwitchFixtureOptions, parent?: Element) =>
  mountEffect((container, key) => BrowserHost.mount(SwitchFixture, options, container, { key }), parent);

/** The two questions every accordion fixture draws, the first open at the start. */
export const FAQ = [
  { id: "shipping", question: "How long does shipping take?", answer: "Three to five working days." },
  { id: "returns", question: "Can I return an item?", answer: "Within 30 days of delivery." },
] as const;

const AccordionMessage = UiSchema.TaggedEnum({ Toggled: { value: Schema.Array(Schema.String) } });

/** A Fuse accordion whose open items live in the model, with a status line that prints them. */
const AccordionFixture = Html.component({
  name: "AccordionFixture",
  props: Schema.Struct({ value: Schema.Array(Schema.String) }),
  model: Schema.Struct({
    value: Schema.Array(Schema.String),
    reports: Schema.Array(Schema.Array(Schema.String)),
  }),
  message: AccordionMessage,
}).make({
  init: ({ props }) => ({ value: props.value, reports: [] }),
  update: {
    Toggled: ($, { value }) => $.evolve({ value, reports: (reports) => [...reports, value] }),
  },
  view: (h, model) =>
    h.div.children(
      Accordion(h, {
        props: { value: model.value },
        onEmit: { Toggled: ({ value }) => AccordionMessage.Toggled({ value }) },
        view: (accordion) =>
          accordion.root(h.div).children(
            FAQ.map((entry) =>
              accordion.item(h, {
                key: entry.id,
                props: { value: entry.id },
                view: (item) =>
                  item
                    .root(h.div)
                    .children(
                      item.header(h.h3).children(item.trigger(h.button).children(entry.question)),
                      item.panel(h.div.children(entry.answer))
                    ),
              })
            )
          ),
      }),
      h.output.attr("aria-label", "Reports").children(JSON.stringify(model.reports))
    ),
});

/**
 * Mounts a Fuse accordion over `FAQ`.
 *
 * @param value - The open items at the start.
 * @param parent - Where the container goes, the body when left out.
 * @returns The container and `stop`, which unmounts the accordion before the test ends.
 */
export const mountAccordion = (value: ReadonlyArray<string>, parent?: Element) =>
  mountEffect((container, key) => BrowserHost.mount(AccordionFixture, { value }, container, { key }), parent);

const DialogMessage = UiSchema.TaggedEnum({ Requested: { open: Schema.Boolean } });

const DialogFixtureProps = Schema.Struct({
  open: Schema.Boolean,
  locale: Schema.Literals(["nb-NO", "sv-SE", "en-US", "fi-FI"]),
  closeLabel: Schema.NullOr(Schema.String),
  popupClass: Schema.NullOr(Schema.String),
});

/** A button behind the dialog, then a Fuse dialog with a title, a description and a Decline close. */
const DialogFixture = Html.component({
  name: "DialogFixture",
  props: DialogFixtureProps,
  model: Schema.Struct({ open: Schema.Boolean }),
  message: DialogMessage,
}).make({
  init: ({ props }) => ({ open: props.open }),
  update: { Requested: ($, { open }) => $.evolve({ open }) },
  view: (h, model) =>
    h.div.children(
      h.button.attr("type", "button").children("Behind"),
      Dialog(h, {
        props: { open: model.open },
        locale: h.props.locale,
        onEmit: {
          RequestedOpen: () => DialogMessage.Requested({ open: true }),
          RequestedClose: () => DialogMessage.Requested({ open: false }),
          Settled: () => undefined,
        },
        view: (dialog) =>
          h.div.children(
            dialog.trigger(h.button).children("Open terms"),
            dialog.content(
              {
                class: h.props.popupClass ?? undefined,
                closeLabel: h.props.closeLabel ?? undefined,
              },
              dialog
                .header(h.div)
                .children(
                  dialog.title(h.h2).children("Contract terms"),
                  dialog.description(h.p).children("Read before you sign.")
                ),
              dialog.close(h.button).children("Decline")
            )
          ),
      })
    ),
});

/** The dialog fixture's props. */
export type DialogFixtureOptions = typeof DialogFixtureProps.Type;

/**
 * Mounts a Fuse dialog with a trigger named "Open terms" after a "Behind" button.
 *
 * @param options - The fixture's props.
 * @param parent - Where the container goes, the body when left out.
 * @returns The container and `stop`.
 */
export const mountDialog = (options: DialogFixtureOptions, parent?: Element) =>
  mountEffect((container, key) => BrowserHost.mount(DialogFixture, options, container, { key }), parent);

/** The text field fixture's props: whether the field is invalid. */
export type TextFieldFixtureOptions = { readonly invalid: boolean };

const TextFieldMessage = UiSchema.TaggedEnum({ Updated: { value: Schema.String } });

/**
 * A Fuse Form named "Signup" around a Fuse Field with an Input named "Email", a description, and an
 * error shown while invalid, then a submit Button.
 */
const TextFieldFixture = Html.component({
  name: "TextFieldFixture",
  props: Schema.Struct({ invalid: Schema.Boolean }),
  model: Schema.Struct({ email: Schema.String }),
  message: TextFieldMessage,
}).make({
  init: () => ({ email: "" }),
  update: { Updated: ($, { value }) => $.evolve({ email: value }) },
  view: (h, model) =>
    Form(h, {
      onEmit: { Submitted: () => undefined },
      view: (form) =>
        form.root(h.form.attr("aria-label", "Signup")).children(
          Field(h, {
            props: { invalid: h.props.invalid ? true : undefined, described: true },
            view: (field) =>
              field.root(h.div).children(
                field.label(h.label).children("Email"),
                Input(h, {
                  element: field.control(h.input),
                  props: { value: model.email },
                  onUpdate: ({ value }) => TextFieldMessage.Updated({ value }),
                }).attr("name", "email"),
                field.description(h.p).children("For receipts."),
                field.error(h.div)?.children("Enter an email address.")
              ),
          }),
          Button(h, { props: { type: "submit" }, variant: "outline", size: "sm" }).children("Sign up")
        ),
    }),
});

/**
 * Mounts a Fuse Form with a Field, an Input and a Button.
 *
 * @param options - The fixture's props.
 * @param parent - Where the container goes, the body when left out.
 * @returns The container and `stop`.
 */
export const mountTextField = (options: TextFieldFixtureOptions, parent?: Element) =>
  mountEffect((container, key) => BrowserHost.mount(TextFieldFixture, options, container, { key }), parent);

/** A closed Fuse dialog whose trigger is a Fuse outline Button named "Edit profile". */
const TriggerButtonFixture = Html.component({
  name: "TriggerButtonFixture",
  model: Schema.Struct({}),
  message: Schema.Never,
}).make({
  init: () => ({}),
  update: ($) => $.model,
  view: (h) =>
    Dialog(h, {
      props: { open: false },
      onEmit: { RequestedOpen: () => undefined, RequestedClose: () => undefined, Settled: () => undefined },
      view: (dialog) =>
        h.div.children(
          Button(h, { element: dialog.trigger(h.button), variant: "outline" }).children("Edit profile"),
          dialog.content({}, dialog.title(h.h2).children("Edit profile"))
        ),
    }),
});

/**
 * Mounts a closed Fuse dialog whose trigger is a Fuse Button.
 *
 * @returns The container and `stop`.
 */
export const mountTriggerButton = () =>
  mountEffect((container, key) => BrowserHost.mount(TriggerButtonFixture, {}, container, { key }));
