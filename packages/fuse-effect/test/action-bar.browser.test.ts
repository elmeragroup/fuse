import * as Layer from "effect/Layer";
import * as Schema from "effect/Schema";
import * as BrowserHost from "effect/ui/html/BrowserHost";
import * as BrowserRouter from "effect/ui/html/BrowserRouter";
import * as Html from "effect/ui/html/Html";
import * as Route from "effect/ui/Route";
import * as Router from "effect/ui/Router";
import * as UiSchema from "effect/ui/UiSchema";
import { describe, expect, it, onTestFinished } from "vitest";
import { page, userEvent } from "vitest/browser";

import { assertNoAxeViolations } from "../../fuse/test/axe.ts";
import "../dist/styles.css";
import "../dist/themes.css";
import { ActionBar } from "../src/action-bar";
import { DropdownMenu } from "../src/dropdown-menu";
import { Trash } from "../src/icons";
import { mountEffect } from "./mount";

// Expectations come from React Fuse's action-bar.browser.test.tsx: while the count is above zero the
// bar is a toolbar named "Bulk actions" with one tab stop that the arrow keys move along, a polite
// status announces "3 selected", and Clear is named "Clear selection"; when Clear empties the
// selection the status empties, the leaving bar keeps its last count, the bar leaves, and focus
// returns to the element it came from; the
// strings follow the locale; and a bar named by `aria-labelledby` writes no `aria-label`. Oracle: the
// `actionBar.*` rows of en-US and nb-NO, written out here, with the no-break space between the
// number and the word.

const BarMessage = UiSchema.TaggedEnum({ Selected: {}, Cleared: {}, Deleted: {}, ClickedDelete: {} });

const Bar = Html.component({
  name: "ActionBarTest",
  props: Schema.Struct({
    locale: Schema.Literals(["en-US", "nb-NO"]),
    labelledBy: Schema.Boolean,
    rootSlot: Schema.optional(Schema.String),
    /** Whether Delete is a bare `Html.VoidElement`, named by `aria-label` since it takes no children. */
    voidDelete: Schema.optional(Schema.Boolean),
    /** Whether the Delete item's entry disables it. */
    deleteDisabled: Schema.optional(Schema.Boolean),
  }),
  model: Schema.Struct({ count: Schema.Finite, deleted: Schema.Finite, deleteClicks: Schema.Finite }),
  message: BarMessage,
}).make({
  init: () => ({ count: 0, deleted: 0, deleteClicks: 0 }),
  update: {
    Selected: ($) => $.evolve({ count: (count) => count + 1 }),
    Cleared: ($) => $.evolve({ count: 0 }),
    Deleted: ($) => $.evolve({ deleted: (deleted) => deleted + 1 }),
    ClickedDelete: ($) => $.evolve({ deleteClicks: (clicks) => clicks + 1 }),
  },
  view: (h, model) =>
    h.div.children(
      h.h2.attr("id", "bar-heading").children("Selection"),
      h.button.attr("type", "button").on("click", BarMessage.Selected()).children("Select"),
      h.output.attr("aria-label", "Deleted").children(String(model.deleted)),
      h.output.attr("aria-label", "Delete clicks").children(String(model.deleteClicks)),
      h.div.class("relative h-60 w-[36rem]").children(
        ActionBar(h, {
          count: model.count,
          items: [{ value: "clear" }, { value: "delete", disabled: h.props.deleteDisabled === true }],
          locale: h.props.locale,
          "aria-labelledby": h.props.labelledBy ? "bar-heading" : undefined,
          view: (bar) =>
            bar
              .root(h.div)
              .attr("data-slot", h.props.rootSlot ?? "action-bar")
              .children(
                bar.count(h.span),
                bar.clear({ value: "clear", onPress: BarMessage.Cleared() }),
                bar.separator(h.div),
                h.props.voidDelete === true
                  ? bar.button({
                      element: new Html.VoidElement<
                        typeof BarMessage.Type,
                        never,
                        Html.EventsOf<"button">,
                        HTMLButtonElement,
                        "button"
                      >("button").attr("aria-label", "Delete"),
                      value: "delete",
                      onPress: BarMessage.Deleted(),
                    })
                  : bar
                      .button({
                        // The consumer's own click handler, beside `onPress`.
                        element: h.button.on("click", BarMessage.ClickedDelete()),
                        value: "delete",
                        onPress: BarMessage.Deleted(),
                      })
                      .children(
                        Trash(h, { element: h.svg.attr("data-icon", "inline-start") }),
                        bar.buttonLabel(h.span).children("Delete")
                      )
              ),
        })
      ),
      h.button.attr("type", "button").on("click", BarMessage.Cleared()).children("Deselect")
    ),
});

