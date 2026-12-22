/**
 * Fuse's Command for Effect UI: a palette that searches a list of commands, on the kit's
 * `Autocomplete` drawn inline, with Fuse's command recipe, InputGroup and Kbd, and
 * `CommandDialog`, which draws it as a modal on Fuse's Dialog.
 *
 * **Compatibility with React Fuse**
 *
 * - Kit shape: the kit has no Command module, so this one is built as the kit builds its own. React
 *   Fuse's Command is Base UI's Autocomplete, always open with its list inline, and the kit's
 *   `Autocomplete` with `inline` is the same widget, "as in a command palette", so the search is
 *   that kit call, and `Command` returns it inside its `LocaleReader`. Its `ListNavigation` moves
 *   the highlight, its matchers filter, and focus stays in the input while
 *   `aria-activedescendant` names the highlighted row. The consumer's model owns the query, the
 *   page stack and the dialog's open state. `Updated` asks for a new query, `Picked` reports a row
 *   run with a click or Enter, `Pushed` and `Popped` ask for a page to go on or off the stack, and
 *   `Highlighted` reports the highlight.
 * - Parts and their `data-slot`: `inputGroup` is `command-input`, the InputGroup field box, and
 *   `input` is its `input-group-control`, the combobox. `searchInput` draws both with the search
 *   icon, or `back` on a page above the first, as React Fuse's `Command.Input` does. `addon` is
 *   `input-group-addon`, `back` is `command-back`, `list` is `command-list`, `empty` is
 *   `command-empty`, which `emptyMessage` draws with the dictionary's message, `status` is
 *   `command-status`, `group` is `command-group`, `groupLabel` is
 *   `command-label`, `item` is `command-item`, `pageTrigger` is `command-page-trigger` with its
 *   chevron, `shortcut` is `command-shortcut`, `key` is `kbd`, `footer` is `command-footer` and
 *   `hint` is `command-hint`. `navigateHint`, `selectHint`, `closeHint` and `backHint` are React
 *   Fuse's key hint presets. `CommandDialog`'s `trigger` is `command-trigger`, and its `content`
 *   draws `dialog-portal`, `dialog-overlay` and `command-content`. The parts named after the
 *   kit's, `inputGroup`, `input`, `list`, `item`, `group`, `groupLabel`, `empty` and `status`, keep
 *   the kit's signatures. The grouped items are `itemGroups`, since the kit's `groups` holds its
 *   own records.
 * - Strings: the input's name is `label`, else the page's `pageLabel`, else `command.inputLabel`
 *   in the locale; its placeholder, the empty message, the hints and the dialog's name come from
 *   the `command` dictionary, and the close hint from the overlays' `close` word, as in React Fuse.
 *   The locale is the `locale` option, else the nearest `LocaleProvider`'s, else `en-US`, and the
 *   search filters in it.
 * - Keys: the arrow keys move the highlight and wrap, Enter runs the highlighted row, Escape closes
 *   `CommandDialog` from any page, and Backspace in the empty input on a page above the first asks
 *   for the page below, unless an input method is composing text. A held Backspace asks at most
 *   once, and not when it cleared the text first. The first match stays
 *   highlighted (`autoHighlight: "always"`), and the highlight stays when the pointer leaves the
 *   list (`keepHighlight: true`). A held Enter runs only the row its first press chose, so it
 *   cannot run a row of the page or the dialog it opened.
 * - Pointer: the first move onto a row highlights it, as in Base UI. The guard on the list
 *   counts a move straight into the list and keeps the highlight in place when the list opens
 *   or scrolls under a resting pointer.
 * - Pages: with `pages`, the palette has a stack, the consumer's, and `pageTrigger`, `back` and
 *   `backHint` exist. The consumer draws the top page's items and passes its `pageLabel`. The
 *   input stays mounted from page to page, so it keeps focus, and takes it back when the top page
 *   changes while focus is elsewhere, as after `back`.
 * - Top layer: `CommandDialog` is Fuse's Dialog, a manual popover in the top layer. Focus moves
 *   into it on open and returns to the trigger on close.
 *
 * **Composition rules**
 *
 * React Fuse throws a `CommandCompositionError` for a tree that cannot work. Here the types reject
 * them: a part outside a Root does not exist; `pageTrigger`, `back` and `backHint` exist only with
 * `pages`; `grouped` takes items that each name their `group`, a flat search takes none;
 * `virtualized` is not allowed beside `grouped`; and a virtualized search has no `list` part, so
 * its rows are drawn by `CommandVirtualList`, which takes only a virtualized search's parts. Each
 * mode, with or without `pages` and virtualized or not, binds its own handlers and parts, so props
 * typed so that `pages` or `virtualized` may go either way, `CommandProps` among them, match no
 * mode. What a cast gets past the types throws a `CommandCompositionError` with React Fuse's
 * message: items that disagree with `grouped`, `virtualized` beside `grouped`, and
 * `CommandVirtualList` on a search that is not virtualized. A virtualized search built through a
 * cast still has no `list` part, since the parts are built for the mode the props hold, so React
 * Fuse's `virtualized-list-without-render` is a type error only.
 *
 * **Decided differences from React Fuse**
 *
 * - The query, the stack and the dialog's open state are the consumer's, so there is no
 *   `defaultValue`, `defaultPages` or `defaultOpen`. React Fuse resets an uncontrolled query and
 *   stack when the dialog closes; here the consumer resets its own on `RequestedOpen`. The
 *   highlight resets with the dialog, since closing unmounts the search. An opening that interrupts
 *   the close animation keeps the popup and the search in it, so the highlight stays where it was.
 *   To start that opening fresh too, as React Fuse does, give `Command` a `key` the consumer
 *   advances on `RequestedOpen`: the search mounts anew, and its input takes focus as it mounts.
 * - No `Command.Page` part: the consumer draws the top page's search with its `items` and
 *   `pageLabel`, so the input stays mounted across pages, where React Fuse mounts a page's input
 *   and focuses it.
 * - Items are `{ value, label }` records, as the kit's, with `group` for a grouped search and
 *   `page` for a row that opens a page. A grouped search draws each group once, where it first
 *   appears, with all its items, so a group's items need not be next to each other. React Fuse
 *   takes any item with `itemToStringValue`, and groups of items. A row runs through `Picked`, not
 *   an `onClick` on the row, and a page trigger asks for its page through `Pushed`, which the
 *   consumer may ignore, where React Fuse's `preventDefault()` keeps it closed.
 * - `filter` names a matcher, or `"none"` for results the consumer filtered, as the kit's, where
 *   React Fuse takes a function or `null`.
 * - The Dialog is a separate `CommandDialog` around the palette, as Fuse's Dialog for Effect UI, so
 *   `Command.Trigger` outside a Root cannot happen. Its scrim and popup are Fuse's Dialog's.
 * - A consumer's `keydown` handler does not get the repeats of an Enter held in the input, because
 *   the kit has no way to refuse a key. React Fuse's `onKeyDown` still gets them.
 * - The kit names the highlighted row from the input alone, where Base UI also writes
 *   `aria-activedescendant` on the inline listbox. The input carries no `data-popup-open` or
 *   `data-pressed`, which Base UI writes for an inline list and no Fuse class reads, and there is
 *   no hidden input: the kit's input is the form control.
 * - `addon` is Fuse's `InputGroup.Addon`, which takes a mount of Fuse's for its click, so its
 *   builder carries no mount of its own, as InputGroup records.
 */
