import type { ReactElement } from "react";

import { Frame } from "@elmeragroup/fuse/frame";
import { Table } from "@elmeragroup/fuse/table";
import type { ThemeInput } from "@elmeragroup/fuse/theme";

import { fkasPrivate } from "../../../../../packages/fuse/test/theme-fixtures";
import { FRAME_ROWS } from "../effect/frame";
import type { FrameFixtureOptions } from "../effect/frame";
import { renderIn } from "../render-in";

// React Fuse drawing the frame of `../effect/frame.ts`.

function FrameOracle({ layout }: FrameFixtureOptions): ReactElement {
  return (
    <Frame.Root layout={layout} className="w-96">
      <Frame.Header>
        <Frame.Title>Billing</Frame.Title>
        <Frame.Description>Your plan and invoices</Frame.Description>
      </Frame.Header>
      <Frame.Panel>Pro plan, renews on 1 March.</Frame.Panel>
      <Frame.Panel>
        <Table.Root aria-label="Invoices">
          <Table.Header>
            <Table.Row>
              <Table.Head>Invoice</Table.Head>
              <Table.Head>Amount</Table.Head>
            </Table.Row>
          </Table.Header>
          <Table.Body>
            {FRAME_ROWS.map((row) => (
              <Table.Row key={row.id}>
                <Table.Cell>{row.id}</Table.Cell>
                <Table.Cell>{row.amount}</Table.Cell>
              </Table.Row>
            ))}
          </Table.Body>
        </Table.Root>
      </Frame.Panel>
      <Frame.Footer>Billed yearly</Frame.Footer>
    </Frame.Root>
  );
}

/**
 * Renders React Fuse's Frame, as `mountFrame` draws the adapter's.
 *
 * @param options - The Effect fixture's props.
 * @param theme - The scope's theme.
 * @returns The container and `unmount`.
 */
export const renderFrameOracle = (options: FrameFixtureOptions, theme: ThemeInput = fkasPrivate) =>
  renderIn(<FrameOracle {...options} />, theme);
