import * as Schema from "effect/Schema";
import * as BrowserHost from "effect/ui/html/BrowserHost";
import * as Html from "effect/ui/html/Html";
import * as UiSchema from "effect/ui/UiSchema";
import { describe, expect, it, onTestFinished, vi } from "vitest";
import { page, userEvent } from "vitest/browser";

import { expectFocusRing } from "../../fuse/test/assert-focus-ring.ts";
import { assertNoAxeViolations } from "../../fuse/test/axe.ts";
import { expectStateFill } from "../../fuse/test/forced-highlight.ts";
import { whileKeyHeld } from "../../fuse/test/key-hold.ts";
import { withForcedColors } from "../../fuse/test/media-emulation.ts";
import { fkasPrivate, stampTheme } from "../../fuse/test/theme-fixtures.ts";
import "../dist/styles.css";
import "../dist/themes.css";
import { Command, CommandCompositionError, CommandDialog } from "../src/command";
import type { CommandGroupedItem, CommandItem, CommandProps } from "../src/command";
import { CommandVirtualList } from "../src/command-virtual";
import { LocaleProvider } from "../src/locale-provider";
import { mountEffect } from "./mount";

// Expectations come from React Fuse's command.browser.test.tsx: the input and placeholder named from
// the dictionary, focus kept in the input when a row is pressed, filtering as the user types with the
// dictionary's empty message, the close hint's word, the arrows and Enter, a server's items kept
// unfiltered beside a status that stays mounted, a page opened from its trigger and named after the
// page, Backspace and Back going back a page, and the dialog: opened from its trigger, named from
// the dictionary, with no close button, closing on Escape from any page with focus back on the
// trigger, and the first match highlighted again on the next opening. A grouped list's groups are
// named by their labels, as in Base UI.

const HOME: ReadonlyArray<CommandItem> = [
  { value: "customers", label: "Customers", page: "customers" },
  { value: "invoices", label: "Open invoices" },
  { value: "reading", label: "Register meter reading" },
];

const CUSTOMERS: ReadonlyArray<CommandItem> = [
  { value: "ada", label: "Ada Lovelace" },
  { value: "grace", label: "Grace Hopper" },
];

const HOME_PAGE = { label: "Commands", items: HOME };

const PAGES = new Map([
  ["home", HOME_PAGE],
  ["customers", { label: "Customers", items: CUSTOMERS }],
]);

const AppMessage = UiSchema.TaggedEnum({
  Typed: { value: Schema.String },
  Ran: { value: Schema.String },
  Pushed: { page: Schema.String },
  Popped: {},
  Requested: { open: Schema.Boolean },
});

const AppModel = Schema.Struct({
  query: Schema.String,
  pages: Schema.Array(Schema.String),
  open: Schema.Boolean,
  ran: Schema.Array(Schema.String),
  /** How many times the dialog opened, which keys the palette so each opening starts fresh. */
  session: Schema.Finite,
});

const AppProps = Schema.Struct({
  /** `inline` draws the palette in the page, `dialog` in `CommandDialog`. */
  palette: Schema.Literals(["inline", "dialog"]),
  /** The dialog's `modal`, true when left out. */
  modal: Schema.optional(Schema.Boolean),
  /** Keep the popup in its ending state until the next opening. */
  holdExit: Schema.optional(Schema.Boolean),
  /** Whether the palette has a stack of pages. */
  paged: Schema.Boolean,
  /** `none` shows the items as given, as for a server's results, with a status line. */
  filter: Schema.Literals(["contains", "none"]),
  /** The locale of the palette's strings, or the nearest provider's. */
  locale: Schema.optional(Schema.Literals(["en-US", "nb-NO"])),
});

type AppProps = typeof AppProps.Type;

