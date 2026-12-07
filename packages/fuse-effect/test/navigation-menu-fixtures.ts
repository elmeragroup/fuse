import * as Schema from "effect/Schema";
import * as BrowserHost from "effect/ui/html/BrowserHost";
import * as Html from "effect/ui/html/Html";
import { DirectionProvider } from "effect/ui/kit";
import * as UiSchema from "effect/ui/UiSchema";
import { expect } from "vitest";

import { nextFrames } from "../../fuse/test/animation-frames.ts";
import { NavigationMenu, NavigationMenuInline } from "../src/navigation-menu";
import { mountEffect } from "./mount";

const NestedMessage = UiSchema.TaggedEnum({
  RequestedOuter: { value: Schema.NullOr(Schema.String) },
  RequestedInner: { value: Schema.NullOr(Schema.String) },
});

/**
 * A "Before" button, a "Site" menu whose Products panel holds an Electricity link, a vertical
 * submenu named "Products" that opens to the right, with a Business and a Homes trigger, and a Gas
 * link, then a Services trigger and an "After" button. Both open items live in the model, and the
 * submenu's closes with its panel, as React Fuse's unmounts with it.
 */
const NestedSite = Html.component({
  name: "NestedSite",
  model: Schema.Struct({ outer: Schema.NullOr(Schema.String), inner: Schema.NullOr(Schema.String) }),
  message: NestedMessage,
}).make({
  init: () => ({ outer: null, inner: null }),
  update: {
    RequestedOuter: ($, { value }) =>
      $.evolve({ outer: () => value, inner: (inner) => (value === "products" ? inner : null) }),
    RequestedInner: ($, { value }) => $.evolve({ inner: () => value }),
  },
  view: (h, model) =>
    h.div.children(
      h.button.attr("type", "button").children("Before"),
      h.div.attr("style", "padding-inline: 40px").children(
        NavigationMenu(h, {
          props: { value: model.outer },
          onEmit: {
            RequestedOpen: ({ value }) => NestedMessage.RequestedOuter({ value }),
            RequestedClose: () => NestedMessage.RequestedOuter({ value: null }),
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
                        RequestedOpen: ({ value }) => NestedMessage.RequestedInner({ value }),
                        RequestedClose: () => NestedMessage.RequestedInner({ value: null }),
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
                                    submenu
                                      .link({ element: h.a.attr("href", "#hedging") })
                                      .children("Hedging")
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
      h.button.attrs({ type: "button", style: "position: fixed; right: 0; bottom: 0" }).children("After")
    ),
});

/**
 * Mounts `NestedSite`.
 *
 * @param parent - Where the site's container goes, such as a shadow root. The body when left out.
 */
export const mountNested = (parent?: ParentNode) =>
  mountEffect((container, key) => BrowserHost.mount(NestedSite, {}, container, { key }), parent);

const TabMessage = UiSchema.TaggedEnum({ Requested: { value: Schema.NullOr(Schema.String) } });

/**
 * A "Before" button, a "Site" menu with a Products and a Services panel of two links each, and an
 * "After" button, with nothing else in the menu after Services, the last trigger.
 */
const TabSite = Html.component({
  name: "TabSite",
  model: Schema.Struct({ value: Schema.NullOr(Schema.String) }),
  message: TabMessage,
}).make({
  init: () => ({ value: null }),
  update: { Requested: ($, { value }) => $.evolve({ value: () => value }) },
  view: (h, model) =>
    h.div.children(
      h.button.attr("type", "button").children("Before"),
      NavigationMenu(h, {
        props: { value: model.value },
        onEmit: {
          RequestedOpen: ({ value }) => TabMessage.Requested({ value }),
          RequestedClose: () => TabMessage.Requested({ value: null }),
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
                    .children(menu.trigger({ element: h.button, value: "products" }).children("Products")),
                  menu
                    .item(h.li)
                    .children(menu.trigger({ element: h.button, value: "services" }).children("Services"))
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
                    .children(
                      menu.link({ element: h.a.attr("href", "#support") }).children("Support"),
                      menu.link({ element: h.a.attr("href", "#billing") }).children("Billing")
                    )
              )
            ),
      }),
      h.button.attr("type", "button").children("After")
    ),
});

/** Mounts `TabSite`. */
export const mountTabSite = () =>
  mountEffect((container, key) => BrowserHost.mount(TabSite, {}, container, { key }));

const InlineMessage = UiSchema.TaggedEnum({
  RequestedOuter: { value: Schema.NullOr(Schema.String) },
  RequestedInline: { value: Schema.String },
});

const InlineProps = Schema.Struct({
  /** The inline menu's item that shows with the outer panel, as React Fuse's `defaultValue`. */
  initial: Schema.NullOr(Schema.String),
  /** The inline list's axis. */
  orientation: Schema.Literals(["horizontal", "vertical"]),
  /** The direction a kit `DirectionProvider` around the site gives, or `null` for no provider. */
  direction: Schema.NullOr(Schema.Literals(["ltr", "rtl"])),
  /** Whether the inline list ends with an "All audiences" link after its triggers. */
  listLink: Schema.Boolean,
  /** Whether the Homes panel holds a closed "More homes" `<details>` between its two links. */
  details: Schema.Boolean,
});

/** How `mountInline` draws the site, each part left out as the plain inline site has it. */
export type InlineOptions = Partial<Omit<typeof InlineProps.Type, "initial">> & {
  /** Where the site's container goes, such as a shadow root. The body when left out. */
  readonly parent?: ParentNode | undefined;
};

/**
 * A "Before" button, a "Site" menu whose Audiences panel holds a vertical inline menu and a Compare
 * plans link after it, then a Services trigger, and an "After" button. The inline menu has a Homes
 * trigger, whose panel has a Spot price and a Variable link, and a Businesses trigger, whose panel
 * has a Fixed price link. Both open items live in the model, and the inline menu's goes back to
 * `initial` as the outer panel closes, as React Fuse's unmounts with it. The props add a provider, a
 * list link and a closed `<details>` for the cases that need them.
 */
const InlineSite = Html.component({
  name: "InlineSite",
  props: InlineProps,
  model: Schema.Struct({ outer: Schema.NullOr(Schema.String), inline: Schema.NullOr(Schema.String) }),
  message: InlineMessage,
}).make({
  init: ({ props }) => ({ outer: null, inline: props.initial }),
  update: {
    RequestedOuter: ($, { value }) =>
      $.evolve({ outer: () => value, inline: (inline) => (value === null ? $.props.initial : inline) }),
    RequestedInline: ($, { value }) => $.evolve({ inline: () => value }),
  },
  view: (h, model) => {
    const site = h.div.children(
      h.button.attr("type", "button").children("Before"),
      h.div.attr("style", "padding-inline: 40px").children(
        NavigationMenu(h, {
          props: { value: model.outer },
          onEmit: {
            RequestedOpen: ({ value }) => InlineMessage.RequestedOuter({ value }),
            RequestedClose: () => InlineMessage.RequestedOuter({ value: null }),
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
                      props: { value: model.inline, orientation: h.props.orientation },
                      onEmit: { RequestedOpen: ({ value }) => InlineMessage.RequestedInline({ value }) },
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
                                  ),
                                h.props.listLink &&
                                  inline
                                    .item(h.li)
                                    .children(
                                      inline
                                        .link({ element: h.a.attr("href", "#audiences") })
                                        .children("All audiences")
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
                                      h.props.details &&
                                        h.details.children(
                                          h.summary.children("More homes"),
                                          h.a.attr("href", "#heat-pumps").children("Heat pumps")
                                        ),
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
                    }),
                    menu.link({ element: h.a.attr("href", "#compare") }).children("Compare plans")
                  ),
                menu.value === "services" &&
                  menu
                    .content(h.div)
                    .children(menu.link({ element: h.a.attr("href", "#support") }).children("Support"))
              )
            ),
        })
      ),
      h.button.attrs({ type: "button", style: "position: fixed; right: 0; bottom: 0" }).children("After")
    );
    const { direction } = h.props;
    return direction === null ? site : DirectionProvider(h, { props: { direction }, view: () => site });
  },
});

