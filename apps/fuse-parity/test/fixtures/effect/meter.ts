// Fuse's Meter for Effect UI, for parity and looks.
import * as Schema from "effect/Schema";
import * as BrowserHost from "effect/ui/html/BrowserHost";
import * as Html from "effect/ui/html/Html";

import { Meter } from "@elmeragroup/fuse-effect/meter";

import { mountEffect } from "../../../../../packages/fuse-effect/test/mount-core.ts";

const MeterFixtureProps = Schema.Struct({
  value: Schema.Finite,
  max: Schema.Finite,
  mode: Schema.Literals(["default", "inverted", "success-only-when-full", "neutral"]),
  valueLabel: Schema.NullOr(Schema.String),
});

/** The meter fixture's props. */
export type MeterFixtureOptions = typeof MeterFixtureProps.Type;

/** A meter at 42 of 100 in the default mode, showing its formatted value. */
export const METER_DEFAULTS: MeterFixtureOptions = { value: 42, max: 100, mode: "default", valueLabel: null };

/** A Fuse meter labelled "Storage", drawn as React Fuse's Meter draws it. */
const MeterFixture = Html.component({
  name: "MeterFixture",
  props: MeterFixtureProps,
  model: Schema.Struct({}),
  message: Schema.Never,
}).make({
  init: () => ({}),
  update: ($) => $.model,
  view: (h) =>
    Meter(h, {
      props: { value: h.props.value, max: h.props.max },
      mode: h.props.mode,
      view: (meter) =>
        meter
          .root(h.div)
          .children(
            meter
              .labelRow(h.div)
              .children(
                meter.label(h.span).children("Storage"),
                meter.valueLabel(h.span, h.props.valueLabel ?? undefined)
              ),
            meter.track(h.div).children(meter.indicator(h.div))
          ),
    }),
});

/**
 * Mounts a Fuse meter.
 *
 * @param options - The fixture's props.
 * @param parent - Where the container goes, the body when left out.
 * @returns The container and `stop`, which unmounts the meter before the test ends.
 */
export const mountMeter = (options: MeterFixtureOptions, parent?: Element) =>
  mountEffect((container, key) => BrowserHost.mount(MeterFixture, options, container, { key }), parent);