const App = Html.component({
  name: "CommandApp",
  props: AppProps,
  model: AppModel,
  message: AppMessage,
}).make({
  init: () => ({ query: "", pages: ["home"], open: false, ran: [], session: 0 }),
  update: {
    Typed: ($, { value }) => $.evolve({ query: () => value }),
    Ran: ($, { value }) => $.evolve({ ran: (ran) => [...ran, value] }),
    Pushed: ($, { page }) => $.evolve({ pages: (pages) => [...pages, page], query: () => "" }),
    Popped: ($) => $.evolve({ pages: (pages) => pages.slice(0, -1), query: () => "" }),
    // The palette's state is the consumer's, so each opening starts on the first page with an empty query.
    Requested: ($, { open }) =>
      $.evolve(
        open
          ? { open: () => true, pages: () => ["home"], query: () => "", session: (session) => session + 1 }
          : { open: () => false }
      ),
  },
  view: (h, model) => {
    const top = PAGES.get(model.pages.at(-1) ?? "home") ?? HOME_PAGE;
    const emit = {
      Updated: ({ value }: { readonly value: string }) => AppMessage.Typed({ value }),
      Picked: ({ value }: { readonly value: string }) => AppMessage.Ran({ value }),
      Pushed: ({ page }: { readonly page: string }) => AppMessage.Pushed({ page }),
      Popped: () => AppMessage.Popped(),
    };
    const key = `palette-${String(model.session)}`;
    const palette = h.props.paged
      ? Command(h, {
          key,
          props: {
            value: model.query,
            items: top.items,
            filter: h.props.filter,
            pages: model.pages,
            pageLabel: top.label,
            locale: h.props.locale,
          },
          onEmit: emit,
          view: (command) =>
            h.div.children(
              command.searchInput(),
              command.emptyMessage(),
              command
                .list(h.div)
                .children(
                  command.items.map((item) =>
                    item.page === undefined
                      ? command
                          .item({ element: h.div.key(item.value), value: item.value })
                          .children(item.label)
                      : command
                          .pageTrigger({ element: h.div.key(item.value), value: item.value })
                          .children(item.label)
                  )
                ),
              command.footer(h.div).children(command.navigateHint(), command.backHint(), command.closeHint())
            ),
        })
      : Command(h, {
          key,
          props: { value: model.query, items: HOME, filter: h.props.filter, locale: h.props.locale },
          onEmit: emit,
          view: (command) =>
            h.div.children(
              command.searchInput(),
              h.props.filter === "none"
                ? command
                    .status(h.div)
                    .children(model.query === "" ? null : `${String(HOME.length)} results for ${model.query}`)
                : null,
              command.emptyMessage(),
              command
                .list(h.div)
                .children(
                  command.items.map((item) =>
                    command.item({ element: h.div.key(item.value), value: item.value }).children(item.label)
                  )
                ),
              command.footer(h.div).children(command.navigateHint(), command.closeHint())
            ),
        });
    const ran = h.output.attr("aria-label", "Ran").children(model.ran.join(","));
    if (h.props.palette === "inline") return h.div.children(palette, ran);
    return h.div.children(
      CommandDialog(h, {
        props: { open: model.open, modal: h.props.modal, holdExit: h.props.holdExit },
        locale: h.props.locale,
        onEmit: {
          RequestedOpen: () => AppMessage.Requested({ open: true }),
          RequestedClose: () => AppMessage.Requested({ open: false }),
          Settled: () => undefined,
        },
        view: (dialog) =>
          h.div.children(dialog.trigger(h.button).children("Open palette"), dialog.content({}, palette)),
      }),
      ran
    );
  },
});

const mount = (props: Partial<AppProps> = {}) =>
  mountEffect((container, key) =>
    BrowserHost.mount(App, { palette: "inline", paged: false, filter: "contains", ...props }, container, {
      key,
    })
  );

const combobox = (name: string) => page.getByRole("combobox", { name, exact: true });

/** The text of the option the kit marks highlighted. */
const highlightedLabel = (): string | null =>
  page
    .getByRole("option")
    .elements()
    .find((option) => option.hasAttribute("data-highlighted"))?.textContent ?? null;

const ranText = () => page.getByRole("status", { name: "Ran" }).element().textContent;

