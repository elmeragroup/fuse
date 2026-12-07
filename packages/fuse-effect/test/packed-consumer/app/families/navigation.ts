import * as Schema from "effect/Schema";
import * as Html from "effect/ui/html/Html";
import * as UiSchema from "effect/ui/UiSchema";

import { NavigationMenu, NavigationMenuInline } from "@elmeragroup/fuse-effect/navigation-menu";

import type { PageFamily } from "../family";

const NavigationMessage = UiSchema.TaggedEnum({
  RequestedPlans: { value: Schema.NullOr(Schema.String) },
  RequestedRegion: { value: Schema.NullOr(Schema.String) },
  RequestedAudience: { value: Schema.String },
});

/** A NavigationMenu whose Plans panel holds a submenu and a NavigationMenuInline. */
const Navigation = Html.component({
  name: "PackedNavigation",
  model: Schema.Struct({
    plans: Schema.NullOr(Schema.String),
    region: Schema.NullOr(Schema.String),
    audience: Schema.String,
  }),
  message: NavigationMessage,
}).make({
  init: () => ({ plans: null, region: null, audience: "homes" }),
  update: {
    // The submenu and the inline menu live in the Plans panel, so they start over as it closes.
    RequestedPlans: ($, { value }) =>
      $.evolve({
        plans: () => value,
        region: (region) => (value === null ? null : region),
        audience: (audience) => (value === null ? "homes" : audience),
      }),
    RequestedRegion: ($, { value }) => $.evolve({ region: () => value }),
    RequestedAudience: ($, { value }) => $.evolve({ audience: () => value }),
  },
  view: (h, model) =>
    // A transformed, clipping ancestor for the navigation menu, whose popup opens below its
    // trigger, past the ancestor's end.
    h.div
      .attr("style", "transform: translate(8px, 8px); overflow: hidden; width: 300px; height: 40px")
      .children(
        NavigationMenu(h, {
          key: "plans",
          props: { value: model.plans },
          onEmit: {
            RequestedOpen: ({ value }) => NavigationMessage.RequestedPlans({ value }),
            RequestedClose: () => NavigationMessage.RequestedPlans({ value: null }),
            Settled: () => undefined,
          },
          view: (menu) =>
            menu.root(h.nav.attr("aria-label", "Plans")).children(
              menu.list(h.ul).children(
                // A trigger before the last, whose panel Tab leaves for the next trigger.
                menu
                  .item(h.li)
                  .children(menu.trigger({ element: h.button, value: "tariffs" }).children("Tariffs")),
                menu
                  .item(h.li)
                  .children(menu.trigger({ element: h.button, value: "plans" }).children("Plans"))
              ),
              menu.panelPopup(
                {},
                menu.value === "tariffs" &&
                  menu
                    .content(h.div)
                    .children(
                      menu.link({ element: h.a.attr("href", "#hourly") }).children("Hourly"),
                      menu.link({ element: h.a.attr("href", "#night") }).children("Night")
                    ),
                menu.value === "plans" &&
                  menu.content(h.div).children(
                    menu.link({ element: h.a.attr("href", "#fixed") }).children("Fixed price"),
                    menu.link({ element: h.a.attr("href", "#spot") }).children("Spot price"),
                    // A submenu that opens to the right of its trigger.
                    NavigationMenu(h, {
                      props: {
                        value: model.region,
                        orientation: "vertical",
                        side: "right",
                        align: "end",
                      },
                      onEmit: {
                        RequestedOpen: ({ value }) => NavigationMessage.RequestedRegion({ value }),
                        RequestedClose: () => NavigationMessage.RequestedRegion({ value: null }),
                        Settled: () => undefined,
                      },
                      view: (submenu) =>
                        submenu
                          .root(h.nav.attr("aria-label", "Regions"))
                          .children(
                            submenu
                              .list(h.ul)
                              .children(
                                submenu
                                  .item(h.li)
                                  .children(
                                    submenu.trigger({ element: h.button, value: "north" }).children("North")
                                  )
                              ),
                            submenu.panelPopup(
                              {},
                              submenu.value === "north" &&
                                submenu
                                  .content(h.div)
                                  .children(
                                    submenu.link({ element: h.a.attr("href", "#tromso") }).children("Tromsø")
                                  )
                            )
                          ),
                    }),
                    // An inline menu that shows its open item's panel beside its list.
                    NavigationMenuInline(h, {
                      props: { value: model.audience, orientation: "vertical" },
                      onEmit: {
                        RequestedOpen: ({ value }) => NavigationMessage.RequestedAudience({ value }),
                      },
                      view: (inline) =>
                        inline
                          .root(h.div)
                          .children(
                            inline
                              .list(h.ul)
                              .children(
                                inline
                                  .item(h.li)
                                  .children(
                                    inline.trigger({ element: h.button, value: "homes" }).children("Homes")
                                  ),
                                inline
                                  .item(h.li)
                                  .children(
                                    inline
                                      .trigger({ element: h.button, value: "businesses" })
                                      .children("Businesses")
                                  )
                              ),
                            inline
                              .viewport(h.div)
                              .children(
                                inline.value === "homes" &&
                                  inline
                                    .content(h.div)
                                    .children(
                                      inline
                                        .link({ element: h.a.attr("href", "#charger") })
                                        .children("Home charger")
                                    ),
                                inline.value === "businesses" &&
                                  inline
                                    .content(h.div)
                                    .children(
                                      inline.link({ element: h.a.attr("href", "#fleet") }).children("Fleet")
                                    )
                              )
                          ),
                    })
                  )
              )
            ),
        })
      ),
});

/** The part after the sheet. */
export const family: PageFamily = { order: 80, view: (h) => Navigation(h, {}) };
