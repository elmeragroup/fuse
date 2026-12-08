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
export const collapsible: [
  Exactly<Incompatible<FuseParts<typeof Collapsible<"pressed">>, KitParts<typeof KitCollapsible>>, never>,
  Exactly<Missing<FuseParts<typeof Collapsible<"pressed">>, KitParts<typeof KitCollapsible>>, never>,
] = [true, true];
export const form: [
  Exactly<Incompatible<FuseParts<typeof Form<"pressed">>, KitParts<typeof KitForm>>, never>,
  Exactly<Missing<FuseParts<typeof Form<"pressed">>, KitParts<typeof KitForm>>, never>,
] = [true, true];
export const accordion: [
  Exactly<Incompatible<FuseParts<typeof Accordion<"pressed">>, KitParts<typeof KitAccordion>>, never>,
  Exactly<Missing<FuseParts<typeof Accordion<"pressed">>, KitParts<typeof KitAccordion>>, never>,
] = [true, true];
export const avatar: [
  Exactly<Incompatible<FuseParts<typeof Avatar<"pressed">>, KitParts<typeof KitAvatar>>, never>,
  Exactly<Missing<FuseParts<typeof Avatar<"pressed">>, KitParts<typeof KitAvatar>>, never>,
] = [true, true];
export const checkbox: [
  Exactly<Incompatible<FuseParts<typeof Checkbox<"pressed">>, KitParts<typeof KitCheckbox>>, never>,
  Exactly<Missing<FuseParts<typeof Checkbox<"pressed">>, KitParts<typeof KitCheckbox>>, never>,
] = [true, true];
export const field: [
  Exactly<Incompatible<FuseParts<typeof Field<"pressed">>, KitParts<typeof KitField>>, never>,
  Exactly<Missing<FuseParts<typeof Field<"pressed">>, KitParts<typeof KitField>>, never>,
] = [true, true];

// Switch is the kit's view function, so its parts are the kit's.
export const switchParts: [
  Exactly<
    Incompatible<FuseParts<typeof Switch<"pressed", View.Content<"pressed">>>, KitSwitchParts<"pressed">>,
    never
  >,
  Exactly<
    Missing<FuseParts<typeof Switch<"pressed", View.Content<"pressed">>>, KitSwitchParts<"pressed">>,
    never
  >,
] = [true, true];