describe("Command", () => {
  it("names its input and placeholder from the dictionary when no page names it", async () => {
    mount({ locale: "nb-NO" });
    const input = combobox("Søk etter kommandoer");
    await expect.element(input).toHaveAttribute("placeholder", "Skriv en kommando eller søk …");
  });

  it("takes the locale of the nearest LocaleProvider", async () => {
    const Provided = Html.component({
      name: "Provided",
      model: Schema.Struct({}),
      message: Schema.Never,
    }).make({
      init: () => ({}),
      update: ($) => $.model,
      view: (h) =>
        LocaleProvider(h, {
          props: { locale: "nb-NO" },
          view: () => App(h, { props: { palette: "inline", paged: false, filter: "contains" } }),
        }),
    });
    mountEffect((container, key) => BrowserHost.mount(Provided, {}, container, { key }));
    await expect.element(combobox("Søk etter kommandoer")).toBeInTheDocument();
  });

  it("keeps focus in the input when a row is clicked, and runs the row", async () => {
    mount();
    const input = combobox("Search commands");
    await userEvent.click(input);
    await userEvent.click(page.getByRole("option", { name: "Open invoices" }));
    await expect.element(input).toHaveFocus();
    await expect.poll(ranText).toBe("invoices");
    await expect.element(input).toHaveValue("");
  });

  it("runs the same row twice in a row, and a row whose value the query already spells", async () => {
    mount();
    const input = combobox("Search commands");
    await userEvent.click(input);
    await userEvent.click(page.getByRole("option", { name: "Open invoices" }));
    await userEvent.click(page.getByRole("option", { name: "Open invoices" }));
    await expect.poll(ranText).toBe("invoices,invoices");
    // The query equals the row's value, so the kit's pick changes no text.
    await userEvent.keyboard("invoices");
    await expect.poll(highlightedLabel).toBe("Open invoices");
    await userEvent.keyboard("{Enter}");
    await expect.poll(ranText).toBe("invoices,invoices,invoices");
  });

  it("filters as the user types and shows the dictionary's empty message when nothing matches", async () => {
    mount();
    await userEvent.click(combobox("Search commands"));
    await userEvent.keyboard("invoice");
    await expect
      .poll(() =>
        page
          .getByRole("option")
          .elements()
          .map((option) => option.textContent)
      )
      .toEqual(["Open invoices"]);
    await userEvent.keyboard("zz");
    await expect.element(page.getByText("No results.")).toBeInTheDocument();
    expect(page.getByRole("option").elements()).toHaveLength(0);
  });

  it("labels the close hint with the locale's close word", async () => {
    mount({ locale: "nb-NO" });
    await expect.element(page.getByText("Lukk")).toBeInTheDocument();
  });

  it("moves the highlight with the arrow keys and runs the highlighted row on Enter", async () => {
    mount();
    await userEvent.click(combobox("Search commands"));
    await expect.poll(highlightedLabel).toBe("Customers");
    await userEvent.keyboard("{ArrowDown}");
    await expect.poll(highlightedLabel).toBe("Open invoices");
    await userEvent.keyboard("{ArrowDown}");
    await expect.poll(highlightedLabel).toBe("Register meter reading");
    await userEvent.keyboard("{ArrowUp}");
    await expect.poll(highlightedLabel).toBe("Open invoices");
    await userEvent.keyboard("{Enter}");
    await expect.poll(ranText).toBe("invoices");
  });

  it("keeps a server's items unfiltered and announces the search's state from a status that stays mounted", async () => {
    mount({ filter: "none" });
    const status = page
      .getByRole("status")
      .elements()
      .find((region) => region.dataset.slot === "command-status");
    expect(status).toBeDefined();
    await userEvent.click(combobox("Search commands"));
    await userEvent.keyboard("zz");
    await expect.poll(() => page.getByRole("option").elements()).toHaveLength(3);
    await expect.poll(() => status?.textContent).toBe("3 results for zz");
    expect(status?.isConnected).toBe(true);
  });

  it("opens a page from its trigger, names the input after the page and goes back on Backspace", async () => {
    mount({ paged: true });
    const home = combobox("Commands");
    await userEvent.click(home);
    await expect.poll(highlightedLabel).toBe("Customers");
    await userEvent.keyboard("{Enter}");
    const customers = combobox("Customers");
    await expect.element(customers).toHaveFocus();
    await expect.poll(highlightedLabel).toBe("Ada Lovelace");
    await expect.element(page.getByText("Back")).toBeInTheDocument();
    await userEvent.keyboard("{Backspace}");
    await expect.element(combobox("Commands")).toHaveFocus();
    await expect.element(page.getByRole("button", { name: "Back" })).not.toBeInTheDocument();
  });

  it("stays on the page when a held Backspace clears its search, and goes back on a fresh press", async () => {
    mount({ paged: true });
    combobox("Commands").element().focus();
    await expect.poll(highlightedLabel).toBe("Customers");
    await userEvent.keyboard("{Enter}");
    const customers = combobox("Customers");
    await expect.element(customers).toHaveFocus();
    await userEvent.keyboard("a");
    await whileKeyHeld("Backspace", async (repeat) => {
      await expect.element(customers).toHaveValue("");
      await repeat();
      await repeat();
    });
    await expect.element(customers).toHaveFocus();
    await userEvent.keyboard("{Backspace}");
    await expect.element(combobox("Commands")).toHaveFocus();
  });

  it("ignores the repeats of the Enter that opened a page, and runs its first row on a fresh press", async () => {
    mount({ paged: true });
    combobox("Commands").element().focus();
    await expect.poll(highlightedLabel).toBe("Customers");
    await whileKeyHeld("Enter", async (repeat) => {
      await expect.element(combobox("Customers")).toHaveFocus();
      await expect.poll(highlightedLabel).toBe("Ada Lovelace");
      await repeat();
      await repeat();
    });
    // The fresh press is sent last, so a repeat that ran the row would come before it.
    await userEvent.keyboard("{Enter}");
    await expect.poll(ranText).not.toBe("");
    expect(ranText()).toBe("ada");
  });

  it("goes back a page from the Back button and returns focus to the input", async () => {
    mount({ paged: true });
    await userEvent.click(combobox("Commands"));
    await userEvent.click(page.getByRole("option", { name: "Customers" }));
    await userEvent.keyboard("{Tab}");
    const back = page.getByRole("button", { name: "Back" });
    await expect.element(back).toHaveFocus();
    await userEvent.keyboard("{Enter}");
    await expect.element(combobox("Commands")).toHaveFocus();
  });

  it("asks for the page below when Back is pressed, and not while drawing the page", async () => {
    const popped = vi.fn(() => undefined);
    const TwoPages = Html.component({
      name: "TwoPages",
      model: Schema.Struct({}),
      message: Schema.Never,
    }).make({
      init: () => ({}),
      update: ($) => $.model,
      view: (h) =>
        Command(h, {
          props: { value: "", items: CUSTOMERS, pages: ["home", "customers"], pageLabel: "Customers" },
          onEmit: {
            Updated: () => undefined,
            Picked: () => undefined,
            Pushed: () => undefined,
            Popped: popped,
          },
          view: (command) => h.div.children(command.searchInput(), command.list(h.div)),
        }),
    });
    mountEffect((container, key) => BrowserHost.mount(TwoPages, {}, container, { key }));
    const back = page.getByRole("button", { name: "Back" });
    await expect.element(back).toBeInTheDocument();
    expect(popped).not.toHaveBeenCalled();
    await userEvent.click(back);
    await expect.poll(() => popped.mock.calls.length).toBe(1);
  });

  it("keeps a typed query on Backspace, which only edits it", async () => {
    mount({ paged: true });
    await userEvent.click(combobox("Commands"));
    await userEvent.keyboard("{Enter}");
    await userEvent.keyboard("ad{Backspace}");
    await expect.element(combobox("Customers")).toHaveValue("a");
  });

  it("passes axe with a page open", async () => {
    mount({ paged: true });
    await userEvent.click(combobox("Commands"));
    await userEvent.keyboard("{Enter}");
    await expect.element(combobox("Customers")).toBeInTheDocument();
    await assertNoAxeViolations(document.body);
  });
});

