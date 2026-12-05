import * as Schema from "effect/Schema";
import * as Html from "effect/ui/html/Html";

import { Button } from "@elmeragroup/fuse-effect/button";
import { ButtonGroup, ButtonGroupSeparator, ButtonGroupText } from "@elmeragroup/fuse-effect/button-group";

import type { PageFamily } from "../family";

/** A group named "Packed amount" of a text segment and two Buttons split by a separator. */
const ButtonGroupPart = Html.component({
  name: "PackedButtonGroupPart",
  model: Schema.Struct({}),
  message: Schema.Never,
}).make({
  init: () => ({}),
  update: ($) => $.model,
  view: (h) =>
    ButtonGroup(h, { element: h.div.attr("aria-label", "Packed amount") }).children(
      ButtonGroupText({ element: h.div }).children("NOK"),
      Button(h, { variant: "outline" }).children("Packed less"),
      ButtonGroupSeparator(h),
      Button(h, { variant: "outline" }).children("Packed more")
    ),
});

/** The part after the other families. */
export const family: PageFamily = { order: 1000, view: (h) => ButtonGroupPart(h, {}) };
