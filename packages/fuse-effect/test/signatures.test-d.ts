import type * as Effect from "effect/Effect";
import type * as Layer from "effect/Layer";
import * as Schema from "effect/Schema";
// Type cases for the wrappers' signatures, which `type-check` compiles: they mirror the kit's, so a
// call the kit accepts compiles here too. Oracle: the kit's own signatures.
import type * as Component from "effect/ui/Component";
import * as BrowserHost from "effect/ui/html/BrowserHost";
import * as Html from "effect/ui/html/Html";
import type { AccordionItem as KitAccordionItem } from "effect/ui/kit";
import { Button as KitButton, Field as KitField, makeSelect as makeKitSelect } from "effect/ui/kit";
import type {
  Drawer as KitDrawer,
  Menu as KitMenu,
  NavigationMenu as KitNavigationMenu,
  Popover as KitPopover,
  Tooltip as KitTooltip,
} from "effect/ui/kit";
import * as UiSchema from "effect/ui/UiSchema";
import type * as View from "effect/ui/View";

import type { AccordionItemParts } from "../src/accordion";
import { Button } from "../src/button";
import type { DropdownMenuParts } from "../src/dropdown-menu";
import { Field } from "../src/field";
import type { NavigationMenuParts } from "../src/navigation-menu";
import type { PopoverParts } from "../src/popover";
import { makeSelect } from "../src/select";
import type { SelectParts } from "../src/select";
import type { SheetParts } from "../src/sheet";
import { requestToast, requestToastUpdate, Toast, ToastProvider, withToast } from "../src/toast";
import type { Toaster } from "../src/toast";
import type { TooltipParts } from "../src/tooltip";

declare const h: Html.H<"pressed">;

// The kit's options default to `{}`, and so do Button's.
KitButton(h);
Button(h);

// The kit's `root`, `description` and `error` take any element; so do Field's.
KitField(h, {
  view: (field) => field.root(h.fieldset).children(field.description(h.div), field.error(h.p)),
});
Field(h, {
  view: (field) => field.root(h.fieldset).children(field.description(h.div), field.error(h.p)),
});

// A custom element and a void element fit the kit's parts declared without a tag; so they do Field's.
KitField(h, {
  view: (field) =>
    h.div.children(field.root(h.el("x-field")), field.description(h.img), field.error(h.el("x-error"))),
});
Field(h, {
  view: (field) =>
    h.div.children(field.root(h.el("x-field")), field.description(h.img), field.error(h.el("x-error"))),
});

// The part returns the builder it was given, so its chain stays the element's own.
Field(h, {
  view: (field) => field.root(h.el("x-field")).children(field.description(h.p).children("Help")),
});

Field(h, {
  // @ts-expect-error -- `responsive` needs React Fuse's Field.Group container, which has no part here yet.
  orientation: "responsive",
  view: (field) => field.root(h.div),
});

// The kit's panel takes any builder tagged `div`, such as a bare `View.ElementBuilder`, and returns
// it with its own chain type; so does Accordion's.
declare const bareDiv: View.ElementBuilder<"pressed", never, Html.EventsOf<"div">, HTMLDivElement, "div">;
declare const kitItem: Component.Headless.Parts<typeof KitAccordionItem>;
declare const item: AccordionItemParts<"pressed">;
kitItem.panel(bareDiv) satisfies typeof bareDiv | undefined;
item.panel(bareDiv) satisfies typeof bareDiv | undefined;

// The kit's label takes any builder tagged `label`; so does Field's.
declare const bareLabel: View.ElementBuilder<
  "pressed",
  never,
  Html.EventsOf<"label">,
  HTMLLabelElement,
  "label"
>;
KitField(h, { view: (field) => field.root(h.div).children(field.label(bareLabel)) });
Field(h, { view: (field) => field.root(h.div).children(field.label(bareLabel)) });