/** A bar whose view draws a second, always-open ActionBar ahead of its own root. */
const NestedBars = Html.component({
  name: "ActionBarNestedTest",
  model: Schema.Boolean,
  message: Schema.Literals(["selected", "cleared"]),
}).make({
  init: () => false,
  update: (_context, message) => message === "selected",
  view: (h, selected) =>
    h.div.children(
      h.button.on("click", "selected").children("Select"),
      h.div.class("relative h-60 w-[36rem]").children(
        ActionBar(h, {
          count: selected ? 1 : 0,
          items: [{ value: "clear" }],
          locale: "en-US",
          view: (orders) =>
            h.div.children(
              ActionBar(h, {
                count: 1,
                offset: 60,
                items: [{ value: "review" }],
                locale: "en-US",
                "aria-label": "Review actions",
                view: (review) =>
                  review
                    .root(h.div)
                    .children(review.button({ element: h.button, value: "review" }).children("Review")),
              }),
              orders.root(h.div).children(orders.clear({ value: "clear", onPress: "cleared" }))
            ),
        })
      )
    ),
});

const MenuMessage = UiSchema.TaggedEnum({ Selected: {}, Opened: {}, Closed: {}, Archived: {} });

/** A bar whose "More" opens a menu with an "Archive" item that ends the selection. */
const MenuBar = Html.component({
  name: "ActionBarMenuTest",
  model: Schema.Struct({ selected: Schema.Boolean, open: Schema.Boolean }),
  message: MenuMessage,
}).make({
  init: () => ({ selected: false, open: false }),
  update: {
    Selected: ($) => $.evolve({ selected: () => true }),
    Opened: ($) => $.evolve({ open: () => true }),
    Closed: ($) => $.evolve({ open: () => false }),
    Archived: ($) => $.evolve({ selected: () => false }),
  },
  view: (h, model) =>
    h.div.children(
      h.button.attr("type", "button").on("click", MenuMessage.Selected()).children("Select"),
      h.div.class("relative h-60 w-[36rem]").children(
        ActionBar(h, {
          count: model.selected ? 1 : 0,
          items: [{ value: "more" }],
          locale: "en-US",
          view: (bar) =>
            bar.root(h.div).children(
              DropdownMenu(h, {
                props: { open: model.open, items: [{ value: "archive", label: "Archive" }] },
                onEmit: {
                  RequestedOpen: () => MenuMessage.Opened(),
                  RequestedClose: () => MenuMessage.Closed(),
                  RequestedQuery: () => undefined,
                  Picked: () => MenuMessage.Archived(),
                  Highlighted: () => undefined,
                  Settled: () => undefined,
                },
                view: (menu) =>
                  h.div.children(
                    bar
                      .button({ element: menu.trigger({ element: h.button }), value: "more" })
                      .children("More"),
                    menu.content({}, menu.item({ element: h.div, value: "archive" }).children("Archive"))
                  ),
              })
            ),
        })
      )
    ),
});

const Pages = Route.union({
  Orders: Route.make("/"),
  Order: Route.make("/order"),
  Missing: Route.make("/*"),
});
const RoutedMessage = UiSchema.TaggedEnum({ Selected: {}, Navigated: { route: Pages } });

/** A bar on the first of two pages, over a selection the app keeps above both. */
const RoutedBar = Html.component({
  name: "ActionBarRoutedTest",
  props: Schema.Struct({ route: Pages }),
  model: Schema.Struct({ route: Pages, count: Schema.Finite }),
  message: RoutedMessage,
}).make({
  init: ({ props }) => ({ route: props.route, count: 0 }),
  update: {
    Selected: ($) => $.evolve({ count: (count) => count + 1 }),
    Navigated: ($, { route }) => ({ ...$.model, route }),
  },
  subscriptions: ({ model }) => [
    Router.subscription(Pages, model.route, (route) => RoutedMessage.Navigated({ route })),
  ],
  view: (h, model) =>
    h.div.children(
      h.button.on("click", RoutedMessage.Selected()).children("Select"),
      h.a.attr("href", Pages.Order.href()).children("Open order"),
      model.route._tag === "Order"
        ? h.p.key("order").children("Order page")
        : h.section.key("orders").children(
            ActionBar(h, {
              count: model.count,
              items: [],
              locale: "en-US",
              view: (bar) => bar.root(h.div).children(bar.count(h.span)),
            })
          )
    ),
});

const LayoutMessage = UiSchema.TaggedEnum({ Switched: {}, Cleared: {} });

