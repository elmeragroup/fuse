/// <reference lib="dom" />
/**
 * How `figma:compare` renders each kit definition's cells: one renderer per definition, which turns
 * a cell into the real Fuse element. The page measures and crops the element's root part, the one
 * element in the slot whose `data-slot` is the definition's `slot`, or the one the definition's
 * `element` selects where the root carries no `data-slot`, at any depth, since a radio renders
 * inside its group. A renderer sets the states the markup draws, such as disabled or pending,
 * through the element's props. The page forces hover and focus itself, on the root part, on the
 * part the definition's `statePart` names or on the sibling its `statePeer` names, and writes
 * `data-highlighted` on a highlighted row whose set marks it by that attribute.
 *
 * A renderer's element comes from a module that imports the Fuse build, which exists only after
 * `pnpm --filter @elmeragroup/fuse build`. This module lists each renderer's set and the build
 * entries its module imports, so `page-assets.ts` can check the build first, and imports the
 * modules only in {@link loadRenderers}.
 *
 * To compare a new definition, add a module beside this one whose renderings build its element,
 * and list it below with the definition's key and its `dist/` entry. A client renderer's entry
 * names its module and export once, as a {@link ClientSource}, which both {@link loadRenderers} and
 * the page's bundle read.
 *
 * An overlay draws nothing in static markup: its popup portals into a container it resolves in an
 * effect. A {@link ClientCellRenderer} declares that its cells hydrate on the page instead, which
 * loads a browser bundle of those renderers, as `client-bundle.ts` builds it, and mounts each cell
 * open in its slot.
 */

import { createElement } from "react";
import type { ComponentType, ReactElement } from "react";

import * as Effect from "effect/Effect";
import { renderToStaticMarkup } from "react-dom/server";

import type { ElmeraIconProps } from "../../../fuse/dist/icons.js";
import type { Cell } from "../components/component-spec.ts";
import type { Highlight } from "./cells.ts";

/** A module of the Fuse build, such as `dist/button.js`. */
type BuildEntry = `dist/${string}.js`;

/** Renders the cells of one kit definition with the real Fuse component. */
export type CellRenderer = {
  /**
   * The key of the kit definition whose cells it renders, such as `button`, or `text-styles` for the
   * text style samples.
   */
  readonly set: string;
  /** The Fuse build output `element` imports, or each one, which the run checks for before loading it. */
  readonly entry: BuildEntry | readonly BuildEntry[];
  /**
   * The real Fuse element for a parsed cell, with the states the markup draws set by props, and with
   * the part behind each BOOLEAN property rendered exactly where `turnedOn` names the property, one
   * that starts true included. The capture names every property, to map the parts they hide; the
   * compare page names the ones an instance has on.
   */
  readonly element: (cell: Cell, turnedOn: ReadonlySet<string>) => ReactElement;
  /**
   * The classes the cells pass that a host app compiles in its own Tailwind build, because Fuse's
   * standalone `styles.css` holds only the classes Fuse's own source uses. Separator, Skeleton and
   * Avatar name the docs demos' sizes. Most renderers name none.
   */
  readonly hostClasses?: readonly string[];
  /**
   * How the set's markup shows a highlighted row, for a set with a `state=highlighted` cell: the page
   * forces `:focus` on the row, or writes `data-highlighted` on it. Undefined for a set with none.
   */
  readonly highlight?: Highlight;
  /**
   * The width of the host the element mounts, for a renderer whose host is wider than the measured
   * root. The page spans the cell over enough slots to hold it, so the host does not paint over the
   * next cell, and stops the run when a host lays out past its slot. List detail's pane cell
   * mounts the whole 768px demo and measures the 352px pane at its end, and Action bar mounts a
   * 576px host around its bar. Undefined where the host is no wider than the root's preview width.
   */
  readonly hostWidth?: number;
  /**
   * What the compare page shows of a static cell's host: `measured` hides everything but the
   * measured element, for a part the renderer places among neighbors and ancestors its set does not
   * draw, as a framed Table cell sits among empty cells inside a Frame. Undefined shows the whole
   * host. The page hides a client cell's slot either way, and the capture reads its page unhidden.
   */
  readonly shows?: "measured";
};

