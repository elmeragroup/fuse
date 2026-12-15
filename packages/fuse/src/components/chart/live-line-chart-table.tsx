"use client";

import { useMemo } from "react";
import type { ReactElement } from "react";

import { CHART_STRINGS } from "@elmeragroup/fuse-core/components/chart/format/chart-strings";
import type { FormattedText } from "@elmeragroup/fuse-core/components/chart/format/formatted-text";
import { POINT_WORDS } from "@elmeragroup/fuse-core/components/chart/format/point-words";
import {
  latestWindow,
  liveName,
  liveTimeText,
  liveValueText,
} from "@elmeragroup/fuse-core/components/chart/live-line-chart-text";
import { countOf } from "@elmeragroup/fuse-core/intl/count-of";

import { Table } from "../table/table";
import { ChartTableShell, Twin, useRowPages, useTableDisclosure } from "./chart-table-shell";
import type { ChartLayerProps } from "./chart-types";
import { useLiveRoot, useShownFeed } from "./live-line-chart-context";

/**
 * Props for `LiveLineChart.Table`, a closed part.
 *
 * @public
 */
export type LiveLineChartTableProps = ChartLayerProps & {
  /** Replaces the generated caption, the chart's name and its reading count. */
  caption?: string;
  /**
   * Replaces the dictionary's "Vis som tabell". The button shows the table and moves focus to it.
   * The table lists the window's readings newest first. While collapsed it stays out of the Tab
   * order and stays in the accessibility tree. Past 500 readings it pages by row range.
   */
  showLabel?: string;
  /** Replaces the dictionary's "Skjul tabell". */
  hideLabel?: string;
};

/** One row's cells: the time and the value, each in both forms. */
type ReadingRow = { readonly time: FormattedText; readonly value: FormattedText };

/**
 * A "Vis som tabell" button and the window's readings as a table, which stays in the accessibility
 * tree while it is visually collapsed. It holds the readings of one window back from the latest,
 * newest first, as a live log reads, so its first row is always the latest reading. Its columns are
 * the time and the value, headed by the dictionary's "Tidspunkt" and Root's `label`. Past 500
 * readings it pages by row range.
 *
 * @public
 */
export function LiveLineChartTable({
  caption,
  showLabel,
  hideLabel,
  className,
  style,
}: LiveLineChartTableProps): ReactElement {
  const context = useLiveRoot("LiveLineChart.Table");
  const { text, id, announce } = context;
  // The table lists what the plot shows, so a paused chart's table holds still with it.
  const { points, duration } = useShownFeed(context);
  const strings = CHART_STRINGS[text.locale];
  const disclosure = useTableDisclosure();
  const span = latestWindow(points, duration);
  const count = span.end - span.first;
  const pages = useRowPages(count, strings, announce);
  const { from, to } = pages;
  // The shown page formats once per page, reading or format change, so the clock formats nothing.
  const rows = useMemo(
    () =>
      // Rows run newest first, so the page's first row is the reading `from` places back from
      // the latest.
      points
        .slice(Math.max(0, span.end - to), span.end - from)
        .reverse()
        .map((point): ReadingRow => ({
          time: liveTimeText(text, point.time, "full"),
          value: liveValueText(text, point.value, "full"),
        })),
    [points, span.end, text, from, to]
  );
  if (count === 0) return <></>;
  return (
    <ChartTableShell
      disclosure={disclosure}
      tableId={`${id}-rows`}
      showLabel={showLabel ?? strings.showTable}
      hideLabel={hideLabel ?? strings.hideTable}
      className={className}
      style={style}
      caption={
        caption ??
        [context.name, countOf(text.locale, count, POINT_WORDS[text.locale])].filter(Boolean).join(", ")
      }
      head={
        <>
          <Table.Head scope="col">{strings.xHeaderTime}</Table.Head>
          <Table.Head scope="col">{liveName(text)}</Table.Head>
        </>
      }
      pages={pages}>
      {rows.map((row, offset) => (
        // Rows key by their place on the page, so a new reading updates them in place.
        <Table.Row key={offset}>
          <Table.Head scope="row">
            <Twin text={row.time} />
          </Table.Head>
          <Table.Cell>
            <Twin text={row.value} />
          </Table.Cell>
        </Table.Row>
      ))}
    </ChartTableShell>
  );
}

Object.assign(LiveLineChartTable, { displayName: "LiveLineChart.Table" });