/** A bar whose root moves from one kept element to another when the layout switches. */
const SwitchedBar = Html.component({
  name: "ActionBarSwitchedTest",
  model: Schema.Struct({ second: Schema.Boolean, count: Schema.Finite }),
  message: LayoutMessage,
}).make({
  init: () => ({ second: false, count: 1 }),
  update: {
    Switched: ($) => $.evolve({ second: true }),
    Cleared: ($) => $.evolve({ count: 0 }),
  },
  view: (h, model) =>
    h.div.children(
      h.button.on("click", LayoutMessage.Switched()).children("Switch layout"),
      ActionBar(h, {
        count: model.count,
        items: [{ value: "clear" }],
        locale: "en-US",
        view: (bar) => {
          const inline = h.div.key("inline").attr("data-placement", "inline");
          const floating = h.div.key("floating").attr("data-placement", "floating");
          const clear = bar.clear({ value: "clear", onPress: LayoutMessage.Cleared() });
          return h.div.children(
            model.second ? inline : bar.root(inline).children(clear),
            model.second ? bar.root(floating).children(clear) : floating
          );
        },
      })
    ),
});

const mount = (
  locale: "en-US" | "nb-NO" = "en-US",
  labelledBy = false,
  voidDelete = false,
  deleteDisabled = false
) =>
  mountEffect((container, key) =>
    BrowserHost.mount(Bar, { locale, labelledBy, voidDelete, deleteDisabled }, container, { key })
  );

function button(name: string): HTMLElement {
  const found = page.getByRole("button", { name, exact: true }).element();
  if (!(found instanceof HTMLElement)) throw new Error(`Expected a button named ${name}`);
  return found;
}

const selectThree = async () => {
  for (const _ of [1, 2, 3]) await userEvent.click(button("Select"));
};

