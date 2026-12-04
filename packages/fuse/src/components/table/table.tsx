import type { ComponentProps, ReactElement, ReactNode } from "react";

import {
  tableBodyClass,
  tableCaptionClass,
  tableFooterClass,
  tableHeadClass,
  tableHeaderClass,
  tableRootClass,
  tableRowClass,
  verticalTableBodyClass,
  verticalTableRootClass,
  verticalTableRowClass,
  verticalTableSkeletonClass,
  verticalTableTableClass,
  verticalTableTbodyClass,
  verticalTableValueClass,
} from "@elmeragroup/fuse-core/components/table/table-classes";
import { verticalTableCellText } from "@elmeragroup/fuse-core/components/table/vertical-table-cell-text";
import { cn } from "@elmeragroup/fuse-core/styles/cn";

import { Skeleton } from "../skeleton/skeleton";
import { TableCell } from "./table-cell";
import { TableContainer } from "./table-container";
import { VerticalTableHeader } from "./vertical-table-header";
import { VerticalTableKey } from "./vertical-table-key";

/** Props for `Table.Root`, a native `table`'s props. */
export type TableRootProps = Omit<ComponentProps<"table">, "aria-label" | "tabIndex"> & {
  /**
   * The table's accessible name. When the table leaves `tabIndex` unset and the box around it,
   * `table-viewport`, can scroll sideways, the box is a tab stop that the browser's scrolling keys
   * scroll. The stop is a group named by the table's `aria-labelledby` and `aria-label`, else by its
   * `Table.Caption`. Name a table that may scroll with `aria-label`, `aria-labelledby` or a
   * `Table.Caption`, since the stop of an unnamed table has no name.
   */
  "aria-label"?: ComponentProps<"table">["aria-label"];
  /**
   * The table's own tab index. Set it when the table handles its own focus. The box around the
   * table then adds no stop, and the browser's scrolling keys scroll it while the table has focus.
   */
  tabIndex?: ComponentProps<"table">["tabIndex"];
};
/** Props for `Table.Header`, a native `thead`'s props. */
export type TableHeaderProps = ComponentProps<"thead">;
/** Props for `Table.Body`, a native `tbody`'s props. */
export type TableBodyProps = ComponentProps<"tbody">;
/** Props for `Table.Footer`, a native `tfoot`'s props. */
export type TableFooterProps = ComponentProps<"tfoot">;
/** Props for `Table.Row`, a native `tr`'s props. */
export type TableRowProps = ComponentProps<"tr"> & {
  /**
   * The row's cells. The table never marks a row selected. Set `data-state="selected"` on the row
   * when the row model selects it, and the row takes the muted fill.
   */
  children?: ComponentProps<"tr">["children"];
};
/** Props for `Table.Head`, a native `th`'s props. */
export type TableHeadProps = ComponentProps<"th">;
/** Props for `Table.Cell`, a native `td`'s props. */
export type TableCellProps = ComponentProps<"td">;
/** Props for `Table.Caption`, a native `caption`'s props. */
export type TableCaptionProps = ComponentProps<"caption">;

/** One key/value row of `VerticalTable.Body`'s `data`. */
export type VerticalTableItem = {
  /**
   * The row's identity, used as its React key. Set it when the list can be filtered, reordered
   * or have rows inserted, so a stateful `value`, such as an open popover or an uncontrolled input,
   * stays with its own item. Defaults to the item's position.
   */
  id?: string | number;
  /** The key cell's content. */
  label: ReactNode;
  /** The value cell's content. */
  value: ReactNode;
  /** The row's text weight, as `VerticalTable.Row`'s `fontWeight`. */
  fontWeight?: "normal" | "bold";
  /** Shows a skeleton in place of the value, as `VerticalTable.Value`'s `isLoading`. */
  isLoading?: boolean;
  /** Whether both cells clip or wrap their text, as `VerticalTable.Value`'s `text`. */
  text?: "default" | "truncate";
};

/** Props for `VerticalTable.Root`, a native `div`'s props and the facts sheet's look. */
export type VerticalTableRootProps = ComponentProps<"div"> & {
  /**
   * The facts sheet's look. `"default"` draws a bordered box in the `panel` fill.
   * `"non-bordered-compact"` drops the border and the fill, keeps the fill of the surface around
   * it, and tightens the cell padding.
   */
  variant?: "default" | "non-bordered-compact";
};

export type { VerticalTableHeaderProps } from "./vertical-table-header";

/** Props for `VerticalTable.Body`, a native `div`'s props, the rows as data and the inner table's props. */
export type VerticalTableBodyProps = ComponentProps<"div"> & {
  /**
   * Key/value rows rendered before `children`. Each item becomes a `VerticalTable.Row` with a
   * `VerticalTable.Key` and a `VerticalTable.Value`.
   */
  data?: VerticalTableItem[];
  /**
   * The inner `Table.Root`'s props. Put association attributes such as `aria-labelledby` here,
   * since the Body's own props, `aria-*` included, stay on the wrapper `div`. A `className` here merges
   * with `table-fixed`.
   */
  tableProps?: TableRootProps;
};

/** Props for `VerticalTable.Row`, a native `tr`'s props, its text weight and whether it hides. */
export type VerticalTableRowProps = ComponentProps<"tr"> & {
  /** The text weight of the row's `VerticalTable.Key` and `VerticalTable.Value`. */
  fontWeight?: "normal" | "bold";
  /** Whether the row is hidden. */
  isHidden?: boolean;
};

export type { VerticalTableKeyProps } from "./vertical-table-key";

