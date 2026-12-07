import type * as Html from "effect/ui/html/Html";
import type { Autocomplete } from "effect/ui/kit";

import { Command } from "../../src/command";
import type { CommandGroupedItem, CommandItem, CommandParts, CommandProps } from "../../src/command";
import { CommandVirtualList } from "../../src/command-virtual";
import type { Exactly, KitParts, Same } from "./same-signature";

declare const h: Html.H<"ran">;

// The parts named after the kit's Autocomplete keep its signatures. Oracle: the kit's own part types.
type Parts = CommandParts<"ran", { readonly value: string; readonly items: ReadonlyArray<CommandItem> }>;
type Kit = KitParts<typeof Autocomplete>;
export const kitSignatures = [
  true satisfies Same<Parts, Kit, "inputGroup">,
  true satisfies Same<Parts, Kit, "input">,
  true satisfies Same<Parts, Kit, "list">,
  true satisfies Same<Parts, Kit, "item">,
  true satisfies Same<Parts, Kit, "group">,
  true satisfies Same<Parts, Kit, "groupLabel">,
  true satisfies Same<Parts, Kit, "empty">,
  true satisfies Same<Parts, Kit, "status">,
];

const ITEMS: ReadonlyArray<CommandItem> = [{ value: "new", label: "New customer" }];
const GROUPED: ReadonlyArray<CommandGroupedItem> = [
  { value: "new", label: "New customer", group: "Customers" },
];
const searchEvents = { Updated: () => undefined, Picked: () => "ran" as const };
const pageEvents = { ...searchEvents, Pushed: () => undefined, Popped: () => undefined };

// React Fuse's `outside-stack`: `pageTrigger`, `back` and `backHint` exist only on a palette with
// `pages`.
type Stackless = CommandParts<"ran", { readonly value: string; readonly items: ReadonlyArray<CommandItem> }>;
type Paged = CommandParts<
  "ran",
  {
    readonly value: string;
    readonly items: ReadonlyArray<CommandItem>;
    readonly pages: ReadonlyArray<string>;
  }
>;
export const stackParts = [
  true satisfies Exactly<Extract<keyof Stackless, "pageTrigger" | "back" | "backHint">, never>,
  true satisfies Exactly<
    Extract<keyof Paged, "pageTrigger" | "back" | "backHint">,
    "pageTrigger" | "back" | "backHint"
  >,
];
Command(h, {
  props: { value: "", items: ITEMS, pages: ["home"] },
  onEmit: pageEvents,
  view: (command) =>
    h.div.children(command.pageTrigger({ element: h.div, value: "new" }), command.backHint()),
});

// A palette with pages asks the consumer for `Pushed` and `Popped`.
Command(h, {
  props: { value: "", items: ITEMS, pages: ["home"] },
  // @ts-expect-error -- `Pushed` and `Popped` are missing.
  onEmit: searchEvents,
  view: () => h.div,
});

// React Fuse's `groups-without-grouped` and `grouped-without-groups`.
Command(h, {
  props: { value: "", items: GROUPED, grouped: true },
  onEmit: searchEvents,
  view: (command) => h.div.children(command.list(h.div)),
});
Command(h, {
  // @ts-expect-error -- a flat search's items name no group.
  props: { value: "", items: GROUPED },
  onEmit: searchEvents,
  view: () => h.div,
});
Command(h, {
  // @ts-expect-error -- a grouped search's items each name their group.
  props: { value: "", items: ITEMS, grouped: true },
  onEmit: searchEvents,
  view: () => h.div,
});

// React Fuse's `virtualized-grouped`.
Command(h, {
  // @ts-expect-error -- a virtual list draws flat items only.
  props: { value: "", items: GROUPED, grouped: true, virtualized: true },
  onEmit: searchEvents,
  view: () => h.div,
});

// React Fuse's `virtualized-list-without-render`: a virtualized search has no `list`, and its rows go
// through `CommandVirtualList`.
type Virtual = CommandParts<
  "ran",
  { readonly value: string; readonly items: ReadonlyArray<CommandItem>; readonly virtualized: true }
>;
export const listParts = [
  true satisfies Exactly<Extract<keyof Virtual, "list">, never>,
  true satisfies Exactly<Extract<keyof Stackless, "list">, "list">,
];
Command(h, {
  props: { value: "", items: ITEMS, virtualized: true },
  onEmit: searchEvents,
  view: (command) =>
    CommandVirtualList(h, {
      command,
      row: (item) => command.item({ element: h.div, value: item.value }),
    }),
});

// React Fuse's `virtual-list-without-virtualized`: `CommandVirtualList` takes only a virtualized
// search's parts.
declare const flat: Stackless;
CommandVirtualList(h, {
  // @ts-expect-error -- the parts of a search that is not virtualized.
  command: flat,
  row: () => h.div,
});

// Props whose type leaves the mode open bind no handlers or parts: a widened `virtualized`, or
// `CommandProps` itself. Each would otherwise reach a handler or a part
// that the mode at run time does not have.
declare const setting: boolean;
Command(h, {
  // @ts-expect-error -- `virtualized` may be true, and then there is no `list`.
  props: { value: "", items: ITEMS, virtualized: setting },
  onEmit: searchEvents,
  view: () => h.div,
});
declare const widened: CommandProps;
// @ts-expect-error -- the mode is open, so no mode's options match.
Command(h, {
  props: widened,
  onEmit: searchEvents,
  view: () => h.div,
});
