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
import { afterEach, beforeEach, describe, expect, it, onTestFinished } from "vitest";
import { page, userEvent } from "vitest/browser";

import { nextTaskAfterFrame, pollFrames } from "../../fuse/test/animation-frames.ts";
import { saveFailure } from "../../fuse/test/failure-capture.ts";
import "../dist/styles.css";
import "../dist/themes.css";
import { AlertDialog } from "../src/alert-dialog";
import { Dialog } from "../src/dialog";
import { DropdownMenu } from "../src/dropdown-menu";
import { ListDetail } from "../src/list-detail";
import { Sheet } from "../src/sheet";
import { SkeletonReveal } from "../src/skeleton";
import { mountEffect } from "./mount";

/** 56rem at the 16px root font size the suite pins: the default `4xl` split. */
const SPLIT_PX = 56 * 16;

beforeEach(() => {
  document.documentElement.style.fontSize = "16px";
});

afterEach(async ({ task }) => {
  await saveFailure(task);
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
  RequestedEarlier: { open: Schema.Boolean },
  Confirmed: {},
  /** Opens the item and its cancel confirmation in one change, as a deep link does. */
  OpenedCancel: {},
});

const HarnessProps = Schema.Struct({
  width: Schema.Finite,
  initiallyOpen: Schema.Boolean,
  split: Schema.NullOr(Split),
  titled: Schema.Boolean,
  /** Styles the frame's wrapper, such as a transform. */
  around: Schema.NullOr(Schema.String),
  /** A `data-slot` the consumer gives the root in place of `list-detail`, or `null`. */
  rootSlot: Schema.NullOr(Schema.String),
  /** Keeps the alert open when it asks to close because its content moved. */
  keepsAlert: Schema.Boolean,
  /** Adds a trailing notice through the consumer's root builder. */
  trailingNotice: Schema.optional(Schema.Boolean),
  /** Ignores the automatic open and provides an opener outside the list. */
  manualOpen: Schema.optional(Schema.Boolean),
});

type HarnessOptions = typeof HarnessProps.Type;

const DEFAULTS: HarnessOptions = {
  width: SPLIT_PX,
  initiallyOpen: false,
  split: null,
  titled: true,
  around: null,
  rootSlot: null,
  keepsAlert: false,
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
    earlier: Schema.Boolean,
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
    earlier: false,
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
    RequestedEarlier: ($, { open }) => $.evolve({ earlier: () => open }),
    Confirmed: ($) => $.evolve({ confirm: () => false }),
    OpenedCancel: ($) => $.evolve({ open: () => true, confirm: () => true }),
  },
  view: (h, model) => {
    const props = h.props;
    const button = (label: string, message: typeof HarnessMessage.Type | undefined) =>
      message === undefined
        ? h.button.attr("type", "button").children(label)
        : h.button.attr("type", "button").on("click", message).children(label);
    // A dialog nested in each overlay of the detail, the same model state in each.
    const earlierNotes = () =>
      Dialog(h, {
        key: "earlier",
        props: { open: model.earlier },
        onEmit: {
          RequestedOpen: () => HarnessMessage.RequestedEarlier({ open: true }),
          RequestedClose: () => HarnessMessage.RequestedEarlier({ open: false }),
          Settled: () => undefined,
        },
        view: (earlier) =>
          h.div.children(
            earlier.trigger(h.button).children("Earlier notes"),
            earlier.content({}, earlier.title(h.h2).children("Earlier notes on order 4012"))
          ),
      });
    const listDetail = ListDetail(h, {
      props: { open: model.open, split: model.view ?? undefined },
      onEmit: {
        RequestedOpen: () => (props.manualOpen ? undefined : HarnessMessage.RequestedOpen()),
        RequestedClose: ({ reason }) => HarnessMessage.RequestedClose({ reason }),
      },
      view: (parts) => {
        const root = props.trailingNotice
          ? h.div.forward((node) => node.children(h.span.children("Draft saved")))
          : h.div;
        const styled = parts.root(root.class("flex-1"));
        return (props.rootSlot === null ? styled : styled.attr("data-slot", props.rootSlot)).children(
          parts
            .list(h.div)
            .children(
              button("Order 4012", HarnessMessage.OpenedItem()),
              button("Refresh", undefined),
              button("Search", HarnessMessage.SetView({ split: "never" })),
              button("Search order", HarnessMessage.SearchedOrder()),
              button("Cancel 4012", HarnessMessage.OpenedCancel()),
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
                RequestedClose: ({ reason }) =>
                  props.keepsAlert && reason === "focus-out"
                    ? undefined
                    : HarnessMessage.RequestedConfirm({ open: false }),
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
                    "Henrik Aasen gets no contract.",
                    earlierNotes()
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
                  note.content({}, note.title(h.h2).children("Note on order 4012"), earlierNotes())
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
                  history.panel({}, history.title(h.h2).children("History of order 4012"), earlierNotes())
                ),
            }),
            detail.close(h.button)?.children("Close details"),
          ])
        );
      },
    });
    const frame = h.div
      .attrs({
        "data-testid": "frame",
        style: `width: ${String(props.width)}px; height: 400px; display: flex`,
      })
      .children(listDetail);
    return h.div
      .attr("style", props.around ?? undefined)
      .children(props.manualOpen ? button("Open from outside", HarnessMessage.OpenedItem()) : null, frame);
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