/**
 * Mounts `InlineSite`.
 *
 * @param initial - The inline item that shows with the outer panel, Homes when left out.
 * @param options - The site's variant and where it goes: a vertical inline list, no provider, no
 *   list link and no `<details>`, in the body, when left out.
 */
export const mountInline = (initial: string | null = "homes", options: InlineOptions = {}) => {
  const { parent, ...variant } = options;
  const props = {
    initial,
    orientation: variant.orientation ?? "vertical",
    direction: variant.direction ?? null,
    listLink: variant.listLink ?? false,
    details: variant.details ?? false,
  };
  return mountEffect((container, key) => BrowserHost.mount(InlineSite, props, container, { key }), parent);
};

/** The center of `element`'s box, where a test rests the pointer. */
export const centerOf = (element: Element) => {
  const box = element.getBoundingClientRect();
  return { x: box.x + box.width / 2, y: box.y + box.height / 2 };
};

/**
 * Follows whether a `pointerenter` on the trigger named `name` reaches `host`, the app's container,
 * where Effect UI delivers the events the menu opens on. Start it before the pointer can enter the
 * trigger.
 *
 * @returns Whether one has reached it so far.
 */
export const enterReaching = (host: HTMLElement, name: string): (() => boolean) => {
  let reached = false;
  host.addEventListener(
    "pointerenter",
    (event) => {
      if (event.target instanceof HTMLButtonElement && event.target.textContent === name) reached = true;
    },
    { capture: true }
  );
  return () => reached;
};

/**
 * Follows whether a `pointerleave` from the trigger named `name` reaches `host`, the app's container,
 * where the app's own listener hears it.
 */
export const leaveReaching = (host: HTMLElement, name: string): (() => boolean) => {
  let reached = false;
  host.addEventListener(
    "pointerleave",
    (event) => {
      if (event.target instanceof HTMLButtonElement && event.target.textContent === name) reached = true;
    },
    { capture: true }
  );
  return () => reached;
};

/**
 * Waits until the pointer resting on `trigger` hovers it. Chromium updates `:hover` and sends the
 * trigger its `pointerenter` at the start of a frame, and a headless page draws a frame only when one
 * is asked for, so each poll asks for one.
 */
export async function restedOn(trigger: HTMLElement): Promise<void> {
  await expect
    .poll(async () => {
      await nextFrames(1);
      return trigger.matches(":hover");
    })
    .toBe(true);
}
