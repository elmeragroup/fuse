import type { ThemeInput } from "@elmeragroup/fuse/theme";

import { mountAccordion } from "../fixtures/effect/accordion";
import { ACTION_BAR_DEFAULTS, mountActionBar } from "../fixtures/effect/action-bar";
import { mountAlerts } from "../fixtures/effect/alert";
import { mountPopover, mountPopoverInfoButton, mountTooltip } from "../fixtures/effect/anchored-popups";
import { mountArtwork } from "../fixtures/effect/artwork";
import { mountAspectRatio } from "../fixtures/effect/aspect-ratio";
import { ATTACHMENT_DEFAULTS, mountAttachment } from "../fixtures/effect/attachment";
import { mountAutocomplete } from "../fixtures/effect/autocomplete";
import { AUTOCOMPLETE_FIELD_DEFAULTS, mountAutocompleteField } from "../fixtures/effect/autocomplete-field";
import { AVATAR_BROKEN, mountAvatar } from "../fixtures/effect/avatar";
import { mountBadges } from "../fixtures/effect/badge";
import { mountBreadcrumb } from "../fixtures/effect/breadcrumb";
import { mountPendingButton } from "../fixtures/effect/button";
import { BUTTON_GROUP_DEFAULTS, mountButtonGroup } from "../fixtures/effect/button-group";
import { CALENDAR_DEFAULTS, mountCalendar, mountRangeCalendar } from "../fixtures/effect/calendar";
import { mountCards } from "../fixtures/effect/card";
import { mountCarousel } from "../fixtures/effect/carousel";
import { CHECKBOX_DEFAULTS, mountCheckbox, mountCheckboxGroup } from "../fixtures/effect/checkbox";
import { mountCheckboxCards } from "../fixtures/effect/checkbox-card";
import { mountCode } from "../fixtures/effect/code";
import { COLLAPSIBLE_DEFAULTS, mountCollapsible } from "../fixtures/effect/collapsible";
import { mountCombobox } from "../fixtures/effect/combobox";
import { COMBOBOX_FIELD_DEFAULTS, mountComboboxField } from "../fixtures/effect/combobox-field";
import { mountCommand } from "../fixtures/effect/command";
import { mountConfirmButton } from "../fixtures/effect/confirm-button";
import { mountDataTable } from "../fixtures/effect/data-table";
import { mountDataTableFilter } from "../fixtures/effect/data-table-filter";
import { mountDataTableRows } from "../fixtures/effect/data-table-rows";
import { mountDataTableSizing } from "../fixtures/effect/data-table-sizing";
import { DATE_FIELD_DEFAULTS, mountDateField, mountDatePicker } from "../fixtures/effect/date-field";
import { DATE_RANGE_PICKER_DEFAULTS, mountDateRangePicker } from "../fixtures/effect/date-range-picker";
import { mountDescriptionList } from "../fixtures/effect/description-list";
import { mountAlertDialog, mountDialog } from "../fixtures/effect/dialogs";
import { mountEmpty } from "../fixtures/effect/empty";
import { FIELD_SET_DEFAULTS, mountFieldSet } from "../fixtures/effect/field-set";
import { mountFileTrigger, mountFileUpload } from "../fixtures/effect/file-upload";
import { mountSwitch, mountTextField, SWITCH_DEFAULTS } from "../fixtures/effect/form-controls";
import { FRAME_DEFAULTS, mountFrame } from "../fixtures/effect/frame";
import { mountHeading } from "../fixtures/effect/heading";
import { INPUT_GROUP_DEFAULTS, mountInputGroup } from "../fixtures/effect/input-group";
import { mountItems } from "../fixtures/effect/item";
import { mountKbd } from "../fixtures/effect/kbd";
import { mountLink } from "../fixtures/effect/link";
import { LIST_DETAIL_OVERLAY, LIST_DETAIL_SPLIT, mountListDetail } from "../fixtures/effect/list-detail";
import { mountLoader } from "../fixtures/effect/loader";
import { mountDropdownMenu, mountSelect } from "../fixtures/effect/menus";
import { METER_DEFAULTS, mountMeter } from "../fixtures/effect/meter";
import {
  mountNavigationMenu,
  mountNavigationMenuInline,
  mountNavigationMenuNested,
} from "../fixtures/effect/navigation-menu";
import { mountNumberField, NUMBER_FIELD_DEFAULTS } from "../fixtures/effect/number-field";
import { mountPagination } from "../fixtures/effect/pagination";
import { mountPhoneNumberField, PHONE_NUMBER_FIELD_DEFAULTS } from "../fixtures/effect/phone-number-field";
import { mountRadioGroup, RADIO_GROUP_DEFAULTS } from "../fixtures/effect/radio-group";
import { mountRadioItems } from "../fixtures/effect/radio-item";
import { mountScrollArea, SCROLL_AREA_DEFAULTS } from "../fixtures/effect/scroll-area";
import { mountSearchField, SEARCH_FIELD_DEFAULTS } from "../fixtures/effect/search-field";
import { mountSelectField, SELECT_FIELD_DEFAULTS } from "../fixtures/effect/select-field";
import { mountSelectionItems } from "../fixtures/effect/selection-item";
import { mountSeparator } from "../fixtures/effect/separator";
import { mountSheet } from "../fixtures/effect/sheet";
import { mountSidebar, SIDEBAR_DEFAULTS } from "../fixtures/effect/sidebar";
import { mountSkeleton } from "../fixtures/effect/skeleton";
import { mountSlider, SLIDER_DEFAULTS } from "../fixtures/effect/slider";
import { mountSpan } from "../fixtures/effect/span";
import { mountTable, TABLE_DEFAULTS } from "../fixtures/effect/table";
import { mountTabs, TABS_DEFAULTS } from "../fixtures/effect/tabs";
import { mountText } from "../fixtures/effect/text";
import { mountTextFieldFrame, TEXT_FIELD_DEFAULTS } from "../fixtures/effect/text-field";
import { mountTextarea, TEXTAREA_DEFAULTS } from "../fixtures/effect/textarea";
import { mountTextareaField, TEXTAREA_FIELD_DEFAULTS } from "../fixtures/effect/textarea-field";
import { mountTimeField, TIME_FIELD_DEFAULTS } from "../fixtures/effect/time-field";
import { mountTimeline, TIMELINE_DEFAULTS } from "../fixtures/effect/timeline";
import { mountToast } from "../fixtures/effect/toast";
import { mountToggle, TOGGLE_DEFAULTS } from "../fixtures/effect/toggle";
import { mountToggleGroup, TOGGLE_GROUP_DEFAULTS } from "../fixtures/effect/toggle-group";
import { mountComposedToolbar, mountToolbar, TOOLBAR_DEFAULTS } from "../fixtures/effect/toolbar";
import { mountTour, mountTourTip } from "../fixtures/effect/tour";
import { renderAccordionOracle } from "../fixtures/react/accordion";
import { renderActionBarOracle } from "../fixtures/react/action-bar";
import { renderAlertsOracle } from "../fixtures/react/alert";
import {
  renderPopoverInfoButtonOracle,
  renderPopoverOracle,
  renderTooltipOracle,
} from "../fixtures/react/anchored-popups";
import { renderArtworkOracle } from "../fixtures/react/artwork";
import { renderAspectRatioOracle } from "../fixtures/react/aspect-ratio";
import { renderAttachmentOracle } from "../fixtures/react/attachment";
import { renderAutocompleteOracle } from "../fixtures/react/autocomplete";
import {
  renderAutocompleteFieldOracle,
  submitAutocompleteFieldOracle,
} from "../fixtures/react/autocomplete-field";
import { renderAvatarOracle } from "../fixtures/react/avatar";
import { renderBadgesOracle } from "../fixtures/react/badge";
import { renderBreadcrumbOracle } from "../fixtures/react/breadcrumb";
import { renderPendingButtonOracle } from "../fixtures/react/button";
import { renderButtonGroupOracle } from "../fixtures/react/button-group";
import { renderCalendarOracle, renderRangeCalendarOracle } from "../fixtures/react/calendar";
import { renderCardsOracle } from "../fixtures/react/card";
import { renderCarouselOracle } from "../fixtures/react/carousel";
import { renderCheckboxGroupOracle, renderCheckboxOracle } from "../fixtures/react/checkbox";
import { renderCheckboxCardsOracle } from "../fixtures/react/checkbox-card";
import { renderCodeOracle } from "../fixtures/react/code";
import { renderCollapsibleOracle } from "../fixtures/react/collapsible";
import { renderComboboxOracle } from "../fixtures/react/combobox";
import { renderComboboxFieldOracle, submitComboboxFieldOracle } from "../fixtures/react/combobox-field";
import { renderCommandOracle } from "../fixtures/react/command";
import { renderConfirmButtonOracle } from "../fixtures/react/confirm-button";
import { renderDataTableOracle } from "../fixtures/react/data-table";
import { renderDataTableFilterOracle } from "../fixtures/react/data-table-filter";
import { renderDataTableRowsOracle } from "../fixtures/react/data-table-rows";
import { renderDataTableSizingOracle } from "../fixtures/react/data-table-sizing";
import { renderDateFieldOracle, renderDatePickerOracle } from "../fixtures/react/date-field";
import { renderDateRangePickerOracle } from "../fixtures/react/date-range-picker";
import { renderDescriptionListOracle } from "../fixtures/react/description-list";
import { renderAlertDialogOracle, renderDialogOracle } from "../fixtures/react/dialogs";
import { renderEmptyOracle } from "../fixtures/react/empty";
import { renderFieldSetOracle } from "../fixtures/react/field-set";
import { renderFileTriggerOracle, renderFileUploadOracle } from "../fixtures/react/file-upload";
import { renderSwitchOracle, renderTextFieldOracle } from "../fixtures/react/form-controls";
import { renderFrameOracle } from "../fixtures/react/frame";
import { renderHeadingOracle } from "../fixtures/react/heading";
import { renderInputGroupOracle } from "../fixtures/react/input-group";
import { renderItemsOracle } from "../fixtures/react/item";
import { renderKbdOracle } from "../fixtures/react/kbd";
import { renderLinkOracle } from "../fixtures/react/link";
import { renderListDetailOracle } from "../fixtures/react/list-detail";
import { renderLoaderOracle } from "../fixtures/react/loader";
import { renderDropdownMenuOracle, renderSelectOracle } from "../fixtures/react/menus";
import { renderMeterOracle } from "../fixtures/react/meter";
import {
  renderNavigationMenuInlineOracle,
  renderNavigationMenuNestedOracle,
  renderNavigationMenuOracle,
} from "../fixtures/react/navigation-menu";
import { renderNumberFieldOracle, submitNumberFieldOracle } from "../fixtures/react/number-field";
import { renderPaginationOracle } from "../fixtures/react/pagination";
import { renderPhoneNumberFieldOracle } from "../fixtures/react/phone-number-field";
import { renderRadioGroupOracle, submitRadioGroupOracle } from "../fixtures/react/radio-group";
import { renderRadioItemsOracle } from "../fixtures/react/radio-item";
import { renderScrollAreaOracle } from "../fixtures/react/scroll-area";
import { renderSearchFieldOracle, submitSearchFieldOracle } from "../fixtures/react/search-field";
import { renderSelectFieldOracle, submitSelectFieldOracle } from "../fixtures/react/select-field";
import { renderSelectionItemsOracle } from "../fixtures/react/selection-item";
import { renderSeparatorOracle } from "../fixtures/react/separator";
import { renderSheetOracle } from "../fixtures/react/sheet";
import { renderSidebarOracle } from "../fixtures/react/sidebar";
import { renderSkeletonOracle } from "../fixtures/react/skeleton";
import { renderSliderOracle } from "../fixtures/react/slider";
import { renderSpanOracle } from "../fixtures/react/span";
import { renderTableOracle } from "../fixtures/react/table";
import { renderTabsOracle } from "../fixtures/react/tabs";
import { renderTextOracle } from "../fixtures/react/text";
import { renderTextFieldFrameOracle, submitTextFieldOracle } from "../fixtures/react/text-field";
import { renderTextareaOracle } from "../fixtures/react/textarea";
import { renderTextareaFieldOracle, submitTextareaFieldOracle } from "../fixtures/react/textarea-field";
import { renderTimeFieldOracle } from "../fixtures/react/time-field";
import { renderTimelineOracle } from "../fixtures/react/timeline";
import { renderToastOracle } from "../fixtures/react/toast";
import { renderToggleOracle } from "../fixtures/react/toggle";
import { renderToggleGroupOracle } from "../fixtures/react/toggle-group";
import { renderComposedToolbarOracle, renderToolbarOracle } from "../fixtures/react/toolbar";
import { renderTourOracle, renderTourTipOracle } from "../fixtures/react/tour";