const GhostMessage = UiSchema.TaggedEnum({ Requested: { open: Schema.Boolean }, Closed: {} });

/**
 * A ListDetail whose detail holds a loading SkeletonReveal around a dialog the model holds open,
 * so the dialog is drawn only in the skeleton's ghost, and with `outside` also beside the reveal.
 * It counts the dialog's close requests.
 */
const GhostDialog = Html.component({
  name: "ListDetailGhostDialog",
  props: Schema.Struct({ outside: Schema.Boolean }),
  model: Schema.Struct({ open: Schema.Boolean, closes: Schema.Finite }),
  message: GhostMessage,
}).make({
  init: () => ({ open: false, closes: 0 }),
  update: {
    Requested: ($, { open }) => $.evolve({ open: () => open }),
    Closed: ($) => $.evolve({ closes: (closes) => closes + 1 }),
  },
  view: (h, model) => {
    const note = (key: string) =>
      Dialog(h, {
        key,
        props: { open: true },
        onEmit: {
          RequestedOpen: () => undefined,
          RequestedClose: () => GhostMessage.Closed(),
          Settled: () => undefined,
        },
        view: (parts) => h.div.children(parts.content({}, parts.title(h.h2).children("Note"))),
      });
    return h.div
      .attr("style", `width: ${String(SPLIT_PX)}px; height: 400px; display: flex`)
      .attr("data-testid", "frame")
      .children(
        ListDetail(h, {
          props: { open: model.open },
          onEmit: {
            RequestedOpen: () => GhostMessage.Requested({ open: true }),
            RequestedClose: () => GhostMessage.Requested({ open: false }),
          },
          view: (parts) =>
            parts.root(h.div.class("flex-1")).children(
              parts.list(h.div).children(h.p.attr("data-testid", "closes").children(String(model.closes))),
              parts.detail({}, (detail) => [
                detail.title(h.h2).children("Henrik Aasen"),
                SkeletonReveal(h, { props: { loading: true }, label: "Henter", content: note("ghost") }),
                h.props.outside ? note("outside") : null,
              ])
            ),
        })
      );
  },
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

/** Hides or shows the root's parent, as a tab does its panel, past the size reports of that change. */
const setHidden = async (hidden: boolean): Promise<void> => {
  frameIn().style.display = hidden ? "none" : "flex";
  await nextTaskAfterFrame();
  await nextTaskAfterFrame();
};

const openState = (): string | null => page.getByTestId("open-state").element().textContent;

const complementary = () => page.getByRole("complementary");
const dialog = () => page.getByRole("dialog");

/** Waits two frames, past the frame a dialog that left returns focus on. */
const frames = () =>
  new Promise<void>((resolve) => requestAnimationFrame(() => requestAnimationFrame(() => resolve())));

describe("ListDetail", () => {
  it("follows the breakpoint when the consumer appends a child to the root", async () => {
    mount({ width: SPLIT_PX - 1, trailingNotice: true, initiallyOpen: true });
    await expect.element(page.getByText("Draft saved")).toBeInTheDocument();
    await expect
      .poll(() => frameIn().querySelector('[data-slot="list-detail"]')?.getAttribute("data-layout"))
      .toBe("overlay");
    await expect.element(page.getByRole("dialog", { name: "Henrik Aasen" })).toBeVisible();
  });

  it("forgets an ignored narrowing request once the split returns", async () => {
    mount({ manualOpen: true });
    await expect.element(complementary()).toBeVisible();
    named("textbox", "Comment").focus();

    resize(SPLIT_PX - 1);
    await expect.poll(() => complementary().elements()).toHaveLength(0);
    expect(dialog().elements()).toHaveLength(0);
    resize(SPLIT_PX);
    await expect.element(complementary()).toBeVisible();

    const opener = named("button", "Open from outside");
    opener.focus();
    resize(SPLIT_PX - 1);
    await expect.poll(() => complementary().elements()).toHaveLength(0);
    await userEvent.click(opener);
    await expect.element(dialog()).toBeVisible();
    await expect.poll(() => dialog().element().contains(document.activeElement)).toBe(true);
    await userEvent.keyboard("{Escape}");

    await expect.poll(() => dialog().elements()).toHaveLength(0);
    await expect.poll(() => document.activeElement?.textContent).toBe("Open from outside");
  });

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

  it("keeps the pane and the draft in it while hidden, and reads its width once shown", async () => {
    mount();
    await expect.element(complementary()).toBeVisible();
    await userEvent.fill(named("textbox", "Comment"), "Call back");

    await setHidden(true);

    // Focus was in the pane, which opens the Sheet when the root narrows. Hiding is no narrowing.
    expect(openState()).toBe("closed");
    await setHidden(false);
    await expect.element(page.getByRole("textbox", { name: "Comment" })).toHaveValue("Call back");

    await setHidden(true);
    resize(SPLIT_PX - 1);
    await setHidden(false);
    await expect.poll(() => complementary().elements()).toHaveLength(0);
    await userEvent.click(named("button", "Order 4012"));
    await expect.element(dialog()).toBeVisible();
  });

  describe("crossing the breakpoint", () => {
    it("keeps focus moved to the list when the pane takes over the detail", async () => {
      const { host } = mount({ width: SPLIT_PX - 1 });
      await userEvent.click(named("button", "Order 4012"));
      await expect.element(dialog()).toBeVisible();
      await userEvent.click(named("textbox", "Comment"));
      const refresh = named("button", "Refresh");

      // Focus a list control as soon as the pane has joined the page, before its delayed handoff.
      const moved = new Promise<void>((resolve) => {
        const observer = new MutationObserver(() => {
          if (host.querySelector("aside") === null) return;
          observer.disconnect();
          refresh.focus();
          resolve();
        });
        observer.observe(host, { childList: true, subtree: true });
        onTestFinished(() => observer.disconnect());
      });
      resize(SPLIT_PX);
      await moved;
      expect(document.activeElement).toBe(refresh);
      await frames();
      expect(document.activeElement).toBe(refresh);
    });

    it("keeps focus the app moves into the pane as it joins the page", async () => {
      const { host } = mount({ width: SPLIT_PX - 1 });
      await userEvent.click(named("button", "Order 4012"));
      await expect.element(dialog()).toBeVisible();
      await userEvent.click(named("textbox", "Comment"));

      // Focus the pane's comment field as soon as it takes focus, before the pane's delayed handoff.
      const moved = new Promise<HTMLInputElement>((resolve) => {
        const observer = new MutationObserver(() => {
          const comment = host.querySelector<HTMLInputElement>("aside input");
          if (comment === null) return;
          comment.focus();
          if (document.activeElement !== comment) return;
          observer.disconnect();
          resolve(comment);
        });
        observer.observe(host, { childList: true, subtree: true, attributes: true });
        onTestFinished(() => observer.disconnect());
      });
      resize(SPLIT_PX);
      const comment = await moved;
      await frames();
      await frames();
      expect(document.activeElement).toBe(comment);
    });

    it("keeps focus moved to the list after the dialog closes and before the pane joins the page", async () => {
      const { host } = mount({ width: SPLIT_PX - 1 });
      await userEvent.click(named("button", "Order 4012"));
      await expect.element(dialog()).toBeVisible();
      await userEvent.click(named("textbox", "Comment"));
      const refresh = named("button", "Refresh");

      // Focus a list control once the dialog has closed, while the pane is not yet in the page.
      let moved = false;
      const observer = new MutationObserver(() => {
        if (openState() !== "closed" || host.querySelector("aside") !== null) return;
        refresh.focus();
        moved = document.activeElement === refresh;
        if (moved) observer.disconnect();
      });
      observer.observe(host, { childList: true, subtree: true, characterData: true, attributes: true });
      onTestFinished(() => observer.disconnect());

      resize(SPLIT_PX);
      await expect.element(complementary()).toBeVisible();
      expect(moved).toBe(true);
      await frames();
      expect(document.activeElement).toBe(refresh);
    });

    it("moves focus to the pane when the root widens again after a narrowing opened the dialog", async () => {
      mount();
      await userEvent.click(named("button", "Order 4012"));
      await userEvent.click(named("textbox", "Comment"));
      resize(SPLIT_PX - 1);
      await expect.element(dialog()).toBeVisible();
      await userEvent.click(named("textbox", "Comment"));

      resize(SPLIT_PX);
      const pane = complementary();
      await expect.element(pane).toBeVisible();
      await frames();
      expect(document.activeElement).toBe(pane.element());
    });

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

    it("carries a focused pane into the dialog when the root narrows, under a slot the consumer renamed", async () => {
      mount({ rootSlot: "orders" });
      await expect.poll(() => frameIn().querySelector("[data-slot=orders]")).not.toBeNull();
      await userEvent.click(named("textbox", "Comment"));

      resize(SPLIT_PX - 1);

      const sheet = page.getByRole("dialog", { name: "Henrik Aasen" });
      await expect.element(sheet).toBeVisible();
      expect(openState()).toBe("open");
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
      // A narrowing opens the Sheet only while focus is in the detail, and a dialog takes focus
      // after it shows.
      await pollFrames(() => confirm.element().contains(document.activeElement), true);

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

    // The outer overlay's own close removes its body, and the dialog nested in it with that body,
    // so the nested one has asked to close by then, or the model reopens it with the outer.
    it.each([
      ["an alert dialog", "Cancel order", "alertdialog", "Cancel order 4012?"],
      ["a dialog", "Add note", "dialog", "Note on order 4012"],
      ["a sheet", "Order history", "dialog", "History of order 4012"],
    ] as const)(
      "closes a dialog nested in %s open in the pane when the root narrows",
      async (_case, trigger, role, name) => {
        mount();
        await userEvent.click(named("button", trigger));
        const outer = page.getByRole(role, { name });
        await expect.element(outer).toBeVisible();
        await userEvent.click(named("button", "Earlier notes"));
        const earlier = page.getByRole("dialog", { name: "Earlier notes on order 4012" });
        await expect.element(earlier).toBeVisible();
        await pollFrames(() => earlier.element().contains(document.activeElement), true);

        resize(SPLIT_PX - 1);

        await expect.element(page.getByRole("dialog", { name: "Henrik Aasen" })).toBeVisible();
        await frames();
        await frames();
        expect(outer.elements()).toHaveLength(0);
        expect(earlier.elements()).toHaveLength(0);
        await userEvent.click(named("button", trigger));
        await expect.element(outer).toBeVisible();
        await frames();
        expect(earlier.elements()).toHaveLength(0);
      }
    );

    // An outer overlay whose consumer ignores its close stays open, and the dialog nested in it
    // still asks, since it is mounted when the departing detail asks.
    it("closes a dialog nested in an alert dialog the consumer keeps open when the root narrows", async () => {
      mount({ keepsAlert: true });
      await userEvent.click(named("button", "Cancel order"));
      const outer = page.getByRole("alertdialog", { name: "Cancel order 4012?" });
      await expect.element(outer).toBeVisible();
      await userEvent.click(named("button", "Earlier notes"));
      const earlier = page.getByRole("dialog", { name: "Earlier notes on order 4012" });
      await expect.element(earlier).toBeVisible();
      await pollFrames(() => earlier.element().contains(document.activeElement), true);

      resize(SPLIT_PX - 1);

      await expect.element(page.getByRole("dialog", { name: "Henrik Aasen" })).toBeVisible();
      await frames();
      await frames();
      expect(outer.elements()).toHaveLength(1);
      expect(earlier.elements()).toHaveLength(0);
    });

    it.each([
      ["drawn only in a loading reveal's skeleton", false, "0"],
      ["drawn both in a loading reveal's skeleton and outside it", true, "1"],
    ] as const)(
      "asks once for each copy of a dialog %s that may open when the root narrows",
      async (_case, outside, closes) => {
        mountEffect((container, key) => BrowserHost.mount(GhostDialog, { outside }, container, { key }));
        await expect.element(complementary()).toBeVisible();
        await frames();

        resize(SPLIT_PX - 1);

        await expect.poll(() => complementary().elements()).toHaveLength(0);
        await frames();
        await frames();
        expect(page.getByTestId("closes").element().textContent).toBe(closes);
      }
    );

    it("keeps a dialog opened after a narrowing that opened no Sheet", async () => {
      mount();
      await userEvent.click(named("button", "Refresh"));
      resize(SPLIT_PX - 1);
      await expect.poll(() => complementary().elements()).toHaveLength(0);
      await frames();

      await userEvent.click(named("button", "Cancel 4012"));

      const confirm = page.getByRole("alertdialog", { name: "Cancel order 4012?" });
      await expect.element(confirm).toBeVisible();
      await frames();
      await frames();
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