/** The part of a renderer its own module defines, beside its import of the Fuse build. */
export type CellRendering = Pick<
  CellRenderer,
  "element" | "hostClasses" | "highlight" | "hostWidth" | "shows"
>;

/**
 * The part of a client renderer its own module defines, which the page's bundle imports. The page
 * mounts the element in the cell's slot with React's `createRoot` and waits for the popup to settle.
 */
export type ClientCellRendering = Pick<CellRenderer, "hostClasses" | "highlight" | "hostWidth"> & {
  /**
   * The real Fuse element for a parsed cell, open through `defaultOpen`, with its popup portalled
   * into `container`, the cell's slot, through the overlay's `container` prop, so the popup lays out
   * beside the trigger inside the slot. `turnedOn` is as for {@link CellRenderer.element}.
   */
  readonly element: (cell: Cell, turnedOn: ReadonlySet<string>, container: HTMLElement) => ReactElement;
  /**
   * The `data-slot` of each element an open composite's box spans, such as its trigger and its
   * popup, whose union the page measures. Undefined for a popup part or a row, which the page
   * measures as any other root.
   */
  readonly union?: readonly string[];
  /**
   * The `data-slot` of an element the component draws after the measured root, in the root's
   * parent, as Popover's arrow beside its scrolling popup. The page shows it with the root, and the
   * capture reads it as the root's last child (`readCell` in `read-page.ts`). It adds nothing to the
   * cell's box. Undefined for none.
   */
  readonly beside?: readonly string[];
};

/**
 * Where a client rendering lives: a module beside this one and the export that holds the rendering.
 * The page's bundle imports it from there, and {@link loadRenderers} loads it from the same place.
 */
export type ClientModule = { readonly url: URL; readonly name: string };

/** A client renderer as `SOURCES` lists it: its set, its build entry and its rendering's module. */
export type ClientSource = Pick<CellRenderer, "set" | "entry"> & { readonly module: ClientModule };

/** Renders the cells of one kit definition by mounting the real Fuse component on the page. */
export type ClientCellRenderer = Pick<CellRenderer, "set" | "entry"> &
  ClientCellRendering & { readonly module: ClientModule };

/** A renderer of either kind. */
export type AnyCellRenderer = CellRenderer | ClientCellRenderer;

/** A renderer's source names a rendering its module does not export. */
export class RendererMissing extends Error {
  readonly _tag = "RendererMissing" as const;
}

/**
 * Whether a renderer's cells hydrate on the page.
 *
 * @param renderer - A renderer of either kind.
 * @returns True for a client renderer.
 */
export function isClientRenderer(renderer: AnyCellRenderer): renderer is ClientCellRenderer {
  return "module" in renderer;
}

/** A static renderer as `SOURCES` lists it, with the import of its module's rendering. */
type StaticSource = Pick<CellRenderer, "set" | "entry"> & {
  readonly load: () => Promise<CellRendering>;
};

type RendererSource = StaticSource | ClientSource;