describe("CommandDialog", () => {
  it("opens from its trigger, names the popup from the dictionary and draws no close button", async () => {
    mount({ palette: "dialog" });
    await userEvent.click(page.getByRole("button", { name: "Open palette" }));
    const dialog = page.getByRole("dialog", { name: "Command palette" });
    await expect.element(dialog).toBeInTheDocument();
    expect(dialog.getByRole("button").elements()).toHaveLength(0);
    await expect.element(combobox("Search commands")).toHaveFocus();
  });

  it("draws the scrim only while the dialog is modal, as Fuse's Dialog does", async () => {
    const modal = mount({ palette: "dialog" });
    await userEvent.click(page.getByRole("button", { name: "Open palette" }));
    await expect.element(page.getByRole("dialog")).toBeInTheDocument();
    expect(document.querySelectorAll('[data-slot="dialog-overlay"]')).toHaveLength(1);
    await modal.stop();
    mount({ palette: "dialog", modal: false });
    await userEvent.click(page.getByRole("button", { name: "Open palette" }));
    await expect.element(page.getByRole("dialog")).toBeInTheDocument();
    expect(document.querySelectorAll('[data-slot="dialog-overlay"]')).toHaveLength(0);
  });

  it("moves the highlight with the arrow keys and runs the row on Enter", async () => {
    mount({ palette: "dialog" });
    await userEvent.click(page.getByRole("button", { name: "Open palette" }));
    await expect.element(combobox("Search commands")).toHaveFocus();
    await expect.poll(highlightedLabel).toBe("Customers");
    await userEvent.keyboard("{ArrowDown}{ArrowDown}{ArrowUp}{Enter}");
    await expect.poll(ranText).toBe("invoices");
  });

  it("closes on Escape and returns focus to its trigger", async () => {
    mount({ palette: "dialog" });
    const trigger = page.getByRole("button", { name: "Open palette" });
    await userEvent.click(trigger);
    await expect.element(combobox("Search commands")).toHaveFocus();
    await userEvent.keyboard("{Escape}");
    await expect.element(page.getByRole("dialog")).not.toBeInTheDocument();
    await expect.element(trigger).toHaveFocus();
  });

  it("closes on Escape from a page above the first, and reopens on the first page", async () => {
    mount({ palette: "dialog", paged: true });
    const trigger = page.getByRole("button", { name: "Open palette" });
    await userEvent.click(trigger);
    await expect.element(combobox("Commands")).toHaveFocus();
    await userEvent.keyboard("{Enter}");
    await expect.element(combobox("Customers")).toHaveFocus();
    await userEvent.keyboard("{Escape}");
    await expect.element(page.getByRole("dialog")).not.toBeInTheDocument();
    await userEvent.click(trigger);
    await expect.element(combobox("Commands")).toHaveFocus();
  });

  it("highlights the first match again after the arrows moved it down before a close", async () => {
    mount({ palette: "dialog" });
    const trigger = page.getByRole("button", { name: "Open palette" });
    await userEvent.click(trigger);
    await expect.element(combobox("Search commands")).toHaveFocus();
    await expect.poll(highlightedLabel).toBe("Customers");
    await userEvent.keyboard("{ArrowDown}{ArrowDown}");
    await expect.poll(highlightedLabel).toBe("Register meter reading");
    await userEvent.keyboard("{Escape}");
    await expect.element(page.getByRole("dialog")).not.toBeInTheDocument();
    await userEvent.click(trigger);
    await expect.poll(highlightedLabel).toBe("Customers");
  });

  it("starts fresh on an opening that interrupts the close, when the palette is keyed by the opening", async () => {
    // Hold the exit through the kit. A CSS transition paused at the first ending style
    // can be replaced before the Escape command returns.
    mount({ palette: "dialog", holdExit: true });
    const trigger = page.getByRole("button", { name: "Open palette" });
    await userEvent.click(trigger);
    await expect.element(combobox("Search commands")).toHaveFocus();
    await userEvent.keyboard("{ArrowDown}{ArrowDown}");
    await expect.poll(highlightedLabel).toBe("Register meter reading");
    const closing = page.getByRole("dialog", { name: "Command palette" }).element();
    await userEvent.keyboard("{Escape}");
    await expect.poll(() => closing.hasAttribute("data-ending-style")).toBe(true);
    expect(closing.isConnected).toBe(true);
    // A DOM click, since the closing dialog's scrim still covers the trigger.
    const opener = trigger.element();
    if (!(opener instanceof HTMLElement)) throw new Error("expected the trigger button");
    opener.click();
    await expect.poll(() => closing.hasAttribute("data-open")).toBe(true);
    // The same popup: the opening kept it from its close.
    expect(page.getByRole("dialog").element()).toBe(closing);
    await expect.poll(highlightedLabel).toBe("Customers");
    await expect.element(combobox("Search commands")).toHaveFocus();
  });
});

