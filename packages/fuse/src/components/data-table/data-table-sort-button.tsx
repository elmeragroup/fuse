"use client";

import type { ReactElement, ReactNode } from "react";

import { dataTableVariants } from "@elmeragroup/fuse-core/components/data-table/data-table-variants";
import { cn } from "@elmeragroup/fuse-core/styles/cn";

import { CaretDown } from "../../icons/generated/caret-down";
import { CaretUp } from "../../icons/generated/caret-up";
import { CaretUpDown } from "../../icons/generated/caret-up-down";
import { Button } from "../button/button";
import type { ButtonProps } from "../button/button";
import type { SortColumnSource } from "./data-table-source";

const { sortButton, sortIcon, sortLabel } = dataTableVariants();

/** Props for `DataTable.SortButton`. */
export type DataTableSortButtonProps = Omit<ButtonProps, "children" | "onClick" | "size" | "aria-label"> & {
  /** The header's column, from a table with `rowSortingFeature`. */
  column: SortColumnSource;
  /**
   * The column label. Use a short noun and include any unit shared by the cells, such as
   * "Price per kWh (øre)".
   */
  children: ReactNode;
};

const SORT_ICONS = { asc: CaretUp, desc: CaretDown, none: CaretUpDown } as const;

/**
 * A column header's sort toggle. It is a ghost button with the label and a direction icon, and it
 * calls the column's sorting handler. It is never wider than its header cell, and cuts its label
 * short with an ellipsis. A column that cannot sort renders the plain label. The `<th>` owns
 * `aria-sort`, which `DataTable.Header` sets, so the button does not repeat it.
 */
export function DataTableSortButton({
  column,
  children,
  className,
  variant = "ghost",
  ...props
}: DataTableSortButtonProps): ReactElement {
  const toggle = column.getToggleSortingHandler();
  if (!column.getCanSort() || toggle === undefined) {
    return <>{children}</>;
  }
  const Icon = SORT_ICONS[column.getIsSorted() || "none"];
  return (
    <Button
      data-slot="data-table-sort-button"
      variant={variant}
      size="sm"
      className={cn(sortButton(), className)}
      onClick={toggle}
      {...props}>
      <span className={sortLabel()}>{children}</span>
      <Icon aria-hidden="true" data-icon="inline-end" className={sortIcon()} />
    </Button>
  );
}

DataTableSortButton.displayName = "DataTable.SortButton";
