"use client";

import { useState } from "react";

import { DescriptionList } from "@elmeragroup/fuse/description-list";
import { Link } from "@elmeragroup/fuse/link";
import { Table } from "@elmeragroup/fuse/table";

import { DoDontCard, DoDontGrid } from "../../../../../components/do-dont-card";

const RECORD = [
  ["Customer", "Kari Nordmann"],
  ["Address", "Storgata 1"],
  ["Agreement", "Spot price"],
] as const;

/** A row whose link opens the invoice, which the demo shows in place rather than leaving the page. */
function InvoiceRow() {
  const [opened, setOpened] = useState(false);
  return (
    <div className="flex flex-col gap-2">
      <p className="text-sm">
        <Link
          href="#invoice-1042"
          onClick={(event) => {
            event.preventDefault();
            setOpened(true);
          }}>
          Invoice 1042
        </Link>
        <span className="text-muted-foreground"> · Oct 20, 2026 · NOK 412.00</span>
      </p>
      <p role="status" className="text-sm">
        {opened ? "Opened invoice 1042." : ""}
      </p>
    </div>
  );
}

export function DataDisplayDoAndDont() {
  return (
    <DoDontGrid caseWidth="wide">
      <DoDontCard tone="do" caption="Right-align amounts in one format with tabular figures.">
        <div className="text-sm flex flex-col items-end tabular-nums">
          <span>NOK 1,787.00</span>
          <span>NOK 412.00</span>
          <span>NOK 737.00</span>
        </div>
      </DoDontCard>
      <DoDontCard tone="dont" caption="Left-align amounts, or mix formats in one column.">
        <div className="text-sm flex flex-col items-start">
          <span>1787 kr</span>
          <span>NOK 412</span>
          <span>737,0</span>
        </div>
      </DoDontCard>
      <DoDontCard tone="do" caption="Put a link in the row, so a row click has a keyboard twin.">
        <InvoiceRow />
      </DoDontCard>
      <DoDontCard tone="dont" caption="Make the row click the only way to open the record.">
        <p className="text-sm">
          <span>Invoice 1042</span>
          <span className="text-muted-foreground"> · Oct 20, 2026 · NOK 412.00</span>
        </p>
      </DoDontCard>
      <DoDontCard tone="do" caption="Use a DescriptionList for the fields of one record.">
        <DescriptionList.Root className="w-full">
          <DescriptionList.Content>
            {RECORD.map(([term, details]) => (
              <DescriptionList.Item key={term}>
                <DescriptionList.Term>{term}</DescriptionList.Term>
                <DescriptionList.Details>{details}</DescriptionList.Details>
              </DescriptionList.Item>
            ))}
          </DescriptionList.Content>
        </DescriptionList.Root>
      </DoDontCard>
      <DoDontCard tone="dont" caption="Lay out one record as a table with one row.">
        <Table.Root className="w-full">
          <Table.Header>
            <Table.Row>
              {RECORD.map(([term]) => (
                <Table.Head key={term}>{term}</Table.Head>
              ))}
            </Table.Row>
          </Table.Header>
          <Table.Body>
            <Table.Row>
              {RECORD.map(([term, details]) => (
                <Table.Cell key={term}>{details}</Table.Cell>
              ))}
            </Table.Row>
          </Table.Body>
        </Table.Root>
      </DoDontCard>
    </DoDontGrid>
  );
}