import { LocalizedStringFormatter } from "@internationalized/string";
import * as Schema from "effect/Schema";
import type * as Component from "effect/ui/Component";
import type * as Html from "effect/ui/html/Html";
import { Autocomplete as KitAutocomplete, makeAutocompleteFilter } from "effect/ui/kit";
import type { AutocompleteFilterMode, AutocompleteItem } from "effect/ui/kit";
import * as UiSchema from "effect/ui/UiSchema";
import * as View from "effect/ui/View";

import { commandVariants } from "@elmeragroup/fuse-core/components/command/command-variants";
import { commandStrings } from "@elmeragroup/fuse-core/components/command/intl/index";
import { overlayCloseStrings } from "@elmeragroup/fuse-core/components/overlay/intl/index";
import { menuGroupLabelClass } from "@elmeragroup/fuse-core/components/overlay/menu-row-classes";
import type { SupportedLocale } from "@elmeragroup/fuse-core/intl/supported-locale";
import { cn } from "@elmeragroup/fuse-core/styles/cn";
import { commandListShellClass } from "@elmeragroup/fuse-core/styles/inner-corner/command";

import { ArrowLeft, CaretRight, MagnifyingGlass } from "./icons";
import { InputGroup } from "./input-group";
import { CommandPageKeys } from "./internal/command-page-keys";
import { AddonFocus, drawInputGroupRoot } from "./internal/input-group-root";
import { DEFAULT_LOCALE, makeLocaleReader } from "./internal/locale-reader";
import { StillPointerGuard } from "./internal/still-pointer-guard";
import { attributed, styled } from "./internal/styled";
import type { TagBuilder } from "./internal/styled";
import { Kbd, KbdGroup } from "./kbd";

const LocaleReader = makeLocaleReader("Command");

