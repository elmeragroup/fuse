// ListDetail's two layouts and the changes between them. Unit under test: `ListDetail` and its
// parts, sized through the width of the root's parent. Oracles, from React Fuse's
// list-detail.browser.test.tsx: the documented breakpoint, Tailwind's `@4xl` container size of 56rem,
// measured as a container query measures it, in layout width with rem at the root font size; the
// complementary landmark and the dialog, each named by the title or else the detail's `aria-label`;
// and the documented layout rules, which keep the detail and focus where the user was.
import * as Schema from "effect/Schema";
import * as BrowserHost from "effect/ui/html/BrowserHost";
import * as Html from "effect/ui/html/Html";
import * as UiSchema from "effect/ui/UiSchema";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { page, userEvent } from "vitest/browser";

import "../dist/styles.css";
import "../dist/themes.css";
import { AlertDialog } from "../src/alert-dialog";
import { Dialog } from "../src/dialog";
import { DropdownMenu } from "../src/dropdown-menu";
import { ListDetail } from "../src/list-detail";
import { Sheet } from "../src/sheet";
import { mountEffect } from "./mount";

/** 56rem at the 16px root font size the suite pins: the default `4xl` split. */
const SPLIT_PX = 56 * 16;

beforeEach(() => {
  document.documentElement.style.fontSize = "16px";
});

afterEach(() => {
  document.documentElement.style.removeProperty("font-size");
});

const Split = Schema.Literals(["3xl", "4xl", "5xl", "never"]);

const HarnessMessage = UiSchema.TaggedEnum({
  OpenedItem: {},
  SearchedOrder: {},
  RequestedOpen: {},
  RequestedClose: { reason: Schema.String },
  SetView: { split: Split },
  SwitchedView: {},
  Resolved: {},
  RequestedMenu: { open: Schema.Boolean },
  RequestedConfirm: { open: Schema.Boolean },
  RequestedNote: { open: Schema.Boolean },
  RequestedHistory: { open: Schema.Boolean },
  Confirmed: {},
});

const HarnessProps = Schema.Struct({
  width: Schema.Finite,
  initiallyOpen: Schema.Boolean,
  split: Schema.NullOr(Split),
  titled: Schema.Boolean,
  /** Styles the frame's wrapper, such as a transform. */
  around: Schema.NullOr(Schema.String),
});

type HarnessOptions = typeof HarnessProps.Type;

const DEFAULTS: HarnessOptions = {
  width: SPLIT_PX,
  initiallyOpen: false,
  split: null,
  titled: true,
  around: null,
};

/**
 * A list with one item and the open item's detail, its open state and split held in the model as an
 * app holds them. Search shows the list as a wide table that never splits; Search order also opens
 * an item there in the same change, as a jump from a command palette does.
 */
