// The NavigationMenu: a panel, a submenu in a panel, and an inline menu in a panel.
// Parity, looks and the other parity suites mount these fixtures from here.
import * as Schema from "effect/Schema";
import * as BrowserHost from "effect/ui/html/BrowserHost";
import * as Html from "effect/ui/html/Html";
import * as UiSchema from "effect/ui/UiSchema";

import { NavigationMenu, NavigationMenuInline } from "@elmeragroup/fuse-effect/navigation-menu";

import { mountEffect } from "../../../../../packages/fuse-effect/test/mount-core.ts";

const NavigationMenuMessage = UiSchema.TaggedEnum({ Requested: { value: Schema.NullOr(Schema.String) } });

/**
 * A Fuse navigation menu named "Site", 40px in from the page's start: a Products trigger with its
 * indicator, whose panel holds two links, a Services trigger, and an About link to the current page.
 * The open item lives in the model.
 */
const NavigationMenuFixture = Html.component({
  name: "NavigationMenuFixture",
  model: Schema.Struct({ value: Schema.NullOr(Schema.String) }),
  message: NavigationMenuMessage,
}).make({
  init: () => ({ value: null }),
  update: { Requested: ($, { value }) => $.evolve({ value: () => value }) },
  view: (h, model) =>
    h.div.attr("style", "padding: 8px 40px").children(
      NavigationMenu(h, {
        props: { value: model.value },
        onEmit: {
          RequestedOpen: ({ value }) => NavigationMenuMessage.Requested({ value }),
          RequestedClose: () => NavigationMenuMessage.Requested({ value: null }),
          Settled: () => undefined,
        },
        view: (menu) =>
          menu
            .root(h.nav.attr("aria-label", "Site"))
            .children(
              menu
                .list(h.ul)
                .children(
                  menu
                    .item(h.li)
                    .children(
                      menu
                        .trigger({ element: h.button, value: "products" })
                        .children("Products", menu.indicator({ element: h.span, value: "products" }))
                    ),
                  menu
                    .item(h.li)
                    .children(menu.trigger({ element: h.button, value: "services" }).children("Services")),
                  menu
                    .item(h.li)
                    .children(
                      menu
                        .link({ element: h.a.attr("href", "#about"), active: true, box: "bar" })
                        .children("About")
                    )
                ),
              menu.panelPopup(
                {},
                menu.value === "products" &&
                  menu
                    .content(h.div)
                    .children(
                      menu.link({ element: h.a.attr("href", "#electricity") }).children("Electricity"),
                      menu.link({ element: h.a.attr("href", "#gas") }).children("Gas")
                    ),
                menu.value === "services" &&
                  menu
                    .content(h.div)
                    .children(menu.link({ element: h.a.attr("href", "#support") }).children("Support"))
              )
            ),
      })
    ),
});

/**
 * Mounts a Fuse navigation menu named "Site" with no panel open.
 *
 * @param parent - Where the container goes, the body when left out.
 * @returns The container and `stop`.
 */
export const mountNavigationMenu = (parent?: Element) =>
  mountEffect((container, key) => BrowserHost.mount(NavigationMenuFixture, {}, container, { key }), parent);

const NestedNavigationMessage = UiSchema.TaggedEnum({
  RequestedOuter: { value: Schema.NullOr(Schema.String) },
  RequestedInner: { value: Schema.NullOr(Schema.String) },
});

/**
 * A Fuse navigation menu named "Site", 40px in from the page's start, whose Products panel holds an
 * Electricity link, a vertical submenu named "Products" that opens to the right with a Business and a
 * Homes trigger, and a Gas link, then a Services trigger. Both open items live in the model, and the
 * submenu's closes with its panel.
 */
