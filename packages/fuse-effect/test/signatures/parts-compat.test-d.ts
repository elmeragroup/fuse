import * as Schema from "effect/Schema";
import type * as Html from "effect/ui/html/Html";
import {
  makeCombobox as makeKitCombobox,
  makeRadioGroup as makeKitRadioGroup,
  makeSelect as makeKitSelect,
  makeTabs as makeKitTabs,
  makeToggleGroup as makeKitToggleGroup,
} from "effect/ui/kit";
import type {
  Accordion as KitAccordion,
  AccordionItem as KitAccordionItem,
  AlertDialogParts as KitAlertDialogParts,
  Autocomplete as KitAutocomplete,
  Avatar as KitAvatar,
  Calendar as KitCalendar,
  Checkbox as KitCheckbox,
  CheckboxGroup as KitCheckboxGroup,
  Collapsible as KitCollapsible,
  DateField as KitDateField,
  DatePicker as KitDatePicker,
  Dialog as KitDialog,
  Drawer as KitDrawer,
  Field as KitField,
  Fieldset as KitFieldset,
  FileDrop as KitFileDrop,
  Form as KitForm,
  Menu as KitMenu,
  Meter as KitMeter,
  NavigationLinks as KitNavigationLinks,
  NavigationMenu as KitNavigationMenu,
  NumberField as KitNumberField,
  Popover as KitPopover,
  RangeCalendar as KitRangeCalendar,
  ScrollArea as KitScrollArea,
  Slider as KitSlider,
  SwitchParts as KitSwitchParts,
  TimeField as KitTimeField,
  ToastProvider as KitToastProvider,
  Toolbar as KitToolbar,
  Tooltip as KitTooltip,
} from "effect/ui/kit";
import type * as View from "effect/ui/View";

import type { Accordion, AccordionItemParts } from "../../src/accordion";
import type { ActionBarButtonElement, ActionBarParts } from "../../src/action-bar";
import type { AlertDialog } from "../../src/alert-dialog";
import type { Autocomplete } from "../../src/autocomplete";
import type { Avatar } from "../../src/avatar";
import type { Calendar } from "../../src/calendar";
import type { Checkbox, CheckboxGroup, CheckboxItemGroup } from "../../src/checkbox";
import type { Collapsible } from "../../src/collapsible";
import { makeCombobox } from "../../src/combobox";
import type { CommandItem, CommandParts } from "../../src/command";
import type { DateField } from "../../src/date-field";
import type { DatePicker } from "../../src/date-picker";
import type { DateRangePickerParts } from "../../src/date-range-picker";
import type { Dialog } from "../../src/dialog";
import type { DropdownMenu } from "../../src/dropdown-menu";
import type { Field, FieldSet } from "../../src/field";
import type { FileUpload } from "../../src/file-upload";
import type { Form } from "../../src/form";
import type { TagBuilder } from "../../src/internal/styled";
import type { Meter } from "../../src/meter";
import type { NavigationMenu } from "../../src/navigation-menu";
import type { NumberField } from "../../src/number-field";
import type { PaginationParts } from "../../src/pagination";
import type { Popover } from "../../src/popover";
import { makeRadioGroup, makeRadioItemGroup } from "../../src/radio-group";
import type { RangeCalendar } from "../../src/range-calendar";
import type { ScrollArea } from "../../src/scroll-area";
import { makeSelect } from "../../src/select";
import type { Sheet } from "../../src/sheet";
import type { Slider } from "../../src/slider";
import type { Switch } from "../../src/switch";
import { makeTabs } from "../../src/tabs";
import type { TimeField } from "../../src/time-field";
import type { Toast } from "../../src/toast";
import { makeToggleGroup } from "../../src/toggle-group";
import type { Toolbar } from "../../src/toolbar";
import type { Tooltip } from "../../src/tooltip";
import type { TourPopupParts } from "../../src/tour";
import type {
  Compatible,
  Exactly,
  Incompatible,
  KitParts,
  Missing,
  NeverRecord,
  SharedKitParts,
} from "./same-signature";