export { CommandDialog } from "./internal/command-dialog";
export type { CommandDialogContentOptions, CommandDialogParts } from "./internal/command-dialog";

const slots = commandVariants();

/**
 * One command of a palette.
 *
 * - `value`: what identifies it, in `Picked` and `Highlighted`. Unique among the items.
 * - `label`: the text the search matches.
 * - `disabled`: the row can be highlighted but not run.
 * - `page`: the page a `pageTrigger` row asks for, in a palette with `pages`.
 */
export type CommandItem = {
  readonly value: string;
  readonly label: string;
  readonly disabled?: boolean | undefined;
  readonly page?: string | undefined;
};

/** One command of a `grouped` palette: a `CommandItem` with the `group` it is drawn in. */
export type CommandGroupedItem = CommandItem & { readonly group: string };

/** Any item a palette holds, grouped or not. */
type AnyItem = CommandItem & { readonly group?: string | undefined };

/** What `Command` emits. */
export const CommandEvents = UiSchema.TaggedEnum({
  /** Asks for the query to be `value`. */
  Updated: { value: Schema.String },
  /** Reports that the row with `value` ran, from a click or Enter. */
  Picked: { value: Schema.String },
  /** Asks for `page` to go on top of the stack, from a `pageTrigger` row. */
  Pushed: { page: Schema.String },
  /** Asks for the top page to come off the stack, from `back` or Backspace in the empty input. */
  Popped: {},
  /** Reports the highlighted row, `null` and `-1` for none. */
  Highlighted: { value: Schema.NullOr(Schema.String), index: Schema.Finite },
});

/** What `Command` emits. */
export type CommandEvents = typeof CommandEvents.Type;

type CommandEvent<Tag extends CommandEvents["_tag"]> = Extract<CommandEvents, { readonly _tag: Tag }>;

/** The props every search takes. */
type CommandSearchProps = {
  /** The query. The search only asks, with `Updated`. */
  readonly value: string;
  /** How the query matches the labels: `"contains"` when left out, or `"none"` to show every item. */
  readonly filter?: AutocompleteFilterMode | undefined;
  /** Whether the first match is highlighted: `"always"` when left out, as in React Fuse. */
  readonly autoHighlight?: boolean | "always" | undefined;
  /** Whether the highlight stays when the pointer leaves the list. `true` when left out. */
  readonly keepHighlight?: boolean | undefined;
  /** Whether the pointer highlights the row it is over. `true` when left out. */
  readonly highlightItemOnHover?: boolean | undefined;
  /** Whether the arrow keys go past the ends of the list and around. `true` when left out. */
  readonly loopFocus?: boolean | undefined;
  /** The input's name, over the page's `pageLabel` and the dictionary's. */
  readonly label?: string | undefined;
  /** The input's placeholder, over the dictionary's. */
  readonly placeholder?: string | undefined;
  /** The locale of the strings and the filter, over the nearest `LocaleProvider`'s. */
  readonly locale?: SupportedLocale | undefined;
};

/** A flat search, with no groups, that draws every row with `list`. */
type CommandFlatProps = {
  readonly grouped?: false | undefined;
  /** The commands, in the order they are drawn. */
  readonly items: ReadonlyArray<CommandItem & { readonly group?: undefined }>;
  readonly virtualized?: false | undefined;
};

/** A grouped search, whose items each name their group. A virtual list draws flat items only. */
type CommandGroupedProps = {
  readonly grouped: true;
  /** The commands, in the order they are drawn, each with its `group`. */
  readonly items: ReadonlyArray<CommandGroupedItem>;
  readonly virtualized?: false | undefined;
};

/** A flat search that draws only the rows in view, by `CommandVirtualList`, for thousands of items. */
type CommandVirtualProps = {
  readonly grouped?: false | undefined;
  /** The commands, in the order they are drawn. */
  readonly items: ReadonlyArray<CommandItem & { readonly group?: undefined }>;
  readonly virtualized: true;
};

/** A palette with a stack of pages. */
type CommandStackProps = {
  /** The page ids from the first page to the one on top. The search only asks, with `Pushed` and `Popped`. */
  readonly pages: ReadonlyArray<string>;
  /** The top page's name, which names the input unless `label` does. */
  readonly pageLabel?: string | undefined;
};

/** A palette without pages. */
type CommandNoStackProps = { readonly pages?: undefined; readonly pageLabel?: undefined };

/**
 * The props of a `Command`: the search's, a flat, grouped or virtualized list, and a stack of pages
 * or none. `Command` takes props of one mode: a type that leaves `pages` or `virtualized` open, such
 * as `CommandProps` itself or `virtualized: boolean`, has no handlers or parts it could bind.
 */
