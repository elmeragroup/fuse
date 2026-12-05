import * as Schema from "effect/Schema";
import * as Html from "effect/ui/html/Html";
import * as UiSchema from "effect/ui/UiSchema";

import { Command } from "@elmeragroup/fuse-effect/command";
import { CommandVirtualList } from "@elmeragroup/fuse-effect/command-virtual";

import type { PageFamily } from "../family";

const METER_POINTS = Array.from({ length: 500 }, (_, index) => {
  const label = `Meter point ${String(index + 1).padStart(3, "0")}`;
  return { value: label, label };
});

const VirtualMessage = UiSchema.TaggedEnum({ Typed: { value: Schema.String }, Toggled: {} });

/** The palette: a virtualized search over the meter points, its rows drawn by the virtual list. */
const palette = (h: Html.H<typeof VirtualMessage.Type>, query: string) =>
  Command(h, {
    props: { value: query, items: METER_POINTS, virtualized: true, label: "Meter points" },
    onEmit: { Updated: ({ value }) => VirtualMessage.Typed({ value }), Picked: () => undefined },
    view: (command) =>
      h.div.children(
        command.searchInput(),
        CommandVirtualList(h, {
          command,
          row: (item) => command.item({ element: h.div, value: item.value }).children(item.label),
        })
      ),
  });

/**
 * An inline palette of 500 meter points, of which the virtual list draws the rows in view. It shows
 * while its button is pressed, so the page holds no listbox for the other families' checks.
 */
const MeterPoints = Html.component({
  name: "PackedCommandVirtual",
  model: Schema.Struct({ query: Schema.String, shown: Schema.Boolean }),
  message: VirtualMessage,
}).make({
  init: () => ({ query: "", shown: false }),
  update: {
    Typed: ($, { value }) => $.evolve({ query: () => value }),
    Toggled: ($) => $.evolve({ shown: (shown) => !shown }),
  },
  view: (h, model) =>
    h.div.children(
      h.button
        .attrs({ type: "button", "aria-pressed": model.shown ? "true" : "false" })
        .on("click", () => VirtualMessage.Toggled())
        .children("Meter point palette"),
      model.shown ? palette(h, model.query) : null
    ),
});

/** The part after the other families. */
export const family: PageFamily = { order: 1000, view: (h) => MeterPoints(h, {}) };