// The kit's `makeSelect` types `value`, `item`'s value and `Picked` by its schema; so does Fuse's,
// for `item` and for `itemRow`.
const Size = Schema.Literals(["s", "m"]);
const KitSizeSelect = makeKitSelect({ value: Size });
const SizeSelect = makeSelect({ value: Size });
const sizes = [
  { value: "s", label: "Small" },
  { value: "m", label: "Medium" },
] as const;
const sizeEvents = {
  RequestedOpen: () => "pressed" as const,
  RequestedClose: () => "pressed" as const,
  Picked: ({ value }: { readonly value: "s" | "m" | ReadonlyArray<"s" | "m"> | null }) =>
    value === null ? undefined : ("pressed" as const),
  Settled: () => undefined,
};
KitSizeSelect(h, {
  props: { open: false, value: "s", items: sizes },
  onEmit: sizeEvents,
  view: (select) => h.div.children(select.item({ element: h.div, value: "m" })),
});
SizeSelect(h, {
  props: { open: false, value: "s", items: sizes },
  onEmit: sizeEvents,
  view: (select) =>
    h.div.children(
      select.item({ element: h.div, value: "m" }),
      select.itemRow({ element: h.div, value: "s" })
    ),
});
KitSizeSelect(h, {
  // @ts-expect-error -- "xl" is not a Size.
  props: { open: false, value: "xl", items: sizes },
  onEmit: sizeEvents,
  view: () => h.div,
});
SizeSelect(h, {
  // @ts-expect-error -- "xl" is not a Size.
  props: { open: false, value: "xl", items: sizes },
  onEmit: sizeEvents,
  view: () => h.div,
});
SizeSelect(h, {
  props: { open: false, items: sizes },
  onEmit: sizeEvents,
  // @ts-expect-error -- "xl" is not a Size.
  view: (select) => h.div.children(select.itemRow({ element: h.div, value: "xl" })),
});

// A component that sends to the kit's `ToastProvider` compiles inside Fuse's `Toast` view, which
// draws that provider, and not outside it, as inside and outside the kit's own provider.
const SenderMessage = UiSchema.TaggedEnum({ Pressed: {} });
const Sender = Html.component({ name: "Sender", model: Schema.Struct({}), message: SenderMessage }).make({
  init: () => ({}),
  update: {
    Pressed: ($) =>
      $.send(ToastProvider, requestToast({ id: "saved", title: "Saved", type: "success" })).send(
        ToastProvider,
        requestToastUpdate("saved", { description: "Stored." })
      ),
  },
  view: (hs) => hs.button.on("click", SenderMessage.Pressed()),
});
const Inside = Html.component({ name: "Inside", model: Schema.Struct({}), message: Schema.Never }).make({
  init: () => ({}),
  update: ($) => $.model,
  view: (hi) => Toast(hi, { view: (toast) => hi.div.children(Sender(hi, {}), toast.viewport(hi.div)) }),
});
const Outside = Html.component({ name: "Outside", model: Schema.Struct({}), message: Schema.Never }).make({
  init: () => ({}),
  update: ($) => $.model,
  view: (ho) => ho.div.children(Sender(ho, {})),
});
declare const container: HTMLElement;
BrowserHost.mount(Inside, {}, container) satisfies Layer.Layer<never>;
// The sender needs a ToastProvider above it, so the app's layer requires one.
// @ts-expect-error -- the layer's missing context is the error this case expects.
// @effect-diagnostics-next-line missingLayerContext:off -- the case expects this layer's missing context.
BrowserHost.mount(Outside, {}, container) satisfies Layer.Layer<never>;

// Fuse's helpers take React Fuse's statuses, where the kit's `type` takes any string.
// @ts-expect-error -- "sync" is not a toast status.
requestToast({ id: "synced", type: "sync" });

// `withToast` keeps the effect's value and error and adds the Toaster to its requirements, called
// with the effect and piped, where the state functions read the value and the error.
declare const saving: Effect.Effect<number, "offline" | "full", "Store">;
type Exactly<A, B> = [A] extends [B] ? ([B] extends [A] ? true : false) : false;
type Saved = Effect.Effect<number, "offline" | "full", "Store" | Toaster>;
const savingWithToast = withToast(saving, {
  success: (count) => `${count.toFixed(0)} saved`,
  error: (reason) => (reason === "offline" ? "Offline" : "Failed"),
});
const pipedWithToast = saving.pipe(
  withToast({
    success: (count) => `${count.toFixed(0)} saved`,
    error: (reason) => (reason === "offline" ? "Offline" : "Failed"),
  })
);
export const withToastKeepsTypes: [
  Exactly<typeof savingWithToast, Saved>,
  Exactly<typeof pipedWithToast, Saved>,
] = [true, true];