const SOURCES: readonly RendererSource[] = [
  {
    set: "button",
    entry: "dist/button.js",
    load: async () => (await import("./button-cell.ts")).labelButton,
  },
  {
    set: "icon-button",
    entry: "dist/button.js",
    load: async () => (await import("./button-cell.ts")).iconButton,
  },
  {
    set: "button-group",
    entry: "dist/button-group.js",
    load: async () => (await import("./button-group-cell.ts")).buttonGroup,
  },
  {
    set: "confirm-button",
    entry: "dist/confirm-button.js",
    load: async () => (await import("./confirm-button-cell.ts")).confirmButton,
  },
  {
    set: "toggle",
    entry: "dist/toggle.js",
    load: async () => (await import("./toggle-cell.ts")).labelToggle,
  },
  {
    set: "icon-toggle",
    entry: "dist/toggle.js",
    load: async () => (await import("./toggle-cell.ts")).iconToggle,
  },
  {
    set: "badge",
    entry: "dist/badge.js",
    load: async () => (await import("./badge-cell.ts")).badge,
  },
  {
    set: "kbd",
    entry: "dist/kbd.js",
    load: async () => (await import("./kbd-cell.ts")).kbd,
  },
  {
    set: "kbd-group",
    entry: "dist/kbd.js",
    load: async () => (await import("./kbd-cell.ts")).kbdGroup,
  },
  {
    set: "radio-icon-button",
    entry: "dist/radio-group.js",
    load: async () => (await import("./radio-icon-button-cell.ts")).radioIconButton,
  },
  {
    set: "radio",
    entry: "dist/radio-group.js",
    load: async () => (await import("./radio-cell.ts")).radio,
  },
  {
    set: "radio-row",
    entry: "dist/radio-group.js",
    load: async () => (await import("./radio-row-cell.ts")).radioRow,
  },
  {
    set: "radio-group",
    entry: "dist/radio-group.js",
    load: async () => (await import("./radio-group-cell.ts")).radioGroup,
  },

  {
    set: "checkbox",
    entry: "dist/checkbox.js",
    load: async () => (await import("./checkbox-cell.ts")).checkbox,
  },
  {
    set: "switch",
    entry: "dist/switch.js",
    load: async () => (await import("./switch-cell.ts")).switchCell,
  },
  {
    set: "separator",
    entry: "dist/separator.js",
    load: async () => (await import("./separator-cell.ts")).separator,
  },
  {
    set: "skeleton",
    entry: "dist/skeleton.js",
    load: async () => (await import("./skeleton-cell.ts")).skeleton,
  },
  {
    set: "loader",
    entry: "dist/loader.js",
    load: async () => (await import("./loader-cell.ts")).loader,
  },
  {
    set: "label",
    entry: "dist/field.js",
    load: async () => (await import("./label-cell.ts")).label,
  },
  {
    set: "field-description",
    entry: "dist/field.js",
    load: async () => (await import("./field-text-cell.ts")).fieldDescription,
  },
  {
    set: "field-error",
    entry: "dist/field.js",
    load: async () => (await import("./field-text-cell.ts")).fieldError,
  },
  {
    set: "field-legend",
    entry: "dist/field.js",
    load: async () => (await import("./field-text-cell.ts")).fieldLegend,
  },
  {
    set: "field-title",
    entry: "dist/field.js",
    load: async () => (await import("./field-text-cell.ts")).fieldTitle,
  },
  {
    set: "input",
    entry: "dist/input.js",
    load: async () => (await import("./input-cell.ts")).input,
  },
  {
    set: "input-group",
    entry: "dist/input-group.js",
    load: async () => (await import("./input-group-cell.ts")).inputGroup,
  },
  {
    set: "text-field",
    entry: "dist/text-field.js",
    load: async () => (await import("./text-field-cell.ts")).textField,
  },

  {
    set: "textarea",
    entry: "dist/textarea.js",
    load: async () => (await import("./textarea-cell.ts")).textarea,
  },
  {
    set: "textarea-field",
    entry: "dist/textarea-field.js",
    load: async () => (await import("./textarea-field-cell.ts")).textareaField,
  },
  {
    set: "avatar",
    entry: "dist/avatar.js",
    load: async () => (await import("./avatar-cell.ts")).avatar,
  },
  {
    set: "avatar-group",
    entry: "dist/avatar.js",
    load: async () => (await import("./avatar-cell.ts")).avatarGroup,
  },
  {
    set: "meter",
    entry: "dist/meter.js",
    load: async () => (await import("./meter-cell.ts")).meter,
  },
  {
    set: "pagination-link",
    entry: "dist/pagination.js",
    load: async () => (await import("./pagination-cell.ts")).paginationLink,
  },
  {
    set: "pagination-edge",
    entry: "dist/pagination.js",
    load: async () => (await import("./pagination-cell.ts")).paginationEdge,
  },
  {
    set: "pagination-ellipsis",
    entry: "dist/pagination.js",
    load: async () => (await import("./pagination-cell.ts")).paginationEllipsis,
  },
  {
    set: "pagination-row",
    entry: "dist/pagination.js",
    load: async () => (await import("./pagination-cell.ts")).paginationRow,
  },
  {
    set: "breadcrumb-link",
    entry: "dist/breadcrumb.js",
    load: async () => (await import("./breadcrumb-cell.ts")).breadcrumbLink,
  },
  {
    set: "breadcrumb-page",
    entry: "dist/breadcrumb.js",
    load: async () => (await import("./breadcrumb-cell.ts")).breadcrumbPage,
  },
  {
    set: "breadcrumb-ellipsis",
    entry: "dist/breadcrumb.js",
    load: async () => (await import("./breadcrumb-cell.ts")).breadcrumbEllipsis,
  },
  {
    set: "breadcrumb-separator",
    entry: "dist/breadcrumb.js",
    load: async () => (await import("./breadcrumb-cell.ts")).breadcrumbSeparator,
  },
  {
    set: "breadcrumb-trail",
    entry: "dist/breadcrumb.js",
    load: async () => (await import("./breadcrumb-cell.ts")).breadcrumbTrail,
  },
  {
    set: "select-trigger",
    entry: "dist/select.js",
    load: async () => (await import("./select-trigger-cell.ts")).selectTrigger,
  },
  {
    set: "select-field",
    entry: "dist/select-field.js",
    load: async () => (await import("./select-field-cell.ts")).selectField,
  },

  {
    set: "menu-group-label",
    entry: "dist/dropdown-menu.js",
    module: { url: new URL("menu-cell.ts", import.meta.url), name: "menuGroupLabel" },
  },
  {
    set: "menu-separator",
    entry: "dist/select.js",
    load: async () => (await import("./menu-cell.ts")).menuSeparator,
  },
  {
    set: "select-item",
    entry: "dist/select.js",
    module: { url: new URL("select-cell.ts", import.meta.url), name: "selectItem" },
  },
  {
    set: "select-popup",
    entry: "dist/select.js",
    module: { url: new URL("select-cell.ts", import.meta.url), name: "selectPopup" },
  },
  {
    set: "select-open",
    entry: "dist/select.js",
    module: { url: new URL("select-cell.ts", import.meta.url), name: "selectOpen" },
  },
  {
    set: "popover-content",
    entry: "dist/popover.js",
    module: { url: new URL("popover-cell.ts", import.meta.url), name: "popoverContent" },
  },
  {
    set: "popover-open",
    entry: "dist/popover.js",
    module: { url: new URL("popover-cell.ts", import.meta.url), name: "popoverOpen" },
  },
  {
    set: "tour-popup",
    entry: "dist/tour.js",
    module: { url: new URL("tour-cell.ts", import.meta.url), name: "tourPopup" },
  },
  {
    set: "tour-step",
    entry: "dist/tour.js",
    module: { url: new URL("tour-cell.ts", import.meta.url), name: "tourStep" },
  },
  {
    set: "toast",
    entry: "dist/toast.js",
    module: { url: new URL("toast-cell.ts", import.meta.url), name: "toast" },
  },
  {
    set: "dropdown-menu-item",
    entry: "dist/dropdown-menu.js",
    module: { url: new URL("dropdown-menu-cell.ts", import.meta.url), name: "dropdownMenuItem" },
  },
  {
    set: "dropdown-menu-checkbox-item",
    entry: "dist/dropdown-menu.js",
    module: { url: new URL("dropdown-menu-cell.ts", import.meta.url), name: "dropdownMenuCheckboxItem" },
  },
  {
    set: "dropdown-menu-radio-item",
    entry: "dist/dropdown-menu.js",
    module: { url: new URL("dropdown-menu-cell.ts", import.meta.url), name: "dropdownMenuRadioItem" },
  },
  {
    set: "dropdown-menu-sub-trigger",
    entry: "dist/dropdown-menu.js",
    module: { url: new URL("dropdown-menu-cell.ts", import.meta.url), name: "dropdownMenuSubTrigger" },
  },
  {
    set: "dropdown-menu-popup",
    entry: "dist/dropdown-menu.js",
    module: { url: new URL("dropdown-menu-cell.ts", import.meta.url), name: "dropdownMenuPopup" },
  },
  {
    set: "dropdown-menu-sub-content",
    entry: "dist/dropdown-menu.js",
    module: { url: new URL("dropdown-menu-cell.ts", import.meta.url), name: "dropdownMenuSubContent" },
  },
  {
    set: "dropdown-menu-open",
    entry: "dist/dropdown-menu.js",
    module: { url: new URL("dropdown-menu-cell.ts", import.meta.url), name: "dropdownMenuOpen" },
  },
  {
    set: "dropdown-menu-submenu-open",
    entry: "dist/dropdown-menu.js",
    module: { url: new URL("dropdown-menu-cell.ts", import.meta.url), name: "dropdownMenuSubmenuOpen" },
  },
  {
    set: "combobox-item",
    entry: "dist/combobox.js",
    module: { url: new URL("combobox-cell.ts", import.meta.url), name: "comboboxItem" },
  },
  {
    set: "combobox-empty",
    entry: "dist/combobox.js",
    module: { url: new URL("combobox-cell.ts", import.meta.url), name: "comboboxEmpty" },
  },
  {
    set: "combobox-popup",
    entry: "dist/combobox.js",
    module: { url: new URL("combobox-cell.ts", import.meta.url), name: "comboboxPopup" },
  },
  {
    set: "combobox-open",
    entry: "dist/combobox.js",
    module: { url: new URL("combobox-cell.ts", import.meta.url), name: "comboboxOpen" },
  },
  {
    set: "combobox-chip",
    entry: "dist/combobox.js",
    module: { url: new URL("combobox-cell.ts", import.meta.url), name: "comboboxChip" },
  },
  {
    set: "combobox-chips",
    entry: "dist/combobox.js",
    module: { url: new URL("combobox-cell.ts", import.meta.url), name: "comboboxChips" },
  },
  {
    set: "command-item",
    entry: "dist/command.js",
    module: { url: new URL("command-cell.ts", import.meta.url), name: "commandItem" },
  },
  {
    set: "command-list",
    entry: "dist/command.js",
    module: { url: new URL("command-cell.ts", import.meta.url), name: "commandList" },
  },
  {
    set: "command-palette",
    entry: "dist/command.js",
    module: { url: new URL("command-dialog-cell.ts", import.meta.url), name: "commandPalette" },
  },
  {
    set: "command-dialog-open",
    entry: "dist/command.js",
    module: { url: new URL("command-dialog-cell.ts", import.meta.url), name: "commandDialogOpen" },
  },
  {
    set: "aspect-ratio",
    entry: "dist/aspect-ratio.js",
    load: async () => (await import("./aspect-ratio-cell.ts")).aspectRatio,
  },
  {
    set: "attachment",
    entry: "dist/attachment.js",
    load: async () => (await import("./attachment-cell.ts")).attachment,
  },
  {
    set: "description-list-item",
    entry: "dist/description-list.js",
    load: async () => (await import("./description-list-cell.ts")).descriptionListItem,
  },
  {
    set: "description-list",
    entry: "dist/description-list.js",
    load: async () => (await import("./description-list-cell.ts")).descriptionList,
  },
  {
    set: "list-detail-pane",
    entry: "dist/list-detail.js",
    load: async () => (await import("./list-detail-cell.ts")).listDetail,
  },
  {
    set: "list-detail",
    entry: "dist/list-detail.js",
    load: async () => (await import("./list-detail-cell.ts")).listDetail,
  },
  {
    set: "data-table-filter-bar",
    entry: "dist/data-table-filter.js",
    load: async () => (await import("./data-table-filter-cell.ts")).dataTableFilterBar,
  },
  {
    set: "card",
    entry: "dist/card.js",
    load: async () => (await import("./card-cell.ts")).card,
  },
  {
    set: "frame",
    entry: "dist/frame.js",
    load: async () => (await import("./frame-cell.ts")).frame,
  },
  {
    set: "code",
    entry: "dist/code.js",
    load: async () => (await import("./code-cell.ts")).code,
  },
  {
    set: "timeline-list",
    entry: "dist/timeline.js",
    load: async () => (await import("./timeline-cell.ts")).timeline,
  },
  {
    set: "timeline-list-links",
    entry: "dist/timeline.js",
    load: async () => (await import("./timeline-cell.ts")).timelineLinks,
  },
  {
    set: "table-head",
    entry: "dist/table.js",
    load: async () => (await import("./table-cell.ts")).tableHead,
  },
  {
    set: "table-cell",
    entry: "dist/table.js",
    load: async () => (await import("./table-cell.ts")).tableCell,
  },
  {
    set: "table-row",
    entry: "dist/table.js",
    load: async () => (await import("./table-cell.ts")).tableRow,
  },
  {
    set: "table-caption",
    entry: "dist/table.js",
    load: async () => (await import("./table-cell.ts")).tableCaption,
  },
  {
    set: "frame-table-cell",
    entry: ["dist/frame.js", "dist/table.js"],
    load: async () => (await import("./frame-table-cell.ts")).frameTableCell,
  },
  {
    set: "frame-table-row",
    entry: ["dist/frame.js", "dist/table.js"],
    load: async () => (await import("./frame-table-cell.ts")).frameTableRow,
  },
  {
    set: "frame-table-body",
    entry: ["dist/frame.js", "dist/table.js"],
    load: async () => (await import("./frame-table-cell.ts")).frameTableBody,
  },
  {
    set: "checkbox-card",
    entry: "dist/checkbox-card.js",
    load: async () => (await import("./checkbox-card-cell.ts")).checkboxCard,
  },
  {
    set: "selection-item",
    entry: "dist/selection-item.js",
    load: async () => (await import("./selection-item-cell.ts")).selectionItem,
  },
  {
    set: "date-field",
    entry: "dist/date-field.js",
    load: async () => (await import("./date-field-cell.ts")).dateField,
  },
  {
    set: "date-picker",
    entry: "dist/date-picker.js",
    load: async () => (await import("./date-picker-cell.ts")).datePicker,
  },
  {
    set: "date-range-picker",
    entry: "dist/date-range-picker.js",
    load: async () => (await import("./date-range-picker-cell.ts")).dateRangePicker,
  },
  {
    set: "tabs-trigger",
    entry: "dist/tabs.js",
    load: async () => (await import("./tabs-cell.ts")).tabsTrigger,
  },
  {
    set: "tabs-list",
    entry: "dist/tabs.js",
    load: async () => (await import("./tabs-cell.ts")).tabsList,
  },
  {
    set: "tabs-content",
    entry: "dist/tabs.js",
    load: async () => (await import("./tabs-cell.ts")).tabsContent,
  },
  {
    set: "calendar-day",
    entry: "dist/calendar.js",
    load: async () => (await import("./calendar-day-cell.ts")).calendarDay,
  },
  {
    set: "calendar",
    entry: "dist/calendar.js",
    load: async () => (await import("./calendar-cell.ts")).calendar,
  },
  {
    set: "range-calendar",
    entry: "dist/range-calendar.js",
    load: async () => (await import("./calendar-cell.ts")).rangeCalendar,
  },
  {
    set: "action-bar",
    entry: "dist/action-bar.js",
    load: async () => (await import("./action-bar-cell.ts")).actionBar,
  },
  {
    set: "empty",
    entry: "dist/empty.js",
    load: async () => (await import("./empty-cell.ts")).empty,
  },
  {
    set: "link",
    entry: "dist/link.js",
    load: async () => (await import("./link-cell.ts")).link,
  },
  {
    set: "item",
    entry: "dist/item.js",
    load: async () => (await import("./item-cell.ts")).item,
  },
  {
    set: "item-link",
    entry: "dist/item.js",
    load: async () => (await import("./item-cell.ts")).itemLink,
  },
  {
    set: "alert",
    entry: "dist/alert.js",
    load: async () => (await import("./alert-cell.ts")).alert,
  },
  {
    set: "accordion-item",
    entry: "dist/accordion.js",
    load: async () => (await import("./accordion-cell.ts")).accordionItem,
  },
  {
    set: "sidebar-menu-button",
    entry: "dist/sidebar.js",
    load: async () => (await import("./sidebar-cell.ts")).sidebarMenuButton,
  },
  {
    set: "sidebar-menu-sub-button",
    entry: "dist/sidebar.js",
    load: async () => (await import("./sidebar-cell.ts")).sidebarMenuSubButton,
  },
  {
    set: "sidebar-group-label",
    entry: "dist/sidebar.js",
    load: async () => (await import("./sidebar-cell.ts")).sidebarGroupLabel,
  },
  {
    set: "sidebar-menu-badge",
    entry: "dist/sidebar.js",
    load: async () => (await import("./sidebar-cell.ts")).sidebarMenuBadge,
  },
  {
    set: "sidebar-group",
    entry: "dist/sidebar.js",
    load: async () => (await import("./sidebar-cell.ts")).sidebarGroup,
  },
  {
    set: "sidebar-header",
    entry: "dist/sidebar.js",
    load: async () => (await import("./sidebar-cell.ts")).sidebarHeader,
  },
  {
    set: "sidebar-footer",
    entry: "dist/sidebar.js",
    load: async () => (await import("./sidebar-cell.ts")).sidebarFooter,
  },
  {
    set: "sidebar-menu-sub",
    entry: "dist/sidebar.js",
    load: async () => (await import("./sidebar-cell.ts")).sidebarMenuSub,
  },
  {
    set: "sidebar-menu-item-with-badge",
    entry: "dist/sidebar.js",
    load: async () => (await import("./sidebar-cell.ts")).sidebarMenuItemWithBadge,
  },
  {
    set: "sidebar",
    entry: "dist/sidebar.js",
    load: async () => (await import("./sidebar-cell.ts")).sidebarPanel,
  },
  {
    set: "navigation-menu-bar-trigger",
    entry: "dist/navigation-menu.js",
    load: async () => (await import("./navigation-menu-cell.ts")).navigationMenuBarTrigger,
  },
  {
    set: "navigation-menu-vertical-trigger",
    entry: "dist/navigation-menu.js",
    load: async () => (await import("./navigation-menu-cell.ts")).navigationMenuVerticalTrigger,
  },
  {
    set: "navigation-menu-bar-link",
    entry: "dist/navigation-menu.js",
    load: async () => (await import("./navigation-menu-cell.ts")).navigationMenuBarLink,
  },
  {
    set: "navigation-menu-row-link",
    entry: "dist/navigation-menu.js",
    load: async () => (await import("./navigation-menu-cell.ts")).navigationMenuRowLink,
  },
  {
    set: "navigation-menu-popup",
    entry: "dist/navigation-menu.js",
    module: { url: new URL("navigation-menu-popup-cell.ts", import.meta.url), name: "navigationMenuPopup" },
  },
  {
    set: "number-field-stepper",
    entry: "dist/number-field.js",
    load: async () => (await import("./number-field-cell.ts")).numberFieldStepper,
  },
  {
    set: "number-field",
    entry: "dist/number-field.js",
    load: async () => (await import("./number-field-cell.ts")).numberField,
  },
  {
    set: "file-upload-dropzone",
    entry: "dist/file-upload.js",
    load: async () => (await import("./file-upload-cell.ts")).fileUploadDropzone,
  },
  {
    set: "toolbar",
    entry: "dist/toolbar.js",
    load: async () => (await import("./toolbar-cell.ts")).toolbar,
  },
  {
    set: "toggle-group",
    entry: "dist/toggle-group.js",
    load: async () => (await import("./toggle-group-cell.ts")).toggleGroup,
  },
  {
    set: "segmented-toggle-group",
    entry: "dist/toggle-group.js",
    load: async () => (await import("./toggle-group-cell.ts")).segmentedToggleGroup,
  },
  {
    set: "tooltip-content",
    entry: "dist/tooltip.js",
    module: { url: new URL("tooltip-cell.ts", import.meta.url), name: "tooltipContent" },
  },
  {
    set: "tooltip-open",
    entry: "dist/tooltip.js",
    module: { url: new URL("tooltip-cell.ts", import.meta.url), name: "tooltipOpen" },
  },
  {
    set: "alert-dialog-content",
    entry: "dist/alert-dialog.js",
    module: { url: new URL("alert-dialog-cell.ts", import.meta.url), name: "alertDialogContent" },
  },
  {
    set: "alert-dialog-open",
    entry: "dist/alert-dialog.js",
    module: { url: new URL("alert-dialog-cell.ts", import.meta.url), name: "alertDialogOpen" },
  },
  {
    set: "dialog-content",
    entry: "dist/dialog.js",
    module: { url: new URL("dialog-cell.ts", import.meta.url), name: "dialogContent" },
  },
  {
    set: "dialog-open",
    entry: "dist/dialog.js",
    module: { url: new URL("dialog-cell.ts", import.meta.url), name: "dialogOpen" },
  },
  {
    set: "sheet-content",
    entry: "dist/sheet.js",
    module: { url: new URL("sheet-cell.ts", import.meta.url), name: "sheetContent" },
  },
  {
    set: "sheet-open",
    entry: "dist/sheet.js",
    module: { url: new URL("sheet-cell.ts", import.meta.url), name: "sheetOpen" },
  },
  {
    set: "text-styles",
    entry: ["dist/text.js", "dist/span.js", "dist/heading.js"],
    load: async () => (await import("./text-style-cell.ts")).textStyles,
  },
  {
    set: "list-detail-sheet",
    entry: "dist/list-detail.js",
    module: { url: new URL("list-detail-open-cell.ts", import.meta.url), name: "listDetailSheet" },
  },
  {
    set: "list-detail-open",
    entry: "dist/list-detail.js",
    module: { url: new URL("list-detail-open-cell.ts", import.meta.url), name: "listDetailOpen" },
  },
];