// Unit under test: the parts each kit-backed Fuse component hands its `view`. Oracle: the parts the
// kit component it wraps hands its own `view`. A Fuse part must stand in for the kit's part of the
// same name, with the kit's requirements, so a view written against the kit compiles against Fuse.
// Each row holds `never`, so a part that stops standing in for the kit's fails its row.

/** The parts a Fuse component's options hand its `view`. */
type ViewParts<Options> = Options extends { readonly view: (parts: infer P) => infer _View } ? P : never;

/** The parts of the Fuse component `F`, called with the message `"pressed"`. */
type FuseParts<F> = F extends (h: Html.H<"pressed">, options: infer Options) => infer _Drawn
  ? ViewParts<Options>
  : never;

/** A row of the Fuse record `F` against the kit's `K`: no part that fails to stand in, none left out. */
type StandsIn<F, K> = readonly [Exactly<Incompatible<F, K>, never>, Exactly<Missing<F, K>, never>];

// The check itself: a part the kit's accepts is compatible, and one that narrows the builder it
// takes or drops the kit's requirements is not.
type KitButtonPart = View.Part<"button", [], "Store">;
export const compatibleAcceptsTheKitsOwnPart: Compatible<KitButtonPart, KitButtonPart> = true;
export const compatibleRejectsANarrowerTag: Compatible<View.Part<never, [], "Store">, KitButtonPart> = false;
export const compatibleRejectsDroppedRequirements: Compatible<
  <B extends View.PartTarget<"button">>(element: B) => ReturnType<B["attr"]>,
  KitButtonPart
> = false;
// A wrapper that returns `any`, or a builder of another message, takes every call the kit's takes
// and keeps its `"~R"`, and still fails: called with a concrete builder it does not return that
// builder. So does one without the `"~R"` key, though the kit's requirements are `never`.
type KitPlainButtonPart = View.Part<"button", [], never>;
export const compatibleRejectsAnAnyResult: Compatible<
  (<B extends View.PartTarget<"button">>(element: B) => ReturnType<View.PartTarget<"button">["attr"]>) &
    Pick<KitPlainButtonPart, "~R">,
  KitPlainButtonPart
> = false;
export const compatibleRejectsAnotherMessage: Compatible<
  (<B extends View.PartTarget<"button">>(element: B) => TagBuilder<never, never, "button">) &
    Pick<KitPlainButtonPart, "~R">,
  KitPlainButtonPart
> = false;
export const compatibleRejectsAMissingRequirementsKey: Compatible<
  <B extends View.PartTarget<"button">>(element: B) => ReturnType<B["attr"]>,
  KitPlainButtonPart
> = false;
// A record or part that failed to infer, `never`, fails its row rather than comparing nothing.
export const compatibleRejectsNever: Compatible<never, KitButtonPart> = false;
export const incompatibleFailsANeverRecord: Exactly<
  Incompatible<never, { readonly button: KitButtonPart }>,
  NeverRecord
> = true;
export const missingFailsANeverRecord: Exactly<
  Missing<never, { readonly button: KitButtonPart }>,
  NeverRecord
> = true;
// A partial record that drops a shared part fails `Missing` against the parts it shares.
export const missingNamesADroppedSharedPart: Exactly<
  Missing<
    { readonly root: KitButtonPart },
    SharedKitParts<
      { readonly root: KitButtonPart; readonly item: KitButtonPart; readonly extra: KitButtonPart },
      "root" | "item"
    >
  >,
  "item"
> = true;

const Size = Schema.Literals(["s", "m"]);

// Collapsible, Form, Accordion, Avatar, Checkbox and Field draw a kit component of the same name.
export const collapsible: StandsIn<
  FuseParts<typeof Collapsible<"pressed">>,
  KitParts<typeof KitCollapsible>
> = [true, true];
export const form: StandsIn<FuseParts<typeof Form<"pressed">>, KitParts<typeof KitForm>> = [true, true];
export const accordion: StandsIn<FuseParts<typeof Accordion<"pressed">>, KitParts<typeof KitAccordion>> = [
  true,
  true,
];
export const avatar: StandsIn<FuseParts<typeof Avatar<"pressed">>, KitParts<typeof KitAvatar>> = [true, true];
export const checkbox: StandsIn<FuseParts<typeof Checkbox<"pressed">>, KitParts<typeof KitCheckbox>> = [
  true,
  true,
];
export const field: StandsIn<FuseParts<typeof Field<"pressed">>, KitParts<typeof KitField>> = [true, true];

