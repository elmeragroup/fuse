"use client";

/**
 * The extra column every family's Table takes, for a row column the chart does not plot. Its own
 * module, because its `Date` cells print through the time formats, which a Table with no
 * TableColumn never needs.
 */
import { use } from "react";
import type { ReactElement } from "react";

import { tableColumnText } from "@elmeragroup/fuse-core/components/chart/chart-table-column";
import type { FormattedText } from "@elmeragroup/fuse-core/components/chart/format/formatted-text";
import {
  ChartDataError,
  DATA_MESSAGES,
  isChartDevelopment,
} from "@elmeragroup/fuse-core/components/chart/layout/errors";

import { Table } from "../table/table";
import { useChartReadout } from "./chart-readout";
import type { ChartReadout } from "./chart-readout-port";
import { ChartTableRowContext } from "./chart-table-body";
import { Twin } from "./chart-table-shell";
import type { ChartLayerProps, ChartScalar, ValueFormat, XFormat } from "./chart-types";

/**
 * Props for `Chart.TableColumn`, a closed part.
 *
 * @public
 */
export type ChartTableColumnProps = ChartLayerProps & {
  /** The row column to list. It names a row column, not a config key. */
  dataKey: string;
  /**
   * The column header. It wraps at spaces, as every chart table header does. A header that must
   * stay on one line takes `white-space: nowrap !important` in `className`, such as Tailwind's
   * `whitespace-nowrap!`.
   */
  header: string;
  /** How number and `Date` cells print. */
  format?: ValueFormat | XFormat;
};

/** The development throw or production warning of `table-column-format`, once per Root and column. */
function formatMismatch(readout: ChartReadout, dataKey: string): void {
  const message = DATA_MESSAGES["table-column-format"];
  if (isChartDevelopment()) throw new ChartDataError("Chart.TableColumn", "table-column-format", message);
  readout.warnOnce("table-column-format", dataKey, `Chart.TableColumn ${message}`);
}

/** A TableColumn cell's text, reporting a format that does not fit the cell. */
function columnCell(
  readout: ChartReadout,
  timeZone: string,
  dataKey: string,
  cell: ChartScalar,
  format: ValueFormat | XFormat | undefined
): FormattedText {
  const { text, mismatch } = tableColumnText(readout.locale, timeZone, cell, format);
  if (mismatch) formatMismatch(readout, dataKey);
  return text;
}

/**
 * A table column for a row column that the chart does not plot, such as a change percentage or the
 * hour of a day's peak. Number cells print through a `ValueFormat`, `Date` cells through an
 * `XFormat` in Root's zone, strings verbatim, and every other cell as `–`. A format that does not
 * fit its cells throws `table-column-format` in development, and a column no row holds warns
 * `absent-column` there.
 *
 * @public
 */
export function ChartTableColumn({
  dataKey,
  header,
  format,
  className,
  style,
}: ChartTableColumnProps): ReactElement {
  const readout = useChartReadout("Chart.TableColumn");
  const row = use(ChartTableRowContext);
  if (row?.kind === "header") {
    if (isChartDevelopment() && !row.table.hasColumn(dataKey)) {
      readout.warnOnce(
        "absent-column",
        dataKey,
        `Chart.TableColumn lists ${JSON.stringify(dataKey)}, a column no row holds, so every cell prints –. Check the dataKey against the rows.`
      );
    }
    return (
      <Table.Head scope="col" className={className} style={style}>
        <span data-slot="chart-table-column">{header}</span>
      </Table.Head>
    );
  }
  if (row === null) return <></>;
  const cell = row.table.cell(row.slot, dataKey);
  return (
    <Table.Cell className={className} style={style}>
      <span data-slot="chart-table-column">
        <Twin text={columnCell(readout, row.table.timeZone, dataKey, cell, format)} />
      </span>
    </Table.Cell>
  );
}

Object.assign(ChartTableColumn, { displayName: "Chart.TableColumn" });
