// Fuse's Sidebar for Effect UI, for parity and looks.
import * as Schema from "effect/Schema";
import * as BrowserHost from "effect/ui/html/BrowserHost";
import * as Html from "effect/ui/html/Html";
import * as UiSchema from "effect/ui/UiSchema";

import { Sidebar } from "@elmeragroup/fuse-effect/sidebar";

import { mountEffect } from "../../../../../packages/fuse-effect/test/mount-core.ts";

const SidebarFixtureProps = Schema.Struct({
  open: Schema.Boolean,
  variant: Schema.Literals(["sidebar", "floating", "inset"]),
});

/** The sidebar fixture's props. */
export type SidebarFixtureOptions = typeof SidebarFixtureProps.Type;

/** An expanded, flush rail that collapses to icons. */
export const SIDEBAR_DEFAULTS: SidebarFixtureOptions = { open: true, variant: "sidebar" };

const SidebarMessage = UiSchema.TaggedEnum({
  Toggled: { open: Schema.Boolean },
  ToggledMobile: { open: Schema.Boolean },
});

/**
 * A contained Sidebar 480px tall: a search field in the header; a "Workspace" group with an add
 * action, an active Inbox row with an action and a count, a Drafts link with an Archive sub row,
 * and a loading row; a separator; a footer with a brand box; and the rail. The inset holds the
 * trigger.
 */
const SidebarFixture = Html.component({
  name: "SidebarFixture",
  props: SidebarFixtureProps,
  model: Schema.Struct({ open: Schema.Boolean, openMobile: Schema.Boolean }),
  message: SidebarMessage,
}).make({
  init: ({ props }) => ({ open: props.open, openMobile: false }),
  update: {
    Toggled: ($, { open }) => $.evolve({ open }),
    ToggledMobile: ($, { open }) => $.evolve({ openMobile: open }),
  },
  view: (h, model) =>
    h.div.attr("style", "height: 480px").children(
      Sidebar(h, {
        props: { open: model.open, openMobile: model.openMobile, bounds: "container" },
        onEmit: {
          Toggled: ({ open }) => SidebarMessage.Toggled({ open }),
          ToggledMobile: ({ open }) => SidebarMessage.ToggledMobile({ open }),
        },
        locale: "en-US",
        view: (sidebar) =>
          sidebar
            .provider(h.div)
            .children(
              sidebar.root(
                { variant: h.props.variant, collapsible: "icon" },
                sidebar
                  .header(h.div)
                  .children(sidebar.input(h.input.attrs({ type: "search", "aria-label": "Search" }))),
                sidebar
                  .content(h.div)
                  .children(
                    sidebar
                      .group(h.div)
                      .children(
                        sidebar.groupLabel(h.div).children("Workspace"),
                        sidebar
                          .groupAction(h.button.attrs({ type: "button", "aria-label": "Add project" }))
                          .children("+"),
                        sidebar
                          .groupContent(h.div)
                          .children(
                            sidebar
                              .menu(h.ul)
                              .children(
                                sidebar
                                  .menuItem(h.li)
                                  .children(
                                    sidebar
                                      .menuButton(h.button.attr("type", "button"), { active: true })
                                      .children(h.span("Inbox")),
                                    sidebar
                                      .menuAction(
                                        h.button.attrs({ type: "button", "aria-label": "More Inbox" })
                                      )
                                      .children("…"),
                                    sidebar.menuBadge(h.div).children("12")
                                  ),
                                sidebar
                                  .menuItem(h.li)
                                  .children(
                                    sidebar
                                      .menuButton(h.a.attr("href", "#drafts"))
                                      .children(h.span("Drafts")),
                                    sidebar
                                      .menuSub(h.ul)
                                      .children(
                                        sidebar
                                          .menuSubItem(h.li)
                                          .children(
                                            sidebar
                                              .menuSubButton(h.a.attr("href", "#archive"))
                                              .children(h.span("Archive"))
                                          )
                                      )
                                  ),
                                sidebar.menuItem(h.li).children(sidebar.menuSkeleton({ showIcon: true }))
                              )
                          )
                      )
                  ),
                sidebar.separator(),
                sidebar.footer(h.div).children(sidebar.icon(h.div).children(h.span("E"))),
                sidebar.rail(h.button)
              ),
              sidebar.inset(h.main).children(sidebar.trigger())
            ),
      })
    ),
});

/**
 * Mounts a Fuse sidebar.
 *
 * @param options - The fixture's props.
 * @param parent - Where the container goes, the body when left out.
 * @returns The container and `stop`, which unmounts the sidebar before the test ends.
 */
export const mountSidebar = (options: SidebarFixtureOptions, parent?: Element) =>
  mountEffect((container, key) => BrowserHost.mount(SidebarFixture, options, container, { key }), parent);
