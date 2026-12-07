// The Textarea in a Field. Parity and looks mount this fixture from here.
import * as Schema from "effect/Schema";
import * as BrowserHost from "effect/ui/html/BrowserHost";
import * as Html from "effect/ui/html/Html";
import * as UiSchema from "effect/ui/UiSchema";

import { Field } from "@elmeragroup/fuse-effect/field";
import { Textarea } from "@elmeragroup/fuse-effect/textarea";

import { mountEffect } from "../../../../../packages/fuse-effect/test/mount-core.ts";

const TextareaFixtureProps = Schema.Struct({
  size: Schema.Literals(["default", "sm"]),
  disabled: Schema.Boolean,
});

/** The textarea fixture's props. */
export type TextareaFixtureOptions = typeof TextareaFixtureProps.Type;

/** A default-size, enabled textarea. */
export const TEXTAREA_DEFAULTS: TextareaFixtureOptions = { size: "default", disabled: false };

const NotesMessage = UiSchema.TaggedEnum({ Updated: { value: Schema.String } });

/** A Fuse Textarea named "Notes" by its Field label, with a description, holding two lines. */
const TextareaFixture = Html.component({
  name: "TextareaFixture",
  props: TextareaFixtureProps,
  model: Schema.Struct({ notes: Schema.String }),
  message: NotesMessage,
}).make({
  init: () => ({ notes: "Ring first.\nLeave it by the door." }),
  update: { Updated: ($, { value }) => $.evolve({ notes: value }) },
  view: (h, model) =>
    Field(h, {
      // Base UI's Field marks a control with a value filled; the kit's Field takes it from the model.
      props: {
        described: true,
        filled: model.notes !== "",
        disabled: h.props.disabled ? true : undefined,
      },
      view: (field) =>
        field.root(h.div).children(
          field.label(h.label).children("Notes"),
          Textarea(h, {
            element: field.control(h.textarea),
            size: h.props.size,
            props: { value: model.notes, disabled: h.props.disabled },
            onUpdate: ({ value }) => NotesMessage.Updated({ value }),
          }).attr("name", "notes"),
          field.description(h.p).children("For the driver.")
        ),
    }),
});

/**
 * Mounts a Fuse Textarea in a Field.
 *
 * @param options - The fixture's props.
 * @param parent - Where the container goes, the body when left out.
 * @returns The container and `stop`.
 */
export const mountTextarea = (options: TextareaFixtureOptions, parent?: Element) =>
  mountEffect((container, key) => BrowserHost.mount(TextareaFixture, options, container, { key }), parent);