describe("Command grouped", () => {
  const GROUPED: ReadonlyArray<CommandGroupedItem> = [
    { value: "new", label: "New customer", group: "Customers" },
    { value: "find", label: "Find customer", group: "Customers" },
    { value: "export", label: "Export readings", group: "Readings" },
  ];

  const GroupedMessage = UiSchema.TaggedEnum({ Typed: { value: Schema.String } });

  /** Customers, Readings, then Customers again: one group whose items are apart. */
  const INTERLEAVED: ReadonlyArray<CommandGroupedItem> = [
    { value: "new", label: "New customer", group: "Customers" },
    { value: "export", label: "Export readings", group: "Readings" },
    { value: "find", label: "Find customer", group: "Customers" },
  ];

  const Grouped = Html.component({
    name: "Grouped",
    props: Schema.Struct({ interleaved: Schema.Boolean }),
    model: Schema.Struct({ query: Schema.String }),
    message: GroupedMessage,
  }).make({
    init: () => ({ query: "" }),
    update: { Typed: ($, { value }) => $.evolve({ query: () => value }) },
    view: (h, model) =>
      Command(h, {
        props: { value: model.query, items: h.props.interleaved ? INTERLEAVED : GROUPED, grouped: true },
        onEmit: { Updated: ({ value }) => GroupedMessage.Typed({ value }), Picked: () => undefined },
        view: (command) =>
          h.div.children(
            command.searchInput(),
            command.list(h.div).children(
              command.itemGroups.map(({ group, items }) =>
                command.group({ element: h.div.key(group), group }).children(
                  command.groupLabel({ element: h.div, group }).children(group),
                  items.map((item) =>
                    command.item({ element: h.div.key(item.value), value: item.value }).children(item.label)
                  )
                )
              )
            )
          ),
      }),
  });

  it("names each group after its label, and drops a group with nothing left", async () => {
    mountEffect((container, key) => BrowserHost.mount(Grouped, { interleaved: false }, container, { key }));
    await expect.element(page.getByRole("group", { name: "Customers" })).toBeInTheDocument();
    await expect.element(page.getByRole("group", { name: "Readings" })).toBeInTheDocument();
    await userEvent.click(page.getByRole("combobox"));
    await userEvent.keyboard("export");
    await expect.element(page.getByRole("group", { name: "Customers" })).not.toBeInTheDocument();
  });

  it("draws a group whose items are apart once, where it first appears, and moves through it in that order", async () => {
    mountEffect((container, key) => BrowserHost.mount(Grouped, { interleaved: true }, container, { key }));
    const customers = page.getByRole("group", { name: "Customers" });
    await expect.element(customers).toBeInTheDocument();

    expect(page.getByRole("listbox").getByRole("group").elements()).toHaveLength(2);
    expect(
      customers
        .getByRole("option")
        .elements()
        .map((option) => option.textContent)
    ).toEqual(["New customer", "Find customer"]);
    await userEvent.click(page.getByRole("combobox"));
    await userEvent.keyboard("{ArrowDown}");
    await expect.poll(highlightedLabel).toBe("Find customer");
  });

  /** Draws `body`, or the message of the `CommandCompositionError` it throws while drawing. */
  const mountCaught = (body: (h: Html.H<never>) => ReturnType<typeof Command<never, CommandProps>>) => {
    const Caught = Html.component({ name: "Caught", model: Schema.Struct({}), message: Schema.Never }).make({
      init: () => ({}),
      update: ($) => $.model,
      view: (h) => {
        try {
          return body(h);
        } catch (error) {
          return h.output
            .attr("aria-label", "Caught")
            .children(error instanceof CommandCompositionError ? `${error.name}: ${error.message}` : "other");
        }
      },
    });
    mountEffect((container, key) => BrowserHost.mount(Caught, {}, container, { key }));
  };

  it.each([
    [
      "groups without `grouped`",
      (h: Html.H<never>) =>
        Command(h, {
          // @ts-expect-error -- the types reject a group on an item of a flat search
          props: { value: "", items: GROUPED },
          onEmit: { Updated: () => undefined, Picked: () => undefined },
          view: () => h.div,
        }),
      "Command received groups of items without `grouped`. Add `grouped` beside `items`, or pass a flat list.",
    ],
    [
      "`virtualized` beside `grouped`",
      (h: Html.H<never>) =>
        Command(h, {
          // @ts-expect-error -- the types reject `virtualized` beside `grouped`
          props: { value: "", items: GROUPED, grouped: true, virtualized: true },
          onEmit: { Updated: () => undefined, Picked: () => undefined },
          view: () => h.div,
        }),
      "Command received `virtualized` beside `grouped`, and a virtual list renders flat items only. Drop `grouped` and pass a flat list, or drop `virtualized`.",
    ],
    [
      "a virtual list on a search that is not virtualized",
      (h: Html.H<never>) =>
        Command(h, {
          props: { value: "", items: HOME },
          onEmit: { Updated: () => undefined, Picked: () => undefined },
          view: (command) => {
            try {
              return CommandVirtualList(h, {
                // @ts-expect-error -- the types reject the parts of a search that is not virtualized
                command,
                row: () => h.div,
              });
            } catch (error) {
              return h.output
                .attr("aria-label", "Caught")
                .children(
                  error instanceof CommandCompositionError ? `${error.name}: ${error.message}` : "other"
                );
            }
          },
        }),
      "CommandVirtualList must be used in a virtualized search. Add `virtualized` to the Command that holds the search.",
    ],
  ])("throws a named error for %s that a cast let past", async (_case, body, message) => {
    mountCaught(body);
    await expect
      .element(page.getByRole("status", { name: "Caught" }))
      .toHaveTextContent(`CommandCompositionError: ${message}`);
  });
});

