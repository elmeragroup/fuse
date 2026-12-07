// The Sheet.
// Parity, looks and the other parity suites mount these fixtures from here.
import * as Schema from "effect/Schema";
import * as BrowserHost from "effect/ui/html/BrowserHost";
import * as Html from "effect/ui/html/Html";
import * as UiSchema from "effect/ui/UiSchema";

import { Sheet } from "@elmeragroup/fuse-effect/sheet";

import { mountEffect } from "../../../../../packages/fuse-effect/test/mount-core.ts";

const SheetMessage = UiSchema.TaggedEnum({ Requested: { open: Schema.Boolean } });

const SheetFixtureProps = Schema.Struct({
  side: Schema.Literals(["top", "right", "bottom", "left"]),
  locale: Schema.Literals(["nb-NO", "sv-SE", "en-US", "fi-FI"]),
});

/**
 * A button behind the sheet, then a Fuse sheet with a header, a body and a footer that holds a Done
 * close.
 */
const SheetFixture = Html.component({
  name: "SheetFixture",
  props: SheetFixtureProps,
  model: Schema.Struct({ open: Schema.Boolean }),
  message: SheetMessage,
}).make({
  init: () => ({ open: false }),
  update: { Requested: ($, { open }) => $.evolve({ open }) },
  view: (h, model) =>
    h.div.children(
      h.button.attr("type", "button").children("Behind"),
      Sheet(h, {
        props: { open: model.open },
        side: h.props.side,
        locale: h.props.locale,
        onEmit: {
          RequestedOpen: () => SheetMessage.Requested({ open: true }),
          RequestedClose: () => SheetMessage.Requested({ open: false }),
          Settled: () => undefined,
          Snapped: () => undefined,
        },
        view: (sheet) =>
          h.div.children(
            sheet.trigger(h.button).children("Open details"),
            sheet.panel(
              {},
              sheet
                .header(h.div)
                .children(
                  sheet.title(h.h2).children("Meter details"),
                  sheet.description(h.p).children("Readings for this address.")
                ),
              sheet.body(h.div).children("Usage history."),
              sheet.footer(h.div).children(sheet.close(h.button).children("Done"))
            )
          ),
      })
    ),
});

/** The sheet fixture's props. */
export type SheetFixtureOptions = typeof SheetFixtureProps.Type;

/**
 * Mounts a Fuse sheet with a trigger named "Open details" after a "Behind" button.
 *
 * @param options - The fixture's props.
 * @param parent - Where the container goes, the body when left out.
 * @returns The container and `stop`.
 */
export const mountSheet = (options: SheetFixtureOptions, parent?: Element) =>
  mountEffect((container, key) => BrowserHost.mount(SheetFixture, options, container, { key }), parent);
