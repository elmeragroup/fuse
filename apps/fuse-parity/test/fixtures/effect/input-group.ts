// The InputGroup around an input or a textarea, with a text addon and an icon button. Parity and
// looks mount this fixture from here.
import * as Schema from "effect/Schema";
import * as BrowserHost from "effect/ui/html/BrowserHost";
import * as Html from "effect/ui/html/Html";
import * as UiSchema from "effect/ui/UiSchema";

import { X } from "@elmeragroup/fuse-effect/icons";
import { InputGroup } from "@elmeragroup/fuse-effect/input-group";

import { mountEffect } from "../../../../../packages/fuse-effect/test/mount-core.ts";

const InputGroupFixtureProps = Schema.Struct({
  size: Schema.Literals(["default", "sm"]),
  disabled: Schema.Boolean,
  textarea: Schema.Boolean,
});

/** The InputGroup fixture's props. */
export type InputGroupFixtureOptions = typeof InputGroupFixtureProps.Type;

/** A default-size, enabled group around an input. */
export const INPUT_GROUP_DEFAULTS: InputGroupFixtureOptions = {
  size: "default",
  disabled: false,
  textarea: false,
};

const GroupMessage = UiSchema.TaggedEnum({ Updated: { value: Schema.String } });

/**
 * A Fuse InputGroup: an "NO" text addon, an input named "Account" holding "1234", and a "Clear" icon
 * button; or a textarea named "Message" with a "0/200" block-end addon.
 */
const InputGroupFixture = Html.component({
  name: "InputGroupFixture",
  props: InputGroupFixtureProps,
  model: Schema.Struct({ value: Schema.String }),
  message: GroupMessage,
}).make({
  init: ({ props }) => ({ value: props.textarea ? "Ring first." : "1234" }),
  update: { Updated: ($, { value }) => $.evolve({ value }) },
  view: (h, model) => {
    const p = h.props;
    const onUpdate = ({ value }: { readonly value: string }) => GroupMessage.Updated({ value });
    return p.textarea
      ? InputGroup.Root(h, {
          key: "textarea",
          size: p.size,
          children: [
            InputGroup.Textarea(h, {
              element: h.textarea.attr("aria-label", "Message"),
              props: { value: model.value, disabled: p.disabled },
              onUpdate,
            }),
            InputGroup.Addon(h.div, { align: "block-end" }).children(
              InputGroup.Text(h.span).children("0/200")
            ),
          ],
        })
      : InputGroup.Root(h, {
          key: "input",
          size: p.size,
          children: [
            InputGroup.Addon(h.div).children(InputGroup.Text(h.span).children("NO")),
            InputGroup.Input(h, {
              element: h.input.attr("aria-label", "Account"),
              props: { value: model.value, disabled: p.disabled },
              onUpdate,
            }),
            InputGroup.Addon(h.div, { align: "inline-end" }).children(
              InputGroup.Button(h, {
                size: "icon-sm",
                element: h.button.attr("aria-label", "Clear"),
                props: { disabled: p.disabled },
              }).children(X(h, { element: h.svg }))
            ),
          ],
        });
  },
});

/**
 * Mounts a Fuse InputGroup.
 *
 * @param options - The fixture's props.
 * @param parent - Where the container goes, the body when left out.
 * @returns The container and `stop`.
 */
export const mountInputGroup = (options: InputGroupFixtureOptions, parent?: Element) =>
  mountEffect((container, key) => BrowserHost.mount(InputGroupFixture, options, container, { key }), parent);