// Switch is the kit's view function, so its parts are the kit's.
export const switchParts: StandsIn<
  FuseParts<typeof Switch<"pressed", View.Content<"pressed">>>,
  KitSwitchParts<"pressed">
> = [true, true];

// The overlays: Dialog, AlertDialog, whose kit function hands its view the kit Dialog's parts, Sheet
// on the kit's Drawer, Popover, Tooltip, DropdownMenu on
// the kit's Menu, and NavigationMenu.
export const dialog: StandsIn<FuseParts<typeof Dialog<"pressed">>, KitParts<typeof KitDialog>> = [true, true];
export const alertDialog: StandsIn<FuseParts<typeof AlertDialog<"pressed">>, KitAlertDialogParts> = [
  true,
  true,
];
export const sheet: StandsIn<FuseParts<typeof Sheet<"pressed">>, KitParts<typeof KitDrawer>> = [true, true];
export const popover: StandsIn<FuseParts<typeof Popover<"pressed">>, KitParts<typeof KitPopover>> = [
  true,
  true,
];
export const tooltip: StandsIn<FuseParts<typeof Tooltip<"pressed">>, KitParts<typeof KitTooltip>> = [
  true,
  true,
];
export const dropdownMenu: StandsIn<FuseParts<typeof DropdownMenu<"pressed">>, KitParts<typeof KitMenu>> = [
  true,
  true,
];
export const navigationMenu: StandsIn<
  FuseParts<typeof NavigationMenu<"pressed">>,
  KitParts<typeof KitNavigationMenu>
> = [true, true];

// The pickers on a kit Schema factory, each made for the same value schema as the kit's.
const KitSizeSelect = makeKitSelect({ value: Size });
const SizeSelect = makeSelect({ value: Size });
const KitSizeCombobox = makeKitCombobox({ value: Size });
const SizeCombobox = makeCombobox({ value: Size });
const KitSizeTabs = makeKitTabs({ value: Size });
const SizeTabs = makeTabs({ value: Size });
const KitSizeRadioGroup = makeKitRadioGroup({ value: Size });
const SizeRadioGroup = makeRadioGroup({ value: Size });
const KitSizeToggleGroup = makeKitToggleGroup({ value: Size });
const SizeToggleGroup = makeToggleGroup({ value: Size });
export const select: StandsIn<FuseParts<typeof SizeSelect<"pressed">>, KitParts<typeof KitSizeSelect>> = [
  true,
  true,
];
export const combobox: StandsIn<
  FuseParts<typeof SizeCombobox<"pressed">>,
  KitParts<typeof KitSizeCombobox>
> = [true, true];
export const tabs: StandsIn<FuseParts<typeof SizeTabs<"pressed">>, KitParts<typeof KitSizeTabs>> = [
  true,
  true,
];
export const radioGroup: StandsIn<
  FuseParts<typeof SizeRadioGroup<"pressed">>,
  KitParts<typeof KitSizeRadioGroup>
> = [true, true];
export const toggleGroup: StandsIn<
  FuseParts<typeof SizeToggleGroup<"pressed">>,
  KitParts<typeof KitSizeToggleGroup>
> = [true, true];
export const autocomplete: StandsIn<
  FuseParts<typeof Autocomplete<"pressed">>,
  KitParts<typeof KitAutocomplete>
> = [true, true];

// The ranges: ScrollArea, Slider, Meter and NumberField.
export const scrollArea: StandsIn<FuseParts<typeof ScrollArea<"pressed">>, KitParts<typeof KitScrollArea>> = [
  true,
  true,
];
export const slider: StandsIn<FuseParts<typeof Slider<"pressed">>, KitParts<typeof KitSlider>> = [true, true];
export const meter: StandsIn<FuseParts<typeof Meter<"pressed">>, KitParts<typeof KitMeter>> = [true, true];
export const numberField: StandsIn<
  FuseParts<typeof NumberField<"pressed">>,
  KitParts<typeof KitNumberField>
> = [true, true];