const Harness = Html.component({
  name: "ListDetailHarness",
  props: HarnessProps,
  model: Schema.Struct({
    open: Schema.Boolean,
    view: Schema.NullOr(Split),
    resolved: Schema.Boolean,
    menu: Schema.Boolean,
    confirm: Schema.Boolean,
    note: Schema.Boolean,
    history: Schema.Boolean,
  }),
  message: HarnessMessage,
}).make({
  init: ({ props }) => ({
    open: props.initiallyOpen,
    view: props.split,
    resolved: false,
    menu: false,
    confirm: false,
    note: false,
    history: false,
  }),
  update: {
    OpenedItem: ($) => $.evolve({ open: () => true }),
    RequestedOpen: ($) => $.evolve({ open: () => true }),
    RequestedClose: ($) => $.evolve({ open: () => false }),
    SearchedOrder: ($) => $.evolve({ view: () => "never" as const, open: () => true }),
    SetView: ($, { split }) => $.evolve({ view: () => split }),
    SwitchedView: ($) => $.evolve({ view: (current) => (current === "never" ? "4xl" : "never") }),
    Resolved: ($) => $.evolve({ resolved: () => true }),
    RequestedMenu: ($, { open }) => $.evolve({ menu: () => open }),
    RequestedConfirm: ($, { open }) => $.evolve({ confirm: () => open }),
    RequestedNote: ($, { open }) => $.evolve({ note: () => open }),
    RequestedHistory: ($, { open }) => $.evolve({ history: () => open }),
    Confirmed: ($) => $.evolve({ confirm: () => false }),
  },
  view: (h, model) => {
    const props = h.props;
    const button = (label: string, message: typeof HarnessMessage.Type | undefined) =>
      message === undefined
        ? h.button.attr("type", "button").children(label)
        : h.button.attr("type", "button").on("click", message).children(label);
    const listDetail = ListDetail(h, {
      props: { open: model.open, split: model.view ?? undefined },
      onEmit: {
        RequestedOpen: () => HarnessMessage.RequestedOpen(),
        RequestedClose: ({ reason }) => HarnessMessage.RequestedClose({ reason }),
      },
      view: (parts) =>
        parts.root(h.div.class("flex-1")).children(
          parts
            .list(h.div)
            .children(
              button("Order 4012", HarnessMessage.OpenedItem()),
              button("Refresh", undefined),
              button("Search", HarnessMessage.SetView({ split: "never" })),
              button("Search order", HarnessMessage.SearchedOrder()),
              h.p.attr("data-testid", "open-state").children(model.open ? "open" : "closed")
            ),
          parts.detail({ "aria-label": "Order details" }, (detail) => [
            props.titled ? detail.title(h.h2).children("Henrik Aasen") : null,
            h.label.children("Comment", h.input),
            button("Switch view", HarnessMessage.SwitchedView()),
            model.resolved ? null : button("Resolve", HarnessMessage.Resolved()),
            DropdownMenu(h, {
              props: { open: model.menu, items: [{ value: "copy", label: "Copy order number" }] },
              onEmit: {
                RequestedOpen: () => HarnessMessage.RequestedMenu({ open: true }),
                RequestedClose: () => HarnessMessage.RequestedMenu({ open: false }),
                Picked: () => undefined,
                Highlighted: () => undefined,
                RequestedQuery: () => undefined,
                Settled: () => undefined,
              },
              view: (menu) =>
                h.div.children(
                  menu.trigger({ element: h.button }).children("More actions"),
                  menu.content({}, menu.item({ element: h.div, value: "copy" }).children("Copy order number"))
                ),
            }),
            AlertDialog(h, {
              key: "confirm",
              props: { open: model.confirm },
              onEmit: {
                RequestedOpen: () => HarnessMessage.RequestedConfirm({ open: true }),
                RequestedClose: () => HarnessMessage.RequestedConfirm({ open: false }),
                Settled: () => undefined,
              },
              view: (alert) =>
                h.div.children(
                  alert.trigger(h.button).children("Cancel order"),
                  alert.content(
                    {
                      title: "Cancel order 4012?",
                      actionLabel: "Cancel order",
                      cancelLabel: "Keep order",
                      onAction: HarnessMessage.Confirmed(),
                    },
                    "Henrik Aasen gets no contract."
                  )
                ),
            }),
            // The kit's function form of `onEmit`, where the alert above takes the record form.
            Dialog(h, {
              key: "note",
              props: { open: model.note },
              onEmit: (event) =>
                event._tag === "Settled"
                  ? undefined
                  : HarnessMessage.RequestedNote({ open: event._tag === "RequestedOpen" }),
              view: (note) =>
                h.div.children(
                  note.trigger(h.button).children("Add note"),
                  note.content({}, note.title(h.h2).children("Note on order 4012"))
                ),
            }),
            Sheet(h, {
              key: "history",
              props: { open: model.history },
              onEmit: {
                RequestedOpen: () => HarnessMessage.RequestedHistory({ open: true }),
                RequestedClose: () => HarnessMessage.RequestedHistory({ open: false }),
                Settled: () => undefined,
                Snapped: () => undefined,
              },
              view: (history) =>
                h.div.children(
                  history.trigger(h.button).children("Order history"),
                  history.panel({}, history.title(h.h2).children("History of order 4012"))
                ),
            }),
            detail.close(h.button)?.children("Close details"),
          ])
        ),
    });
    const frame = h.div
      .attrs({
        "data-testid": "frame",
        style: `width: ${String(props.width)}px; height: 400px; display: flex`,
      })
      .children(listDetail);
    return h.div.attr("style", props.around ?? undefined).children(frame);
  },
});