// The overlays: Dialog, AlertDialog, whose kit function hands its view the kit Dialog's parts, Sheet
// on the kit's Drawer, Popover, Tooltip, DropdownMenu on
// the kit's Menu, and NavigationMenu.
export const dialog: [
  Exactly<Incompatible<FuseParts<typeof Dialog<"pressed">>, KitParts<typeof KitDialog>>, never>,
  Exactly<Missing<FuseParts<typeof Dialog<"pressed">>, KitParts<typeof KitDialog>>, never>,
] = [true, true];
export const alertDialog: [
  Exactly<Incompatible<FuseParts<typeof AlertDialog<"pressed">>, KitAlertDialogParts>, never>,
  Exactly<Missing<FuseParts<typeof AlertDialog<"pressed">>, KitAlertDialogParts>, never>,
] = [true, true];
export const sheet: [
  Exactly<Incompatible<FuseParts<typeof Sheet<"pressed">>, KitParts<typeof KitDrawer>>, never>,
  Exactly<Missing<FuseParts<typeof Sheet<"pressed">>, KitParts<typeof KitDrawer>>, never>,
] = [true, true];
export const popover: [
  Exactly<Incompatible<FuseParts<typeof Popover<"pressed">>, KitParts<typeof KitPopover>>, never>,
  Exactly<Missing<FuseParts<typeof Popover<"pressed">>, KitParts<typeof KitPopover>>, never>,
] = [true, true];
export const tooltip: [
  Exactly<Incompatible<FuseParts<typeof Tooltip<"pressed">>, KitParts<typeof KitTooltip>>, never>,
  Exactly<Missing<FuseParts<typeof Tooltip<"pressed">>, KitParts<typeof KitTooltip>>, never>,
] = [true, true];
export const dropdownMenu: [
  Exactly<Incompatible<FuseParts<typeof DropdownMenu<"pressed">>, KitParts<typeof KitMenu>>, never>,
  Exactly<Missing<FuseParts<typeof DropdownMenu<"pressed">>, KitParts<typeof KitMenu>>, never>,
] = [true, true];
export const navigationMenu: [
  Exactly<
    Incompatible<FuseParts<typeof NavigationMenu<"pressed">>, KitParts<typeof KitNavigationMenu>>,
    never
  >,
  Exactly<Missing<FuseParts<typeof NavigationMenu<"pressed">>, KitParts<typeof KitNavigationMenu>>, never>,
] = [true, true];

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
export const select: [
  Exactly<Incompatible<FuseParts<typeof SizeSelect<"pressed">>, KitParts<typeof KitSizeSelect>>, never>,
  Exactly<Missing<FuseParts<typeof SizeSelect<"pressed">>, KitParts<typeof KitSizeSelect>>, never>,
] = [true, true];
export const combobox: [
  Exactly<Incompatible<FuseParts<typeof SizeCombobox<"pressed">>, KitParts<typeof KitSizeCombobox>>, never>,
  Exactly<Missing<FuseParts<typeof SizeCombobox<"pressed">>, KitParts<typeof KitSizeCombobox>>, never>,
] = [true, true];
export const tabs: [
  Exactly<Incompatible<FuseParts<typeof SizeTabs<"pressed">>, KitParts<typeof KitSizeTabs>>, never>,
  Exactly<Missing<FuseParts<typeof SizeTabs<"pressed">>, KitParts<typeof KitSizeTabs>>, never>,
] = [true, true];
export const radioGroup: [
  Exactly<
    Incompatible<FuseParts<typeof SizeRadioGroup<"pressed">>, KitParts<typeof KitSizeRadioGroup>>,
    never
  >,
  Exactly<Missing<FuseParts<typeof SizeRadioGroup<"pressed">>, KitParts<typeof KitSizeRadioGroup>>, never>,
] = [true, true];
export const toggleGroup: [
  Exactly<
    Incompatible<FuseParts<typeof SizeToggleGroup<"pressed">>, KitParts<typeof KitSizeToggleGroup>>,
    never
  >,
  Exactly<Missing<FuseParts<typeof SizeToggleGroup<"pressed">>, KitParts<typeof KitSizeToggleGroup>>, never>,
] = [true, true];
export const autocomplete: [
  Exactly<Incompatible<FuseParts<typeof Autocomplete<"pressed">>, KitParts<typeof KitAutocomplete>>, never>,
  Exactly<Missing<FuseParts<typeof Autocomplete<"pressed">>, KitParts<typeof KitAutocomplete>>, never>,
] = [true, true];

// The ranges: ScrollArea, Slider, Meter and NumberField.
export const scrollArea: [
  Exactly<Incompatible<FuseParts<typeof ScrollArea<"pressed">>, KitParts<typeof KitScrollArea>>, never>,
  Exactly<Missing<FuseParts<typeof ScrollArea<"pressed">>, KitParts<typeof KitScrollArea>>, never>,
] = [true, true];
export const slider: [
  Exactly<Incompatible<FuseParts<typeof Slider<"pressed">>, KitParts<typeof KitSlider>>, never>,
  Exactly<Missing<FuseParts<typeof Slider<"pressed">>, KitParts<typeof KitSlider>>, never>,
] = [true, true];
export const meter: [
  Exactly<Incompatible<FuseParts<typeof Meter<"pressed">>, KitParts<typeof KitMeter>>, never>,
  Exactly<Missing<FuseParts<typeof Meter<"pressed">>, KitParts<typeof KitMeter>>, never>,
] = [true, true];
export const numberField: [
  Exactly<Incompatible<FuseParts<typeof NumberField<"pressed">>, KitParts<typeof KitNumberField>>, never>,
  Exactly<Missing<FuseParts<typeof NumberField<"pressed">>, KitParts<typeof KitNumberField>>, never>,
] = [true, true];