// Every fixture pair the gallery shows, one entry per component, with the states the looks cases
// draw. The option objects are copied from `test/looks/cases/*.ts`, which import Vitest and so
// cannot load in the gallery.

/** What a React oracle returns: its container, which the gallery moves into the React column. */
type Rendered = { readonly host: HTMLElement };

/** What an Effect fixture returns: its container, in the parent the gallery passed. */
type Mounted = { readonly host: HTMLElement };

/** One state of a component: how each renderer draws it. */
export type GalleryState = {
  readonly name: string;
  /**
   * Whether the state draws one renderer at a time on the page, for a modal or a page-fixed part
   * such as a Dialog or a Sidebar, where two at once would fight over focus, inert and the frame.
   */
  readonly page: boolean;
  /** Renders React Fuse's side under a ThemeScope. */
  readonly react: (theme: ThemeInput) => Rendered;
  /** Mounts Fuse for Effect UI's side into `parent`. It follows the document's theme. */
  readonly effect: (parent: HTMLElement) => Mounted;
};

/** One component in the sidebar. */
export type GalleryEntry = {
  /** The URL hash that selects it, such as `date-picker`. */
  readonly id: string;
  readonly label: string;
  readonly states: ReadonlyArray<GalleryState>;
};

const entry = (id: string, label: string, ...states: ReadonlyArray<GalleryState>): GalleryEntry => ({
  id,
  label,
  states,
});