const mount = (options: Partial<HarnessOptions> = {}, parent?: ParentNode) =>
  mountEffect(
    (container, key) => BrowserHost.mount(Harness, { ...DEFAULTS, ...options }, container, { key }),
    parent
  );

const FixedMessage = UiSchema.TaggedEnum({ Requested: { open: Schema.Boolean } });

/** A root at a fixed width whose contents cannot resize it, so only the root font size moves the breakpoint. */
const FixedRoot = Html.component({
  name: "ListDetailFixedRoot",
  props: Schema.Struct({ width: Schema.Finite }),
  model: Schema.Struct({ open: Schema.Boolean }),
  message: FixedMessage,
}).make({
  init: () => ({ open: false }),
  update: { Requested: ($, { open }) => $.evolve({ open: () => open }) },
  view: (h, model) =>
    h.div.attr("style", `width: ${String(h.props.width)}px; height: 400px; display: flex`).children(
      ListDetail(h, {
        props: { open: model.open },
        onEmit: {
          RequestedOpen: () => FixedMessage.Requested({ open: true }),
          RequestedClose: () => FixedMessage.Requested({ open: false }),
        },
        view: (parts) =>
          parts.root(h.div.class("flex-1")).children(
            parts.list(h.div).children(
              h.button
                .attr("type", "button")
                .on("click", { _tag: "Requested", open: true } as const)
                .children("Order 4012")
            ),
            parts.detail({}, (detail) => [detail.title(h.h2).children("Henrik Aasen")])
          ),
      })
    ),
});

/**
 * Mounts the harness inside a shadow root that adopts the page's styles, as a host app embedding the
 * list in a web component does.
 */
const mountInShadowRoot = (mode: ShadowRootMode): ShadowRoot => {
  const host = document.createElement("div");
  document.body.append(host);
  const shadow = host.attachShadow({ mode });
  const styles = new CSSStyleSheet();
  styles.replaceSync(
    [...document.styleSheets].flatMap((sheet) => [...sheet.cssRules].map((rule) => rule.cssText)).join("\n")
  );
  shadow.adoptedStyleSheets = [styles];
  mount({}, shadow);
  return shadow;
};

const named = (role: "button" | "textbox", name: string): HTMLElement => {
  const element = page.getByRole(role, { name, exact: true }).element();
  if (!(element instanceof HTMLElement)) throw new Error(`expected the ${role} ${name}`);
  return element;
};

const frameIn = (root: ParentNode = document): HTMLElement => {
  const element = root.querySelector("[data-testid=frame]");
  if (!(element instanceof HTMLElement)) throw new Error("expected the frame");
  return element;
};

/**
 * Resizes the root's parent, which the root's container query follows, and lays the page out at
 * once, as the browser may before a size observer reports the change.
 */
const resize = (width: number, target: HTMLElement = frameIn()): void => {
  target.style.width = `${String(width)}px`;
  void target.offsetWidth;
};

const openState = (): string | null => page.getByTestId("open-state").element().textContent;

const complementary = () => page.getByRole("complementary");
const dialog = () => page.getByRole("dialog");

/** Waits two frames, past the frame a dialog that left returns focus on. */
const frames = () =>
  new Promise<void>((resolve) => requestAnimationFrame(() => requestAnimationFrame(() => resolve())));