// The dates: Calendar, RangeCalendar, DateField, DatePicker and TimeField.
export const calendar: [
  Exactly<Incompatible<FuseParts<typeof Calendar<"pressed">>, KitParts<typeof KitCalendar>>, never>,
  Exactly<Missing<FuseParts<typeof Calendar<"pressed">>, KitParts<typeof KitCalendar>>, never>,
] = [true, true];
export const rangeCalendar: [
  Exactly<Incompatible<FuseParts<typeof RangeCalendar<"pressed">>, KitParts<typeof KitRangeCalendar>>, never>,
  Exactly<Missing<FuseParts<typeof RangeCalendar<"pressed">>, KitParts<typeof KitRangeCalendar>>, never>,
] = [true, true];
export const dateField: [
  Exactly<Incompatible<FuseParts<typeof DateField<"pressed">>, KitParts<typeof KitDateField>>, never>,
  Exactly<Missing<FuseParts<typeof DateField<"pressed">>, KitParts<typeof KitDateField>>, never>,
] = [true, true];
export const datePicker: [
  Exactly<Incompatible<FuseParts<typeof DatePicker<"pressed">>, KitParts<typeof KitDatePicker>>, never>,
  Exactly<Missing<FuseParts<typeof DatePicker<"pressed">>, KitParts<typeof KitDatePicker>>, never>,
] = [true, true];
export const timeField: [
  Exactly<Incompatible<FuseParts<typeof TimeField<"pressed">>, KitParts<typeof KitTimeField>>, never>,
  Exactly<Missing<FuseParts<typeof TimeField<"pressed">>, KitParts<typeof KitTimeField>>, never>,
] = [true, true];

// The rest: Toast on the kit's ToastProvider, Toolbar and FileUpload on the kit's FileDrop.
export const toast: [
  Exactly<Incompatible<FuseParts<typeof Toast<"pressed">>, KitParts<typeof KitToastProvider>>, never>,
  Exactly<Missing<FuseParts<typeof Toast<"pressed">>, KitParts<typeof KitToastProvider>>, never>,
] = [true, true];
export const toolbar: [
  Exactly<Incompatible<FuseParts<typeof Toolbar<"pressed">>, KitParts<typeof KitToolbar>>, never>,
  Exactly<Missing<FuseParts<typeof Toolbar<"pressed">>, KitParts<typeof KitToolbar>>, never>,
] = [true, true];
export const fileUpload: [
  Exactly<Incompatible<FuseParts<typeof FileUpload<"pressed">>, KitParts<typeof KitFileDrop>>, never>,
  Exactly<Missing<FuseParts<typeof FileUpload<"pressed">>, KitParts<typeof KitFileDrop>>, never>,
] = [true, true];

