import * as Schema from "effect/Schema";
import * as Html from "effect/ui/html/Html";
import * as UiSchema from "effect/ui/UiSchema";

import { Sidebar } from "@elmeragroup/fuse-effect/sidebar";

import type { PageFamily } from "../family";

const SidebarMessage = UiSchema.TaggedEnum({
  Toggled: { open: Schema.Boolean },
  ToggledMobile: { open: Schema.Boolean },
});

/** A contained Sidebar 240px tall with one "Packed inbox" row, and a trigger named "Packed menu". */
const SidebarPart = Html.component({
  name: "PackedSidebar",
  model: Schema.Struct({ open: Schema.Boolean, openMobile: Schema.Boolean }),
  message: SidebarMessage,
}).make({
  init: () => ({ open: true, openMobile: false }),
  update: {
    Toggled: ($, { open }) => $.evolve({ open }),
    ToggledMobile: ($, { open }) => $.evolve({ openMobile: open }),
  },
  view: (h, model) =>
    h.div.class("h-60").children(
      Sidebar(h, {
        props: { open: model.open, openMobile: model.openMobile, bounds: "container" },
        onEmit: {
          Toggled: ({ open }) => SidebarMessage.Toggled({ open }),
          ToggledMobile: ({ open }) => SidebarMessage.ToggledMobile({ open }),
        },
        locale: "en-US",
        labels: { toggle: "Packed menu" },
        view: (sidebar) =>
          sidebar
            .provider(h.div)
            .children(
              sidebar.root(
                { collapsible: "icon" },
                sidebar
                  .content(h.div)
                  .children(
                    sidebar
                      .group(h.div)
                      .children(
                        sidebar
                          .menu(h.ul)
                          .children(
                            sidebar
                              .menuItem(h.li)
                              .children(
                                sidebar
                                  .menuButton(h.button.attr("type", "button"))
                                  .children(h.span("Packed inbox"))
                              )
                          )
                      )
                  )
              ),
              sidebar.inset(h.div).children(sidebar.trigger())
            ),
      })
    ),
});

/** The part after the other families. */
export const family: PageFamily = { order: 1000, view: (h) => SidebarPart(h, {}) };