describe("ListDetail", () => {
  it("shows the detail as a complementary pane named by its title from the breakpoint", async () => {
    mount();

    await expect.element(page.getByRole("complementary", { name: "Henrik Aasen" })).toBeVisible();
    expect(dialog().elements()).toHaveLength(0);
    // The Sheet's close has nothing to close beside the list.
    expect(page.getByRole("button", { name: "Close details" }).elements()).toHaveLength(0);
  });

  it("names the pane by the detail's aria-label while no title is drawn", async () => {
    mount({ titled: false });

    await expect.element(page.getByRole("complementary", { name: "Order details" })).toBeVisible();
  });

  it("opens the detail in a dialog named by its title below the breakpoint, and closes it", async () => {
    mount({ width: SPLIT_PX - 1 });
    await expect.poll(() => complementary().elements()).toHaveLength(0);
    expect(dialog().elements()).toHaveLength(0);

    await userEvent.click(named("button", "Order 4012"));
    await expect.element(page.getByRole("dialog", { name: "Henrik Aasen" })).toBeVisible();

    await userEvent.click(named("button", "Close details"));
    await expect.poll(() => dialog().elements()).toHaveLength(0);
    expect(openState()).toBe("closed");

    await userEvent.click(named("button", "Order 4012"));
    await expect.element(dialog()).toBeVisible();
    await userEvent.keyboard("{Escape}");
    await expect.poll(() => dialog().elements()).toHaveLength(0);
    expect(openState()).toBe("closed");
  });

  it("names the dialog by the detail's aria-label while no title is drawn", async () => {
    mount({ width: SPLIT_PX - 1, titled: false, initiallyOpen: true });

    await expect.element(page.getByRole("dialog", { name: "Order details" })).toBeVisible();
  });

  it("keeps the detail in a dialog at every width with split never", async () => {
    mount({ width: SPLIT_PX * 2, split: "never", initiallyOpen: true });

    await expect.element(page.getByRole("dialog", { name: "Henrik Aasen" })).toBeVisible();
    expect(complementary().elements()).toHaveLength(0);
  });

  it("measures the root's layout width, not its transformed width", async () => {
    // 895px wide, drawn 1074px wide: a container query reads the layout width, below 56rem.
    mount({
      width: SPLIT_PX - 1,
      initiallyOpen: true,
      around: "transform: scale(1.2); transform-origin: 0 0",
    });

    await expect.element(page.getByRole("dialog", { name: "Henrik Aasen" })).toBeVisible();
    expect(openState()).toBe("open");
  });

  it("follows a root font size change at an unchanged width", async () => {
    mountEffect((container, key) =>
      BrowserHost.mount(FixedRoot, { width: SPLIT_PX + 54 }, container, { key })
    );
    await expect.element(complementary()).toBeVisible();
    await frames();

    // 950px is below 56rem once a rem is 20px.
    document.documentElement.style.fontSize = "20px";

    await expect.poll(() => complementary().elements()).toHaveLength(0);
    await userEvent.click(named("button", "Order 4012"));
    await expect.element(page.getByRole("dialog", { name: "Henrik Aasen" })).toBeVisible();
  });

  it("leaves focus that moved on while the dialog closed where it went", async () => {
    mount({ width: SPLIT_PX - 1 });
    await userEvent.click(named("button", "Order 4012"));
    await expect.element(dialog()).toBeVisible();

    await userEvent.click(named("button", "Close details"));
    const refresh = named("button", "Refresh");
    refresh.focus();

    await expect.poll(() => dialog().elements()).toHaveLength(0);
    expect(document.activeElement).toBe(refresh);
  });

  describe("crossing the breakpoint", () => {
    it("moves an open dialog's focus to the pane when the root widens", async () => {
      mount({ width: SPLIT_PX - 1 });
      await userEvent.click(named("button", "Order 4012"));
      await expect.element(dialog()).toBeVisible();
      await userEvent.click(named("textbox", "Comment"));

      resize(SPLIT_PX);

      const pane = page.getByRole("complementary", { name: "Henrik Aasen" });
      await expect.element(pane).toBeVisible();
      expect(dialog().elements()).toHaveLength(0);
      await expect.poll(() => document.activeElement).toBe(pane.element());
      // The pane took over the open item, so the model closes the Sheet.
      expect(openState()).toBe("closed");
    });

    it("carries a focused pane into the dialog when the root narrows", async () => {
      mount();
      await userEvent.click(named("textbox", "Comment"));
      expect(openState()).toBe("closed");

      resize(SPLIT_PX - 1);

      const sheet = page.getByRole("dialog", { name: "Henrik Aasen" });
      await expect.element(sheet).toBeVisible();
      expect(openState()).toBe("open");
      await expect.poll(() => sheet.element().contains(document.activeElement)).toBe(true);
    });

    it("returns focus to the list item a narrowing-opened dialog took over when it closes", async () => {
      mount();
      await userEvent.click(named("button", "Order 4012"));
      await userEvent.click(named("textbox", "Comment"));
      resize(SPLIT_PX - 1);
      await expect.element(page.getByRole("dialog", { name: "Henrik Aasen" })).toBeVisible();

      await userEvent.keyboard("{Escape}");

      await expect.poll(() => dialog().elements()).toHaveLength(0);
      await expect.poll(() => document.activeElement).toBe(named("button", "Order 4012"));
    });

    it("keeps the list when the root narrows after a focused detail control was removed", async () => {
      mount();
      await userEvent.click(named("button", "Resolve"));
      await expect.poll(() => page.getByRole("button", { name: "Resolve" }).elements()).toHaveLength(0);
      const refresh = named("button", "Refresh");
      await userEvent.click(refresh);

      resize(SPLIT_PX - 1);

      await expect.poll(() => complementary().elements()).toHaveLength(0);
      expect(dialog().elements()).toHaveLength(0);
      expect(document.activeElement).toBe(refresh);
    });

    it("keeps the list when the root narrows while focus is in it", async () => {
      mount();
      await userEvent.click(named("button", "Order 4012"));
      // Beside the list the pane shows the item, so the Sheet stays closed.
      await expect.poll(openState).toBe("closed");

      resize(SPLIT_PX - 1);

      await expect.poll(() => complementary().elements()).toHaveLength(0);
      expect(dialog().elements()).toHaveLength(0);
      expect(document.activeElement).toBe(named("button", "Order 4012"));
    });
  });

  describe("focus in the detail's popups and shadow roots", () => {
    it("carries a pane whose menu has focus into the dialog when the root narrows", async () => {
      mount();
      await userEvent.click(named("button", "More actions"));
      await expect.element(page.getByRole("menu")).toBeVisible();
      await userEvent.keyboard("{ArrowDown}");
      await expect.poll(() => document.activeElement?.getAttribute("role")).toBe("menuitem");

      resize(SPLIT_PX - 1);

      const sheet = page.getByRole("dialog", { name: "Henrik Aasen" });
      await expect.element(sheet).toBeVisible();
      expect(openState()).toBe("open");
      await expect.poll(() => sheet.element().contains(document.activeElement)).toBe(true);
    });

    it("moves focus from the dialog's menu to the pane when the root widens", async () => {
      mount({ width: SPLIT_PX - 1 });
      await userEvent.click(named("button", "Order 4012"));
      await expect.element(dialog()).toBeVisible();
      await userEvent.click(named("button", "More actions"));
      await expect.element(page.getByRole("menu")).toBeVisible();
      await userEvent.keyboard("{ArrowDown}");
      await expect.poll(() => document.activeElement?.getAttribute("role")).toBe("menuitem");

      resize(SPLIT_PX);

      const pane = page.getByRole("complementary", { name: "Henrik Aasen" });
      await expect.element(pane).toBeVisible();
      await expect.poll(() => document.activeElement).toBe(pane.element());
    });

    it.each([
      ["an alert dialog", "Cancel order", "alertdialog", "Cancel order 4012?"],
      ["a dialog", "Add note", "dialog", "Note on order 4012"],
      ["a sheet", "Order history", "dialog", "History of order 4012"],
    ] as const)(
      "moves focus from %s nested in the Sheet to the pane when the root widens",
      async (_case, trigger, role, name) => {
        mount({ width: SPLIT_PX - 1 });
        await userEvent.click(named("button", "Order 4012"));
        await expect.element(page.getByRole("dialog", { name: "Henrik Aasen" })).toBeVisible();
        await userEvent.click(named("button", trigger));
        const nested = page.getByRole(role, { name });
        await expect.element(nested).toBeVisible();
        await expect.poll(() => nested.element().contains(document.activeElement)).toBe(true);

        resize(SPLIT_PX);

        const pane = page.getByRole("complementary", { name: "Henrik Aasen" });
        await expect.element(pane).toBeVisible();
        await expect.poll(() => document.activeElement).toBe(pane.element());
        // Past the frames a late restoration would land in, focus stays on the pane, and the nested
        // overlay's model closed with the Sheet, so one press opens it again.
        await frames();
        await frames();
        expect(document.activeElement).toBe(pane.element());
        expect(page.getByRole(role, { name }).elements()).toHaveLength(0);
        await userEvent.click(named("button", trigger));
        await expect.element(nested).toBeVisible();
      }
    );

    it("closes a dialog open in the pane when the root narrows, as the pane leaves", async () => {
      mount();
      await userEvent.click(named("button", "Cancel order"));
      const confirm = page.getByRole("alertdialog", { name: "Cancel order 4012?" });
      await expect.element(confirm).toBeVisible();

      resize(SPLIT_PX - 1);

      const sheet = page.getByRole("dialog", { name: "Henrik Aasen" });
      await expect.element(sheet).toBeVisible();
      await expect.poll(() => sheet.element().contains(document.activeElement)).toBe(true);
      await frames();
      await frames();
      expect(page.getByRole("alertdialog").elements()).toHaveLength(0);
      await userEvent.click(named("button", "Cancel order"));
      await expect.element(confirm).toBeVisible();
    });

    it.each(["open", "closed"] as const)(
      "carries a focused pane into the dialog inside a %s shadow root",
      async (mode) => {
        const shadow = mountInShadowRoot(mode);
        await expect.poll(() => shadow.querySelector("aside")).not.toBeNull();
        const comment = shadow.querySelector("aside")?.querySelector("input");
        if (!(comment instanceof HTMLInputElement)) throw new Error("expected the pane's comment field");
        comment.focus();
        expect(shadow.activeElement).toBe(comment);

        resize(SPLIT_PX - 1, frameIn(shadow));

        const sheet = () => shadow.querySelector("[role=dialog]");
        await expect.poll(sheet).not.toBeNull();
        expect(sheet()?.getAttribute("aria-labelledby")).toBe(shadow.querySelector("h2")?.id);
        expect(shadow.querySelector("aside")).toBeNull();
        await expect.poll(() => sheet()?.contains(shadow.activeElement) === true).toBe(true);
      }
    );
  });

  describe("changing split", () => {
    it("opens no dialog for an item the pane showed when the list stops splitting", async () => {
      mount();
      await userEvent.click(named("button", "Order 4012"));
      await expect.element(complementary()).toBeVisible();

      await userEvent.click(named("button", "Search"));

      await expect.poll(() => complementary().elements()).toHaveLength(0);
      expect(dialog().elements()).toHaveLength(0);
      expect(openState()).toBe("closed");
    });

    it("opens the dialog for an item opened in the same change that stops the split", async () => {
      mount();
      await expect.element(complementary()).toBeVisible();

      await userEvent.click(named("button", "Search order"));

      await expect.element(page.getByRole("dialog", { name: "Henrik Aasen" })).toBeVisible();
    });

    it("carries a focused pane into the dialog when the list stops splitting", async () => {
      mount();

      await userEvent.click(named("button", "Switch view"));

      const sheet = page.getByRole("dialog", { name: "Henrik Aasen" });
      await expect.element(sheet).toBeVisible();
      await expect.poll(() => sheet.element().contains(document.activeElement)).toBe(true);
    });

    it("moves an open dialog's focus to the pane when the list starts splitting", async () => {
      mount({ split: "never", initiallyOpen: true });
      await expect.element(dialog()).toBeVisible();

      await userEvent.click(named("button", "Switch view"));

      const pane = page.getByRole("complementary", { name: "Henrik Aasen" });
      await expect.element(pane).toBeVisible();
      await expect.poll(() => document.activeElement).toBe(pane.element());
    });
  });
});