// The groups beside their kit components: CheckboxGroup and CheckboxItemGroup on the kit's
// CheckboxGroup, FieldSet on its Fieldset, and RadioItemGroup on its radio group.
const SizeRadioItemGroup = makeRadioItemGroup({ value: Size });
export const checkboxGroup: [
  Exactly<Incompatible<FuseParts<typeof CheckboxGroup<"pressed">>, KitParts<typeof KitCheckboxGroup>>, never>,
  Exactly<Missing<FuseParts<typeof CheckboxGroup<"pressed">>, KitParts<typeof KitCheckboxGroup>>, never>,
] = [true, true];
export const checkboxItemGroup: [
  Exactly<
    Incompatible<FuseParts<typeof CheckboxItemGroup<"pressed">>, KitParts<typeof KitCheckboxGroup>>,
    never
  >,
  Exactly<Missing<FuseParts<typeof CheckboxItemGroup<"pressed">>, KitParts<typeof KitCheckboxGroup>>, never>,
] = [true, true];
export const fieldSet: [
  Exactly<Incompatible<FuseParts<typeof FieldSet<"pressed">>, KitParts<typeof KitFieldset>>, never>,
  Exactly<Missing<FuseParts<typeof FieldSet<"pressed">>, KitParts<typeof KitFieldset>>, never>,
] = [true, true];
export const radioItemGroup: [
  Exactly<
    Incompatible<FuseParts<typeof SizeRadioItemGroup<"pressed">>, KitParts<typeof KitSizeRadioGroup>>,
    never
  >,
  Exactly<
    Missing<FuseParts<typeof SizeRadioItemGroup<"pressed">>, KitParts<typeof KitSizeRadioGroup>>,
    never
  >,
] = [true, true];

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
export const command: [
  Exactly<Incompatible<CommandPaletteParts, CommandKitParts>, never>,
  Exactly<Missing<CommandPaletteParts, CommandKitParts>, never>,
] = [true, true];
export const tourPopup: [
  Exactly<Incompatible<TourPopupParts<"pressed">, TourKitParts>, never>,
  Exactly<Missing<TourPopupParts<"pressed">, TourKitParts>, never>,
] = [true, true];
export const dateRangePicker: [
  Exactly<Incompatible<DateRangePickerParts<"pressed">, DateRangePickerKitParts>, never>,
  Exactly<Missing<DateRangePickerParts<"pressed">, DateRangePickerKitParts>, never>,
] = [true, true];
export const actionBar: [
  Exactly<Incompatible<ActionBarParts<"pressed">, ActionBarKitParts>, never>,
  Exactly<Missing<ActionBarParts<"pressed">, ActionBarKitParts>, never>,
  Compatible<ActionBarParts<"pressed">["button"], KitToolbarButtonWithDisabled>,
] = [true, true, true];
export const pagination: [
  Exactly<Incompatible<PaginationParts<"pressed">, PaginationKitParts>, never>,
  Exactly<Missing<PaginationParts<"pressed">, PaginationKitParts>, never>,
] = [true, true];

// The part records inside a part: an accordion item's, and each month's of the calendars.
type KitMonth = KitParts<typeof KitCalendar>["months"][number];
type KitRangeMonth = KitParts<typeof KitRangeCalendar>["months"][number];
type RangePickerCalendar = Parameters<Parameters<DateRangePickerParts<"pressed">["calendar"]>[0]>[0];
export const accordionItem: [
  Exactly<Incompatible<AccordionItemParts, KitParts<typeof KitAccordionItem>>, never>,
  Exactly<Missing<AccordionItemParts, KitParts<typeof KitAccordionItem>>, never>,
] = [true, true];
export const calendarMonth: [
  Exactly<Incompatible<FuseParts<typeof Calendar<"pressed">>["months"][number], KitMonth>, never>,
  Exactly<Missing<FuseParts<typeof Calendar<"pressed">>["months"][number], KitMonth>, never>,
] = [true, true];
export const rangeCalendarMonth: [
  Exactly<Incompatible<FuseParts<typeof RangeCalendar<"pressed">>["months"][number], KitRangeMonth>, never>,
  Exactly<Missing<FuseParts<typeof RangeCalendar<"pressed">>["months"][number], KitRangeMonth>, never>,
] = [true, true];
export const datePickerMonth: [
  Exactly<Incompatible<FuseParts<typeof DatePicker<"pressed">>["months"][number], KitMonth>, never>,
  Exactly<Missing<FuseParts<typeof DatePicker<"pressed">>["months"][number], KitMonth>, never>,
] = [true, true];
export const dateRangePickerCalendar: [
  Exactly<Incompatible<RangePickerCalendar, KitParts<typeof KitRangeCalendar>>, never>,
  Exactly<Missing<RangePickerCalendar, KitParts<typeof KitRangeCalendar>>, never>,
  Exactly<Incompatible<RangePickerCalendar["months"][number], KitRangeMonth>, never>,
  Exactly<Missing<RangePickerCalendar["months"][number], KitRangeMonth>, never>,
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