export type CommandProps = CommandSearchProps &
  (CommandFlatProps | CommandGroupedProps | CommandVirtualProps) &
  (CommandStackProps | CommandNoStackProps);

/** The type of the field `K` of props `P`, `undefined` for a field the props leave out. */
type FieldOf<P, K extends string> = K extends keyof P ? P[K] : undefined;

/** `true` for props with `pages`, `false` for props without, `never` for a type that allows both. */
type IsPaged<P> = [FieldOf<P, "pages">] extends [ReadonlyArray<string>]
  ? true
  : [FieldOf<P, "pages">] extends [undefined]
    ? false
    : never;

/** `true` for a virtualized search, `false` for one that is not, `never` for a type that allows both. */
type IsVirtual<P> = [FieldOf<P, "virtualized">] extends [true]
  ? true
  : [FieldOf<P, "virtualized">] extends [false | undefined]
    ? false
    : never;

/** The handlers every palette takes. */
type CommandSearchEmit<Msg> = {
  readonly Updated: (event: CommandEvent<"Updated">) => Msg | undefined;
  readonly Picked: (event: CommandEvent<"Picked">) => Msg | undefined;
  readonly Highlighted?: ((event: CommandEvent<"Highlighted">) => Msg | undefined) | undefined;
};

/** The handlers a palette with `pages` also takes. */
type CommandStackEmit<Msg> = {
  readonly Pushed: (event: CommandEvent<"Pushed">) => Msg | undefined;
  readonly Popped: (event: CommandEvent<"Popped">) => Msg | undefined;
};

/** The handlers of the events a palette sends: `Pushed` and `Popped` only with `pages`. */
export type CommandEmit<Msg, Paged extends boolean> = [Paged] extends [true]
  ? CommandSearchEmit<Msg> & CommandStackEmit<Msg>
  : [Paged] extends [false]
    ? CommandSearchEmit<Msg>
    : never;

type KitParts = Component.Headless.Parts<typeof KitAutocomplete>;

/** Options for `searchInput`. */
export type CommandSearchInputOptions = {
  /** Classes for the field box, merged after its recipe. */
  readonly class?: string | undefined;
};

/** Options for a key hint preset. */
export type CommandHintOptions = {
  /** The hint's label, in place of the dictionary's. */
  readonly label?: string | undefined;
};

/** The parts of every palette. */
type CommandBaseParts<Msg> = {
  /** The filtered items to draw, in order, as the consumer passed them, each group's together. */
  readonly items: ReadonlyArray<AnyItem>;
  /**
   * The filtered items split by `group`, in the order each group first appears, dropping groups
   * with nothing left. The kit's `groups` holds its own item records, so this has a name of its own.
   */
  readonly itemGroups: ReadonlyArray<{ readonly group: string; readonly items: ReadonlyArray<AnyItem> }>;
  /** The value of the highlighted row, or `null`. */
  readonly highlighted: string | null;
  /** Whether no item matches. */
  readonly listEmpty: boolean;
  /** The consumer's `h.div`, drawn as the InputGroup field box around the input. */
  readonly inputGroup: KitParts["inputGroup"];
  /** The consumer's `h.input`, drawn as the combobox, named and with its placeholder. */
  readonly input: KitParts["input"];
  /** The field box, the input and `addons`, or the search icon, or `back` on a page above the first. */
  readonly searchInput: <const C extends ReadonlyArray<View.Input<Msg, unknown>>>(
    options?: CommandSearchInputOptions,
    ...addons: C
  ) => TagBuilder<Msg, View.Requirements<C[number]>, "div">;
  /** The consumer's `h.div`, drawn as an InputGroup addon rail at its leading edge. */
  readonly addon: <R = never>(element: TagBuilder<Msg, R, "div">) => TagBuilder<Msg, R, "div">;
  /**
   * The consumer's `h.div`, drawn as the message shown while no item matches. Its children drop
   * while the list has items. `emptyMessage` draws it with the dictionary's message.
   */
  readonly empty: KitParts["empty"];
  /** The `empty` part on an `h.div`, with `command.empty` in the locale, as React Fuse's default. */
  readonly emptyMessage: () => TagBuilder<Msg, never, "div">;
  /** The consumer's `h.div`, drawn as a polite live region for the search's state. */
  readonly status: KitParts["status"];
  /** The consumer's `h.div`, drawn around the rows of `group`. */
  readonly group: KitParts["group"];
  /** The consumer's `h.div`, drawn as the visible name of `group`. */
  readonly groupLabel: KitParts["groupLabel"];
  /**
   * The consumer's `h.div`, drawn as the row of `value`, which runs it on a click or Enter.
   *
   * A direct child element without a `data-slot`, such as a `h.span` around the label, wraps as
   * label text when the row is narrow, as a `Span` or `Text` does. Give a part that must stay whole,
   * such as a trailing id or count, `shrink-0`.
   */
  readonly item: KitParts["item"];
  /** The consumer's `h.kbd`, drawn as a row's keyboard shortcut at the row's end, `aria-hidden`. */
  readonly shortcut: <R = never>(element: TagBuilder<Msg, R, "kbd">) => TagBuilder<Msg, R, "kbd">;
  /** The consumer's `h.kbd`, drawn as one key cap. */
  readonly key: <R = never>(element: TagBuilder<Msg, R, "kbd">) => TagBuilder<Msg, R, "kbd">;
  /** The consumer's `h.div`, drawn as the strip of key hints under the list. */
  readonly footer: <R = never>(element: TagBuilder<Msg, R, "div">) => TagBuilder<Msg, R, "div">;
  /** The consumer's `h.span`, drawn as one key hint, `aria-hidden`. */
  readonly hint: <R = never>(element: TagBuilder<Msg, R, "span">) => TagBuilder<Msg, R, "span">;
  /** The hint for the arrow keys. */
  readonly navigateHint: (options?: CommandHintOptions) => TagBuilder<Msg, never, "span">;
  /** The hint for Enter. */
  readonly selectHint: (options?: CommandHintOptions) => TagBuilder<Msg, never, "span">;
  /** The hint for Escape, labeled with the overlays' `close` word. */
  readonly closeHint: (options?: CommandHintOptions) => TagBuilder<Msg, never, "span">;
};

