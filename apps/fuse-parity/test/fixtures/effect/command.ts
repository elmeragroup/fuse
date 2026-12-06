// Fuse's Command and CommandVirtualList for Effect UI, for parity and looks.
import * as Schema from "effect/Schema";
import * as BrowserHost from "effect/ui/html/BrowserHost";
import * as Html from "effect/ui/html/Html";
import * as UiSchema from "effect/ui/UiSchema";

import { Command, CommandDialog } from "@elmeragroup/fuse-effect/command";
import { CommandVirtualList } from "@elmeragroup/fuse-effect/command-virtual";

import { mountEffect } from "../../../../../packages/fuse-effect/test/mount-core.ts";

const CommandFixtureProps = Schema.Struct({
  /** `inline` draws the palette in the page, `dialog` in its dialog, `virtual` with a virtual list. */
  palette: Schema.Literals(["inline", "dialog", "virtual"]),
});

/** The command fixture's props. */
export type CommandFixtureOptions = typeof CommandFixtureProps.Type;

/** The home page's commands: one opens the customers page, one shows a shortcut. */
export const COMMAND_ITEMS = [
  { value: "customers", label: "Customers", page: "customers" },
  { value: "invoices", label: "Open invoices" },
  { value: "reading", label: "Register meter reading" },
] as const;

/** The virtual list's meter points. */
export const METER_POINTS = Array.from({ length: 200 }, (_, index) => {
  const label = `Meter point ${String(index + 1).padStart(3, "0")}`;
  return { value: label, label };
});

const CommandMessage = UiSchema.TaggedEnum({
  Requested: { open: Schema.Boolean },
  Typed: { value: Schema.String },
});

/** A palette with a stack of pages, on its home page, inline or in its dialog, or a virtual list. */
const CommandFixture = Html.component({
  name: "CommandFixture",
  props: CommandFixtureProps,
  model: Schema.Struct({ open: Schema.Boolean, query: Schema.String }),
  message: CommandMessage,
}).make({
  init: () => ({ open: false, query: "" }),
  update: {
    Requested: ($, { open }) => $.evolve({ open: () => open }),
    Typed: ($, { value }) => $.evolve({ query: () => value }),
  },
  view: (h, model) => {
    if (h.props.palette === "virtual")
      return Command(h, {
        props: { value: model.query, items: METER_POINTS, virtualized: true, label: "Meter points" },
        onEmit: { Updated: ({ value }) => CommandMessage.Typed({ value }), Picked: () => undefined },
        view: (command) =>
          h.div.children(
            command.searchInput(),
            CommandVirtualList(h, {
              command,
              row: (item) => command.item({ element: h.div, value: item.value }).children(item.label),
            })
          ),
      });
    const palette = Command(h, {
      props: { value: model.query, items: COMMAND_ITEMS, pages: ["home"], pageLabel: "Commands" },
      onEmit: {
        Updated: ({ value }) => CommandMessage.Typed({ value }),
        Picked: () => undefined,
        Pushed: () => undefined,
        Popped: () => undefined,
      },
      view: (command) =>
        h.div.children(
          command.searchInput(),
          command.emptyMessage(),
          command.list(h.div).children(
            command.items.map((item) =>
              item.page === undefined
                ? command
                    .item({
                      element: h.div.key(item.value).attr("aria-keyshortcuts", "Alt+I"),
                      value: item.value,
                    })
                    .children(
                      item.label,
                      command
                        .shortcut(h.kbd)
                        .children(command.key(h.kbd).children("Alt"), command.key(h.kbd).children("I"))
                    )
                : command
                    .pageTrigger({ element: h.div.key(item.value), value: item.value })
                    .children(item.label)
            )
          ),
          command.footer(h.div).children(command.navigateHint(), command.selectHint(), command.closeHint())
        ),
    });
    if (h.props.palette === "inline") return palette;
    return CommandDialog(h, {
      props: { open: model.open },
      onEmit: {
        RequestedOpen: () => CommandMessage.Requested({ open: true }),
        RequestedClose: () => CommandMessage.Requested({ open: false }),
        Settled: () => undefined,
      },
      view: (dialog) =>
        h.div.children(dialog.trigger(h.button).children("Open palette"), dialog.content({}, palette)),
    });
  },
});

/**
 * Mounts a Fuse command palette.
 *
 * @param options - The fixture's props.
 * @param parent - Where the container goes, the body when left out.
 * @returns The container and `stop`, which unmounts the palette before the test ends.
 */
export const mountCommand = (options: CommandFixtureOptions, parent?: Element) =>
  mountEffect((container, key) => BrowserHost.mount(CommandFixture, options, container, { key }), parent);