/** A state with no options. */
const only = (
  name: string,
  react: (theme: ThemeInput) => Rendered,
  effect: (parent: HTMLElement) => Mounted,
  page = false
): GalleryState => ({ name, page, react, effect });

/** One state per option object, each drawn by the same pair. */
const each = <O>(
  react: (options: O, theme: ThemeInput) => Rendered,
  effect: (options: O, parent: HTMLElement) => Mounted,
  states: ReadonlyArray<readonly [string, O]>,
  page = false
): ReadonlyArray<GalleryState> =>
  states.map(([name, options]) => ({
    name,
    page,
    react: (theme) => react(options, theme),
    effect: (parent) => effect(options, parent),
  }));

/**
 * Like `each`, but for a field whose `required` state shows its message only after a submit:
 * React Fuse's form is submitted, where the Effect consumer passes `invalid`, as looks does.
 */
const eachRequired = <O extends { readonly required: boolean }>(
  react: (options: O, theme: ThemeInput) => Rendered,
  submit: (host: Element) => void,
  effect: (options: O, parent: HTMLElement) => Mounted,
  states: ReadonlyArray<readonly [string, O]>
): ReadonlyArray<GalleryState> =>
  each(
    (options: O, theme) => {
      const oracle = react(options, theme);
      if (options.required) submit(oracle.host);
      return oracle;
    },
    effect,
    states
  );

const DIALOG = { open: false, locale: "en-US", closeLabel: null, popupClass: null } as const;