/** The `list` part of a search that draws every row. */
type CommandListPart = {
  /** The consumer's `h.div`, drawn as the scrolling listbox of rows. */
  readonly list: KitParts["list"];
};

/** The `virtual` part of a virtualized search, which `CommandVirtualList` draws. */
type CommandVirtualPart = { readonly virtual: CommandVirtualSource };

/** What a virtualized search hands `CommandVirtualList`. */
export type CommandVirtualSource = {
  /** The kit's list part, which `CommandVirtualList` draws with its own. */
  readonly kitList: KitParts["list"];
  /** The class `list` would draw. */
  readonly listClass: string;
  /** The index of the highlighted row among `items`, or `-1`. */
  readonly highlightedIndex: number;
};

/** The parts of a palette with a stack. */
type CommandStackParts<Msg> = {
  /** The page ids, from the first to the one on top. */
  readonly pages: ReadonlyArray<string>;
  /** Whether a page lies below the one on top. */
  readonly canGoBack: boolean;
  /** The consumer's `h.div`, drawn as the row of `value` that asks for its item's `page`, with a chevron. */
  readonly pageTrigger: <R = never>(options: {
    readonly element: TagBuilder<Msg, R, "div">;
    readonly value: string;
  }) => TagBuilder<Msg, R, "div">;
  /** The consumer's `h.button`, drawn as the button that goes back a page, or `undefined` on the first. */
  readonly back: <R = never>(
    element: TagBuilder<Msg, R, "button">
  ) => TagBuilder<Msg, R, "button"> | undefined;
  /** The hint for Backspace, or `undefined` on the first page. */
  readonly backHint: (options?: CommandHintOptions) => TagBuilder<Msg, never, "span"> | undefined;
};

/**
 * The parts a palette gives its `view`. `pageTrigger`, `back` and `backHint` come with `pages`, and
 * `list` with a search that is not virtualized. A virtualized one hands `virtual` to
 * `CommandVirtualList` instead.
 *
 * @template Msg - The message the palette's view sends.
 * @template P - The palette's props, of one mode.
 */
export type CommandParts<Msg, P extends CommandProps> = CommandBaseParts<Msg> &
  ([IsPaged<P>] extends [true] ? CommandStackParts<Msg> : unknown) &
  ([IsVirtual<P>] extends [true] ? CommandVirtualPart : CommandListPart);

/**
 * Options for a palette of one mode: its props, the handlers that mode sends to, and a `view` over
 * that mode's parts. Over a union of props it is the union of each mode's options, so props whose
 * type leaves the mode open match none of them.
 *
 * @template Msg - The message the palette's view sends.
 * @template P - The palette's props.
 * @template RV - What the view requires.
 */
export type CommandOptions<Msg, P extends CommandProps, RV> = P extends unknown
  ? [IsPaged<P>] extends [never]
    ? never
    : [IsVirtual<P>] extends [never]
      ? never
      : {
          /** The palette's identity among its parent's children. */
          readonly key?: string | undefined;
          readonly props: P;
          readonly onEmit: CommandEmit<Msg, IsPaged<P>>;
          readonly view: (parts: CommandParts<Msg, P>) => View.Content<NoInfer<Msg>, RV>;
        }
  : never;

