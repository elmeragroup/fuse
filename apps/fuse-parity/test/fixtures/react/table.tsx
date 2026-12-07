import type { ReactElement } from "react";

import { Table, VerticalTable } from "@elmeragroup/fuse/table";
import type { ThemeInput } from "@elmeragroup/fuse/theme";

import { fkasPrivate } from "../../../../../packages/fuse/test/theme-fixtures";
import { TABLE_ROWS } from "../effect/table";
import type { TableFixtureOptions } from "../effect/table";
import { renderIn } from "../render-in";

// React Fuse drawing the table and facts sheet of `../effect/table.ts`.

function TableOracle({ narrow, variant, loading }: TableFixtureOptions): ReactElement {
  return (
    <div className="flex flex-col gap-4" style={{ height: "26rem" }}>
      <div style={{ width: narrow ? "6rem" : "24rem" }}>
        <Table.Root>
          <Table.Caption>Recent invoices</Table.Caption>
          <Table.Header>
            <Table.Row>
              <Table.Head>Invoice</Table.Head>
              <Table.Head>Status</Table.Head>
              <Table.Head>Amount</Table.Head>
            </Table.Row>
          </Table.Header>
          <Table.Body>
            {TABLE_ROWS.map((row) => (
              <Table.Row key={row.id} {...(row.selected && { "data-state": "selected" })}>
                <Table.Cell>{row.id}</Table.Cell>
                <Table.Cell>{row.status}</Table.Cell>
                <Table.Cell>{row.amount}</Table.Cell>
              </Table.Row>
            ))}
          </Table.Body>
          <Table.Footer>
            <Table.Row>
              <Table.Cell colSpan={2}>Total</Table.Cell>
              <Table.Cell>1 450 kr</Table.Cell>
            </Table.Row>
          </Table.Footer>
        </Table.Root>
      </div>
      <VerticalTable.Root variant={variant} className="w-96">
        <VerticalTable.Header>Meter</VerticalTable.Header>
        <VerticalTable.Body
          data={[
            { id: "number", label: "Meter number", value: "707057500012345678" },
            { id: "reading", label: "Last reading", value: "12 345 kWh", fontWeight: "bold" },
            { id: "next", label: "Next reading", value: "1 April", isLoading: loading },
          ]}>
          <VerticalTable.Row>
            <VerticalTable.Key render={<th scope="row" />}>Address</VerticalTable.Key>
            <VerticalTable.Value text="default">Storgata 1, 0155 Oslo</VerticalTable.Value>
          </VerticalTable.Row>
          <VerticalTable.Row isHidden>
            <VerticalTable.Key>Hidden</VerticalTable.Key>
            <VerticalTable.Value>Not shown</VerticalTable.Value>
          </VerticalTable.Row>
        </VerticalTable.Body>
      </VerticalTable.Root>
    </div>
  );
}

/**
 * Renders React Fuse's Table and VerticalTable, as `mountTable` draws the adapter's.
 *
 * @param options - The Effect fixture's props.
 * @param theme - The scope's theme.
 * @returns The container and `unmount`.
 */
export const renderTableOracle = (options: TableFixtureOptions, theme: ThemeInput = fkasPrivate) =>
  renderIn(<TableOracle {...options} />, theme);