// From React Fuse's command.browser.test.tsx: the field box rings for an input the consumer draws
// through its own element, and in forced-colors mode the highlighted row fills apart from a row of
// the same shape, whether the arrows or the pointer moved the highlight.
describe("Command focus ring and forced-colors highlight", () => {
  const SHORTCUTS: ReadonlyArray<CommandItem> = [
    { value: "bold", label: "Bold" },
    { value: "cold", label: "Cold" },
    { value: "hold", label: "Hold" },
  ];

  const ShortcutMessage = UiSchema.TaggedEnum({ Typed: { value: Schema.String } });

  const ShortcutProps = Schema.Struct({
    /** `parts` draws the field box from `inputGroup` and `input` on the consumer's builders. */
    input: Schema.Literals(["searchInput", "parts"]),
  });

  /** A Before button, then a palette whose rows each end in a shortcut drawn in key caps. */
  const Shortcuts = Html.component({
    name: "Shortcuts",
    props: ShortcutProps,
    model: Schema.Struct({ query: Schema.String }),
    message: ShortcutMessage,
  }).make({
    init: () => ({ query: "" }),
    update: { Typed: ($, { value }) => $.evolve({ query: () => value }) },
    view: (h, model) =>
      h.div.children(
        h.button.attr("type", "button").children("Before"),
        Command(h, {
          props: { value: model.query, items: SHORTCUTS, label: "Commands" },
          onEmit: { Updated: ({ value }) => ShortcutMessage.Typed({ value }), Picked: () => undefined },
          view: (command) =>
            h.div.children(
              h.props.input === "parts"
                ? command.inputGroup(h.div).children(command.input(h.input.attr("autocomplete", "off")))
                : command.searchInput(),
              command
                .list(h.div)
                .children(
                  command.items.map((item) =>
                    command
                      .item({ element: h.div.key(item.value), value: item.value })
                      .children(
                        item.label,
                        command
                          .shortcut(h.kbd)
                          .children(
                            command.key(h.kbd).children("⌘"),
                            command.key(h.kbd).children(item.label.charAt(0))
                          )
                      )
                  )
                )
            ),
        })
      ),
  });

  const mountShortcuts = (input: "searchInput" | "parts") => {
    const { host } = mountEffect((container, key) =>
      BrowserHost.mount(Shortcuts, { input }, container, { key })
    );
    stampTheme(host, fkasPrivate);
  };

  const option = (name: string): HTMLElement => {
    const row = page.getByRole("option", { name, exact: true }).element();
    if (!(row instanceof HTMLElement)) throw new Error(`expected an option named ${name}`);
    return row;
  };

  it("rings the field box of an input drawn through the consumer's own element on keyboard focus", async () => {
    mountShortcuts("parts");
    page.getByRole("button", { name: "Before" }).element().focus();
    await userEvent.keyboard("{Tab}");
    const input = combobox("Commands").element();
    expect(document.activeElement).toBe(input);
    const box = input.closest("[data-slot=command-input]");
    if (!(box instanceof HTMLElement)) throw new Error("expected the command's field box");
    expectFocusRing(box, "the field box rings for its custom input");
  });

  it("moves the fill to the row ArrowDown highlights, apart from the row it left", async () => {
    await withForcedColors("active", async () => {
      mountShortcuts("searchInput");
      combobox("Commands").element().focus();
      // The palette highlights its first row on its own, so the key press is what moves it.
      await vi.waitFor(() => expect(highlightedLabel()?.startsWith("Bold")).toBe(true));
      await userEvent.keyboard("{ArrowDown}");
      await vi.waitFor(() => expect(highlightedLabel()?.startsWith("Cold")).toBe(true));
      await expectStateFill(option("Cold"), option("Bold"), "keyboard-highlighted row");
    });
  });

  it("fills the row the pointer highlights, apart from its neighbor", async () => {
    await withForcedColors("active", async () => {
      mountShortcuts("searchInput");
      // Chromium reports zero movement on the first hover in a fresh frame. Start outside the list.
      await userEvent.hover(page.getByRole("button", { name: "Before" }));
      await userEvent.hover(option("Cold"));
      await vi.waitFor(() => expect(highlightedLabel()?.startsWith("Cold")).toBe(true));
      await expectStateFill(option("Cold"), option("Hold"), "pointer-highlighted row");
    });
  });
});