/** Any mode's options, as `Command` reads them before it narrows on the props. */
type CommandModeOptions<Msg, RV> = {
  readonly key?: string | undefined;
  readonly props: CommandProps;
  readonly onEmit: CommandSearchEmit<Msg> & Partial<CommandStackEmit<Msg>>;
  readonly view: (parts: never) => View.Content<Msg, RV>;
};

/**
 * The error a palette throws for props that a cast let past its types, with React Fuse's messages:
 * items that disagree with `grouped`, `virtualized` beside `grouped`, and `CommandVirtualList` on a
 * search that is not virtualized.
 */
export class CommandCompositionError extends Error {
  override readonly name = "CommandCompositionError";
  readonly _tag = "CommandCompositionError" as const;
}

/**
 * Throws for `virtualized` beside `grouped`, and for items that disagree with `grouped`, reading
 * the first item, as React Fuse does.
 */
const assertGrouping = (props: CommandProps): void => {
  // Read as plain flags: the types already exclude the pair, which only a cast can pass.
  const flags: { readonly grouped?: boolean | undefined; readonly virtualized?: boolean | undefined } = props;
  if (flags.grouped === true && flags.virtualized === true)
    throw new CommandCompositionError(
      "Command received `virtualized` beside `grouped`, and a virtual list renders flat items only. Drop `grouped` and pass a flat list, or drop `virtualized`."
    );
  const first = props.items[0];
  if (first === undefined) return;
  if (first.group !== undefined && props.grouped !== true)
    throw new CommandCompositionError(
      "Command received groups of items without `grouped`. Add `grouped` beside `items`, or pass a flat list."
    );
  if (first.group === undefined && props.grouped === true)
    throw new CommandCompositionError(
      "Command received `grouped` with a flat list of items. Pass groups, each with its own `items`, or drop `grouped`."
    );
};

/**
 * What starts each kit item's label. The kit emits a pick only as a change of the input's text to
 * the picked label, and emits nothing when the text already equals it. A text input's value never
 * holds a line feed, so a label that starts with one always differs from the query, and every pick
 * of a row is reported, even of a row whose value the user typed.
 */
const PICK_MARK = "\n";

/** The kit's item for the consumer's: its label is the mark and the value, which a pick reports. */
const kitItem = (item: AnyItem): AutocompleteItem => ({
  value: item.value,
  label: PICK_MARK + item.value,
  disabled: item.disabled,
  group: item.group,
});

/**
 * The items with each group's together, the groups in the order they first appear and each group's
 * items in their own order, so a group that comes back later in the list is still one group.
 */
const byGroup = (items: ReadonlyArray<AnyItem>): ReadonlyArray<AnyItem> => {
  const runs = new Map<string | undefined, Array<AnyItem>>();
  for (const item of items) {
    const run = runs.get(item.group);
    if (run === undefined) runs.set(item.group, [item]);
    else run.push(item);
  }
  return [...runs.values()].flat();
};

/** Splits filtered items into runs of one group, as the kit's `groups` does. */
const groupsOf = (items: ReadonlyArray<AnyItem>) => {
  const groups: Array<{ group: string; items: Array<AnyItem> }> = [];
  for (const item of items) {
    const last = groups.at(-1);
    if (last !== undefined && last.group === item.group) last.items.push(item);
    else groups.push({ group: item.group ?? "", items: [item] });
  }
  return groups;
};

/**
 * Fuse's command palette: the kit's inline `Autocomplete` drawn with Fuse's recipes. It returns the
 * `LocaleReader` around the kit call, so adding or dropping `props.locale` keeps the search.
 *
 * @template Msg - The message the palette's view sends.
 * @template P - The palette's props.
 * @template RV - What the view requires.
 * @param h - The consumer's view helper.
 * @param options - The props, the event handlers and a `view` over the parts.
 * @returns The `LocaleReader` around the kit autocomplete.
 */
