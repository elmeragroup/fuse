// The Slider: Fuse's slider in a Fuse Field, one thumb or a range. Parity and looks mount it from here.
import * as Schema from "effect/Schema";
import * as BrowserHost from "effect/ui/html/BrowserHost";
import * as Html from "effect/ui/html/Html";
import * as UiSchema from "effect/ui/UiSchema";

import { Field } from "@elmeragroup/fuse-effect/field";
import { Slider, sliderFrameClass } from "@elmeragroup/fuse-effect/slider";

import { mountEffect } from "../../../../../packages/fuse-effect/test/mount-core.ts";

const Value = Schema.Union([Schema.Finite, Schema.Array(Schema.Finite)]);

const SliderFixtureProps = Schema.Struct({
  label: Schema.String,
  value: Value,
  showValue: Schema.Boolean,
  disabled: Schema.Boolean,
  invalid: Schema.Boolean,
  orientation: Schema.Literals(["horizontal", "vertical"]),
});

const SliderMessage = UiSchema.TaggedEnum({ Moved: { value: Value } });

/**
 * A Fuse slider in a 240px-wide Fuse Field, its value in the model. A single thumb's input is the
 * Field's control; a range's inputs take the default thumb names. A vertical slider's Field fills a
 * 280px-tall box, more than the label row and the control's 160px minimum, so a frame that misses
 * its parent's height shows as a shorter control.
 */
const SliderFixture = Html.component({
  name: "SliderFixture",
  props: SliderFixtureProps,
  model: Schema.Struct({ value: Value }),
  message: SliderMessage,
}).make({
  init: ({ props }) => ({ value: props.value }),
  update: { Moved: ($, { value }) => $.evolve({ value: () => value }) },
  view: (h, model) =>
    h.div.attr("style", `width:240px${h.props.orientation === "vertical" ? ";height:280px" : ""}`).children(
      Field(h, {
        props: { invalid: h.props.invalid ? true : undefined, disabled: h.props.disabled ? true : undefined },
        view: (field) =>
          field
            .root(h.props.orientation === "vertical" ? h.div.class(sliderFrameClass("vertical")) : h.div)
            .children(
              Slider(h, {
                props: { value: model.value, disabled: field.disabled, orientation: h.props.orientation },
                invalid: field.invalid,
                label: h.props.label,
                onEmit: { Moved: ({ value }) => SliderMessage.Moved({ value }), Committed: () => undefined },
                view: (parts) =>
                  parts.root(h.div).children(
                    parts
                      .labelRow(h.div)
                      .children(
                        field.label(h.label).children(h.props.label),
                        h.props.showValue ? parts.value(h.output) : null
                      ),
                    parts.control(h.div).children(
                      parts.track(h.div).children(parts.indicator(h.div)),
                      ...parts.values.map((_, index) =>
                        parts.thumb({
                          element: h.div,
                          input: parts.values.length === 1 ? field.control(h.input) : h.input,
                          index,
                        })
                      )
                    )
                  ),
              }),
              field.error(h.div)?.children("Too high.")
            ),
      })
    ),
});

/** The slider fixture's props. */
export type SliderFixtureOptions = typeof SliderFixtureProps.Type;

/** An enabled, valid, horizontal single-thumb slider named "Volume" at 40, with no value shown. */
export const SLIDER_DEFAULTS: SliderFixtureOptions = {
  label: "Volume",
  value: 40,
  showValue: false,
  disabled: false,
  invalid: false,
  orientation: "horizontal",
};

/**
 * Mounts a Fuse slider in a Fuse Field.
 *
 * @param options - The fixture's props.
 * @param parent - Where the container goes, the body when left out.
 * @returns The container and `stop`, which unmounts the slider before the test ends.
 */
export const mountSlider = (options: SliderFixtureOptions, parent?: Element) =>
  mountEffect((container, key) => BrowserHost.mount(SliderFixture, options, container, { key }), parent);
