// The TimeField on its own, named by an aria-label. Parity and looks mount this fixture from here.
import * as Schema from "effect/Schema";
import * as BrowserHost from "effect/ui/html/BrowserHost";
import * as Html from "effect/ui/html/Html";
import { TimeOfDay } from "effect/ui/kit";
import * as UiSchema from "effect/ui/UiSchema";

import { TimeField } from "@elmeragroup/fuse-effect/time-field";

import { mountEffect } from "../../../../../packages/fuse-effect/test/mount-core.ts";

const TimeFieldFixtureProps = Schema.Struct({
  size: Schema.Literals(["default", "sm"]),
  disabled: Schema.Boolean,
  invalid: Schema.Boolean,
});

/** The TimeField fixture's props. */
export type TimeFieldFixtureOptions = typeof TimeFieldFixtureProps.Type;

/** An enabled, valid default-size field holding 14:30, which en-US writes "2:30 PM". */
export const TIME_FIELD_DEFAULTS: TimeFieldFixtureOptions = {
  size: "default",
  disabled: false,
  invalid: false,
};

const Message = UiSchema.TaggedEnum({ Committed: { time: Schema.NullOr(TimeOfDay) } });

const TimeFieldFixture = Html.component({
  name: "TimeFieldFixture",
  props: TimeFieldFixtureProps,
  model: Schema.Struct({ time: Schema.NullOr(TimeOfDay) }),
  message: Message,
}).make({
  init: () => ({ time: TimeOfDay.make("14:30") }),
  update: { Committed: ($, { time }) => $.evolve({ time }) },
  view: (h, model) => {
    const p = h.props;
    return TimeField(h, {
      props: { value: model.time, locale: "en-US", disabled: p.disabled },
      size: p.size,
      onEmit: { Committed: ({ time }) => Message.Committed({ time }) },
      view: (field) => {
        const input = field.input(h.input).attr("aria-label", "Starts at");
        return p.invalid ? input.attr("aria-invalid", "true") : input;
      },
    });
  },
});

/**
 * Mounts a Fuse TimeField.
 *
 * @param options - The fixture's props.
 * @param parent - Where the container goes, the body when left out.
 * @returns The container and `stop`.
 */
export const mountTimeField = (options: TimeFieldFixtureOptions, parent?: Element) =>
  mountEffect((container, key) => BrowserHost.mount(TimeFieldFixture, options, container, { key }), parent);