/** Props for `VerticalTable.Value`, a native `td`'s props, its text wrapping and a loading state. */
export type VerticalTableValueProps = ComponentProps<"td"> & {
  /** `"truncate"` clips text that overflows the cell; `"default"` wraps it. */
  text?: "default" | "truncate";
  /** Shows a skeleton in place of the children while the value loads. */
  isLoading?: boolean;
};

/**
 * A semantic `<table>` in a container that scrolls sideways. This module has no state, no handlers
 * and no browser APIs, so it stays server-safe. The container renders in its own client module,
 * which measures the overflow. `VerticalTable.Header` and `VerticalTable.Key` are client `useRender`
 * parts, so a host can pick another outline level or a row-header cell without turning this module
 * into a client boundary.
 */
function TableRoot({ className, ...props }: TableRootProps): ReactElement {
  return (
    <TableContainer
      aria-label={props["aria-label"]}
      aria-labelledby={props["aria-labelledby"]}
      tableTabIndex={props.tabIndex}>
      <table data-slot="table" className={cn(tableRootClass, className)} {...props} />
    </TableContainer>
  );
}

function TableHeader({ className, ...props }: TableHeaderProps): ReactElement {
  return <thead data-slot="table-header" className={cn(tableHeaderClass, className)} {...props} />;
}

function TableBody({ className, ...props }: TableBodyProps): ReactElement {
  return <tbody data-slot="table-body" className={cn(tableBodyClass, className)} {...props} />;
}

function TableFooter({ className, ...props }: TableFooterProps): ReactElement {
  return <tfoot data-slot="table-footer" className={cn(tableFooterClass, className)} {...props} />;
}

function TableRow({ className, ...props }: TableRowProps): ReactElement {
  return <tr data-slot="table-row" className={cn(tableRowClass, className)} {...props} />;
}

function TableHead({ className, ...props }: TableHeadProps): ReactElement {
  return <th data-slot="table-head" className={cn(tableHeadClass, className)} scope="col" {...props} />;
}

function TableCaption({ className, ...props }: TableCaptionProps): ReactElement {
  return <caption data-slot="table-caption" className={cn(tableCaptionClass, className)} {...props} />;
}

function VerticalTableRoot({
  children,
  className,
  variant = "default",
  ...props
}: VerticalTableRootProps): ReactElement {
  return (
    <div
      data-slot="vertical-table-root"
      data-variant={variant}
      className={cn(verticalTableRootClass, className)}
      {...props}>
      {children}
    </div>
  );
}

function VerticalTableBody({
  children,
  className,
  data,
  tableProps,
  ...props
}: VerticalTableBodyProps): ReactElement {
  const { className: tableClassName, ...innerTableProps } = tableProps ?? {};
  return (
    <div data-slot="vertical-table" className={cn(verticalTableBodyClass, className)} {...props}>
      <Table.Root className={cn(verticalTableTableClass, tableClassName)} {...innerTableProps}>
        {/* The box's own border closes the last row, so the row drops its bottom border. */}
        <tbody data-slot="vertical-table-body" className={verticalTableTbodyClass}>
          {data && data.length > 0
            ? data.map(
                (
                  { id, label, value, fontWeight = "normal", isLoading = false, text = "truncate" },
                  index
                ) => (
                  <VerticalTableRow
                    key={
                      id === undefined ? `vertical-table-row-label-${index}` : `vertical-table-row-id-${id}`
                    }
                    fontWeight={fontWeight}>
                    <VerticalTableKey text={text}>{label}</VerticalTableKey>
                    <VerticalTableValue text={text} isLoading={isLoading}>
                      {value}
                    </VerticalTableValue>
                  </VerticalTableRow>
                )
              )
            : null}
          {children}
        </tbody>
      </Table.Root>
    </div>
  );
}

function VerticalTableRow({
  children,
  className,
  fontWeight = "normal",
  isHidden = false,
  ...props
}: VerticalTableRowProps): ReactElement {
  return (
    <TableRow
      data-font-weight={fontWeight}
      className={cn(verticalTableRowClass, { hidden: isHidden }, className)}
      {...props}>
      {children}
    </TableRow>
  );
}

function VerticalTableValue({
  children,
  className,
  text = "truncate",
  isLoading = false,
  ...props
}: VerticalTableValueProps): ReactElement {
  return (
    <TableCell className={cn(verticalTableValueClass, verticalTableCellText(text), className)} {...props}>
      {isLoading ? <Skeleton className={verticalTableSkeletonClass} /> : children}
    </TableCell>
  );
}

TableRoot.displayName = "Table.Root";
TableHeader.displayName = "Table.Header";
TableBody.displayName = "Table.Body";
TableFooter.displayName = "Table.Footer";
TableRow.displayName = "Table.Row";
TableHead.displayName = "Table.Head";
TableCaption.displayName = "Table.Caption";
VerticalTableRoot.displayName = "VerticalTable.Root";
VerticalTableBody.displayName = "VerticalTable.Body";
VerticalTableRow.displayName = "VerticalTable.Row";
VerticalTableValue.displayName = "VerticalTable.Value";

export const Table = {
  Root: TableRoot,
  Header: TableHeader,
  Body: TableBody,
  Footer: TableFooter,
  Row: TableRow,
  Head: TableHead,
  Cell: TableCell,
  Caption: TableCaption,
};

export const VerticalTable = {
  Root: VerticalTableRoot,
  Header: VerticalTableHeader,
  Body: VerticalTableBody,
  Row: VerticalTableRow,
  Key: VerticalTableKey,
  Value: VerticalTableValue,
};