// Each overlay wrapper keeps the kit's skeleton parts under their names and with their signatures,
// decorated in place, so a consumer composes them as the kit documents. Oracle: the kit's parts.
type KitParts<C> = Component.Headless.Parts<C>;
type Same<P, K, Name extends keyof P & keyof K> = Exactly<P[Name], K[Name]>;
type Popover = [PopoverParts<"pressed">, KitParts<typeof KitPopover>];
type Tooltip = [TooltipParts<"pressed">, KitParts<typeof KitTooltip>];
type Menu = [DropdownMenuParts<"pressed">, KitParts<typeof KitMenu>];
type SizeSelect = [SelectParts<"pressed", "s" | "m">, KitParts<typeof KitSizeSelect>];
type Drawer = [SheetParts<"pressed">, KitParts<typeof KitDrawer>];
type Navigation = [NavigationMenuParts<"pressed">, KitParts<typeof KitNavigationMenu>];
export const overlayPartsKeepTheKitsSignatures: [
  ...[
    Same<Popover[0], Popover[1], "portal">,
    Same<Popover[0], Popover[1], "positioner">,
    Same<Popover[0], Popover[1], "popup">,
    Same<Popover[0], Popover[1], "arrow">,
  ],
  ...[
    Same<Tooltip[0], Tooltip[1], "positioner">,
    Same<Tooltip[0], Tooltip[1], "popup">,
    Same<Tooltip[0], Tooltip[1], "arrow">,
  ],
  ...[
    Same<Menu[0], Menu[1], "backdrop">,
    Same<Menu[0], Menu[1], "positioner">,
    Same<Menu[0], Menu[1], "popup">,
    Same<Menu[0], Menu[1], "checkboxItem">,
    Same<Menu[0], Menu[1], "checkboxItemIndicator">,
    Same<Menu[0], Menu[1], "radioItem">,
    Same<Menu[0], Menu[1], "radioItemIndicator">,
  ],
  ...[
    Same<SizeSelect[0], SizeSelect[1], "backdrop">,
    Same<SizeSelect[0], SizeSelect[1], "positioner">,
    Same<SizeSelect[0], SizeSelect[1], "popup">,
    Same<SizeSelect[0], SizeSelect[1], "list">,
    Same<SizeSelect[0], SizeSelect[1], "arrow">,
    Same<SizeSelect[0], SizeSelect[1], "scrollUpArrow">,
    Same<SizeSelect[0], SizeSelect[1], "scrollDownArrow">,
    Same<SizeSelect[0], SizeSelect[1], "trigger">,
    Same<SizeSelect[0], SizeSelect[1], "icon">,
    Same<SizeSelect[0], SizeSelect[1], "item">,
    Same<SizeSelect[0], SizeSelect[1], "itemText">,
    Same<SizeSelect[0], SizeSelect[1], "itemIndicator">,
  ],
  ...[
    Same<Drawer[0], Drawer[1], "portal">,
    Same<Drawer[0], Drawer[1], "backdrop">,
    Same<Drawer[0], Drawer[1], "viewport">,
    Same<Drawer[0], Drawer[1], "popup">,
    Same<Drawer[0], Drawer[1], "content">,
  ],
  ...[
    Same<Navigation[0], Navigation[1], "portal">,
    Same<Navigation[0], Navigation[1], "positioner">,
    Same<Navigation[0], Navigation[1], "popup">,
    Same<Navigation[0], Navigation[1], "viewport">,
    Same<Navigation[0], Navigation[1], "arrow">,
  ],
] = [
  true,
  true,
  true,
  true,
  true,
  true,
  true,
  true,
  true,
  true,
  true,
  true,
  true,
  true,
  true,
  true,
  true,
  true,
  true,
  true,
  true,
  true,
  true,
  true,
  true,
  true,
  true,
  true,
  true,
  true,
  true,
  true,
  true,
  true,
  true,
  true,
];