describe("Command shortcut at 200% text", () => {
  const WideMessage = UiSchema.TaggedEnum({ Typed: { value: Schema.String } });

  /** A palette in a 360px pane whose one row ends in a four-key shortcut. */
  const WideShortcut = Html.component({
    name: "WideShortcut",
    model: Schema.Struct({ query: Schema.String }),
    message: WideMessage,
  }).make({
    init: () => ({ query: "" }),
    update: { Typed: ($, { value }) => $.evolve({ query: () => value }) },
    view: (h, model) =>
      h.div.style({ width: "360px" }).children(
        Command(h, {
          props: { value: model.query, items: [{ value: "next", label: "Next page" }], label: "Commands" },
          onEmit: { Updated: ({ value }) => WideMessage.Typed({ value }), Picked: () => undefined },
          view: (command) =>
            h.div.children(
              command.searchInput(),
              command
                .list(h.div)
                .children(
                  command.items.map((item) =>
                    command
                      .item({ element: h.div.key(item.value), value: item.value })
                      .children(
                        item.label,
                        command
                          .shortcut(h.kbd)
                          .children(
                            ...["Ctrl", "Shift", "Alt", "Page Down"].map((key) =>
                              command.key(h.kbd).children(key)
                            )
                          )
                      )
                  )
                )
            ),
        })
      ),
  });

  it("wraps a shortcut wider than its row and keeps every key inside the row, at the row's end", async () => {
    // A 32px root font size is 200% text, since the row and its caps size in rem.
    document.documentElement.style.fontSize = "32px";
    onTestFinished(() => {
      document.documentElement.style.removeProperty("font-size");
    });
    const { host } = mountEffect((container, key) => BrowserHost.mount(WideShortcut, {}, container, { key }));
    stampTheme(host, fkasPrivate);
    const row = await page.getByRole("option", { name: "Next page", exact: true }).findElement();
    const keys = [...row.querySelectorAll("[data-slot=kbd]")];
    expect(keys).toHaveLength(4);
    // Oracle: the row's content box, the row's border box less its padding.
    const box = row.getBoundingClientRect();
    const style = getComputedStyle(row);
    const start = box.left + Number.parseFloat(style.paddingLeft);
    const end = box.right - Number.parseFloat(style.paddingRight);
    for (const key of keys) {
      const rect = key.getBoundingClientRect();
      expect(rect.left, key.textContent).toBeGreaterThanOrEqual(start);
      expect(rect.right, key.textContent).toBeLessThanOrEqual(end);
    }
    // The last key ends its line at the row's end.
    expect(keys.at(-1)?.getBoundingClientRect().right).toBeCloseTo(end, 0);
  });
});