/** The Fuse build output each renderer imports, with repeats where renderers share one. */
export const RENDERER_ENTRIES: readonly string[] = SOURCES.flatMap((source) => [source.entry].flat());

/**
 * Load every renderer, or only those of the sets `only` names. Each one imports the Fuse build, so
 * call this only after `locateFuseBuild` found it.
 *
 * @param only - The keys of the definitions to load renderers for, or undefined for every one.
 * @returns Each renderer, by the key of the definition it renders. The Effect fails with
 *   `RendererMissing` for a source whose module lacks the rendering it names.
 */
export const loadRenderers = Effect.fnUntraced(function* (only?: ReadonlySet<string>) {
  const renderers = yield* Effect.forEach(
    only === undefined ? SOURCES : SOURCES.filter((source) => only.has(source.set)),
    (source): Effect.Effect<AnyCellRenderer, RendererMissing> => {
      if ("module" in source) {
        return loadClientRenderer(source);
      }
      const { load, ...named } = source;
      return Effect.map(Effect.promise(load), (rendering): AnyCellRenderer => ({ ...named, ...rendering }));
    },
    { concurrency: "unbounded" }
  );
  const loaded: ReadonlyMap<string, AnyCellRenderer> = new Map(
    renderers.map((renderer) => [renderer.set, renderer])
  );
  return loaded;
});