// The dates: Calendar, RangeCalendar, DateField, DatePicker and TimeField.
export const calendar: StandsIn<FuseParts<typeof Calendar<"pressed">>, KitParts<typeof KitCalendar>> = [
  true,
  true,
];
export const rangeCalendar: StandsIn<
  FuseParts<typeof RangeCalendar<"pressed">>,
  KitParts<typeof KitRangeCalendar>
> = [true, true];
export const dateField: StandsIn<FuseParts<typeof DateField<"pressed">>, KitParts<typeof KitDateField>> = [
  true,
  true,
];
export const datePicker: StandsIn<FuseParts<typeof DatePicker<"pressed">>, KitParts<typeof KitDatePicker>> = [
  true,
  true,
];
export const timeField: StandsIn<FuseParts<typeof TimeField<"pressed">>, KitParts<typeof KitTimeField>> = [
  true,
  true,
];

// The rest: Toast on the kit's ToastProvider, Toolbar and FileUpload on the kit's FileDrop.
export const toast: StandsIn<FuseParts<typeof Toast<"pressed">>, KitParts<typeof KitToastProvider>> = [
  true,
  true,
];
export const toolbar: StandsIn<FuseParts<typeof Toolbar<"pressed">>, KitParts<typeof KitToolbar>> = [
  true,
  true,
];
export const fileUpload: StandsIn<FuseParts<typeof FileUpload<"pressed">>, KitParts<typeof KitFileDrop>> = [
  true,
  true,
];

// The groups beside their kit components: CheckboxGroup and CheckboxItemGroup on the kit's
// CheckboxGroup, FieldSet on its Fieldset, and RadioItemGroup on its radio group.
const SizeRadioItemGroup = makeRadioItemGroup({ value: Size });
export const checkboxGroup: StandsIn<
  FuseParts<typeof CheckboxGroup<"pressed">>,
  KitParts<typeof KitCheckboxGroup>
> = [true, true];
export const checkboxItemGroup: StandsIn<
  FuseParts<typeof CheckboxItemGroup<"pressed">>,
  KitParts<typeof KitCheckboxGroup>
> = [true, true];
export const fieldSet: StandsIn<FuseParts<typeof FieldSet<"pressed">>, KitParts<typeof KitFieldset>> = [
  true,
  true,
];
export const radioItemGroup: StandsIn<
  FuseParts<typeof SizeRadioItemGroup<"pressed">>,
  KitParts<typeof KitSizeRadioGroup>
> = [true, true];

// The components that hand their view a few of a kit component's parts beside their own: Command
// on the kit's Autocomplete, the tour's popup and DateRangePicker on its Popover, ActionBar on its
// Toolbar and Pagination on its NavigationLinks. Each names the kit parts it hands over, so a part it
// drops fails `Missing`, and each part it keeps has the kit's signature.
type CommandPaletteParts = CommandParts<
  "pressed",
  { readonly value: string; readonly items: ReadonlyArray<CommandItem> }
>;
type CommandKitParts = SharedKitParts<
  KitParts<typeof KitAutocomplete>,
  | "empty"
  | "group"
  | "groupLabel"
  | "highlighted"
  | "input"
  | "inputGroup"
  | "item"
  | "items"
  | "list"
  | "listEmpty"
  | "status"
>;
type TourKitParts = SharedKitParts<
  KitParts<typeof KitPopover>,
  | "close"
  | "description"
  | "finalFocus"
  | "initialFocus"
  | "open"
  | "popup"
  | "portal"
  | "positioner"
  | "title"
>;
type DateRangePickerKitParts = SharedKitParts<
  KitParts<typeof KitPopover>,
  "open" | "popup" | "portal" | "positioner" | "trigger"
>;
type ActionBarKitParts = SharedKitParts<KitParts<typeof KitToolbar>, "isDisabled" | "root" | "separator">;
// ActionBar's `button` takes the kit toolbar button's builders that have `disabled`: Effect UI
// 4.2.0's `Toolbar.button` calls it when the part is applied, so a bare `View.ElementBuilder`, which
// the kit's type takes, fails there. Oracle: the kit part's signature over those builders, with its
// own `"~R"`.
type KitToolbarButton = KitParts<typeof KitToolbar>["button"];
type KitToolbarButtonWithDisabled = (<B extends ActionBarButtonElement>(options: {
  readonly element: B;
  readonly value: string;
}) => ReturnType<B["attr"]>) &
  Pick<KitToolbarButton, "~R">;