export const ENTRIES: ReadonlyArray<GalleryEntry> = [
  entry(
    "accordion",
    "Accordion",
    only(
      "default",
      (theme) => renderAccordionOracle(["shipping"], theme),
      (parent) => mountAccordion(["shipping"], parent)
    )
  ),
  entry(
    "action-bar",
    "ActionBar",
    ...each(renderActionBarOracle, mountActionBar, [["open", ACTION_BAR_DEFAULTS]])
  ),
  entry("alert", "Alert", only("statuses", renderAlertsOracle, mountAlerts)),
  entry(
    "alert-dialog",
    "AlertDialog",
    ...each(
      renderAlertDialogOracle,
      mountAlertDialog,
      [
        ["default", { variant: "destructive", locale: "en-US", performing: false }],
        ["performing", { variant: "destructive", locale: "en-US", performing: true }],
      ],
      true
    )
  ),
  entry("artwork", "Artwork", only("default", renderArtworkOracle, mountArtwork)),
  entry(
    "aspect-ratio",
    "AspectRatio",
    ...each(renderAspectRatioOracle, mountAspectRatio, [
      ["16:9", { ratio: "16:9" }],
      ["9:16", { ratio: "9:16" }],
    ])
  ),
  entry(
    "attachment",
    "Attachment",
    ...each(renderAttachmentOracle, mountAttachment, [
      ["row", ATTACHMENT_DEFAULTS],
      ["error-tile", { state: "error", orientation: "vertical" }],
    ])
  ),
  entry("autocomplete", "Autocomplete", only("default", renderAutocompleteOracle, mountAutocomplete, true)),
  entry(
    "autocomplete-field",
    "AutocompleteField",
    ...eachRequired(renderAutocompleteFieldOracle, submitAutocompleteFieldOracle, mountAutocompleteField, [
      ["default", { ...AUTOCOMPLETE_FIELD_DEFAULTS, description: "Any fruit will do.", status: "1 fruit" }],
      ["empty", { ...AUTOCOMPLETE_FIELD_DEFAULTS, value: "" }],
      ["buttons", { ...AUTOCOMPLETE_FIELD_DEFAULTS, showTrigger: true, showClear: true }],
      ["read-only", { ...AUTOCOMPLETE_FIELD_DEFAULTS, readOnly: true }],
      [
        "invalid",
        { ...AUTOCOMPLETE_FIELD_DEFAULTS, invalid: true, error: "Pick a fruit.", showTrigger: true },
      ],
      ["disabled", { ...AUTOCOMPLETE_FIELD_DEFAULTS, disabled: true, showTrigger: true }],
      [
        "required",
        {
          ...AUTOCOMPLETE_FIELD_DEFAULTS,
          value: "",
          required: true,
          invalid: true,
          requiredMessage: "Type a fruit first.",
        },
      ],
    ])
  ),
  entry(
    "avatar",
    "Avatar",
    ...each(renderAvatarOracle, mountAvatar, [["group", { sources: [AVATAR_BROKEN, AVATAR_BROKEN] }]])
  ),
  entry("badge", "Badge", only("variants", renderBadgesOracle, mountBadges)),
  entry("breadcrumb", "Breadcrumb", only("default", renderBreadcrumbOracle, mountBreadcrumb)),
  entry("button", "Button", only("pending", renderPendingButtonOracle, mountPendingButton)),
  entry(
    "button-group",
    "ButtonGroup",
    ...each(renderButtonGroupOracle, mountButtonGroup, [
      ["horizontal", BUTTON_GROUP_DEFAULTS],
      ["vertical", { orientation: "vertical" }],
    ])
  ),
  entry(
    "calendar",
    "Calendar",
    ...each(renderCalendarOracle, mountCalendar, [
      ["default", CALENDAR_DEFAULTS],
      [
        "bounded",
        { ...CALENDAR_DEFAULTS, min: "2021-10-10", max: "2021-10-20", unavailable: ["2021-10-15"] },
      ],
      ["invalid", { ...CALENDAR_DEFAULTS, unavailable: ["2021-10-14"] }],
    ])
  ),
  entry("card", "Card", only("all", renderCardsOracle, mountCards)),
  entry("carousel", "Carousel", only("default", renderCarouselOracle, mountCarousel)),
  entry(
    "checkbox",
    "Checkbox",
    ...each(renderCheckboxOracle, mountCheckbox, [
      ["checked", { ...CHECKBOX_DEFAULTS, checked: true }],
      ["invalid", { ...CHECKBOX_DEFAULTS, invalid: true }],
    ]),
    only("group", (theme) => renderCheckboxGroupOracle(theme), mountCheckboxGroup),
    only(
      "group-framed",
      (theme) => renderCheckboxGroupOracle(theme, { framed: true, invalid: true }),
      (parent) => mountCheckboxGroup(parent, { framed: true, invalid: true })
    )
  ),
  entry("checkbox-card", "CheckboxCard", only("default", renderCheckboxCardsOracle, mountCheckboxCards)),
  entry("code", "Code", only("default", renderCodeOracle, mountCode)),
  entry(
    "collapsible",
    "Collapsible",
    ...each(renderCollapsibleOracle, mountCollapsible, [["open", { ...COLLAPSIBLE_DEFAULTS, open: true }]])
  ),
  entry("combobox", "Combobox", only("default", renderComboboxOracle, mountCombobox, true)),
  entry(
    "combobox-field",
    "ComboboxField",
    ...eachRequired(renderComboboxFieldOracle, submitComboboxFieldOracle, mountComboboxField, [
      ["default", { ...COMBOBOX_FIELD_DEFAULTS, description: "Pick one fruit." }],
      ["empty", { ...COMBOBOX_FIELD_DEFAULTS, value: null }],
      ["clear", { ...COMBOBOX_FIELD_DEFAULTS, showClear: true }],
      ["read-only", { ...COMBOBOX_FIELD_DEFAULTS, readOnly: true }],
      ["invalid", { ...COMBOBOX_FIELD_DEFAULTS, invalid: true, error: "Pick a fruit." }],
      ["disabled", { ...COMBOBOX_FIELD_DEFAULTS, disabled: true }],
      [
        "required",
        {
          ...COMBOBOX_FIELD_DEFAULTS,
          value: null,
          required: true,
          invalid: true,
          requiredMessage: "Choose a fruit first.",
        },
      ],
    ])
  ),
  entry(
    "command",
    "Command",
    ...each(renderCommandOracle, mountCommand, [
      ["inline", { palette: "inline" }],
      ["virtual", { palette: "virtual" }],
    ]),
    ...each(renderCommandOracle, mountCommand, [["dialog", { palette: "dialog" }]], true)
  ),
  entry("confirm-button", "ConfirmButton", only("default", renderConfirmButtonOracle, mountConfirmButton)),
  entry(
    "data-table",
    "DataTable",
    ...each(renderDataTableOracle, mountDataTable, [
      ["default", { demo: "default" }],
      ["sorting", { demo: "sorting" }],
      ["pagination", { demo: "pagination" }],
      ["server-paged", { demo: "server" }],
      ["loading", { demo: "loading" }],
      ["empty", { demo: "empty" }],
    ]),
    ...each(renderDataTableRowsOracle, mountDataTableRows, [
      ["row-selection", { demo: "row-selection" }],
      ["column-visibility", { demo: "column-visibility" }],
      ["row-press", { demo: "row-press" }],
      ["row-actions", { demo: "row-actions" }],
      ["cell-overrides", { demo: "cell-overrides" }],
      ["plain-parts", { demo: "plain-parts" }],
    ]),
    ...each(renderDataTableSizingOracle, mountDataTableSizing, [
      ["column-resizing", { demo: "column-resizing" }],
      ["proportional-widths", { demo: "proportional-widths" }],
    ])
  ),
  entry(
    "data-table-filter",
    "DataTableFilter",
    ...each(renderDataTableFilterOracle, mountDataTableFilter, [
      ["default", "default"],
      ["server-facets", "server"],
      ["3000-options", "high"],
      ["toggle", "toggle"],
      ["composed-bar", "composed"],
      ["values-footer", "footer"],
      ["date-editor", "calendar"],
    ])
  ),
  entry(
    "date-field",
    "DateField",
    ...each(renderDateFieldOracle, mountDateField, [
      ["default", DATE_FIELD_DEFAULTS],
      ["invalid", { ...DATE_FIELD_DEFAULTS, invalid: true, errorMessage: "Choose another date." }],
      ["sm", { ...DATE_FIELD_DEFAULTS, size: "sm" }],
    ])
  ),
  entry(
    "date-picker",
    "DatePicker",
    ...each(renderDatePickerOracle, mountDatePicker, [
      ["default", DATE_FIELD_DEFAULTS],
      ["invalid", { ...DATE_FIELD_DEFAULTS, invalid: true, errorMessage: "Choose another date." }],
      ["sm", { ...DATE_FIELD_DEFAULTS, size: "sm" }],
    ])
  ),
  entry(
    "date-range-picker",
    "DateRangePicker",
    ...each(renderDateRangePickerOracle, mountDateRangePicker, [
      ["default", DATE_RANGE_PICKER_DEFAULTS],
      ["invalid", { ...DATE_RANGE_PICKER_DEFAULTS, invalid: true, errorMessage: "Pick other nights." }],
      ["sm", { ...DATE_RANGE_PICKER_DEFAULTS, size: "sm" }],
    ])
  ),
  entry(
    "description-list",
    "DescriptionList",
    ...each(renderDescriptionListOracle, mountDescriptionList, [
      ["responsive", { layout: "responsive", dividers: true }],
      ["inline", { layout: "inline", dividers: true }],
    ])
  ),
  entry("dialog", "Dialog", ...each(renderDialogOracle, mountDialog, [["default", DIALOG]], true)),
  entry("dropdown-menu", "DropdownMenu", only("default", renderDropdownMenuOracle, mountDropdownMenu, true)),
  entry("empty", "Empty", only("default", renderEmptyOracle, mountEmpty)),
  entry(
    "field-set",
    "FieldSet",
    ...each(renderFieldSetOracle, mountFieldSet, [
      ["wide", FIELD_SET_DEFAULTS],
      ["narrow", { ...FIELD_SET_DEFAULTS, width: 320 }],
    ])
  ),
  entry(
    "file-trigger",
    "FileTrigger",
    ...each(renderFileTriggerOracle, mountFileTrigger, [
      ["default", { disabled: false, capture: false }],
      ["camera", { disabled: false, capture: true }],
    ])
  ),
  entry(
    "file-upload",
    "FileUpload",
    ...each(renderFileUploadOracle, mountFileUpload, [["default", { disabled: false }]])
  ),
  entry(
    "frame",
    "Frame",
    ...each(renderFrameOracle, mountFrame, [
      ["gutter", FRAME_DEFAULTS],
      ["flush", { layout: "flush" }],
    ])
  ),
  entry("heading", "Heading", only("default", renderHeadingOracle, mountHeading)),
  entry(
    "input-group",
    "InputGroup",
    ...each(renderInputGroupOracle, mountInputGroup, [
      ["default", INPUT_GROUP_DEFAULTS],
      ["sm", { ...INPUT_GROUP_DEFAULTS, size: "sm" }],
      ["disabled", { ...INPUT_GROUP_DEFAULTS, disabled: true }],
      ["textarea", { ...INPUT_GROUP_DEFAULTS, textarea: true }],
    ])
  ),
  entry(
    "item",
    "Item",
    ...each(renderItemsOracle, mountItems, [
      ["default", { group: "default" }],
      ["compact", { group: "compact" }],
    ])
  ),
  entry("kbd", "Kbd", only("default", renderKbdOracle, mountKbd)),
  entry("link", "Link", only("default", renderLinkOracle, mountLink)),
  entry(
    "list-detail",
    "ListDetail",
    ...each(renderListDetailOracle, mountListDetail, [["split", LIST_DETAIL_SPLIT]]),
    // Closed, unlike looks' case, so the gallery's controls stay usable until an order is picked.
    ...each(
      renderListDetailOracle,
      mountListDetail,
      [["overlay", { ...LIST_DETAIL_OVERLAY, open: false }]],
      true
    )
  ),
  entry("loader", "Loader", only("default", renderLoaderOracle, mountLoader)),
  entry(
    "meter",
    "Meter",
    ...each(renderMeterOracle, mountMeter, [
      ["low", METER_DEFAULTS],
      ["warning", { ...METER_DEFAULTS, value: 85 }],
      ["full", { ...METER_DEFAULTS, value: 100, mode: "success-only-when-full" }],
    ])
  ),
  entry(
    "navigation-menu",
    "NavigationMenu",
    only("default", renderNavigationMenuOracle, mountNavigationMenu),
    only("nested", renderNavigationMenuNestedOracle, mountNavigationMenuNested),
    only("inline", renderNavigationMenuInlineOracle, mountNavigationMenuInline)
  ),
  entry(
    "number-field",
    "NumberField",
    ...eachRequired(renderNumberFieldOracle, submitNumberFieldOracle, mountNumberField, [
      ["default", { ...NUMBER_FIELD_DEFAULTS, denomination: "kr", description: "Whole packs." }],
      ["at-max", { ...NUMBER_FIELD_DEFAULTS, value: 10, min: 0, max: 10 }],
      ["read-only", { ...NUMBER_FIELD_DEFAULTS, readOnly: true }],
      ["invalid", { ...NUMBER_FIELD_DEFAULTS, invalid: true, error: "Enter a quantity." }],
      ["disabled", { ...NUMBER_FIELD_DEFAULTS, disabled: true }],
      ["sm", { ...NUMBER_FIELD_DEFAULTS, size: "sm" }],
      ["pending", { ...NUMBER_FIELD_DEFAULTS, pending: true }],
      ["success", { ...NUMBER_FIELD_DEFAULTS, pending: true, success: true }],
      [
        "required",
        {
          ...NUMBER_FIELD_DEFAULTS,
          value: null,
          required: true,
          invalid: true,
          requiredMessage: "Enter how many.",
        },
      ],
    ])
  ),
  entry("pagination", "Pagination", only("default", renderPaginationOracle, mountPagination)),
  entry(
    "phone-number-field",
    "PhoneNumberField",
    ...each(renderPhoneNumberFieldOracle, mountPhoneNumberField, [
      ["default", { ...PHONE_NUMBER_FIELD_DEFAULTS, description: "For delivery updates." }],
      ["read-only", { ...PHONE_NUMBER_FIELD_DEFAULTS, readOnly: true }],
      ["invalid", { ...PHONE_NUMBER_FIELD_DEFAULTS, invalid: true, error: "Enter a mobile number." }],
      ["disabled", { ...PHONE_NUMBER_FIELD_DEFAULTS, disabled: true }],
      ["sm", { ...PHONE_NUMBER_FIELD_DEFAULTS, size: "sm" }],
      ["one-country", { ...PHONE_NUMBER_FIELD_DEFAULTS, value: "", countries: ["SE"] }],
    ])
  ),
  entry("popover", "Popover", ...each(renderPopoverOracle, mountPopover, [["default", { showArrow: true }]])),
  entry(
    "popover-info-button",
    "PopoverInfoButton",
    only("default", renderPopoverInfoButtonOracle, mountPopoverInfoButton)
  ),
  entry(
    "radio-group",
    "RadioGroup",
    ...eachRequired(renderRadioGroupOracle, submitRadioGroupOracle, mountRadioGroup, [
      ["rows", { ...RADIO_GROUP_DEFAULTS, value: "fixed", secondDisabled: true }],
      ["invalid", { ...RADIO_GROUP_DEFAULTS, value: "fixed", invalid: true }],
      ["icons", { ...RADIO_GROUP_DEFAULTS, kind: "icons", value: "list", orientation: "horizontal" }],
      ["labeled", { ...RADIO_GROUP_DEFAULTS, label: "Contract", description: "Billed monthly." }],
      ["pending", { ...RADIO_GROUP_DEFAULTS, label: "Contract", pending: true }],
      [
        "invalid-message",
        {
          ...RADIO_GROUP_DEFAULTS,
          value: "fixed",
          label: "Contract",
          invalid: true,
          errorMessage: "Pick again.",
        },
      ],
      [
        "required",
        {
          ...RADIO_GROUP_DEFAULTS,
          label: "Contract",
          required: true,
          invalid: true,
          requiredMessage: "Pick a contract.",
        },
      ],
    ])
  ),
  entry(
    "radio-item",
    "RadioItem",
    ...each(renderRadioItemsOracle, mountRadioItems, [
      ["vertical", { orientation: "vertical" }],
      ["horizontal", { orientation: "horizontal" }],
    ])
  ),
  entry(
    "range-calendar",
    "RangeCalendar",
    ...each(renderRangeCalendarOracle, mountRangeCalendar, [
      ["default", { ...CALENDAR_DEFAULTS, start: "2021-10-12", end: "2021-10-20" }],
      [
        "unavailable",
        { ...CALENDAR_DEFAULTS, start: "2021-10-12", end: "2021-10-20", unavailable: ["2021-10-15"] },
      ],
      ["invalid", { ...CALENDAR_DEFAULTS, start: "2021-10-12", end: "2021-10-20", min: "2021-10-14" }],
    ])
  ),
  entry(
    "scroll-area",
    "ScrollArea",
    ...each(renderScrollAreaOracle, mountScrollArea, [
      ["vertical", SCROLL_AREA_DEFAULTS],
      ["horizontal", { ...SCROLL_AREA_DEFAULTS, orientation: "horizontal" }],
    ])
  ),
  entry(
    "search-field",
    "SearchField",
    ...eachRequired(renderSearchFieldOracle, submitSearchFieldOracle, mountSearchField, [
      ["default", { ...SEARCH_FIELD_DEFAULTS, description: "By meter number." }],
      ["empty", { ...SEARCH_FIELD_DEFAULTS, value: "" }],
      ["sm", { ...SEARCH_FIELD_DEFAULTS, size: "sm" }],
      ["read-only", { ...SEARCH_FIELD_DEFAULTS, readOnly: true }],
      ["disabled", { ...SEARCH_FIELD_DEFAULTS, disabled: true }],
      ["invalid", { ...SEARCH_FIELD_DEFAULTS, invalid: true, error: "No meter matches." }],
      [
        "required",
        {
          ...SEARCH_FIELD_DEFAULTS,
          value: "",
          required: true,
          invalid: true,
          requiredMessage: "Enter a meter.",
        },
      ],
    ])
  ),
  entry("select", "Select", only("default", renderSelectOracle, mountSelect, true)),
  entry(
    "select-field",
    "SelectField",
    ...eachRequired(renderSelectFieldOracle, submitSelectFieldOracle, mountSelectField, [
      ["default", { ...SELECT_FIELD_DEFAULTS, description: "You can change plan later." }],
      ["placeholder", { ...SELECT_FIELD_DEFAULTS, value: null }],
      ["read-only", { ...SELECT_FIELD_DEFAULTS, readOnly: true }],
      ["invalid", { ...SELECT_FIELD_DEFAULTS, invalid: true, error: "Pick a plan." }],
      ["disabled", { ...SELECT_FIELD_DEFAULTS, disabled: true }],
      ["sm", { ...SELECT_FIELD_DEFAULTS, size: "sm" }],
      [
        "required",
        {
          ...SELECT_FIELD_DEFAULTS,
          value: null,
          required: true,
          invalid: true,
          requiredMessage: "Choose a plan first.",
        },
      ],
    ])
  ),
  entry(
    "selection-item",
    "SelectionItem",
    ...each(renderSelectionItemsOracle, mountSelectionItems, [
      ["vertical", { orientation: "vertical" }],
      ["horizontal", { orientation: "horizontal" }],
    ])
  ),
  entry(
    "separator",
    "Separator",
    ...each(renderSeparatorOracle, mountSeparator, [
      ["horizontal", { orientation: "horizontal" }],
      ["vertical", { orientation: "vertical" }],
    ])
  ),
  entry(
    "sheet",
    "Sheet",
    ...each(
      renderSheetOracle,
      mountSheet,
      [
        ["bottom", { side: "bottom", locale: "en-US" }],
        ["right", { side: "right", locale: "en-US" }],
      ],
      true
    )
  ),
  entry(
    "sidebar",
    "Sidebar",
    ...each(
      renderSidebarOracle,
      mountSidebar,
      [
        ["sidebar", SIDEBAR_DEFAULTS],
        ["floating", { ...SIDEBAR_DEFAULTS, variant: "floating" }],
        ["inset", { ...SIDEBAR_DEFAULTS, variant: "inset" }],
      ],
      true
    )
  ),
  entry(
    "skeleton",
    "Skeleton",
    ...each(renderSkeletonOracle, mountSkeleton, [
      ["loading", { loading: true }],
      ["content", { loading: false }],
      ["fallback", { loading: true, fallback: true }],
    ])
  ),
  entry(
    "slider",
    "Slider",
    ...each(renderSliderOracle, mountSlider, [
      ["default", { ...SLIDER_DEFAULTS, showValue: true }],
      ["range", { ...SLIDER_DEFAULTS, label: "Price", value: [20, 80], showValue: true }],
      ["invalid", { ...SLIDER_DEFAULTS, invalid: true }],
      ["vertical", { ...SLIDER_DEFAULTS, orientation: "vertical", showValue: true }],
      ["vertical-max", { ...SLIDER_DEFAULTS, orientation: "vertical", value: 100 }],
      [
        "vertical-range",
        { ...SLIDER_DEFAULTS, orientation: "vertical", label: "Price", value: [20, 80], showValue: true },
      ],
    ])
  ),
  entry("span", "Span", only("default", renderSpanOracle, mountSpan)),
  entry(
    "switch",
    "Switch",
    ...each(renderSwitchOracle, mountSwitch, [
      ["off", { ...SWITCH_DEFAULTS, checked: false }],
      ["on", { ...SWITCH_DEFAULTS, checked: true }],
    ])
  ),
  entry(
    "table",
    "Table",
    ...each(renderTableOracle, mountTable, [
      ["wide", { ...TABLE_DEFAULTS, loading: false }],
      ["compact", { narrow: false, variant: "non-bordered-compact", loading: false }],
      ["loading", TABLE_DEFAULTS],
    ])
  ),
  entry(
    "tabs",
    "Tabs",
    ...each(renderTabsOracle, mountTabs, [
      ["default", { ...TABS_DEFAULTS, variant: "default" }],
      ["line", { ...TABS_DEFAULTS, variant: "line" }],
    ])
  ),
  entry("text", "Text", only("default", renderTextOracle, mountText)),
  entry(
    "text-field",
    "TextField",
    ...eachRequired(renderTextFieldFrameOracle, submitTextFieldOracle, mountTextFieldFrame, [
      ["default", { ...TEXT_FIELD_DEFAULTS, description: "For receipts." }],
      ["disabled", { ...TEXT_FIELD_DEFAULTS, disabled: true }],
      ["read-only", { ...TEXT_FIELD_DEFAULTS, readOnly: true }],
      ["invalid", { ...TEXT_FIELD_DEFAULTS, invalid: true, error: "Enter a work email." }],
      ["sm", { ...TEXT_FIELD_DEFAULTS, size: "sm" }],
      ["icon", { ...TEXT_FIELD_DEFAULTS, icon: true }],
      ["pending", { ...TEXT_FIELD_DEFAULTS, pending: true }],
      ["success", { ...TEXT_FIELD_DEFAULTS, pending: true, success: true }],
      ["card", { ...TEXT_FIELD_DEFAULTS, variant: "card", description: "Work or home." }],
      [
        "card-invalid",
        {
          ...TEXT_FIELD_DEFAULTS,
          variant: "card",
          description: "Work or home.",
          invalid: true,
          error: "Too long.",
        },
      ],
      ["inline", { ...TEXT_FIELD_DEFAULTS, variant: "inline" }],
      ["inline-invalid", { ...TEXT_FIELD_DEFAULTS, variant: "inline", invalid: true, error: "Too long." }],
      [
        "required",
        {
          ...TEXT_FIELD_DEFAULTS,
          value: "",
          required: true,
          invalid: true,
          requiredMessage: "Enter your email.",
        },
      ],
    ]),
    ...each(renderTextFieldOracle, mountTextField, [
      ["form", { invalid: false }],
      ["form-invalid", { invalid: true }],
    ])
  ),
  entry(
    "textarea",
    "Textarea",
    ...each(renderTextareaOracle, mountTextarea, [
      ["default", { ...TEXTAREA_DEFAULTS, size: "default" }],
      ["sm", { ...TEXTAREA_DEFAULTS, size: "sm" }],
    ])
  ),
  entry(
    "textarea-field",
    "TextareaField",
    ...eachRequired(renderTextareaFieldOracle, submitTextareaFieldOracle, mountTextareaField, [
      ["default", { ...TEXTAREA_FIELD_DEFAULTS, description: "Shown to other users." }],
      ["counter", { ...TEXTAREA_FIELD_DEFAULTS, maxLength: 120 }],
      ["disabled", { ...TEXTAREA_FIELD_DEFAULTS, disabled: true }],
      ["invalid", { ...TEXTAREA_FIELD_DEFAULTS, invalid: true, error: "Keep it short." }],
      ["sm", { ...TEXTAREA_FIELD_DEFAULTS, size: "sm" }],
      [
        "required",
        {
          ...TEXTAREA_FIELD_DEFAULTS,
          value: "",
          required: true,
          invalid: true,
          requiredMessage: "Tell us about you.",
        },
      ],
    ])
  ),
  entry(
    "time-field",
    "TimeField",
    ...each(renderTimeFieldOracle, mountTimeField, [
      ["default", TIME_FIELD_DEFAULTS],
      ["invalid", { ...TIME_FIELD_DEFAULTS, invalid: true }],
      ["sm", { ...TIME_FIELD_DEFAULTS, size: "sm" }],
    ])
  ),
  entry(
    "timeline",
    "Timeline",
    ...each(renderTimelineOracle, mountTimeline, [
      ["vertical", TIMELINE_DEFAULTS],
      ["horizontal", { layout: "horizontal", indicatorSize: "dot", badges: false }],
      ["badges", { layout: "vertical", indicatorSize: "dot", badges: true }],
      ["alternate-badges", { layout: "alternate", indicatorSize: "md", badges: true }],
    ])
  ),
  entry("toast", "Toast", only("default", renderToastOracle, mountToast, true)),
  entry(
    "toggle",
    "Toggle",
    ...each(renderToggleOracle, mountToggle, [
      ["unpressed", { ...TOGGLE_DEFAULTS, pressed: false, variant: "outline" }],
      ["pressed", { ...TOGGLE_DEFAULTS, pressed: true, variant: "outline" }],
    ])
  ),
  entry(
    "toggle-group",
    "ToggleGroup",
    ...each(renderToggleGroupOracle, mountToggleGroup, [
      ["segmented", { ...TOGGLE_GROUP_DEFAULTS, spacing: 0, variant: "outline" }],
      ["vertical", { ...TOGGLE_GROUP_DEFAULTS, orientation: "vertical", variant: "outline" }],
    ])
  ),
  entry(
    "toolbar",
    "Toolbar",
    ...each(renderToolbarOracle, mountToolbar, [
      ["horizontal", { ...TOOLBAR_DEFAULTS, orientation: "horizontal" }],
      ["vertical", { ...TOOLBAR_DEFAULTS, orientation: "vertical" }],
    ]),
    only("composed", renderComposedToolbarOracle, mountComposedToolbar)
  ),
  entry("tooltip", "Tooltip", only("default", renderTooltipOracle, mountTooltip)),
  entry(
    "tour",
    "Tour",
    only("tour", renderTourOracle, mountTour, true),
    only("tip", renderTourTipOracle, mountTourTip, true)
  ),
];