export const Command = <Msg, const P extends CommandProps, RV = never>(
  h: Html.H<Msg>,
  options: CommandOptions<Msg, P, RV> & { readonly props: P }
) => {
  // One mode's options, read without the mode: the view is called once, below, with that mode's
  // parts.
  const loose: CommandModeOptions<Msg, RV> = options;
  const { props, key, onEmit } = loose;
  assertGrouping(props);
  // `CommandOptions` binds `Pushed` and `Popped` to props that hold `pages`, so a palette with
  // `pages` has both.
  const { Pushed, Popped } = onEmit;
  const stackEmit: CommandStackEmit<Msg> | undefined =
    props.pages === undefined || Pushed === undefined || Popped === undefined
      ? undefined
      : { Pushed, Popped };
  const pages: ReadonlyArray<string> = props.pages ?? [];
  const canGoBack = pages.length > 1;
  const byValue = new Map(props.items.map((item) => [item.value, item]));
  // The rows and the highlight follow the drawn groups.
  const listed = props.grouped === true ? byGroup(props.items) : props.items;
  const draw = (locale: SupportedLocale) => {
    const strings = new LocalizedStringFormatter(locale, commandStrings);
    const closeStrings = new LocalizedStringFormatter(locale, overlayCloseStrings);
    const matcher = makeAutocompleteFilter(locale);
    const filter = props.filter ?? "contains";
    const filtered =
      filter === "none" ? listed : listed.filter((item) => matcher[filter](item.label, props.value));
    return KitAutocomplete<Msg, RV>(h, {
      key,
      props: {
        open: false,
        inline: true,
        value: props.value,
        items: listed.map(kitItem),
        filteredItems: filtered.map(kitItem),
        autoHighlight: props.autoHighlight ?? "always",
        keepHighlight: props.keepHighlight ?? true,
        highlightItemOnHover: props.highlightItemOnHover,
        loopFocus: props.loopFocus,
        virtualized: props.virtualized === true,
        locale,
      },
      onEmit: {
        RequestedOpen: () => undefined,
        RequestedClose: () => undefined,
        Settled: () => undefined,
        // A pick asks for the picked item's label, which is its value here, and the query stays.
        Updated: ({ reason, value }) => {
          if (reason !== "item-press") return onEmit.Updated(CommandEvents.Updated({ value }));
          const picked = value.slice(PICK_MARK.length);
          const page = byValue.get(picked)?.page;
          return page === undefined || stackEmit === undefined
            ? onEmit.Picked(CommandEvents.Picked({ value: picked }))
            : stackEmit.Pushed(CommandEvents.Pushed({ page }));
        },
        Highlighted: ({ index, value }) => onEmit.Highlighted?.(CommandEvents.Highlighted({ index, value })),
      },
      view: (search) =>
        StillPointerGuard(h, {
          view: (still) =>
            // One owner takes the addons' click on the search's field box, as InputGroup's Root does.
            AddonFocus(h, {
              view: (focus) =>
                CommandPageKeys(h, {
                  props: { canGoBack, queryEmpty: props.value === "", top: pages.at(-1) ?? "" },
                  onEmit: { Popped: () => stackEmit?.Popped(CommandEvents.Popped()) },
                  view: (pageKeys) => {
                    const items = search.items.flatMap((item) => byValue.get(item.value) ?? []);
                    const keyCap = <R>(element: TagBuilder<Msg, R, "kbd">) => Kbd<Msg, R>(h, { element });
                    const hint = <R>(element: TagBuilder<Msg, R, "span">) =>
                      styled(element, slots.hint(), { "data-slot": "command-hint", "aria-hidden": "true" });
                    const keyHint = (keys: ReadonlyArray<string>, label: string) =>
                      hint(h.span).children(
                        ...keys.map((cap) => keyCap(h.kbd).children(cap)),
                        h.span.children(label)
                      );
                    const back = <R>(element: TagBuilder<Msg, R, "button">) =>
                      canGoBack
                        ? InputGroup.Button<Msg, R>(h, {
                            size: "icon-sm",
                            // The press goes out as the page keys' `Popped` event, as Backspace's does.
                            element: pageKeys.back(
                              element.attrs({
                                "data-slot": "command-back",
                                "aria-label": strings.format("back"),
                              })
                            ),
                          }).children(ArrowLeft(h))
                        : undefined;
                    const addon = <R>(element: TagBuilder<Msg, R, "div">) =>
                      InputGroup.Addon<Msg, R>(element);
                    const inputGroup: KitParts["inputGroup"] = (element) =>
                      search.inputGroup(
                        focus.root(
                          styled(drawInputGroupRoot(element), slots.input(), { "data-slot": "command-input" })
                        )
                      );
                    const input: KitParts["input"] = (element) =>
                      search.input(
                        pageKeys.heldEnter(
                          pageKeys.input(
                            InputGroup.Control(
                              attributed(element, {
                                "aria-label": props.label ?? props.pageLabel ?? strings.format("inputLabel"),
                                placeholder: props.placeholder ?? strings.format("placeholder"),
                              })
                            )
                          )
                        )
                      );
                    const slottedItem = (slot: string): KitParts["item"] =>
                      View.wrapPart(search.item, (options) =>
                        search.item({
                          ...options,
                          element: styled(options.element, slots.item(), { "data-slot": slot }),
                        })
                      );
                    const item = slottedItem("command-item");
                    const pageItem = slottedItem("command-page-trigger");
                    // Built only for a search that draws every row; a virtualized one gets `virtual`.
                    const listParts = (): CommandListPart => ({
                      list: (element) =>
                        search.list(
                          styled(still.root(element), cn(slots.list(), commandListShellClass), {
                            "data-slot": "command-list",
                          })
                        ),
                    });
                    const virtualParts = (): CommandVirtualPart => ({
                      virtual: {
                        kitList: (element) => search.list(still.root(element)),
                        listClass: cn(slots.list(), commandListShellClass),
                        highlightedIndex: items.findIndex((entry) => entry.value === search.highlighted),
                      },
                    });
                    const empty: KitParts["empty"] = (element) =>
                      search.empty(styled(element, slots.empty(), { "data-slot": "command-empty" }));
                    const status: KitParts["status"] = (element) =>
                      search.status(styled(element, slots.status(), { "data-slot": "command-status" }));
                    const group: KitParts["group"] = View.wrapPart(search.group, (options) =>
                      search.group({
                        ...options,
                        element: styled(options.element, "", { "data-slot": "command-group" }),
                      })
                    );
                    const groupLabel: KitParts["groupLabel"] = View.wrapPart(search.groupLabel, (options) =>
                      search.groupLabel({
                        ...options,
                        element: styled(options.element, menuGroupLabelClass, {
                          "data-slot": "command-label",
                        }),
                      })
                    );
                    const base: CommandBaseParts<Msg> = {
                      items,
                      itemGroups: groupsOf(items),
                      highlighted: search.highlighted,
                      listEmpty: search.listEmpty,
                      inputGroup,
                      input,
                      addon,
                      searchInput: (inputOptions = {}, ...addons) =>
                        inputGroup(h.div.class(inputOptions.class)).children(
                          input(h.input),
                          ...(addons.length > 0
                            ? addons
                            : [addon(h.div).children(back(h.button) ?? MagnifyingGlass(h))])
                        ),
                      empty,
                      emptyMessage: () => empty(h.div).children(strings.format("empty")),
                      status,
                      group,
                      groupLabel,
                      item,
                      shortcut: (element) =>
                        styled(KbdGroup(h, { element }), slots.shortcut(), {
                          "data-slot": "command-shortcut",
                          "aria-hidden": "true",
                        }),
                      key: keyCap,
                      footer: (element) => styled(element, slots.footer(), { "data-slot": "command-footer" }),
                      hint,
                      navigateHint: (hintOptions = {}) =>
                        keyHint(["↑", "↓"], hintOptions.label ?? strings.format("navigate")),
                      selectHint: (hintOptions = {}) =>
                        keyHint(["↵"], hintOptions.label ?? strings.format("select")),
                      closeHint: (hintOptions = {}) =>
                        keyHint(["Esc"], hintOptions.label ?? closeStrings.format("close")),
                    };
                    // Built only for a palette with `pages`.
                    const stackParts = (): CommandStackParts<Msg> => ({
                      pages,
                      canGoBack,
                      back,
                      pageTrigger: ({ element, value }) =>
                        pageItem({ element, value }).forward((node) =>
                          node.children(CaretRight(h, { element: h.svg.class(slots.trailing()) }))
                        ),
                      backHint: (hintOptions = {}) =>
                        canGoBack ? keyHint(["⌫"], hintOptions.label ?? strings.format("back")) : undefined,
                    });
                    // Narrowed on the props: the list parts of a virtualized search or of one that
                    // draws every row, and the stack's parts only with `pages`.
                    const listed =
                      props.virtualized === true
                        ? { ...base, ...virtualParts() }
                        : { ...base, ...listParts() };
                    const parts = stackEmit === undefined ? listed : { ...listed, ...stackParts() };
                    // SAFETY: `CommandOptions` gives the view the parts of the mode its props name, and
                    // `parts` holds exactly that mode's parts, narrowed on the same props above. The
                    // view's parameter is a conditional type on the props, which TypeScript cannot narrow.
                    // oxlint-disable-next-line fuse/no-effect-type-assertion -- the mode's parts, as SAFETY above states.
                    return loose.view(parts as never);
                  },
                }),
            }),
        }),
    });
  };
  // The reader stays outside whether or not `props.locale` is set, so adding or dropping the
  // override keeps the search and its typed text.
  return LocaleReader(h, { key, view: (reader) => draw(props.locale ?? reader.locale ?? DEFAULT_LOCALE) });
};