/**
 * Load a client renderer from the module its source names. It imports the Fuse build, so call this
 * only after `locateFuseBuild` found it.
 *
 * @param source - The renderer's set, build entry and module.
 * @returns The renderer. The Effect fails with `RendererMissing` when the module has no export by
 *   the source's name, which the source must fix.
 */
const loadClientRenderer = Effect.fnUntraced(function* (source: ClientSource) {
  // SAFETY: a client renderer's module exports a ClientCellRendering under each name a source
  // lists, as `select-cell.ts` does. The page's bundle imports the same name, and rolldown
  // refuses a name the module does not export, so a wrong name fails both loads.
  const renderings = (yield* Effect.promise(() => import(source.module.url.href))) as Readonly<
    Record<string, ClientCellRendering | undefined>
  >;
  const rendering = renderings[source.module.name];
  if (rendering === undefined) {
    return yield* Effect.fail(
      new RendererMissing(`${source.module.url.pathname} exports no rendering ${source.module.name}`)
    );
  }
  const renderer: ClientCellRenderer = { ...source, ...rendering };
  return renderer;
});

/**
 * An icon with the `data-icon` marker a recipe reads to move the padding on its side.
 *
 * @param icon - A Fuse icon from the build.
 * @param marker - The side the icon sits on.
 * @returns The icon element, keyed by its marker.
 */
export function markedIcon(
  icon: ComponentType<ElmeraIconProps>,
  marker: "inline-start" | "inline-end"
): ReactElement {
  // JSX passes `data-icon` through, and an object literal can only name it through a type that
  // lists it.
  const props: ElmeraIconProps & Readonly<Record<"data-icon", string>> = { "data-icon": marker };
  return createElement(icon, { ...props, key: marker });
}

/**
 * Render a cell to static HTML. The page needs no hydration: CSS draws every state, the page
 * forces hover and focus as pseudo classes, and it writes `data-highlighted` on a highlighted row
 * whose set marks it so.
 *
 * @param renderer - The cell's renderer, or the rendering its module defines.
 * @param cell - The parsed cell.
 * @param turnedOn - The BOOLEAN properties that are on, whose parts the cell renders.
 * @returns The element as an HTML string.
 */
export function renderCellHtml(renderer: CellRendering, cell: Cell, turnedOn: ReadonlySet<string>): string {
  return renderToStaticMarkup(renderer.element(cell, turnedOn));
}