type PaginationKitParts = SharedKitParts<KitParts<typeof KitNavigationLinks>, "item" | "root">;
export const command: StandsIn<CommandPaletteParts, CommandKitParts> = [true, true];
export const tourPopup: StandsIn<TourPopupParts<"pressed">, TourKitParts> = [true, true];
export const dateRangePicker: StandsIn<DateRangePickerParts<"pressed">, DateRangePickerKitParts> = [
  true,
  true,
];
export const actionBar: [
  ...StandsIn<ActionBarParts<"pressed">, ActionBarKitParts>,
  Compatible<ActionBarParts<"pressed">["button"], KitToolbarButtonWithDisabled>,
] = [true, true, true];
export const pagination: StandsIn<PaginationParts<"pressed">, PaginationKitParts> = [true, true];

// The part records inside a part: an accordion item's, and each month's of the calendars.
type KitMonth = KitParts<typeof KitCalendar>["months"][number];
type KitRangeMonth = KitParts<typeof KitRangeCalendar>["months"][number];
type RangePickerCalendar = Parameters<Parameters<DateRangePickerParts<"pressed">["calendar"]>[0]>[0];
export const accordionItem: StandsIn<AccordionItemParts, KitParts<typeof KitAccordionItem>> = [true, true];
export const calendarMonth: StandsIn<FuseParts<typeof Calendar<"pressed">>["months"][number], KitMonth> = [
  true,
  true,
];
export const rangeCalendarMonth: StandsIn<
  FuseParts<typeof RangeCalendar<"pressed">>["months"][number],
  KitRangeMonth
> = [true, true];
export const datePickerMonth: StandsIn<FuseParts<typeof DatePicker<"pressed">>["months"][number], KitMonth> =
  [true, true];
export const dateRangePickerCalendar: [
  ...StandsIn<RangePickerCalendar, KitParts<typeof KitRangeCalendar>>,
  ...StandsIn<RangePickerCalendar["months"][number], KitRangeMonth>,
] = [true, true, true, true];

// Call sites a kit view writes, against Fuse's parts: a callable root, a bare builder, a keyed
// builder, an optional part's `?.` and a builder with requirements of its own, which the part keeps.
declare const collapsibleParts: FuseParts<typeof Collapsible<"pressed">>;
declare const dialogParts: FuseParts<typeof Dialog<"pressed">>;
declare const calendarParts: FuseParts<typeof Calendar<"pressed">>;
declare const h: Html.H<"pressed">;
declare const bareButton: View.ElementBuilder<
  "pressed",
  never,
  Html.EventsOf<"button">,
  HTMLButtonElement,
  "button"
>;
declare const storeButton: TagBuilder<"pressed", "Store", "button">;
declare const storeDiv: TagBuilder<"pressed", "Store", "div">;
collapsibleParts.trigger(h.button).children("Details");
collapsibleParts.trigger(bareButton) satisfies typeof bareButton;
collapsibleParts.panel(h.div)?.children("Body");
export const collapsibleTriggerKeepsRequirements: Exactly<
  ReturnType<typeof collapsibleParts.trigger<typeof storeButton>>,
  typeof storeButton
> = true;
dialogParts.popup(h.div).children("Body");
declare const actionBarParts: ActionBarParts<"pressed">;
actionBarParts.button({ element: h.button, value: "delete" }).children("Delete");
// @ts-expect-error -- Effect UI 4.2.0's `Toolbar.button` calls `disabled`, which a bare builder lacks.
actionBarParts.button({ element: bareButton, value: "delete" });
export const dialogPopupKeepsRequirements: Exactly<
  ReturnType<typeof dialogParts.popup<typeof storeDiv>>,
  typeof storeDiv
> = true;
declare const day: Parameters<(typeof calendarParts.months)[number]["cell"]>[0]["date"];
for (const month of calendarParts.months) month.cell({ element: h.td.key("2026-10-14"), date: day });