describe("Command item label element", () => {
  const EMAIL = "accounts.receivable.department@nordic-energy-example.com";
  const LabelMessage = UiSchema.TaggedEnum({ Typed: { value: Schema.String } });

  /** A palette in a 200px pane whose one row wraps its label in the consumer's span. */
  const SpanLabel = Html.component({
    name: "SpanLabel",
    model: Schema.Struct({ query: Schema.String }),
    message: LabelMessage,
  }).make({
    init: () => ({ query: "" }),
    update: { Typed: ($, { value }) => $.evolve({ query: () => value }) },
    view: (h, model) =>
      h.div.style({ width: "200px" }).children(
        Command(h, {
          props: { value: model.query, items: [{ value: "billing", label: EMAIL }], label: "Commands" },
          onEmit: { Updated: ({ value }) => LabelMessage.Typed({ value }), Picked: () => undefined },
          view: (command) =>
            h.div.children(
              command.searchInput(),
              command
                .list(h.div)
                .children(
                  command.items.map((item) =>
                    command
                      .item({ element: h.div.key(item.value), value: item.value })
                      .children(h.span.children(item.label))
                  )
                )
            ),
        })
      ),
  });

  it("wraps an email the consumer puts in a span inside its row", async () => {
    const { host } = mountEffect((container, key) => BrowserHost.mount(SpanLabel, {}, container, { key }));
    stampTheme(host, fkasPrivate);
    const row = await page.getByRole("option", { name: EMAIL, exact: true }).findElement();
    const label = row.querySelector("span");
    if (label === null) throw new Error("expected the label span");
    // Oracle: the row's content box, its border box less its padding.
    const box = row.getBoundingClientRect();
    const style = getComputedStyle(row);
    const text = label.getBoundingClientRect();
    expect(text.left).toBeGreaterThanOrEqual(box.left + Number.parseFloat(style.paddingLeft));
    expect(text.right).toBeLessThanOrEqual(box.right - Number.parseFloat(style.paddingRight));
  });
});