describe("ActionBar", () => {
  it("shows a named toolbar with the count while the selection holds items, and announces the count", async () => {
    const { host } = mount();
    const status = document.querySelector('[data-slot="action-bar-status"]');
    expect(status?.getAttribute("role")).toBe("status");
    expect(page.getByRole("toolbar").elements()).toEqual([]);
    await selectThree();
    const toolbar = page.getByRole("toolbar", { name: "Bulk actions" });
    await expect.element(toolbar).toBeVisible();
    await expect.poll(() => status?.textContent).toBe("3\u00a0selected");
    expect(document.querySelector('[data-slot="action-bar-count"]')?.textContent).toBe("3\u00a0selected");
    expect(button("Clear selection").getAttribute("data-slot")).toBe("action-bar-clear");
    await assertNoAxeViolations(host);
  });

  it("draws a button on a bare void builder as its ghost button, and sends its press", async () => {
    // A kit part takes any builder of its tag; a void builder takes no children.
    mount("en-US", false, true);
    await selectThree();
    const remove = button("Delete");
    expect(remove.getAttribute("data-slot")).toBe("action-bar-button");
    expect(remove.getAttribute("data-size")).toBe("xs");
    await userEvent.click(remove);
    await expect.element(page.getByRole("status", { name: "Deleted" })).toHaveTextContent("1");
  });

  it("runs a click handler on a button beside its press, once each per click", async () => {
    mount();
    await selectThree();
    await userEvent.click(button("Delete"));
    await expect.element(page.getByRole("status", { name: "Deleted" })).toHaveTextContent("1");
    await expect.element(page.getByRole("status", { name: "Delete clicks" })).toHaveTextContent("1");
  });

  it("sends neither the press nor the click handler of a disabled button", async () => {
    mount("en-US", false, false, true);
    await selectThree();
    // The disabled button stays focusable with `aria-disabled`, which Playwright refuses to click.
    button("Delete").click();
    // A later message lands after anything the click sent.
    await userEvent.click(button("Select"));
    await expect.element(page.getByRole("status", { name: "Deleted" })).toHaveTextContent("0");
    await expect
      .poll(() => document.querySelector('[data-slot="action-bar-count"]')?.textContent)
      .toBe("4\u00a0selected");
    expect(page.getByRole("status", { name: "Delete clicks" }).element().textContent).toBe("0");
    expect(page.getByRole("status", { name: "Deleted" }).element().textContent).toBe("0");
  });

  it("takes one tab stop and moves along its items with the arrow keys", async () => {
    mount();
    await selectThree();
    await expect.element(page.getByRole("toolbar")).toBeVisible();
    button("Select").focus();
    await userEvent.tab();
    expect(document.activeElement).toBe(button("Clear selection"));
    await userEvent.keyboard("{ArrowRight}");
    expect(document.activeElement).toBe(button("Delete"));
    await userEvent.keyboard("{Enter}");
    await expect.element(page.getByRole("status", { name: "Deleted" })).toHaveTextContent("1");
    await userEvent.tab();
    expect(page.getByRole("toolbar").element().contains(document.activeElement)).toBe(false);
  });

  it("leaves when Clear empties the selection, and returns focus to where it came from", async () => {
    mount();
    await selectThree();
    await expect.element(page.getByRole("toolbar")).toBeVisible();
    button("Select").focus();
    await userEvent.tab();
    expect(document.activeElement).toBe(button("Clear selection"));
    await userEvent.keyboard("{Enter}");
    // The leaving bar keeps the last count above zero while it transitions out.
    await expect
      .poll(() => document.querySelector('[data-slot="action-bar"]')?.hasAttribute("data-ending-style"))
      .toBe(true);
    expect(document.querySelector('[data-slot="action-bar-count"]')?.textContent).toBe("3\u00a0selected");
    await expect.poll(() => document.activeElement).toBe(button("Select"));
    await expect.poll(() => document.querySelector('[data-slot="action-bar-status"]')?.textContent).toBe("");
    await expect.poll(() => document.querySelector('[data-slot="action-bar-positioner"]')).toBeNull();
    await userEvent.click(button("Select"));
    await expect.element(page.getByRole("toolbar", { name: "Bulk actions" })).toBeVisible();
  });

  it("drops focus to the body after Clear when only an earlier selection knows where focus came from", async () => {
    mount();
    await selectThree();
    await expect.element(page.getByRole("toolbar")).toBeVisible();
    button("Select").focus();
    await userEvent.tab();
    expect(document.activeElement).toBe(button("Clear selection"));
    // The first selection ends from outside the bar.
    await userEvent.click(button("Deselect"));
    await expect.poll(() => document.querySelector('[data-slot="action-bar-positioner"]')).toBeNull();
    await selectThree();
    button("Select").blur();
    await userEvent.click(button("Clear selection"));
    await expect.poll(() => document.querySelector('[data-slot="action-bar-positioner"]')).toBeNull();
    expect(document.activeElement).toBe(document.body);
  });

  it("returns focus to where it came from after a menu item ends the selection", async () => {
    mountEffect((container, key) => BrowserHost.mount(MenuBar, {}, container, { key }));
    await userEvent.click(button("Select"));
    await expect.element(page.getByRole("toolbar")).toBeVisible();
    button("Select").focus();
    button("More").focus();
    await userEvent.keyboard("{Enter}");
    await userEvent.click(page.getByRole("menuitem", { name: "Archive" }));
    await expect.poll(() => document.activeElement).toBe(button("Select"));
  });

  it("shows on Back when the selection was made while its page was closed", async () => {
    const { href } = window.location;
    onTestFinished(() => {
      window.history.replaceState(null, "", href);
    });
    mountEffect((container, key) =>
      BrowserHost.mount(RoutedBar, Router.props(Pages), container, { key }).pipe(
        Layer.provide(BrowserRouter.layerHash({ routes: Pages }))
      )
    );
    await userEvent.click(page.getByRole("link", { name: "Open order" }));
    await expect.element(page.getByText("Order page")).toBeVisible();
    await userEvent.click(button("Select"));
    window.history.back();
    await expect.element(page.getByRole("toolbar", { name: "Bulk actions" })).toBeInTheDocument();
    await expect.poll(() => getComputedStyle(page.getByRole("toolbar").element()).opacity).toBe("1");
  });

  it("returns focus after Clear from a bar whose slot the consumer renamed", async () => {
    mountEffect((container, key) =>
      BrowserHost.mount(
        Bar,
        { locale: "en-US", labelledBy: false, rootSlot: "selection-toolbar" },
        container,
        {
          key,
        }
      )
    );
    await selectThree();
    const select = button("Select");
    select.focus();
    await userEvent.tab();
    expect(document.activeElement).toBe(button("Clear selection"));
    await userEvent.keyboard("{Enter}");
    await expect.poll(() => page.getByRole("toolbar").query()).toBeNull();
    expect(document.activeElement).toBe(select);
  });

  // React Fuse reads focus through core's root-aware helpers, and a document's `activeElement`
  // names only the shadow host for focus inside a shadow root.
  it("returns focus to where it came from inside a shadow root", async () => {
    const outer = document.createElement("div");
    document.body.append(outer);
    onTestFinished(() => {
      outer.remove();
    });
    const shadow = outer.attachShadow({ mode: "open" });
    const styles = new CSSStyleSheet();
    styles.replaceSync(
      [...document.styleSheets].flatMap((sheet) => [...sheet.cssRules].map((rule) => rule.cssText)).join("\n")
    );
    shadow.adoptedStyleSheets = [styles];
    mountEffect(
      (container, key) => BrowserHost.mount(Bar, { locale: "en-US", labelledBy: false }, container, { key }),
      shadow
    );
    const inShadow = (name: string): HTMLButtonElement => {
      const found = [...shadow.querySelectorAll("button")].find(
        (candidate) => (candidate.getAttribute("aria-label") ?? candidate.textContent) === name
      );
      if (found === undefined) throw new Error(`Expected a button named ${name}`);
      return found;
    };
    await expect.poll(() => shadow.querySelector("button")).not.toBeNull();
    const select = inShadow("Select");
    for (const _ of [1, 2, 3]) select.click();
    await expect.poll(() => shadow.querySelector('[data-slot="action-bar"]')).not.toBeNull();
    select.focus();
    await userEvent.tab();
    expect(shadow.activeElement).toBe(inShadow("Clear selection"));
    await userEvent.keyboard("{Enter}");
    await expect.poll(() => shadow.querySelector('[data-slot="action-bar-positioner"]')).toBeNull();
    expect(shadow.activeElement).toBe(select);
  });

  it("reads its strings in the given locale", async () => {
    mount("nb-NO");
    await selectThree();
    await expect.element(page.getByRole("toolbar", { name: "Massehandlinger" })).toBeVisible();
    await expect.element(page.getByRole("button", { name: "Fjern valg" })).toBeVisible();
    expect(document.querySelector('[data-slot="action-bar-count"]')?.textContent).toBe("3\u00a0valgt");
  });

  it("writes no aria-label on a bar named by aria-labelledby", async () => {
    mount("en-US", true);
    await selectThree();
    const toolbar = page.getByRole("toolbar", { name: "Selection" });
    await expect.element(toolbar).toBeVisible();
    expect(toolbar.element().hasAttribute("aria-label")).toBe(false);
  });

  it("returns focus after Clear while the same app shows its bar in another document", async () => {
    const repeated = (parent: ParentNode) =>
      mountEffect(
        (container) =>
          BrowserHost.mount(Bar, { locale: "en-US", labelledBy: false }, container, { key: "repeated" }),
        parent
      );
    repeated(document.body);
    await selectThree();
    await expect.element(page.getByRole("toolbar")).toBeVisible();
    const frame = document.createElement("iframe");
    document.body.append(frame);
    onTestFinished(() => {
      frame.remove();
    });
    const other = frame.contentDocument;
    if (other === null) throw new Error("Expected the frame's document");
    const { host: otherHost } = repeated(other.body);
    await expect.poll(() => otherHost.querySelector("button")).not.toBeNull();
    otherHost.querySelector("button")?.click();
    await expect.poll(() => otherHost.querySelector('[data-slot="action-bar"]')).not.toBeNull();
    const select = button("Select");
    select.focus();
    await userEvent.tab();
    expect(document.activeElement).toBe(button("Clear selection"));
    await userEvent.keyboard("{Enter}");
    await expect.poll(() => page.getByRole("toolbar").query()).toBeNull();
    expect(document.activeElement).toBe(select);
  });

  it("returns focus after Clear when another ActionBar comes before its root", async () => {
    mountEffect((container, key) => BrowserHost.mount(NestedBars, {}, container, { key }));
    await userEvent.click(button("Select"));
    const clear = page.getByRole("button", { name: "Clear selection" });
    await expect.element(clear).toBeVisible();
    const select = button("Select");
    select.focus();
    clear.element().focus();
    await userEvent.keyboard("{Enter}");
    await expect.poll(() => clear.query()).toBeNull();
    expect(document.activeElement).toBe(select);
  });

  it("returns focus after Clear from the element its root moved to", async () => {
    const { host } = mountEffect((container, key) => BrowserHost.mount(SwitchedBar, {}, container, { key }));
    const toolbar = page.getByRole("toolbar");
    await expect.element(toolbar).toHaveAttribute("data-placement", "inline");
    const former = toolbar.element();
    await userEvent.click(button("Switch layout"));
    await expect.element(toolbar).toHaveAttribute("data-placement", "floating");
    // The former root stays in the page as a plain element.
    expect(host.querySelector('[data-placement="inline"]')).toBe(former);
    const previous = button("Switch layout");
    previous.focus();
    button("Clear selection").focus();
    await userEvent.keyboard("{Enter}");
    await expect.poll(() => host.querySelector('[data-slot="action-bar-positioner"]')).toBeNull();
    expect(document.activeElement).toBe(previous);
  });
});