const NestedNavigationFixture = Html.component({
  name: "NestedNavigationFixture",
  model: Schema.Struct({ outer: Schema.NullOr(Schema.String), inner: Schema.NullOr(Schema.String) }),
  message: NestedNavigationMessage,
}).make({
  init: () => ({ outer: null, inner: null }),
  update: {
    RequestedOuter: ($, { value }) =>
      $.evolve({ outer: () => value, inner: (inner) => (value === "products" ? inner : null) }),
    RequestedInner: ($, { value }) => $.evolve({ inner: () => value }),
  },
  view: (h, model) =>
    h.div.attr("style", "padding: 8px 40px").children(
      NavigationMenu(h, {
        props: { value: model.outer },
        onEmit: {
          RequestedOpen: ({ value }) => NestedNavigationMessage.RequestedOuter({ value }),
          RequestedClose: () => NestedNavigationMessage.RequestedOuter({ value: null }),
          Settled: () => undefined,
        },
        view: (menu) =>
          menu.root(h.nav.attr("aria-label", "Site")).children(
            menu
              .list(h.ul)
              .children(
                menu
                  .item(h.li)
                  .children(menu.trigger({ element: h.button, value: "products" }).children("Products")),
                menu
                  .item(h.li)
                  .children(menu.trigger({ element: h.button, value: "services" }).children("Services"))
              ),
            menu.panelPopup(
              {},
              menu.value === "products" &&
                menu.content(h.div).children(
                  menu.link({ element: h.a.attr("href", "#electricity") }).children("Electricity"),
                  NavigationMenu(h, {
                    props: { value: model.inner, orientation: "vertical", side: "right", align: "end" },
                    onEmit: {
                      RequestedOpen: ({ value }) => NestedNavigationMessage.RequestedInner({ value }),
                      RequestedClose: () => NestedNavigationMessage.RequestedInner({ value: null }),
                      Settled: () => undefined,
                    },
                    view: (submenu) =>
                      submenu
                        .root(h.nav.attr("aria-label", "Products"))
                        .children(
                          submenu
                            .list(h.ul)
                            .children(
                              submenu
                                .item(h.li)
                                .children(
                                  submenu
                                    .trigger({ element: h.button, value: "business" })
                                    .children("Business")
                                ),
                              submenu
                                .item(h.li)
                                .children(
                                  submenu.trigger({ element: h.button, value: "homes" }).children("Homes")
                                )
                            ),
                          submenu.panelPopup(
                            {},
                            submenu.value === "business" &&
                              submenu
                                .content(h.div)
                                .children(
                                  submenu
                                    .link({ element: h.a.attr("href", "#contracts") })
                                    .children("Power contracts"),
                                  submenu.link({ element: h.a.attr("href", "#hedging") }).children("Hedging")
                                ),
                            submenu.value === "homes" &&
                              submenu
                                .content(h.div)
                                .children(
                                  submenu.link({ element: h.a.attr("href", "#spot") }).children("Spot")
                                )
                          )
                        ),
                  }),
                  menu.link({ element: h.a.attr("href", "#gas") }).children("Gas")
                ),
              menu.value === "services" &&
                menu
                  .content(h.div)
                  .children(menu.link({ element: h.a.attr("href", "#support") }).children("Support"))
            )
          ),
      })
    ),
});

/**
 * Mounts a Fuse navigation menu named "Site" with a submenu in its Products panel, no panel open.
 *
 * @param parent - Where the container goes, the body when left out.
 * @returns The container and `stop`.
 */
export const mountNavigationMenuNested = (parent?: Element) =>
  mountEffect((container, key) => BrowserHost.mount(NestedNavigationFixture, {}, container, { key }), parent);

const InlineNavigationMessage = UiSchema.TaggedEnum({
  RequestedOuter: { value: Schema.NullOr(Schema.String) },
  RequestedInline: { value: Schema.String },
});

/**
 * A Fuse navigation menu named "Site", 40px in from the page's start, whose Audiences panel holds a
 * vertical inline menu with Homes open, whose panel has a Spot price and a Variable link, and
 * Businesses, whose panel has a Fixed price link, then a Services trigger. Both open items live in
 * the model, and the inline one goes back to Homes as the outer panel closes.
 */
const InlineNavigationFixture = Html.component({
  name: "InlineNavigationFixture",
  model: Schema.Struct({ outer: Schema.NullOr(Schema.String), inline: Schema.String }),
  message: InlineNavigationMessage,
}).make({
  init: () => ({ outer: null, inline: "homes" }),
  update: {
    RequestedOuter: ($, { value }) =>
      $.evolve({ outer: () => value, inline: (inline) => (value === null ? "homes" : inline) }),
    RequestedInline: ($, { value }) => $.evolve({ inline: () => value }),
  },
  view: (h, model) =>
    h.div.attr("style", "padding: 8px 40px").children(
      NavigationMenu(h, {
        props: { value: model.outer },
        onEmit: {
          RequestedOpen: ({ value }) => InlineNavigationMessage.RequestedOuter({ value }),
          RequestedClose: () => InlineNavigationMessage.RequestedOuter({ value: null }),
          Settled: () => undefined,
        },
        view: (menu) =>
          menu.root(h.nav.attr("aria-label", "Site")).children(
            menu
              .list(h.ul)
              .children(
                menu
                  .item(h.li)
                  .children(menu.trigger({ element: h.button, value: "audiences" }).children("Audiences")),
                menu
                  .item(h.li)
                  .children(menu.trigger({ element: h.button, value: "services" }).children("Services"))
              ),
            menu.panelPopup(
              {},
              menu.value === "audiences" &&
                menu.content(h.div).children(
                  NavigationMenuInline(h, {
                    props: { value: model.inline, orientation: "vertical" },
                    onEmit: {
                      RequestedOpen: ({ value }) => InlineNavigationMessage.RequestedInline({ value }),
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
                                      .link({ element: h.a.attr("href", "#spot") })
                                      .children("Spot price"),
                                    inline
                                      .link({ element: h.a.attr("href", "#variable") })
                                      .children("Variable")
                                  ),
                              inline.value === "businesses" &&
                                inline
                                  .content(h.div)
                                  .children(
                                    inline
                                      .link({ element: h.a.attr("href", "#fixed") })
                                      .children("Fixed price")
                                  )
                            )
                        ),
                  })
                ),
              menu.value === "services" &&
                menu
                  .content(h.div)
                  .children(menu.link({ element: h.a.attr("href", "#support") }).children("Support"))
            )
          ),
      })
    ),
});

/**
 * Mounts a Fuse navigation menu named "Site" with an inline menu in its Audiences panel, no panel
 * open.
 *
 * @param parent - Where the container goes, the body when left out.
 * @returns The container and `stop`.
 */
export const mountNavigationMenuInline = (parent?: Element) =>
  mountEffect((container, key) => BrowserHost.mount(InlineNavigationFixture, {}, container, { key }), parent);
